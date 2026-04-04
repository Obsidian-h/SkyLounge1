"use client";

import { useState, useEffect, useCallback } from "react";

interface Rapor {
  tarih: string;
  gercekGelir: number;
  toplamGider: number;
  netKar: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number; DUZLEME: number };
  ikramSayisi: number;
  duzlemeSayisi: number;
  nargileAdet: number;
  nargileTutar: number;
  nargileSatislari: { ad: string; adet: number; tutar: number }[];
  urunSatislari: { ad: string; kategori: string; adet: number; tutar: number }[];
  masaBazli: { masaNo: number; toplam: number }[];
  giderSayisi: number;
}

export default function KasaRaporlarPage() {
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/raporlar/gunluk?tarih=${tarih}`);
      if (res.ok) setRapor(await res.json());
    } catch { /* hata */ }
    finally { setYukleniyor(false); }
  }, [tarih]);

  useEffect(() => { yukle(); }, [yukle]);

  if (yukleniyor) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;
  }

  const r = rapor;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Tarih seçimi */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-white">Günlük Rapor</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => { const d = new Date(tarih); d.setDate(d.getDate() - 1); setTarih(d.toISOString().split("T")[0]); }}
            className="rounded-xl bg-white/5 p-3 text-gray-400 hover:text-white active:scale-95 transition-all text-lg">◀</button>
          <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)}
            className="rounded-xl bg-white/5 px-4 py-2.5 text-sm text-white border border-white/10 outline-none" />
          <button onClick={() => { const d = new Date(tarih); d.setDate(d.getDate() + 1); setTarih(d.toISOString().split("T")[0]); }}
            className="rounded-xl bg-white/5 p-3 text-gray-400 hover:text-white active:scale-95 transition-all text-lg">▶</button>
        </div>
      </div>

      {!r ? (
        <p className="text-center text-gray-500 py-10">Veri bulunamadı</p>
      ) : (
        <>
          {/* Ana kartlar */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-center">
              <p className="text-xs text-emerald-400 font-medium">Gelir (Nakit+Kart)</p>
              <p className="text-2xl font-black text-emerald-400 mt-1">{r.gercekGelir.toFixed(0)} TL</p>
            </div>
            <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-center">
              <p className="text-xs text-red-400 font-medium">Gider</p>
              <p className="text-2xl font-black text-red-400 mt-1">{r.toplamGider.toFixed(0)} TL</p>
              <p className="text-[10px] text-red-400/60">{r.giderSayisi} kalem</p>
            </div>
            <div className={`rounded-2xl p-4 text-center ${r.netKar >= 0 ? "bg-emerald-500/10 border border-emerald-500/20" : "bg-red-500/10 border border-red-500/20"}`}>
              <p className="text-xs text-gray-400 font-medium">Net Kâr</p>
              <p className={`text-2xl font-black mt-1 ${r.netKar >= 0 ? "text-emerald-400" : "text-red-400"}`}>{r.netKar.toFixed(0)} TL</p>
            </div>
          </div>

          {/* Ödeme tipleri */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-xs text-gray-500">💵 Nakit</p>
              <p className="text-xl font-black text-white mt-1">{r.odemeTipleri.NAKIT.toFixed(0)} TL</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-xs text-gray-500">💳 Kart</p>
              <p className="text-xl font-black text-white mt-1">{r.odemeTipleri.KART.toFixed(0)} TL</p>
            </div>
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-4 text-center">
              <p className="text-xs text-amber-400/70">🎁 İkram</p>
              <p className="text-xl font-black text-amber-400 mt-1">{r.odemeTipleri.IKRAM.toFixed(0)} TL</p>
              <p className="text-[10px] text-amber-400/60">{r.ikramSayisi} adet</p>
            </div>
            <div className="rounded-2xl bg-purple-500/10 border border-purple-500/20 p-4 text-center">
              <p className="text-xs text-purple-400/70">✂️ Düzle</p>
              <p className="text-xl font-black text-purple-400 mt-1">{r.odemeTipleri.DUZLEME.toFixed(0)} TL</p>
              <p className="text-[10px] text-purple-400/60">{r.duzlemeSayisi} adet</p>
            </div>
          </div>

          {/* Nargile */}
          {r.nargileAdet > 0 && (
            <div className="rounded-2xl bg-cyan-500/10 border border-cyan-500/20 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-cyan-400">🌬️ Nargile</h3>
                <div className="text-right">
                  <span className="text-lg font-black text-cyan-400">{r.nargileTutar.toFixed(0)} TL</span>
                  <span className="text-xs text-cyan-400/60 ml-2">{r.nargileAdet} adet</span>
                </div>
              </div>
              {r.nargileSatislari.map((n, i) => (
                <div key={i} className="flex justify-between py-1.5 text-sm">
                  <span className="text-gray-300">{n.ad}</span>
                  <span className="text-cyan-400 font-medium">{n.adet} adet · {n.tutar.toFixed(0)} TL</span>
                </div>
              ))}
            </div>
          )}

          {/* Ürün satışları */}
          {r.urunSatislari.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <h3 className="text-sm font-bold text-gray-400 uppercase mb-3">Ürün Satışları</h3>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {r.urunSatislari.map((u, i) => (
                  <div key={i} className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-white/[0.03]">
                    <div>
                      <span className="text-sm text-gray-200">{u.ad}</span>
                      <span className="text-[10px] text-gray-500 ml-2">{u.kategori}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 bg-white/5 rounded-lg px-2 py-1">{u.adet} adet</span>
                      <span className="text-sm font-bold text-white w-16 text-right">{u.tutar.toFixed(0)} TL</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Masa bazlı */}
          {r.masaBazli.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <h3 className="text-sm font-bold text-gray-400 uppercase mb-3">Masa Bazlı</h3>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {r.masaBazli.map((m) => (
                  <div key={m.masaNo} className="rounded-xl bg-white/[0.04] p-3 text-center">
                    <p className="text-xs text-gray-500">M{m.masaNo}</p>
                    <p className="text-sm font-bold text-white">{m.toplam.toFixed(0)} TL</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
