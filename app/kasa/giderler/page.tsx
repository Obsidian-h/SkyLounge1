"use client";

import { useState, useEffect, useCallback } from "react";
import Numpad from "../components/numpad";

interface Gider { id: number; aciklama: string; tutar: number; kategori: string; createdAt: string; }

const KATEGORILER = ["Malzeme", "Kira", "Fatura", "Personel", "Temizlik", "Diğer"];

export default function KasaGiderlerPage() {
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [giderler, setGiderler] = useState<Gider[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  // Ekleme formu
  const [eklemeAcik, setEklemeAcik] = useState(false);
  const [tutar, setTutar] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [kategori, setKategori] = useState("Malzeme");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [bildirim, setBildirim] = useState("");

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/giderler?tarih=${tarih}`);
      if (res.ok) setGiderler(await res.json());
    } catch { /* */ }
    finally { setYukleniyor(false); }
  }, [tarih]);

  useEffect(() => { yukle(); }, [yukle]);
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 3000); return () => clearTimeout(t); } }, [bildirim]);

  const toplam = giderler.reduce((t, g) => t + Number(g.tutar), 0);

  const giderEkle = async () => {
    const t = parseFloat(tutar);
    if (!aciklama.trim() || isNaN(t) || t <= 0) { setBildirim("Açıklama ve tutar girin"); return; }
    setKaydediyor(true);
    try {
      const res = await fetch("/api/giderler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aciklama: aciklama.trim(), tutar: t, kategori }),
      });
      if (res.ok) {
        setBildirim("Gider eklendi ✓");
        setEklemeAcik(false);
        setTutar("");
        setAciklama("");
        await yukle();
      } else { setBildirim("Gider eklenemedi"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setKaydediyor(false); }
  };

  const [silOnay, setSilOnay] = useState<number | null>(null);

  const giderSil = async (id: number) => {
    try {
      const res = await fetch(`/api/giderler/${id}`, { method: "DELETE" });
      if (res.ok) { setBildirim("Gider silindi ✓"); await yukle(); }
    } catch { setBildirim("Silinemedi"); }
    finally { setSilOnay(null); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Bildirim */}
      {bildirim && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">
          {bildirim}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-white">💸 Giderler</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => { const d = new Date(tarih); d.setDate(d.getDate() - 1); setTarih(d.toISOString().split("T")[0]); }}
            className="rounded-xl bg-white/5 p-3 text-gray-400 hover:text-white active:scale-95 transition-all text-lg">◀</button>
          <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)}
            className="rounded-xl bg-white/5 px-4 py-2.5 text-sm text-white border border-white/10 outline-none" />
          <button onClick={() => { const d = new Date(tarih); d.setDate(d.getDate() + 1); setTarih(d.toISOString().split("T")[0]); }}
            className="rounded-xl bg-white/5 p-3 text-gray-400 hover:text-white active:scale-95 transition-all text-lg">▶</button>
        </div>
      </div>

      {/* Toplam */}
      <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-center">
        <p className="text-xs text-red-400">Toplam Gider</p>
        <p className="text-3xl font-black text-red-400 mt-1">{toplam.toFixed(0)}₺</p>
        <p className="text-xs text-red-400/60">{giderler.length} kalem</p>
      </div>

      {/* Gider listesi */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-2">
        {yukleniyor ? (
          <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>
        ) : giderler.length === 0 ? (
          <p className="text-center text-gray-500 py-8">Bugün gider yok</p>
        ) : (
          giderler.map((g) => (
            <div key={g.id} className="flex items-center justify-between py-3 px-3 rounded-xl hover:bg-white/[0.03] border-b border-white/5 last:border-0">
              <div>
                <span className="text-sm font-medium text-gray-200">{g.aciklama}</span>
                <span className="text-xs text-gray-500 ml-2 bg-white/5 rounded-lg px-2 py-0.5">{g.kategori}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-lg font-black text-red-400">{Number(g.tutar).toFixed(0)}₺</span>
                {silOnay === g.id ? (
                  <div className="flex gap-1">
                    <button onClick={() => giderSil(g.id)}
                      className="rounded-xl bg-red-500/20 px-3 py-2 text-sm font-bold text-red-400 hover:bg-red-500/30 active:scale-95 transition-all">
                      Evet
                    </button>
                    <button onClick={() => setSilOnay(null)}
                      className="rounded-xl bg-white/5 px-3 py-2 text-sm text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
                      Hayır
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setSilOnay(g.id)}
                    className="rounded-xl bg-red-500/10 p-2.5 text-red-400 hover:bg-red-500/20 active:scale-95 transition-all">
                    🗑
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Gider ekle butonu */}
      {!eklemeAcik && (
        <button onClick={() => setEklemeAcik(true)}
          className="w-full rounded-2xl border-2 border-dashed border-red-500/30 py-4 text-base font-bold text-red-400 hover:bg-red-500/10 active:scale-[0.98] transition-all">
          ➕ Gider Ekle
        </button>
      )}

      {/* Gider ekleme formu — numpad'li */}
      {eklemeAcik && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 space-y-4">
          <h3 className="text-base font-black text-white text-center">➕ Yeni Gider</h3>

          {/* Kategori seçimi — büyük butonlar */}
          <div className="grid grid-cols-3 gap-2">
            {KATEGORILER.map((k) => (
              <button key={k} onClick={() => setKategori(k)}
                className={`rounded-xl py-3 text-sm font-bold transition-all active:scale-95 ${
                  kategori === k ? "bg-red-500/20 text-red-400 border-2 border-red-500/40" : "bg-white/5 text-gray-400 border-2 border-transparent"
                }`}>
                {k}
              </button>
            ))}
          </div>

          {/* Açıklama */}
          <input
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            placeholder="Açıklama yazın..."
            className="w-full rounded-xl bg-white/5 px-4 py-3.5 text-base text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-red-500/50 border border-white/10"
          />

          {/* Numpad */}
          <Numpad deger={tutar} onChange={setTutar} placeholder="0" altBilgi="Gider tutarı" />

          {/* Kaydet / İptal */}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => { setEklemeAcik(false); setTutar(""); setAciklama(""); }}
              className="rounded-xl bg-white/5 py-4 text-base font-bold text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
              İptal
            </button>
            <button onClick={giderEkle} disabled={kaydediyor || !aciklama.trim() || !tutar}
              className="rounded-xl bg-red-500/20 py-4 text-base font-black text-red-400 hover:bg-red-500/30 active:scale-95 transition-all disabled:opacity-30">
              💾 Kaydet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
