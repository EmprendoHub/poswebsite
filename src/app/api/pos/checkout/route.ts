export const dynamic = "force-dynamic";
import { options } from "@/app/api/auth/[...nextauth]/options";
import Order from "@/backend/models/Order";
import StoreInventory from "@/backend/models/StoreInventory";
import Store from "@/backend/models/Store";
import CashRegisterMovement from "@/backend/models/CashRegisterMovement";
import CashRegisterSession from "@/backend/models/CashRegisterSession";
import dbConnect from "@/lib/db";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

const ALLOWED_ROLES = ["manager", "sucursal", "pos", "admin", "super_admin"];

const fmt = (n: number) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

/**
 * POST /api/pos/checkout
 * Creates a POS order (in-person sale) and decrements per-store inventory.
 * All DB writes are wrapped in a MongoDB transaction — if any step fails,
 * every prior write in that request is automatically rolled back.
 */
export async function POST(req: Request) {
  const authSession = await getServerSession(options);
  const role = (authSession?.user as any)?.role;
  if (!authSession || !ALLOWED_ROLES.includes(role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  await dbConnect();

  // ── Parse & validate body BEFORE opening a transaction ────────────────
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud no es válido." },
      { status: 400 },
    );
  }

  const {
    orderItems,
    customerName,
    customerPhone,
    storeId,
    payMethod,
    amountPaid,
    taxPaid,
    transactionRef,
    total,
    requestId,
    discountAmount,
    discountPercent,
    discountReason,
  } = body;

  const posRequestId =
    typeof requestId === "string" && requestId.trim().length > 0
      ? requestId.trim().slice(0, 120)
      : undefined;

  // ── Pre-flight validations (no DB, pure logic) ─────────────────────────
  if (!orderItems?.length) {
    return NextResponse.json(
      { error: "Agrega al menos un artículo al pedido." },
      { status: 400 },
    );
  }
  if (!storeId) {
    return NextResponse.json(
      { error: "Selecciona una sucursal antes de procesar la venta." },
      { status: 400 },
    );
  }
  if (!["EFECTIVO", "TERMINAL", "TRANSFERENCIA", "MIXTO"].includes(payMethod)) {
    return NextResponse.json(
      {
        error:
          "Selecciona un método de pago válido (Efectivo, Terminal, Transferencia o Mixto).",
      },
      { status: 400 },
    );
  }

  const paidCents = Math.round(Number(amountPaid ?? 0) * 100);
  const owedCents = Math.round(Number(total ?? 0) * 100);

  if (paidCents < owedCents) {
    return NextResponse.json(
      {
        error: `El monto recibido (${fmt(Number(amountPaid ?? 0))}) es menor al total del pedido (${fmt(Number(total ?? 0))}). Verifica el pago antes de continuar.`,
      },
      { status: 400 },
    );
  }

  if (payMethod === "MIXTO") {
    const cashMatch = (transactionRef ?? "").match(/CASH:([\d.]+)/);
    // Match either CARD, TARJETA, or TRANSFERENCIA format
    const cardMatch = (transactionRef ?? "").match(
      /(CARD|TARJETA|TRANSFERENCIA):([\d.]+)/,
    );
    const mixCash = cashMatch ? Number(cashMatch[1]) : 0;
    const mixCard = cardMatch ? Number(cardMatch[2]) : 0;
    const mixTotalCents = Math.round((mixCash + mixCard) * 100);
    if (mixTotalCents < owedCents) {
      return NextResponse.json(
        {
          error: `En pago mixto, la suma de efectivo (${fmt(mixCash)}) y terminal (${fmt(mixCard)}) no cubre el total del pedido (${fmt(Number(total ?? 0))}).`,
        },
        { status: 400 },
      );
    }
  }

  // ── Open a MongoDB transaction ─────────────────────────────────────────
  const mongoSession = await mongoose.startSession();
  try {
    let newOrder: any;
    let deduplicated = false;

    await mongoSession.withTransaction(async () => {
      // Idempotency guard: if this requestId was already processed, return
      // the existing order and skip all writes (inventory/caja/order).
      if (posRequestId) {
        const existing = await Order.findOne({ posRequestId }).session(
          mongoSession,
        );
        if (existing) {
          newOrder = existing;
          deduplicated = true;
          return;
        }
      }

      const store = await Store.findById(storeId).session(mongoSession);
      if (!store) {
        throw new Error(
          "Sucursal no encontrada. Recarga la página e intenta de nuevo.",
        );
      }
      if (store.type !== "fisica") {
        throw new Error(
          "Esta sucursal es una bodega y no puede procesar ventas.",
        );
      }

      const isPaid = paidCents >= owedCents;
      const orderStatus = isPaid ? "Entregado" : "Apartado";
      const paymentStatus = isPaid ? "Pagado" : "Pendiente";

      // 1. Create order
      [newOrder] = await Order.create(
        [
          {
            orderItems,
            customerName: customerName || "Cliente POS",
            phone: customerPhone || "",
            branch: store.slug,
            storeId: store._id,
            payMethod,
            ...(posRequestId ? { posRequestId } : {}),
            paymentInfo: {
              id: transactionRef || "POS",
              status: paymentStatus,
              taxPaid: Number(taxPaid) || 0,
              amountPaid: Number(amountPaid),
              paymentIntent: transactionRef || "POS",
            },
            orderStatus,
            createdAt: new Date(),
            updatedAt: new Date(),
            // Store discount information if provided
            ...(discountAmount !== undefined && discountAmount > 0
              ? {
                  discountAmount: Number(discountAmount),
                  discountPercent: Number(discountPercent) || 0,
                  discountReason: discountReason || "MANUAL",
                  originalTotal: Number(amountPaid) + Number(discountAmount),
                }
              : {}),
          },
        ],
        { session: mongoSession },
      );

      // 2. Decrement branch inventory for each line item
      // Validate stock is available before allowing the sale
      for (const item of orderItems) {
        const inv = await StoreInventory.findOne({
          store: storeId,
          variationId: item.variation,
        }).session(mongoSession);

        // Check if stock is insufficient
        const availableStock = inv?.quantity ?? 0;
        if (availableStock < item.quantity) {
          throw new Error(
            `Stock insuficiente para "${item.name ?? item.variation}" en esta sucursal. ` +
              `Disponible: ${availableStock}, solicitado: ${item.quantity}.`,
          );
        }

        await StoreInventory.findOneAndUpdate(
          { store: storeId, variationId: item.variation },
          { $inc: { quantity: -item.quantity }, lastUpdated: new Date() },
          { session: mongoSession },
        );
      }

      // 3. Record caja movement if a session is open
      const cajaSession = await CashRegisterSession.findOne({
        store: storeId,
        status: "open",
      }).session(mongoSession);

      if (cajaSession) {
        let cashAmount = 0;
        let cardAmount = 0;

        if (payMethod === "EFECTIVO") {
          cashAmount = Number(amountPaid);
        } else if (payMethod === "TERMINAL") {
          cardAmount = Number(amountPaid);
        } else if (payMethod === "TRANSFERENCIA") {
          cardAmount = Number(amountPaid);
        } else if (payMethod === "MIXTO") {
          const cashMatch = transactionRef?.match(/CASH:([\d.]+)/);
          const cardMatch = transactionRef?.match(
            /(CARD|TARJETA|TRANSFERENCIA):([\d.]+)/,
          );
          cashAmount = cashMatch ? Number(cashMatch[1]) : 0;
          cardAmount = cardMatch ? Number(cardMatch[2]) : 0;
        }

        await CashRegisterMovement.create(
          [
            {
              session: cajaSession._id,
              store: storeId,
              type: "sale",
              payMethod,
              cashAmount,
              cardAmount,
              totalAmount: Number(amountPaid),
              order: newOrder._id,
              orderId: newOrder.orderId,
              createdByName: (authSession?.user as any)?.name || "Cajero",
              createdBy: (authSession?.user as any)?._id,
              notes: payMethod === "MIXTO" ? transactionRef : undefined,
              createdAt: new Date(),
            },
          ],
          { session: mongoSession },
        );

        const totalsUpdate: Record<string, number> = {};
        if (payMethod === "EFECTIVO") {
          totalsUpdate["totals.cashSales"] = cashAmount;
        } else if (payMethod === "TERMINAL") {
          totalsUpdate["totals.cardSales"] = cardAmount;
        } else if (payMethod === "TRANSFERENCIA") {
          totalsUpdate["totals.transfers"] = cardAmount;
        } else if (payMethod === "MIXTO") {
          totalsUpdate["totals.mixedCashSales"] = cashAmount;
          // Parse the ref to determine if card portion is TARJETA or TRANSFERENCIA
          // ref format: MIXTO-CASH:150.00-TARJETA:150.00 or MIXTO-CASH:150.00-TRANSFERENCIA:150.00
          const isMixedTransfer = transactionRef?.includes("TRANSFERENCIA");
          if (isMixedTransfer) {
            totalsUpdate["totals.mixedTransferSales"] = cardAmount;
          } else {
            totalsUpdate["totals.mixedCardSales"] = cardAmount;
          }
        }
        if (Object.keys(totalsUpdate).length > 0) {
          await CashRegisterSession.findByIdAndUpdate(
            cajaSession._id,
            { $inc: totalsUpdate },
            { session: mongoSession },
          );
        }
      }
    });

    const statusCode = deduplicated ? 200 : 201;
    return NextResponse.json(
      {
        success: true,
        deduplicated,
        orderId: newOrder.orderId,
        _id: newOrder._id,
      },
      { status: statusCode },
    );
  } catch (error: any) {
    // If two identical checkout requests race with the same idempotency key,
    // one may fail with duplicate-key error. Treat that as a successful retry.
    if (posRequestId && Number(error?.code) === 11000) {
      const existing = await Order.findOne({ posRequestId });
      if (existing) {
        return NextResponse.json(
          {
            success: true,
            deduplicated: true,
            orderId: existing.orderId,
            _id: existing._id,
          },
          { status: 200 },
        );
      }
    }

    console.error("POS checkout error:", error);
    // Surface the human-readable message directly to the client.
    // Our own throws above are already in Spanish; Mongoose errors get a
    // generic fallback so we never leak raw stack traces.
    const userMessage =
      error.message?.length < 300
        ? error.message
        : "Ocurrió un error al procesar la venta. Intenta de nuevo.";
    return NextResponse.json({ error: userMessage }, { status: 500 });
  } finally {
    await mongoSession.endSession();
  }
}
