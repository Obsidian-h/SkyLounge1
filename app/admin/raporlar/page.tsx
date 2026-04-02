"use client";

import { useState, useEffect, useCallback } from "react";

interface Rapor {
  tarih: string;
  toplamOdeme: number;
  toplamTutar: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number };
}

export default function RaporlarPage() {
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/raporlar/gunluk?tarih=${tarih}`);
      if (res.ok) setRapor(await res.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [tarih]);

  useEffect(() => { yukle(); }, [yukle]);

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-white">Günlük Rapor</h2>
        <input type="date" value={tarih} onChange={e => setTarih(e.target.value)}
          className="rounded-xl bg-white/5 px-4 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50" />
      </div>

      {yukleniyor ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        </div>
      ) : rapor ? (
        <div className="max-w-lg space-y-4">
          {/* Toplam */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 p-6 text-center">
            <p className="text-xs text-amber-400/70 uppercase font-bold mb-1">Toplam Ciro</p>
            <p className="text-4xl font-black text-white">{rapor.toplamTutar.toFixed(0)} ₺</p>
            <p className="text-xs text-gray-500 mt-1">{rapor.toplamOdeme} ödeme</p>
          </div>

          {/* Ödeme tipleri */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Nakit</p>
              <p className="text-xl font-black text-emerald-400">{rapor.odemeTipleri.NAKIT.toFixed(0)} ₺</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Kart</p>
              <p className="text-xl font-black text-blue-400">{rapor.odemeTipleri.KART.toFixed(0)} ₺</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">İkram</p>
              <p className="text-xl font-black text-amber-400">{rapor.odemeTipleri.IKRAM.toFixed(0)} ₺</p>
            </div>
          </div>

          {rapor.toplamOdeme === 0 && (
            <p className="text-center text-sm text-gray-600 py-8">Bu tarihte ödeme kaydı yok</p>
          )}
        </div>
      ) : (
        <p className="text-center text-gray-500 py-8">Rapor yüklenemedi</p>
      )}
    </div>
  );
}
