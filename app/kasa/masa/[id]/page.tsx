"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";

interface Kalem { id: number; adet: number; birimFiyat: string; not: string | null; urunId: number; urun: { id: number; ad: string }; }
interface Siparis { id: number; durum: string; kalemler: Kalem[]; kullanici: { ad: string }; }
interface Odeme { id: number; tip: string; tutar: string; }
interface MasaDetay { id: number; no: number; durum: string; siparislar: Siparis[]; odemeler: Odeme[]; }
interface GrupluKalem { urunId: number; ad: string; adet: number; birim: number; toplam: number; }

export default function KasaMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [masa, setMasa] = useState<MasaDetay | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [odemeTutar, setOdemeTutar] = useState("");
  const [odemeYukleniyor, setOdemeYukleniyor] = useState(false);
  const [transferAcik, setTransferAcik] = useState(false);
  const [masalar, setMasalar] = useState<{ id: number; no: number; durum: string }[]>([]);
  const [bildirim, setBildirim] = useState("");
  const [seciliUrunler, setSeciliUrunler] = useState<Set<number>>(new Set());

  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.durum === "BOS") { router.push("/kasa"); return; }
        setMasa(data);
        setSeciliUrunler(new Set());
      } else { router.push("/kasa"); }
    } catch { router.push("/kasa"); }
    finally { setYukleniyor(false); }
  }, [masaId, router]);

  useEffect(() => { yukle(); }, [yukle]);

  // Hesap hesaplamaları
  const { toplam, odenen, kalan, kalemler } = useMemo(() => {
    if (!masa) return { toplam: 0, odenen: 0, kalan: 0, kalemler: [] as GrupluKalem[] };
    const kalemMap = new Map<number, GrupluKalem>();
    for (const s of masa.siparislar) {
      for (const k of s.kalemler) {
        const m = kalemMap.get(k.urunId);
        const f = Number(k.birimFiyat);
        if (m) m.adet += k.adet;
        else kalemMap.set(k.urunId, { urunId: k.urunId, ad: k.urun.ad, adet: k.adet, birim: f, toplam: 0 });
      }
    }
    const kl = Array.from(kalemMap.values()).map((k) => ({ ...k, toplam: k.birim * k.adet }));
    const t = kl.reduce((a, k) => a + k.toplam, 0);
    const o = masa.odemeler.reduce((a, od) => a + Number(od.tutar), 0);
    return { toplam: t, odenen: o, kalan: Math.max(0, t - o), kalemler: kl };
  }, [masa]);

  // Seçili ürünlerin toplamı
  const seciliToplam = useMemo(() => {
    if (seciliUrunler.size === 0) return kalan;
    return kalemler.filter((k) => seciliUrunler.has(k.urunId)).reduce((t, k) => t + k.toplam, 0);
  }, [seciliUrunler, kalemler, kalan]);

  // Seçim değişince tutar güncelle
  useEffect(() => {
    setOdemeTutar(seciliToplam.toFixed(0));
  }, [seciliToplam]);

  // Ürün seç/kaldır toggle
  const urunToggle = (urunId: number) => {
    setSeciliUrunler((prev) => {
      const yeni = new Set(prev);
      if (yeni.has(urunId)) yeni.delete(urunId);
      else yeni.add(urunId);
      return yeni;
    });
  };

  // Ödeme gönder
  const odemeGonder = async (tip: "NAKIT" | "KART" | "IKRAM") => {
    if (odemeYukleniyor) return;
    const tutar = tip === "IKRAM" ? 0 : parseFloat(odemeTutar);
    if (tip !== "IKRAM" && (isNaN(tutar) || tutar <= 0)) { setBildirim("Geçerli tutar girin"); return; }

    setOdemeYukleniyor(true);
    try {
      const res = await fetch("/api/odeme", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, tip, tutar }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.tamamen) {
          setBildirim("Masa kapatıldı ✓");
          setTimeout(() => router.push("/kasa"), 800);
        } else {
          await yukle();
          // Yeni kalan hesapla
          const yeniKalan = kalan - tutar;
          setBildirim(`${tip === "IKRAM" ? "İkram" : tutar + "₺ " + tip.toLowerCase()} alındı · Kalan: ${Math.max(0, yeniKalan).toFixed(0)}₺`);
        }
      } else { setBildirim(data.hata || "Ödeme yapılamadı"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); }
  };

  // Ürün ikram et
  const urunIkram = async (urunId: number) => {
    const kalem = kalemler.find((k) => k.urunId === urunId);
    if (!kalem) return;
    setOdemeYukleniyor(true);
    try {
      const res = await fetch("/api/odeme", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, tip: "IKRAM", tutar: kalem.toplam }),
      });
      if (res.ok) {
        const data = await res.json();
        setBildirim(`${kalem.ad} ikram edildi ✓`);
        if (data.tamamen) { setTimeout(() => router.push("/kasa"), 800); }
        else { await yukle(); }
      }
    } catch { setBildirim("Hata"); }
    finally { setOdemeYukleniyor(false); }
  };

  // Sipariş iptal
  const siparisIptal = async (siparisId: number) => {
    await fetch(`/api/siparisler/${siparisId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ durum: "IPTAL" }),
    });
    await yukle();
  };

  // Fiş yazdır
  const fisCikart = useCallback(() => {
    if (!masa) return;
    import("socket.io-client").then(({ io }) => {
      const socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket"] });
      socket.emit("fis:yazdir", {
        masaNo: masa.no, kalemler: kalemler.map((k) => ({ ad: k.ad, adet: k.adet, birimFiyat: k.birim, toplam: k.toplam })),
        araToplam: toplam, odemeTip: "HESAP", tarih: new Date().toISOString(),
      });
      setTimeout(() => socket.disconnect(), 2000);
    });
    setBildirim("Fiş yazıcıya gönderildi 🖨️");
  }, [masa, kalemler, toplam]);

  // Masa transfer
  const transferYap = async (hedefId: number) => {
    const res = await fetch(`/api/masalar/${masaId}/transfer`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hedefMasaId: hedefId }),
    });
    if (res.ok) { setBildirim("Masa taşındı ✓"); setTimeout(() => router.push("/kasa"), 800); }
    else { const d = await res.json(); setBildirim(d.hata || "Taşıma başarısız"); }
    setTransferAcik(false);
  };

  // Bildirim temizle
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 3000); return () => clearTimeout(t); } }, [bildirim]);

  if (yukleniyor || !masa) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;
  }

  const secimAktif = seciliUrunler.size > 0;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* Bildirim */}
      {bildirim && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">
          {bildirim}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/kasa")} className="rounded-xl bg-white/5 p-2.5 text-gray-400 hover:text-white">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div>
            <h2 className="text-xl font-black text-white">Masa {masa.no}</h2>
            <p className="text-[10px] text-gray-500">{masa.siparislar.length} sipariş</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { fetch("/api/masalar").then(r => r.json()).then(setMasalar); setTransferAcik(true); }}
            className="rounded-xl bg-white/5 px-3 py-2 text-xs text-gray-400 hover:text-white transition-colors">Taşı</button>
          <button onClick={fisCikart} className="rounded-xl bg-white/5 px-3 py-2 text-xs text-gray-400 hover:text-white transition-colors">🖨️ Fiş</button>
        </div>
      </div>

      {/* Siparişler */}
      {masa.siparislar.map((s) => (
        <div key={s.id} className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-500">#{s.id} · {s.kullanici.ad}</span>
            <button onClick={() => siparisIptal(s.id)} className="text-xs text-red-400/60 hover:text-red-400 transition-colors">İptal</button>
          </div>
          {s.kalemler.map((k) => (
            <div key={k.id} className="flex items-center justify-between py-1">
              <span className="text-sm text-gray-300">{k.adet}x {k.urun.ad} {k.not && <span className="text-amber-400/60 text-xs">({k.not})</span>}</span>
              <span className="text-sm text-gray-500">{(Number(k.birimFiyat) * k.adet).toFixed(0)}₺</span>
            </div>
          ))}
        </div>
      ))}

      {/* Hesap — seçilebilir ürünler */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-1">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-gray-500 uppercase">Hesap {secimAktif && "· Seçili ürünler"}</h3>
          {secimAktif && (
            <button onClick={() => setSeciliUrunler(new Set())} className="text-[10px] text-gray-500 hover:text-white">Seçimi temizle</button>
          )}
        </div>

        {kalemler.map((k) => {
          const secili = seciliUrunler.has(k.urunId);
          return (
            <div key={k.urunId}
              onClick={() => urunToggle(k.urunId)}
              className={`flex items-center justify-between py-2 px-3 -mx-3 rounded-xl cursor-pointer transition-all ${
                secili ? "bg-amber-500/15 border border-amber-500/30" : "hover:bg-white/[0.03] border border-transparent"
              }`}
            >
              <div className="flex items-center gap-2">
                {/* Seçim göstergesi */}
                <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center transition-all ${
                  secili ? "border-amber-400 bg-amber-400" : "border-gray-600"
                }`}>
                  {secili && <svg className="h-2.5 w-2.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                </div>
                <span className={`text-sm ${secili ? "text-amber-400 font-medium" : "text-gray-300"}`}>{k.adet}x {k.ad}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={(e) => { e.stopPropagation(); urunIkram(k.urunId); }}
                  className="text-[10px] text-amber-400/50 hover:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 rounded-lg px-2 py-1 transition-all"
                >
                  🎁 İkram
                </button>
                <span className={`text-sm font-medium ${secili ? "text-amber-400" : "text-white"}`}>{k.toplam.toFixed(0)}₺</span>
              </div>
            </div>
          );
        })}

        <div className="border-t border-white/5 pt-3 mt-2 space-y-1">
          <div className="flex justify-between text-sm"><span className="text-gray-500">Toplam</span><span className="text-white font-bold">{toplam.toFixed(0)}₺</span></div>
          {odenen > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">Ödenen</span><span className="text-emerald-400">-{odenen.toFixed(0)}₺</span></div>}
          {secimAktif && <div className="flex justify-between text-sm"><span className="text-amber-400/70">Seçili</span><span className="text-amber-400 font-bold">{seciliToplam.toFixed(0)}₺</span></div>}
          <div className="flex justify-between text-lg"><span className="text-white font-black">KALAN</span><span className="text-amber-400 font-black">{kalan.toFixed(0)}₺</span></div>
        </div>
      </div>

      {/* Ödeme alanı */}
      {kalan > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={odemeTutar}
              onChange={(e) => setOdemeTutar(e.target.value)}
              className="flex-1 rounded-xl bg-white/5 px-4 py-3 text-center text-2xl font-black text-white outline-none focus:ring-2 focus:ring-amber-500/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="text-xl font-bold text-gray-500">₺</span>
          </div>

          {secimAktif && (
            <p className="text-center text-xs text-amber-400/70">Alman usulü: {seciliUrunler.size} ürün seçili</p>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => odemeGonder("NAKIT")} disabled={odemeYukleniyor}
              className="rounded-xl bg-emerald-500/15 py-3.5 text-sm font-bold text-emerald-400 hover:bg-emerald-500/25 active:scale-95 transition-all disabled:opacity-50">
              💵 Nakit
            </button>
            <button onClick={() => odemeGonder("KART")} disabled={odemeYukleniyor}
              className="rounded-xl bg-blue-500/15 py-3.5 text-sm font-bold text-blue-400 hover:bg-blue-500/25 active:scale-95 transition-all disabled:opacity-50">
              💳 Kart
            </button>
            <button onClick={() => odemeGonder("IKRAM")} disabled={odemeYukleniyor}
              className="rounded-xl bg-amber-500/15 py-3.5 text-sm font-bold text-amber-400 hover:bg-amber-500/25 active:scale-95 transition-all disabled:opacity-50">
              🎁 İkram
            </button>
          </div>
        </div>
      )}

      {/* Ödeme geçmişi */}
      {masa.odemeler.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Ödemeler</h3>
          {masa.odemeler.map((o) => (
            <div key={o.id} className="flex justify-between text-sm py-1">
              <span className="text-gray-400">{o.tip}</span>
              <span className="text-emerald-400 font-medium">{Number(o.tutar).toFixed(0)}₺</span>
            </div>
          ))}
        </div>
      )}

      {/* Transfer Modal */}
      {transferAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setTransferAcik(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-sm font-bold text-white">Masa {masa.no} → Taşı</h3>
            <div className="grid grid-cols-4 gap-2">
              {masalar.filter((m) => m.id !== masaId).map((m) => (
                <button key={m.id} onClick={() => transferYap(m.id)}
                  className={`rounded-xl p-3 text-center transition-all active:scale-95 ${
                    m.durum === "DOLU" ? "bg-amber-500/10 border border-amber-500/30 text-amber-400" : "bg-white/5 border border-white/5 text-gray-400"
                  }`}>
                  <span className="text-lg font-black">{m.no}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setTransferAcik(false)} className="mt-4 w-full rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
          </div>
        </div>
      )}
    </div>
  );
}
