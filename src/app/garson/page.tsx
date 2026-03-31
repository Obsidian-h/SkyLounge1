"use client";

import { useEffect } from "react";
import { useMasalar } from "@/hooks/useMasalar";
import { useSocket } from "@/hooks/useSocket";
import MasaGrid from "@/components/garson/MasaGrid";

export default function GarsonPage() {
  const { masalar, yukleniyor, yukle, masaGuncelle } = useMasalar();
  const socketRef = useSocket("room:garson");

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleMasaGuncelle = (data: { masaId: number; durum: string }) => {
      masaGuncelle(data.masaId, data.durum);
    };

    socket.on("masa:guncelle", handleMasaGuncelle);
    return () => {
      socket.off("masa:guncelle", handleMasaGuncelle);
    };
  }, [socketRef, masaGuncelle]);

  // Refresh on focus (garson switches between tabs)
  useEffect(() => {
    const handler = () => yukle();
    window.addEventListener("focus", handler);
    return () => window.removeEventListener("focus", handler);
  }, [yukle]);

  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold text-gray-900">Masalar</h2>
      <MasaGrid masalar={masalar} yukleniyor={yukleniyor} hedefPrefix="/garson" />
    </div>
  );
}
