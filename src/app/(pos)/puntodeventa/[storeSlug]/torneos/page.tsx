"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { MdLock } from "react-icons/md";
import TournamentTabs from "./_components/TournamentTabs";

const TorneosAdminPage = () => {
  const params = useParams();
  const router = useRouter();
  const storeSlug = params?.storeSlug as string;
  const [storeId, setStoreId] = useState<string | null>(null);
  const [cajaChecked, setCajaChecked] = useState(false);

  // Fetch store ID
  useEffect(() => {
    if (!storeSlug) return;
    fetch("/api/stores")
      .then((r) => r.json())
      .then((stores: any[]) => {
        const found = stores.find((s) => s.slug === storeSlug);
        if (found) {
          setStoreId(found._id);
        }
      })
      .catch(() => {});
  }, [storeSlug]);

  // ── Guard: redirect to /caja if no open session ──
  useEffect(() => {
    if (!storeId) return;

    fetch(`/api/pos/caja/state?storeId=${storeId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.activeSession) {
          setCajaChecked(true);
        } else {
          router.replace(`/puntodeventa/${storeSlug}/caja`);
        }
      })
      .catch((err) => {
        console.error("Error checking caja state:", err);
        setCajaChecked(true);
      });
  }, [storeId, storeSlug, router]);

  // While we haven't confirmed the caja is open, show a loading screen
  if (!cajaChecked) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <MdLock size={40} className="opacity-30" />
          <p className="text-sm">Verificando estado de caja…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="px-2 mx-auto py-8">
        <div className="mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">
              Administración de Torneos
            </h1>
            <p className="text-muted-foreground">
              Gestiona torneos, participantes, premios y todas las
              configuraciones relacionadas
            </p>
          </div>
        </div>
        <TournamentTabs />
      </div>
    </div>
  );
};

export default TorneosAdminPage;
