"use client";

import { useState, useEffect, useCallback } from "react";

interface Kategori { id: number; ad: string; sira: number; aktif: boolean; _count: { urunler: number }; }
interface Urun { id: number; ad: string; fiyat: number; kategoriId: number; aktif: boolean; sira: number; gorsel?: string | null; kategori: { ad: string }; }

export default function MenuPage() {
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  // Modallar
  const [katModal, setKatModal] = useState<{ acik: boolean; duzenle?: Kategori }>({ acik: false });
  const [urunModal, setUrunModal] = useState<{ acik: boolean; duzenle?: Urun }>({ acik: false });
  const [katAd, setKatAd] = useState("");
  const [urunAd, setUrunAd] = useState("");
  const [urunFiyat, setUrunFiyat] = useState("");
  const [urunKatId, setUrunKatId] = useState<number>(0);
  const [bildirim, setBildirim] = useState("");
  const [gorselDosya, setGorselDosya] = useState<File | null>(null);
  const [gorselOnizleme, setGorselOnizleme] = useState<string | null>(null);

  const yukle = useCallback(async () => {
    const [kRes, uRes] = await Promise.all([fetch("/api/kategoriler"), fetch("/api/urunler")]);
    const kData = await kRes.json();
    setKategoriler(kData);
    setUrunler(await uRes.json());
    if (!seciliKat && kData.length > 0) setSeciliKat(kData[0].id);
    setYukleniyor(false);
  }, [seciliKat]);

  useEffect(() => { yukle(); }, [yukle]);
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 2500); return () => clearTimeout(t); } }, [bildirim]);

  const filtrelenmis = seciliKat ? urunler.filter(u => u.kategoriId === seciliKat) : urunler;

  // Kategori CRUD
  const katAc = (kat?: Kategori) => {
    setKatModal({ acik: true, duzenle: kat });
    setKatAd(kat?.ad || "");
  };

  const katKaydet = async () => {
    if (!katAd.trim()) return;
    if (katModal.duzenle) {
      await fetch(`/api/kategoriler/${katModal.duzenle.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ad: katAd }),
      });
    } else {
      await fetch("/api/kategoriler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ad: katAd, sira: kategoriler.length + 1 }),
      });
    }
    setKatModal({ acik: false });
    setBildirim(katModal.duzenle ? "Kategori güncellendi ✓" : "Kategori eklendi ✓");
    yukle();
  };

  const katSil = async (id: number) => {
    if (!confirm("Kategori silinecek?")) return;
    await fetch(`/api/kategoriler/${id}`, { method: "DELETE" });
    setBildirim("Kategori silindi ✓");
    yukle();
  };

  const gorselSikistir = (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX = 1200;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round((h * MAX) / w); w = MAX; }
          else { w = Math.round((w * MAX) / h); h = MAX; }
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          resolve(new File([blob!], file.name, { type: "image/jpeg" }));
        }, "image/jpeg", 0.8);
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const gorselSec = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sikistirilmis = await gorselSikistir(file);
    setGorselDosya(sikistirilmis);
    setGorselOnizleme(URL.createObjectURL(sikistirilmis));
  };

  // Ürün CRUD
  const urunAc = (urun?: Urun) => {
    setUrunModal({ acik: true, duzenle: urun });
    setUrunAd(urun?.ad || "");
    setUrunFiyat(urun ? Number(urun.fiyat).toFixed(0) : "");
    setUrunKatId(urun?.kategoriId || seciliKat || 0);
    setGorselDosya(null);
    setGorselOnizleme(urun?.gorsel || null);
  };

  const urunKaydet = async () => {
    if (!urunAd.trim() || !urunFiyat || !urunKatId) return;
    let urunId: number;
    if (urunModal.duzenle) {
      urunId = urunModal.duzenle.id;
      await fetch(`/api/urunler/${urunId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ad: urunAd, fiyat: Number(urunFiyat), kategoriId: urunKatId }),
      });
    } else {
      const res = await fetch("/api/urunler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ad: urunAd, fiyat: Number(urunFiyat), kategoriId: urunKatId }),
      });
      const yeni = await res.json();
      urunId = yeni.id;
    }
    // Gorsel yukle
    if (gorselDosya) {
      const fd = new FormData();
      fd.append("gorsel", gorselDosya);
      await fetch(`/api/urunler/${urunId}/gorsel`, { method: "POST", body: fd });
    }
    // Gorsel silindi mi?
    if (!gorselOnizleme && urunModal.duzenle?.gorsel) {
      await fetch(`/api/urunler/${urunModal.duzenle.id}/gorsel`, { method: "DELETE" });
    }
    setUrunModal({ acik: false });
    setBildirim(urunModal.duzenle ? "Ürün güncellendi ✓" : "Ürün eklendi ✓");
    yukle();
  };

  const urunSil = async (id: number) => {
    if (!confirm("Ürün silinecek?")) return;
    await fetch(`/api/urunler/${id}`, { method: "DELETE" });
    setBildirim("Ürün silindi ✓");
    yukle();
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;

  return (
    <div>
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-white">Menü Yönetimi</h2>
        <div className="flex gap-2">
          <button onClick={() => katAc()} className="rounded-xl bg-white/5 px-4 py-2 text-xs font-medium text-gray-300 hover:bg-white/10 transition-colors">+ Kategori</button>
          <button onClick={() => urunAc()} className="rounded-xl bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25 transition-colors">+ Ürün</button>
        </div>
      </div>

      <div className="flex gap-5" style={{ minHeight: "calc(100vh - 200px)" }}>
        {/* Sol: Kategoriler */}
        <div className="w-52 shrink-0 space-y-1">
          {kategoriler.map(k => (
            <div key={k.id}
              onClick={() => setSeciliKat(k.id)}
              className={`group flex items-center justify-between rounded-xl px-3 py-2.5 cursor-pointer transition-all ${
                seciliKat === k.id ? "bg-amber-500/15 text-amber-400" : "text-gray-400 hover:bg-white/5"
              }`}>
              <div>
                <span className="text-sm font-medium">{k.ad}</span>
                <span className="ml-1.5 text-[10px] text-gray-500">({k._count.urunler})</span>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={(e) => { e.stopPropagation(); katAc(k); }} className="rounded p-1 hover:bg-white/10 text-gray-500 hover:text-white">
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                </button>
                <button onClick={(e) => { e.stopPropagation(); katSil(k.id); }} className="rounded p-1 hover:bg-red-500/20 text-gray-500 hover:text-red-400">
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Sağ: Ürünler */}
        <div className="flex-1">
          <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5 text-xs text-gray-500">
                  <th className="w-10 px-2 py-3"></th>
                  <th className="px-4 py-3 text-left font-medium">Ürün</th>
                  <th className="px-4 py-3 text-right font-medium">Fiyat</th>
                  <th className="px-4 py-3 text-right font-medium">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {filtrelenmis.map((u, i) => (
                  <tr key={u.id} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                    <td className="px-2 py-2">
                      {u.gorsel ? (
                        <img src={u.gorsel} alt="" className="h-8 w-8 rounded-lg object-cover" />
                      ) : (
                        <div className="h-8 w-8 rounded-lg bg-white/5 flex items-center justify-center">
                          <svg className="h-4 w-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-white font-medium">{u.ad}</td>
                    <td className="px-4 py-3 text-right text-amber-400 font-bold">{Number(u.fiyat).toFixed(0)}  TL</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => urunAc(u)} className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-colors">Düzenle</button>
                        <button onClick={() => urunSil(u.id)} className="rounded-lg bg-red-500/10 px-2.5 py-1 text-xs text-red-400/70 hover:text-red-400 hover:bg-red-500/20 transition-colors">Sil</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtrelenmis.length === 0 && <tr><td colSpan={4} className="px-4 py-12 text-center text-gray-600">Bu kategoride ürün yok</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Kategori Modal */}
      {katModal.acik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setKatModal({ acik: false })}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">{katModal.duzenle ? "Kategori Düzenle" : "Yeni Kategori"}</h3>
            <input autoFocus value={katAd} onChange={e => setKatAd(e.target.value)} placeholder="Kategori adı"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50"
              onKeyDown={e => e.key === "Enter" && katKaydet()} />
            <div className="flex gap-2">
              <button onClick={() => setKatModal({ acik: false })} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
              <button onClick={katKaydet} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black">Kaydet</button>
            </div>
          </div>
        </div>
      )}

      {/* Ürün Modal */}
      {urunModal.acik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setUrunModal({ acik: false })}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">{urunModal.duzenle ? "Ürün Düzenle" : "Yeni Ürün"}</h3>
            <input autoFocus value={urunAd} onChange={e => setUrunAd(e.target.value)} placeholder="Ürün adı"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50" />
            <input type="number" value={urunFiyat} onChange={e => setUrunFiyat(e.target.value)} placeholder="Fiyat ( TL)"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
            <select value={urunKatId} onChange={e => setUrunKatId(Number(e.target.value))}
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50">
              <option value={0} disabled>Kategori seç</option>
              {kategoriler.map(k => <option key={k.id} value={k.id} className="bg-[#1a1a2e]">{k.ad}</option>)}
            </select>
            {/* Gorsel Upload */}
            <div className="space-y-2">
              <label className="text-xs text-gray-400">Ürün Görseli</label>
              {gorselOnizleme ? (
                <div className="relative inline-block">
                  <img src={gorselOnizleme} alt="Önizleme" className="h-24 w-24 rounded-xl object-cover border border-white/10" />
                  <button type="button" onClick={() => { setGorselOnizleme(null); setGorselDosya(null); }}
                    className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white hover:bg-red-400">×</button>
                </div>
              ) : (
                <label className="flex h-24 w-full cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-white/10 hover:border-amber-500/30 transition-colors">
                  <div className="text-center">
                    <svg className="mx-auto h-6 w-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-8m0 0l-3 3m3-3l3 3M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    <span className="text-xs text-gray-500 mt-1">Fotoğraf Seç</span>
                  </div>
                  <input type="file" accept="image/*" onChange={gorselSec} className="hidden" />
                </label>
              )}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setUrunModal({ acik: false })} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
              <button onClick={urunKaydet} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black">Kaydet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
