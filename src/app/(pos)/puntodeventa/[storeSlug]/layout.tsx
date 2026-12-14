"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import POSSidebar from "./_components/POSSidebar";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const storeSlug = params?.storeSlug as string;
  const [storeName, setStoreName] = useState<string>("");

  useEffect(() => {
    if (!storeSlug) return;
    fetch("/api/stores")
      .then((r) => r.json())
      .then((stores: any[]) => {
        const found = stores.find((s) => s.slug === storeSlug);
        if (found) {
          setStoreName(found.name);
        }
      })
      .catch(() => {});
  }, [storeSlug]);

  return (
    <div className="flex h-screen bg-background">
      <POSSidebar storeSlug={storeSlug} storeName={storeName} />
      <div className="flex-1 overflow-auto">{children}</div>
    </div>
  );
}
