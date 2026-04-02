"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

interface Masa {
  id: number;
  no: number;
  durum: "BOS" | "DOLU";
}

export default function GarsonPage() {
  const router = useRouter();
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    try {
      const res = await fetch("/api/masalar");
      if (res.ok) setMasalar(await res.json());
    } catch (e) {
      console.error("Masalar yüklenemedi:", e);
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    yukle();
  }, [yukle]);

  // Sayfa odağa gelince yenile (garson tabletleri arası geçiş)
  useEffect(() => {
    const handler = () => yukle();
    window.addEventListener("focus", handler);
    return () => window.removeEventListener("focus", handler);
  }, [yukle]);

  // Socket ile masa güncellemesi
  useEffect(() => {
    let socket: ReturnType<typeof import("socket.io-client").io> | null = null;

    import("socket.io-client").then(({ io }) => {
      socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket", "polling"] });
      socket.emit("join", "room:garson");
      socket.on("masa:guncelle", (data: { masaId: number; durum: string }) => {
        setMasalar((prev) =>
          prev.map((m) => (m.id === data.masaId ? { ...m, durum: data.durum as Masa["durum"] } : m))
        );
      });
    });

    return () => { socket?.disconnect(); };
  }, []);

  if (yukleniyor) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  const doluSayisi = masalar.filter((m) => m.durum === "DOLU").length;

  return (
    <div>
      {/* Özet */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Masalar</h2>
          <p className="text-xs text-gray-500">
            {doluSayisi} dolu · {masalar.length - doluSayisi} boş
          </p>
        </div>
        <button onClick={yukle} className="rounded-lg p-2 text-gray-500 hover:text-white hover:bg-white/5 transition-colors">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {/* Masa Grid */}
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-6">
        {masalar.map((masa) => {
          const dolu = masa.durum === "DOLU";
          return (
            <button
              key={masa.id}
              onClick={() => router.push(`/garson/masa/${masa.id}`)}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 transition-all active:scale-95 ${
                dolu
                  ? "border-amber-500/50 bg-amber-500/10 shadow-lg shadow-amber-500/5"
                  : "border-white/5 bg-white/[0.03] hover:bg-white/[0.06]"
              }`}
            >
              {/* Masa numarası */}
              <span className={`text-2xl font-black ${dolu ? "text-amber-400" : "text-gray-500"}`}>
                {masa.no}
              </span>

              {/* Durum göstergesi */}
              <div className={`mt-1 h-1.5 w-6 rounded-full ${dolu ? "bg-amber-400" : "bg-gray-700"}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
