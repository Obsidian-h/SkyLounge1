"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Numpad from "../../components/numpad";
import MasaSecimModal from "./MasaSecimModal";
import DuzleModal from "./DuzleModal";
import FiyatModal from "./FiyatModal";
import SiparisModal from "./SiparisModal";
import type { MasaDetay, GrupluKalem } from "./types";

export default function KasaMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [masa, setMasa] = useState<MasaDetay | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [islemYukleniyor, setIslemYukleniyor] = useState(false);
  const [bildirim, setBildirim] = useState("");
  const [numpadDeger, setNumpadDeger] = useState("");

  // Modal durumları
  const [aksiyonKey, setAksiyonKey] = useState<string | null>(null);
  const [tasimaAcik, setTasimaAcik] = useState(false);
  const [tasimaUrunId, setTasimaUrunId] = useState<number | null>(null);
  const [tasimaAdet, setTasimaAdet] = useState(0);
  const [topluTasima, setTopluTasima] = useState(false);
  const [masalar, setMasalar] = useState<{ id: number; no: number; durum: string }[]>([]);
  const [fiyatAcik, setFiyatAcik] = useState(false);
  const [fiyatKey, setFiyatKey] = useState<string | null>(null);
  const [duzleAcik, setDuzleAcik] = useState(false);
  const [siparisAcik, setSiparisAcik] = useState(false);
  const [transferAcik, setTransferAcik] = useState(false);

  // Seçili ürünler: key (urunId:fiyat) → seçili adet
  const [seciliUrunler, setSeciliUrunler] = useState<Map<string, number>>(new Map());

  const ilkYukleme = useRef(true);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);

  // --- Veri yükleme ---
  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        setMasa(data);
        setSeciliUrunler(new Map());
        setAksiyonKey(null);
        if (data.durum === "BOS" && ilkYukleme.current) {
          ilkYukleme.current = false;
          setSiparisAcik(true);
        }
      } else { router.push("/kasa"); }
    } catch { router.push("/kasa"); }
    finally { setYukleniyor(false); }
  }, [masaId, router]);

  useEffect(() => { yukle(); }, [yukle]);
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 3000); return () => clearTimeout(t); } }, [bildirim]);

  // --- Hesap hesaplamaları ---
  const odenmisMap = useMemo(() => {
    const map = new Map<number, number>();
    if (!masa) return map;
    for (const o of masa.odemeler) {
      if (!o.detay) continue;
      try {
        const parsed = JSON.parse(o.detay);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item.urunId && item.adet) map.set(item.urunId, (map.get(item.urunId) || 0) + item.adet);
          }
        }
      } catch { /* eski format */ }
    }
    return map;
  }, [masa]);

  const { toplam, odenen, kalan, kalemler } = useMemo(() => {
    if (!masa) return { toplam: 0, odenen: 0, kalan: 0, kalemler: [] as GrupluKalem[] };
    const kalemMap = new Map<string, GrupluKalem>();
    for (const s of masa.siparislar) {
      for (const k of s.kalemler) {
        const f = Number(k.birimFiyat);
        const key = `${k.urunId}:${f}`;
        const m = kalemMap.get(key);
        if (m) { m.toplamAdet += k.adet; if (k.not) m.notlar.push(k.not); }
        else kalemMap.set(key, { urunId: k.urunId, ad: k.urun.ad, toplamAdet: k.adet, birim: f, toplam: 0, key, notlar: k.not ? [k.not] : [] });
      }
    }
    const kl = Array.from(kalemMap.values()).map(k => ({ ...k, toplam: k.birim * k.toplamAdet }));
    const t = kl.reduce((a, k) => a + k.toplam, 0);
    const o = masa.odemeler.reduce((a, od) => a + Number(od.tutar), 0);
    return { toplam: t, odenen: o, kalan: Math.max(0, t - o), kalemler: kl };
  }, [masa]);

  const seciliToplam = useMemo(() => {
    let t = 0;
    for (const [key, adet] of seciliUrunler) {
      const kalem = kalemler.find(k => k.key === key);
      if (kalem) t += kalem.birim * adet;
    }
    return t;
  }, [seciliUrunler, kalemler]);

  const secimAktif = seciliUrunler.size > 0;
  const odenecekTutar = numpadDeger ? parseFloat(numpadDeger) : (secimAktif ? seciliToplam : kalan);
  const seciliAdet = Array.from(seciliUrunler.values()).reduce((a, b) => a + b, 0);

  // --- Ürün etkileşimleri ---
  const islemYapilabilirAdet = (key: string): number => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return 0;
    return Math.max(0, kalem.toplamAdet - (odenmisMap.get(kalem.urunId) || 0));
  };

  const urunTikla = (key: string, urunId: number) => {
    if (aksiyonKey !== null) { setAksiyonKey(null); return; }
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = kalem.toplamAdet - (odenmisMap.get(urunId) || 0);
    if (max <= 0) return;
    setSeciliUrunler(prev => {
      const yeni = new Map(prev);
      const mevcut = yeni.get(key) || 0;
      if (mevcut >= max) yeni.delete(key); else yeni.set(key, mevcut + 1);
      return yeni;
    });
  };

  const startLongPress = (key: string) => {
    longPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      setAksiyonKey(aksiyonKey === key ? null : key);
    }, 500);
  };
  const endLongPress = () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } };

  // --- API işlemleri ---
  const apiIslem = async (url: string, body: Record<string, unknown>, basariBildirim?: string) => {
    setIslemYukleniyor(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (res.ok) {
        setBildirim(basariBildirim || data.mesaj || "İşlem başarılı ✓");
        if (data.masaDurum === "BOS" || data.tamamen) { setTimeout(() => router.push("/kasa"), 800); }
        else { setNumpadDeger(""); await yukle(); }
        return data;
      } else { setBildirim(data.hata || "İşlem yapılamadı"); return null; }
    } catch { setBildirim("Bağlantı hatası"); return null; }
    finally { setIslemYukleniyor(false); setAksiyonKey(null); }
  };

  const odemeGonder = async (tip: "NAKIT" | "KART") => {
    if (islemYukleniyor) return;
    const tutar = odenecekTutar;
    if (isNaN(tutar) || tutar <= 0) { setBildirim("Geçerli tutar girin"); return; }
    const kalemlerPayload = secimAktif ? Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet })) : undefined;
    const data = await apiIslem("/api/odeme", { masaId, tip, tutar, kalemler: kalemlerPayload });
    if (data && !data.tamamen) {
      const tipAd = tip === "NAKIT" ? "nakit" : "kart";
      const duzleme = data.duzlemeTutar || 0;
      setBildirim(duzleme > 0 ? `${tutar}₺ ${tipAd} + ${duzleme.toFixed(0)}₺ düzleme ✓` : `${tutar}₺ ${tipAd} alındı ✓`);
    }
  };

  const urunSil = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemYapilabilirAdet(key);
    if (max <= 0) { setBildirim("Ödenen ürün silinemez"); return; }
    apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "sil", urunId: kalem.urunId, adet: Math.min(seciliUrunler.get(key) || max, max) });
  };

  const urunIkram = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemYapilabilirAdet(key);
    if (max <= 0) { setBildirim("Ödenen ürün ikram edilemez"); return; }
    apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "ikram", urunId: kalem.urunId, adet: Math.min(seciliUrunler.get(key) || max, max) });
  };

  const urunTasiBaslat = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemYapilabilirAdet(key);
    if (max <= 0) { setBildirim("Ödenen ürün taşınamaz"); return; }
    setTasimaUrunId(kalem.urunId);
    setTasimaAdet(Math.min(seciliUrunler.get(key) || max, max));
    setTopluTasima(false);
    setAksiyonKey(null);
    fetch("/api/masalar").then(r => r.json()).then(setMasalar);
    setTasimaAcik(true);
  };

  const topluTasiBaslat = () => {
    setTopluTasima(true);
    fetch("/api/masalar").then(r => r.json()).then(setMasalar);
    setTasimaAcik(true);
  };

  const tasimaYap = async (hedefMasaId: number) => {
    if (topluTasima) {
      const kalemlerPayload = Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet }));
      await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "toplu_tasi", kalemler: kalemlerPayload, hedefMasaId });
    } else {
      await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "tasi", urunId: tasimaUrunId, adet: tasimaAdet, hedefMasaId });
    }
    setTasimaAcik(false);
    setTopluTasima(false);
  };

  const fiyatUygula = async (yeniFiyat: number) => {
    const kalem = kalemler.find(k => k.key === fiyatKey);
    if (!kalem) return;
    await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "fiyat", urunId: kalem.urunId, adet: kalem.toplamAdet, yeniFiyat });
    setFiyatAcik(false);
    setFiyatKey(null);
  };

  const duzleUygula = async (fark: number) => {
    const data = await apiIslem("/api/odeme", { masaId, tip: "DUZLEME", tutar: fark });
    if (data) {
      setDuzleAcik(false);
      if (!data.tamamen) setBildirim(`${kalan.toFixed(0)}₺ → ${(kalan - fark).toFixed(0)}₺ düzlendi ✓`);
    }
  };

  const fisCikart = useCallback(() => {
    if (!masa) return;
    import("socket.io-client").then(({ io }) => {
      const socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket"] });
      socket.emit("fis:yazdir", { masaNo: masa.no, kalemler: kalemler.map(k => ({ ad: k.ad, adet: k.toplamAdet, birimFiyat: k.birim, toplam: k.toplam })), araToplam: toplam, odemeTip: "HESAP", tarih: new Date().toISOString() });
      setTimeout(() => socket.disconnect(), 2000);
    });
    setBildirim("Fiş yazıcıya gönderildi 🖨️");
  }, [masa, kalemler, toplam]);

  const transferYap = async (hedefId: number) => {
    await apiIslem(`/api/masalar/${masaId}/transfer`, { hedefMasaId: hedefId }, "Masa taşındı ✓");
    setTransferAcik(false);
  };

  // --- Render ---
  if (yukleniyor || !masa) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 pb-4">
      {/* Bildirim */}
      {bildirim && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/kasa")} className="rounded-xl bg-white/5 p-3 text-gray-400 hover:text-white active:scale-95 transition-all">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h2 className="text-2xl font-black text-white">Masa {masa.no}</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSiparisAcik(true)} className="rounded-xl bg-emerald-500/20 px-4 py-2.5 text-sm font-bold text-emerald-400 hover:bg-emerald-500/30 active:scale-95 transition-all">➕ Sipariş</button>
          {secimAktif ? (
            <button onClick={topluTasiBaslat} className="rounded-xl bg-blue-500/20 px-4 py-2.5 text-sm font-bold text-blue-400 hover:bg-blue-500/30 active:scale-95 transition-all">📦 Taşı ({seciliAdet})</button>
          ) : (
            <button onClick={() => { fetch("/api/masalar").then(r => r.json()).then(setMasalar); setTransferAcik(true); }} className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white active:scale-95 transition-all">🔄 Taşı</button>
          )}
          <button onClick={fisCikart} className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white active:scale-95 transition-all">🖨️</button>
        </div>
      </div>

      {/* Ürün Listesi */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-3 space-y-1">
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Sipariş Detayı {secimAktif && `· ${seciliAdet} ürün seçili`}
          </h3>
          {secimAktif && <button onClick={() => setSeciliUrunler(new Map())} className="text-xs text-gray-500 hover:text-white transition-colors">Temizle</button>}
        </div>

        {kalemler.map((k) => {
          const secili = seciliUrunler.get(k.key) || 0;
          const odenmisAdet = odenmisMap.get(k.urunId) || 0;
          const tamamenOdendi = odenmisAdet >= k.toplamAdet;
          const kalanAdet = k.toplamAdet - odenmisAdet;
          const aksiyonAcik = aksiyonKey === k.key;

          return (
            <div key={k.key}>
              <div
                onClick={() => { if (longPressTriggered.current) return; if (!tamamenOdendi) urunTikla(k.key, k.urunId); }}
                onContextMenu={(e) => { e.preventDefault(); if (!tamamenOdendi) setAksiyonKey(aksiyonKey === k.key ? null : k.key); }}
                onTouchStart={() => { if (!tamamenOdendi) startLongPress(k.key); }}
                onTouchEnd={endLongPress} onTouchCancel={endLongPress}
                onMouseDown={() => { if (!tamamenOdendi) startLongPress(k.key); }}
                onMouseUp={endLongPress} onMouseLeave={endLongPress}
                className={`flex items-center justify-between py-3 px-4 rounded-xl transition-all select-none ${
                  tamamenOdendi ? "bg-emerald-500/10 border-2 border-emerald-500/20 opacity-60 cursor-default"
                    : secili > 0 ? "bg-amber-500/15 border-2 border-amber-500/40 cursor-pointer"
                    : "hover:bg-white/[0.04] border-2 border-transparent cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex items-center justify-center min-w-[2.5rem] h-10 rounded-xl text-lg font-black transition-all ${
                    tamamenOdendi ? "bg-emerald-500/30 text-emerald-400" : secili > 0 ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400"
                  }`}>
                    {tamamenOdendi ? "✓" : secili > 0 ? secili : k.toplamAdet}
                  </div>
                  <div>
                    <span className={`text-base font-medium ${tamamenOdendi ? "text-emerald-400/70 line-through" : secili > 0 ? "text-amber-400" : "text-gray-200"}`}>{k.ad}</span>
                    <div className="text-xs text-gray-500">
                      {tamamenOdendi ? (
                        <span className="text-emerald-500/70">{k.toplamAdet} adet · Ödendi ✓</span>
                      ) : (
                        <>
                          {k.toplamAdet} adet · {k.birim.toFixed(0)}₺/adet
                          {odenmisAdet > 0 && <span className="text-emerald-400/70"> · {odenmisAdet} ödendi</span>}
                          {secili > 0 && <span className="text-amber-400/70"> · {secili} seçili</span>}
                        </>
                      )}
                      {k.notlar.length > 0 && <p className="text-xs text-amber-400/80 mt-0.5">📝 {k.notlar.join(", ")}</p>}
                    </div>
                  </div>
                </div>
                <span className={`text-lg font-black ${tamamenOdendi ? "text-emerald-400/50" : secili > 0 ? "text-amber-400" : "text-white"}`}>
                  {tamamenOdendi ? k.toplam.toFixed(0) : secili > 0 ? (k.birim * secili).toFixed(0) : (k.birim * kalanAdet).toFixed(0)}₺
                </span>
              </div>

              {/* Aksiyon menüsü */}
              {aksiyonAcik && !tamamenOdendi && (
                <div className="mt-1 px-2 pb-1 space-y-1">
                  {odenmisAdet > 0 && <p className="text-xs text-center text-amber-400/70">{odenmisAdet} ödenmiş — {kalanAdet} adet işlem yapılabilir</p>}
                  <div className="grid grid-cols-4 gap-2">
                    <button onClick={() => urunIkram(k.key)} disabled={kalanAdet <= 0} className="rounded-xl bg-amber-500/15 py-3 text-sm font-bold text-amber-400 hover:bg-amber-500/25 active:scale-95 transition-all disabled:opacity-30">🎁 İkram</button>
                    <button onClick={() => urunSil(k.key)} disabled={kalanAdet <= 0} className="rounded-xl bg-red-500/15 py-3 text-sm font-bold text-red-400 hover:bg-red-500/25 active:scale-95 transition-all disabled:opacity-30">🗑 Sil</button>
                    <button onClick={() => urunTasiBaslat(k.key)} disabled={kalanAdet <= 0} className="rounded-xl bg-blue-500/15 py-3 text-sm font-bold text-blue-400 hover:bg-blue-500/25 active:scale-95 transition-all disabled:opacity-30">📦 Taşı</button>
                    <button onClick={() => { setFiyatKey(k.key); setFiyatAcik(true); setAksiyonKey(null); }} className="rounded-xl bg-purple-500/15 py-3 text-sm font-bold text-purple-400 hover:bg-purple-500/25 active:scale-95 transition-all">💰 Fiyat</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Ödeme Alanı */}
      {kalan > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-3">
          {/* Kısa hesap özeti — sadece kısmi ödemede göster */}
          {odenen > 0 && (
            <div className="flex items-center justify-between text-sm pb-2 border-b border-white/5">
              <span className="text-gray-500">Toplam {toplam.toFixed(0)}₺ · Ödenen <span className="text-emerald-400">{odenen.toFixed(0)}₺</span></span>
              <span className="text-amber-400 font-black text-lg">Kalan {kalan.toFixed(0)}₺</span>
            </div>
          )}
          {secimAktif && (
            <div className="flex items-center justify-between text-sm pb-2 border-b border-white/5">
              <span className="text-amber-400/70">Seçili {seciliAdet} ürün</span>
              <span className="text-amber-400 font-bold">{seciliToplam.toFixed(0)}₺</span>
            </div>
          )}

          <Numpad deger={numpadDeger} onChange={setNumpadDeger} placeholder={odenecekTutar.toFixed(0)} altBilgi={numpadDeger ? "Manuel tutar" : secimAktif ? "Seçili ürünler" : `Toplam ${toplam.toFixed(0)}₺`} />

          <div className="grid grid-cols-4 gap-2">
            <button onClick={() => setNumpadDeger(kalan.toFixed(0))} className="rounded-xl h-14 text-sm font-bold bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 active:scale-90 transition-all">TAM</button>
            <button onClick={() => odemeGonder("NAKIT")} disabled={islemYukleniyor} className="rounded-xl h-14 text-base font-black text-emerald-400 bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 transition-all disabled:opacity-50">💵</button>
            <button onClick={() => odemeGonder("KART")} disabled={islemYukleniyor} className="rounded-xl h-14 text-base font-black text-blue-400 bg-blue-500/20 hover:bg-blue-500/30 active:scale-95 transition-all disabled:opacity-50">💳</button>
            <button onClick={() => setDuzleAcik(true)} disabled={islemYukleniyor} className="rounded-xl h-14 text-base font-black text-purple-400 bg-purple-500/20 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-50">✂️</button>
          </div>
        </div>
      )}

      {/* Masa kapalıysa toplam göster */}
      {kalan <= 0 && toplam > 0 && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-center">
          <p className="text-emerald-400 font-black text-lg">Hesap Kapalı ✓</p>
          <p className="text-sm text-gray-400">Toplam: {toplam.toFixed(0)}₺ · Ödenen: {odenen.toFixed(0)}₺</p>
        </div>
      )}

      {/* Ödeme geçmişi */}
      {masa.odemeler.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Ödemeler</h3>
          {masa.odemeler.map((o) => {
            const renk: Record<string, string> = { NAKIT: "text-emerald-400 bg-emerald-500/10", KART: "text-blue-400 bg-blue-500/10", IKRAM: "text-amber-400 bg-amber-500/10", DUZLEME: "text-purple-400 bg-purple-500/10" };
            const label: Record<string, string> = { NAKIT: "💵 Nakit", KART: "💳 Kart", IKRAM: "🎁 İkram", DUZLEME: "✂️ Düzle" };
            const saat = o.createdAt ? new Date(o.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
            return (
              <div key={o.id} className="py-2 border-b border-white/5 last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold rounded-lg px-2 py-1 ${renk[o.tip] || "text-gray-400"}`}>{label[o.tip] || o.tip}</span>
                    {saat && <span className="text-[10px] text-gray-600">{saat}</span>}
                  </div>
                  <span className="text-emerald-400 font-bold">{Number(o.tutar).toFixed(0)}₺</span>
                </div>
                {o.detay && <p className="text-[10px] text-gray-500 mt-1 ml-1 truncate">{o.detay}</p>}
              </div>
            );
          })}
          {masa.odemeler.length > 1 && (
            <div className="flex justify-between pt-2 border-t border-white/10">
              <span className="text-xs font-bold text-gray-400">Toplam Ödenen</span>
              <span className="text-emerald-400 font-black">{odenen.toFixed(0)}₺</span>
            </div>
          )}
        </div>
      )}

      {/* İptal Siparişler */}
      {masa.iptalSiparislar && masa.iptalSiparislar.length > 0 && (
        <div className="rounded-2xl bg-red-500/5 border border-red-500/10 p-4">
          <h3 className="text-xs font-bold text-red-400/70 uppercase mb-2">İptal Edilenler</h3>
          {masa.iptalSiparislar.map((s) => (
            <div key={s.id} className="py-1.5 border-b border-red-500/5 last:border-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] bg-red-500/15 text-red-400 rounded px-1.5 py-0.5 font-bold">İPTAL</span>
                <span className="text-[10px] text-gray-500">{s.kullanici.ad}</span>
              </div>
              {s.kalemler.map((k, i) => <p key={i} className="text-xs text-red-400/50 line-through ml-2">{k.adet}x {k.urun.ad}</p>)}
            </div>
          ))}
        </div>
      )}

      {/* Modaller */}
      {duzleAcik && <DuzleModal kalan={kalan} yukleniyor={islemYukleniyor} onUygula={duzleUygula} onKapat={() => setDuzleAcik(false)} />}

      {fiyatAcik && fiyatKey && (() => {
        const kalem = kalemler.find(k => k.key === fiyatKey);
        return kalem ? <FiyatModal kalem={kalem} yukleniyor={islemYukleniyor} onUygula={fiyatUygula} onKapat={() => { setFiyatAcik(false); setFiyatKey(null); }} /> : null;
      })()}

      {tasimaAcik && (
        <MasaSecimModal
          baslik={topluTasima ? "📦 Seçili Ürünleri Taşı" : "📦 Ürün Taşı"}
          aciklama={topluTasima ? (
            <div className="space-y-1">
              {Array.from(seciliUrunler.entries()).map(([key, adet]) => { const k = kalemler.find(k => k.key === key); return k ? <p key={key}>{adet}x {k.ad}</p> : null; })}
              <p className="mt-2 text-gray-500">→ Hangi masaya?</p>
            </div>
          ) : <p>{tasimaAdet}x {kalemler.find(k => k.urunId === tasimaUrunId)?.ad} → Hangi masaya?</p>}
          masalar={masalar} haricMasaId={masaId} onSecim={tasimaYap} onKapat={() => setTasimaAcik(false)}
        />
      )}

      {transferAcik && (
        <MasaSecimModal baslik="🔄 Tüm Masayı Taşı" masalar={masalar} haricMasaId={masaId} onSecim={transferYap} onKapat={() => setTransferAcik(false)} />
      )}

      {siparisAcik && (
        <SiparisModal masaNo={masa.no} masaId={masaId} masaDurum={masa.durum}
          onGonder={() => { setSiparisAcik(false); yukle(); }}
          onKapat={() => { setSiparisAcik(false); if (masa.durum === "BOS") router.push("/kasa"); }}
          setBildirim={setBildirim}
        />
      )}
    </div>
  );
}
