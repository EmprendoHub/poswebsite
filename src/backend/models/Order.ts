import mongoose, { Document, Model, Schema } from "mongoose";

interface OrderDocument extends Document {
  orderId?: number;
  posRequestId?: string;
  affiliateId?: string;
  layaway?: boolean;
  layaway_amount?: number;
  ship_cost?: number;
  fulfillmentType?: "shipping" | "pickup" | "pos"; // New: shipping (default), pickup (in-store), or pos (point of sale)
  pickupStore?: mongoose.Types.ObjectId; // New: Store reference for pickup orders
  pickupReadyDate?: Date; // New: When order is ready for pickup
  orderItems: Array<{
    product: mongoose.Types.ObjectId;
    variation: string;
    name: string;
    color?: string;
    size?: string;
    quantity: number;
    price: number;
    discountPercentage?: number;
    image: string;
    storeId?: mongoose.Types.ObjectId;
    weight?: number;
    length?: number;
    width?: number;
    height?: number;
  }>;
  paymentInfo: {
    id: string;
    status: string;
    taxPaid: number;
    amountPaid: number;
    paymentIntent?: string;
  };
  payMethod?: "EFECTIVO" | "TERMINAL" | "TRANSFERENCIA" | "MIXTO";
  orderStatus?: string;
  createdAt?: Date;
  updatedAt?: Date;
  branch?: string;
  storeId?: mongoose.Types.ObjectId;
  email?: string;
  phone?: string;
  customerName?: string;
  comment?: string;
  shippingInfo?: any; // Can be ObjectId reference or embedded object
  trackingNumber?: string;
  labelUrl?: string;
  shippingCarrier?: string;
  shippingService?: string;
  estimatedDelivery?: string;
  user?: mongoose.Types.ObjectId;
  customer: mongoose.Types.ObjectId;
  cancelledAt?: Date;
  // Discount tracking fields
  discountAmount?: number; // Dollar amount discounted
  discountPercent?: number; // Percentage discounted
  discountReason?: string; // Why discount was applied (e.g., "employee", "senior", "bulk", "loyalty", "BACKFILL")
  originalTotal?: number; // What order should have cost without discount
}

const OrderSchema = new Schema<OrderDocument>({
  orderId: {
    type: Number, // This will store the unique incremental order number
  },
  posRequestId: {
    type: String,
  },
  affiliateId: {
    type: String,
  },
  layaway: {
    type: Boolean,
  },
  layaway_amount: {
    type: Number,
  },
  ship_cost: {
    type: Number,
  },
  fulfillmentType: {
    type: String,
    enum: ["shipping", "pickup", "pos"],
    default: "shipping",
  },
  pickupStore: {
    type: Schema.Types.ObjectId,
    ref: "Store",
  },
  pickupReadyDate: {
    type: Date,
  },
  orderItems: [
    {
      product: {
        type: Schema.Types.ObjectId,
        require: true,
        ref: "Product",
      },
      variation: {
        type: String,
        require: true,
      },
      name: {
        type: String,
        require: true,
      },
      color: {
        type: String,
      },
      size: {
        type: String,
      },
      quantity: {
        type: Number,
        require: true,
      },
      price: {
        type: Number,
        require: true,
      },
      discountPercentage: {
        type: Number,
        default: 0,
      },
      image: {
        type: String,
        require: true,
      },
      storeId: {
        type: Schema.Types.ObjectId,
        ref: "Store",
      },
      weight: {
        type: Number,
      },
      length: {
        type: Number,
      },
      width: {
        type: Number,
      },
      height: {
        type: Number,
      },
    },
  ],
  paymentInfo: {
    id: {
      type: String,
      require: true,
    },
    status: {
      type: String,
      require: true,
    },
    taxPaid: {
      type: Number,
      require: true,
    },
    amountPaid: {
      type: Number,
      require: true,
    },
    paymentIntent: {
      type: String,
    },
  },
  payMethod: {
    type: String,
    enum: ["EFECTIVO", "TERMINAL", "TRANSFERENCIA", "MIXTO"],
  },
  orderStatus: {
    type: String,
    default: "Procesando",
  },
  createdAt: {
    type: Date,
  },
  updatedAt: {
    type: Date,
  },
  branch: {
    type: String,
  },
  storeId: {
    type: Schema.Types.ObjectId,
    ref: "Store",
  },
  email: {
    type: String,
  },
  phone: {
    type: String,
  },
  customerName: {
    type: String,
  },
  comment: {
    type: String,
  },
  cancelledAt: {
    type: Date,
  },
  shippingInfo: {
    type: Schema.Types.Mixed, // Allows both ObjectId and embedded object
  },
  trackingNumber: {
    type: String,
  },
  labelUrl: {
    type: String,
  },
  shippingCarrier: {
    type: String,
  },
  shippingService: {
    type: String,
  },
  estimatedDelivery: {
    type: String,
  },
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },
  customer: {
    type: Schema.Types.ObjectId,
    require: true,
    ref: "Customer",
  },
  discountAmount: {
    type: Number,
    default: 0,
  },
  discountPercent: {
    type: Number,
    default: 0,
  },
  discountReason: {
    type: String,
  },
  originalTotal: {
    type: Number,
  },
});
OrderSchema.index({ "user.phone": 1 });
OrderSchema.index({ "user.email": 1 });
OrderSchema.index({ "user.name": 1 });
OrderSchema.index({ posRequestId: 1 }, { unique: true, sparse: true });
OrderSchema.index({ fulfillmentType: 1, pickupStore: 1, orderStatus: 1 }); // For querying pickup orders
OrderSchema.index({ fulfillmentType: 1, pickupReadyDate: 1 }); // For querying ready-for-pickup orders
OrderSchema.index({ orderStatus: 1, storeId: 1, cancelledAt: 1 }); // For querying cancelled orders by store and date

// Apply the pre-save hook to generate the orderNumber
OrderSchema.pre<OrderDocument>("save", async function (next) {
  const doc = this;

  // Explicitly type `this.constructor` as `Model<OrderDocument>`
  const OrderModel = this.constructor as Model<OrderDocument>;

  if (!doc.orderId) {
    try {
      // Find the highest order number
      const highestOrder = await OrderModel.findOne(
        {},
        {},
        { sort: { orderId: -1 } },
      ).exec();

      // Calculate the next order number
      const nextOrderId = (highestOrder?.orderId || 10000) + 1;

      // Assign the next order number to the document
      doc.orderId = nextOrderId;
    } catch (error: any) {
      return next(error);
    }
  }

  next();
});

export default mongoose.models.Order ||
  mongoose.model<OrderDocument>("Order", OrderSchema);
