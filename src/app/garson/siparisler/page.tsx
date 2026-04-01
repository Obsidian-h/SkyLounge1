"use client";

import { useState, useEffect, useCallback } from "react";
import { useSocket } from "@/hooks/useSocket";
import GelenSiparisler from "@/components/kasa/GelenSiparisler";
import { toast } from "@/components/ui/Toast";
import type { SiparisDetay, SiparisDurum } from "@/types";

export default function GarsonSiparislerPage() {
  const socketRef = useSocket("room:kasa");
  const [siparisler, setSiparisler] = useState<SiparisDetay[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    const fetchSiparisler = async () => {
      try {
        const res = await fetch("/api/siparisler?durum=BEKLIYOR");
        if (res.ok) setSiparisler(await res.json());
      } catch (e) {
        console.error("Siparisler yuklenemedi:", e);
      } finally {
        setYukleniyor(false);
      }
    };
    fetchSiparisler();
  }, []);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleYeniSiparis = (siparis: SiparisDetay) => {
      setSiparisler((prev) => [siparis, ...prev]);
      toast("Yeni sipariş geldi!", "info");
    };

    const handleSiparisGuncelle = (data: { siparisId: number; durum: string }) => {
      setSiparisler((prev) => {
        if (["HAZIR", "TESLIM", "IPTAL"].includes(data.durum)) {
          return prev.filter((s) => s.id !== data.siparisId);
        }
        return prev.map((s) =>
          s.id === data.siparisId ? { ...s, durum: data.durum as SiparisDurum } : s
        );
      });
    };

    socket.on("siparis:yeni", handleYeniSiparis);
    socket.on("siparis:guncelle", handleSiparisGuncelle);
    return () => {
      socket.off("siparis:yeni", handleYeniSiparis);
      socket.off("siparis:guncelle", handleSiparisGuncelle);
    };
  }, [socketRef]);

  const durumDegistir = useCallback(async (siparisId: number, yeniDurum: SiparisDurum) => {
    try {
      const res = await fetch(`/api/siparisler/${siparisId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durum: yeniDurum }),
      });
      if (res.ok) {
        setSiparisler((prev) =>
          ["HAZIR", "TESLIM", "IPTAL"].includes(yeniDurum)
            ? prev.filter((s) => s.id !== siparisId)
            : prev.map((s) => s.id === siparisId ? { ...s, durum: yeniDurum } : s)
        );
      } else {
        const data = await res.json();
        toast(data.hata || "Durum güncellenemedi", "error");
      }
    } catch {
      toast("Bağlantı hatası", "error");
    }
  }, []);

  // Refresh on focus
  useEffect(() => {
    const handler = async () => {
      try {
        const res = await fetch("/api/siparisler?durum=BEKLIYOR");
        if (res.ok) setSiparisler(await res.json());
      } catch {}
    };
    window.addEventListener("focus", handler);
    return () => window.removeEventListener("focus", handler);
  }, []);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Gelen Siparişler</h2>
        {siparisler.length > 0 && (
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
            {siparisler.length}
          </span>
        )}
      </div>
      {yukleniyor ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
        </div>
      ) : (
        <GelenSiparisler siparisler={siparisler} onDurumDegistir={durumDegistir} />
      )}
    </div>
  );
}
