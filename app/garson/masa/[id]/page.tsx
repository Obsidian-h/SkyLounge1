"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Kategori { id: number; ad: string; }
interface Urun { id: number; ad: string; fiyat: number; kategoriId: number; }
interface SepetItem { urunId: number; ad: string; fiyat: number; adet: number; not?: string; }

export default function GarsonMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [sepet, setSepet] = useState<SepetItem[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [gonderiyor, setGonderiyor] = useState(false);
  const [masaNo, setMasaNo] = useState(0);
  const [notModal, setNotModal] = useState<number | null>(null);
  const [notText, setNotText] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/kategoriler").then((r) => r.json()),
      fetch("/api/urunler").then((r) => r.json()),
      fetch(`/api/masalar/${masaId}`).then((r) => r.json()),
    ]).then(([kat, urun, masa]) => {
      setKategoriler(kat);
      setUrunler(urun);
      setMasaNo(masa.no);
      if (kat.length > 0) setSeciliKat(kat[0].id);
      setYukleniyor(false);
    });
  }, [masaId]);

  const filtrelenmis = seciliKat ? urunler.filter((u) => u.kategoriId === seciliKat) : urunler;

  const urunEkle = useCallback((urun: Urun) => {
    setSepet((prev) => {
      const mevcut = prev.find((s) => s.urunId === urun.id);
      if (mevcut) return prev.map((s) => s.urunId === urun.id ? { ...s, adet: s.adet + 1 } : s);
      return [...prev, { urunId: urun.id, ad: urun.ad, fiyat: Number(urun.fiyat), adet: 1 }];
    });
  }, []);

  const adetDegistir = useCallback((urunId: number, delta: number) => {
    setSepet((prev) => {
      const yeni = prev.map((s) => s.urunId === urunId ? { ...s, adet: s.adet + delta } : s);
      return yeni.filter((s) => s.adet > 0);
    });
  }, []);

  const notKaydet = useCallback(() => {
    if (notModal === null) return;
    setSepet((prev) => prev.map((s) => s.urunId === notModal ? { ...s, not: notText || undefined } : s));
    setNotModal(null);
    setNotText("");
  }, [notModal, notText]);

  const gonder = async () => {
    if (sepet.length === 0 || gonderiyor) return;
    setGonderiyor(true);
    try {
      const res = await fetch("/api/siparisler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, kalemler: sepet.map((s) => ({ urunId: s.urunId, adet: s.adet, not: s.not })) }),
      });
      if (res.ok) {
        router.push("/garson");
      } else {
        const d = await res.json();
        alert(d.hata || "Sipariş gönderilemedi");
      }
    } catch {
      alert("Bağlantı hatası");
    } finally {
      setGonderiyor(false);
    }
  };

  const toplam = sepet.reduce((t, s) => t + s.fiyat * s.adet, 0);
  const toplamAdet = sepet.reduce((t, s) => t + s.adet, 0);

  if (yukleniyor) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pb-32">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/garson")} className="rounded-xl bg-white/5 p-2.5 text-gray-400 hover:text-white transition-colors">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div>
          <h2 className="text-lg font-bold text-white">Masa {masaNo}</h2>
          <p className="text-[10px] text-gray-500">Sipariş ekle</p>
        </div>
      </div>

      {/* Kategoriler — yatay scroll */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {kategoriler.map((k) => (
          <button
            key={k.id}
            onClick={() => setSeciliKat(k.id)}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              seciliKat === k.id
                ? "bg-amber-500 text-black"
                : "bg-white/5 text-gray-400 hover:bg-white/10"
            }`}
          >
            {k.ad}
          </button>
        ))}
      </div>

      {/* Ürünler */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {filtrelenmis.map((u) => {
          const sepetteki = sepet.find((s) => s.urunId === u.id);
          return (
            <button
              key={u.id}
              onClick={() => urunEkle(u)}
              className={`relative flex flex-col items-start rounded-2xl p-3 text-left transition-all active:scale-95 ${
                sepetteki
                  ? "bg-amber-500/15 border-2 border-amber-500/40"
                  : "bg-white/[0.04] border-2 border-transparent hover:bg-white/[0.07]"
              }`}
            >
              <span className="text-sm font-medium text-white leading-tight">{u.ad}</span>
              <span className="mt-1 text-xs text-amber-400 font-bold">{Number(u.fiyat).toFixed(0)} ₺</span>

              {/* Adet badge */}
              {sepetteki && (
                <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-black">
                  {sepetteki.adet}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Not Modal */}
      {notModal !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setNotModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 text-sm font-bold text-white">
              Not — {sepet.find((s) => s.urunId === notModal)?.ad}
            </h3>
            <input
              autoFocus
              value={notText}
              onChange={(e) => setNotText(e.target.value)}
              placeholder="Şekersiz, az sütlü..."
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50"
              onKeyDown={(e) => e.key === "Enter" && notKaydet()}
            />
            <div className="mt-3 flex gap-2">
              <button onClick={() => setNotModal(null)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
              <button onClick={notKaydet} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black">Kaydet</button>
            </div>
          </div>
        </div>
      )}

      {/* Alt Panel — Sepet */}
      {sepet.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#1a1a2e] border-t border-white/5 p-4 safe-area-pb">
          {/* Sepet öğeleri */}
          <div className="mb-3 max-h-40 overflow-y-auto space-y-2">
            {sepet.map((s) => (
              <div key={s.urunId} className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white truncate">{s.ad}</span>
                    {s.not && <span className="text-[10px] text-amber-400 truncate">📝 {s.not}</span>}
                  </div>
                  <span className="text-xs text-gray-500">{s.fiyat} ₺</span>
                </div>
                <div className="flex items-center gap-1">
                  {/* Not butonu */}
                  <button
                    onClick={() => { setNotModal(s.urunId); setNotText(s.not || ""); }}
                    className="rounded-lg p-1.5 text-gray-500 hover:text-amber-400"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  {/* Adet kontrol */}
                  <button onClick={() => adetDegistir(s.urunId, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold">−</button>
                  <span className="w-6 text-center text-sm font-bold text-white">{s.adet}</span>
                  <button onClick={() => adetDegistir(s.urunId, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold">+</button>
                </div>
              </div>
            ))}
          </div>

          {/* Gönder butonu */}
          <button
            onClick={gonder}
            disabled={gonderiyor}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-4 text-base font-black text-black transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {gonderiyor ? "Gönderiliyor..." : `Sipariş Gönder · ${toplamAdet} ürün · ${toplam.toFixed(0)} ₺`}
          </button>
        </div>
      )}
    </div>
  );
}
