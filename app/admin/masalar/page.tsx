"use client";

import { useState, useEffect, useCallback } from "react";

interface Masa { id: number; no: number; durum: "BOS" | "DOLU"; }

export default function MasalarPage() {
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [yeniNo, setYeniNo] = useState("");
  const [ekleAcik, setEkleAcik] = useState(false);
  const [bildirim, setBildirim] = useState("");

  const yukle = useCallback(async () => {
    const res = await fetch("/api/masalar");
    if (res.ok) setMasalar(await res.json());
    setYukleniyor(false);
  }, []);

  useEffect(() => { yukle(); }, [yukle]);
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 2500); return () => clearTimeout(t); } }, [bildirim]);

  const ekle = async () => {
    if (!yeniNo) return;
    const res = await fetch("/api/masalar", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ no: Number(yeniNo) }),
    });
    if (res.ok) { setBildirim("Masa eklendi ✓"); setYeniNo(""); setEkleAcik(false); yukle(); }
    else { const d = await res.json(); setBildirim(d.hata || "Eklenemedi"); }
  };

  const sil = async (id: number) => {
    if (!confirm("Masa silinecek?")) return;
    const res = await fetch(`/api/masalar/${id}`, { method: "DELETE" });
    if (res.ok) { setBildirim("Masa silindi ✓"); yukle(); }
    else { const d = await res.json(); setBildirim(d.hata || "Silinemedi"); }
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;

  return (
    <div>
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-black text-white">Masa Yönetimi</h2>
          <p className="text-xs text-gray-500">{masalar.length} masa</p>
        </div>
        <button onClick={() => setEkleAcik(true)} className="rounded-xl bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25 transition-colors">+ Masa Ekle</button>
      </div>

      <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8">
        {masalar.map(m => (
          <div key={m.id} className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 ${
            m.durum === "DOLU" ? "border-amber-500/50 bg-amber-500/10" : "border-white/5 bg-white/[0.03]"
          }`}>
            <span className={`text-2xl font-black ${m.durum === "DOLU" ? "text-amber-400" : "text-gray-500"}`}>{m.no}</span>
            <span className="text-[10px] text-gray-600 mt-1">{m.durum === "DOLU" ? "Dolu" : "Boş"}</span>
            {m.durum === "BOS" && (
              <button onClick={() => sil(m.id)}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500/80 text-xs text-white hover:bg-red-500 transition-colors">×</button>
            )}
          </div>
        ))}
      </div>

      {/* Ekle Modal */}
      {ekleAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setEkleAcik(false)}>
          <div className="w-full max-w-xs rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Masa Ekle</h3>
            <input autoFocus type="number" value={yeniNo} onChange={e => setYeniNo(e.target.value)} placeholder="Masa numarası"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              onKeyDown={e => e.key === "Enter" && ekle()} />
            <div className="flex gap-2">
              <button onClick={() => setEkleAcik(false)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
              <button onClick={ekle} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black">Ekle</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
