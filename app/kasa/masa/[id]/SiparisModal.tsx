"use client";

import { useState, useEffect } from "react";

interface SepetItem { urunId: number; ad: string; fiyat: number; adet: number; }

interface Props {
  masaNo: number;
  masaId: number;
  masaDurum: string;
  onGonder: () => void;
  onKapat: () => void;
  setBildirim: (msg: string) => void;
}

export default function SiparisModal({ masaNo, masaId, masaDurum, onGonder, onKapat, setBildirim }: Props) {
  const [kategoriler, setKategoriler] = useState<{ id: number; ad: string }[]>([]);
  const [urunler, setUrunler] = useState<{ id: number; ad: string; fiyat: number; kategoriId: number }[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [sepet, setSepet] = useState<SepetItem[]>([]);
  const [gonderiyor, setGonderiyor] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/kategoriler").then(r => r.json()),
      fetch("/api/urunler").then(r => r.json()),
    ]).then(([kat, urun]) => {
      setKategoriler(kat);
      setUrunler(urun);
      if (kat.length > 0) setSeciliKat(kat[0].id);
    });
  }, []);

  const sepeteEkle = (urun: { id: number; ad: string; fiyat: number }) => {
    setSepet(prev => {
      const mevcut = prev.find(s => s.urunId === urun.id);
      if (mevcut) return prev.map(s => s.urunId === urun.id ? { ...s, adet: s.adet + 1 } : s);
      return [...prev, { urunId: urun.id, ad: urun.ad, fiyat: Number(urun.fiyat), adet: 1 }];
    });
  };

  const adetDegistir = (urunId: number, delta: number) => {
    setSepet(prev => prev.map(s => s.urunId === urunId ? { ...s, adet: s.adet + delta } : s).filter(s => s.adet > 0));
  };

  const gonder = async () => {
    if (sepet.length === 0 || gonderiyor) return;
    setGonderiyor(true);
    try {
      const res = await fetch("/api/siparisler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, kalemler: sepet.map(s => ({ urunId: s.urunId, adet: s.adet })) }),
      });
      if (res.ok) {
        setBildirim(`Sipariş gönderildi ✓ (${sepet.reduce((t, s) => t + s.adet, 0)} ürün)`);
        onGonder();
      } else {
        const d = await res.json();
        setBildirim(d.hata || "Sipariş gönderilemedi");
      }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setGonderiyor(false); }
  };

  const toplam = sepet.reduce((t, s) => t + s.fiyat * s.adet, 0);
  const adet = sepet.reduce((t, s) => t + s.adet, 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0f0f1a]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <button onClick={onKapat} className="rounded-xl bg-white/5 p-2.5 text-gray-400 hover:text-white active:scale-95 transition-all">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h3 className="text-lg font-black text-white">Masa {masaNo} · Sipariş Ekle</h3>
        </div>
        {adet > 0 && <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-black text-black">{adet} ürün</span>}
      </div>

      {/* Kategoriler */}
      <div className="flex gap-2 overflow-x-auto p-3 pb-1 scrollbar-none">
        {kategoriler.map(k => (
          <button key={k.id} onClick={() => setSeciliKat(k.id)}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
              seciliKat === k.id ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"
            }`}>
            {k.ad}
          </button>
        ))}
      </div>

      {/* Ürünler */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {urunler.filter(u => !seciliKat || u.kategoriId === seciliKat).map(u => {
            const sepetteki = sepet.find(s => s.urunId === u.id);
            return (
              <button key={u.id} onClick={() => sepeteEkle(u)}
                className={`relative flex flex-col items-start rounded-2xl p-3 text-left transition-all active:scale-95 ${
                  sepetteki ? "bg-amber-500/15 border-2 border-amber-500/40" : "bg-white/[0.04] border-2 border-transparent hover:bg-white/[0.07]"
                }`}>
                <span className="text-sm font-medium text-white leading-tight">{u.ad}</span>
                <span className="mt-1 text-xs text-amber-400 font-bold">{Number(u.fiyat).toFixed(0)} TL</span>
                {sepetteki && (
                  <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-black">{sepetteki.adet}</div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sepet */}
      {sepet.length > 0 && (
        <div className="border-t border-white/5 p-4 space-y-3">
          <div className="max-h-32 overflow-y-auto space-y-2">
            {sepet.map(s => (
              <div key={s.urunId} className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-white">{s.ad}</span>
                  <span className="text-xs text-gray-500 ml-2">{s.fiyat} TL</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => adetDegistir(s.urunId, -1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold active:scale-90">−</button>
                  <span className="w-7 text-center text-sm font-bold text-white">{s.adet}</span>
                  <button onClick={() => adetDegistir(s.urunId, 1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold active:scale-90">+</button>
                </div>
              </div>
            ))}
          </div>
          <button onClick={gonder} disabled={gonderiyor}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-4 text-base font-black text-black transition-all active:scale-[0.98] disabled:opacity-50">
            {gonderiyor ? "Gönderiliyor..." : `Sipariş Gönder · ${adet} ürün · ${toplam.toFixed(0)} TL`}
          </button>
        </div>
      )}
    </div>
  );
}
