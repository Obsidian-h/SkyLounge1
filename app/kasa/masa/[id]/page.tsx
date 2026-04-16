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
  const [tasimaAcik, setTasimaAcik] = useState(false);
  const [tasimaUrunId, setTasimaUrunId] = useState<number | null>(null);
  const [tasimaAdet, setTasimaAdet] = useState(0);
  const [tasimaFiyat, setTasimaFiyat] = useState<number | null>(null);
  const [topluTasima, setTopluTasima] = useState(false);
  const [masalar, setMasalar] = useState<{ id: number; no: number; durum: string }[]>([]);
  const [fiyatAcik, setFiyatAcik] = useState(false);
  const [fiyatKey, setFiyatKey] = useState<string | null>(null);
  const [duzleAcik, setDuzleAcik] = useState(false);
  const [siparisAcik, setSiparisAcik] = useState(false);
  const [transferAcik, setTransferAcik] = useState(false);
  const [bolmeAktif, setBolmeAktif] = useState<number | null>(null); // kac kisiye bolunuyor

  // Seçili ürünler
  const [seciliUrunler, setSeciliUrunler] = useState<Map<string, number>>(new Map());
  const ilkYukleme = useRef(true);

  // --- Veri yükleme ---
  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        setMasa(data);
        setSeciliUrunler(new Map());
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
  const islemMax = (key: string): number => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return 0;
    return Math.max(0, kalem.toplamAdet - (odenmisMap.get(kalem.urunId) || 0));
  };

  const urunTikla = (key: string, urunId: number) => {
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

  // --- API işlemleri ---
  const apiIslem = async (url: string, body: Record<string, unknown>, basariBildirim?: string) => {
    setIslemYukleniyor(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (res.ok) {
        setBildirim(basariBildirim || data.mesaj || "Tamam");
        if (data.masaDurum === "BOS" || data.tamamen) setTimeout(() => router.push("/kasa"), 800);
        else { setNumpadDeger(""); setBolmeAktif(null); await yukle(); }
        return data;
      } else { setBildirim(data.hata || "Hata"); return null; }
    } catch { setBildirim("Baglanti hatasi"); return null; }
    finally { setIslemYukleniyor(false); }
  };

  const odemeGonder = async (tip: "NAKIT" | "KART") => {
    if (islemYukleniyor) return;
    const tutar = odenecekTutar;
    if (isNaN(tutar) || tutar <= 0) { setBildirim("Tutar girin"); return; }
    const kalemlerP = secimAktif ? Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet, birimFiyat: parseFloat(key.split(":")[1]) })) : undefined;
    const data = await apiIslem("/api/odeme", { masaId, tip, tutar, kalemler: kalemlerP });
    if (data && !data.tamamen) {
      const d = data.duzlemeTutar || 0;
      setBildirim(d > 0 ? `${tutar} ${tip.toLowerCase()} + ${d.toFixed(0)} duzleme` : `${tutar} ${tip.toLowerCase()} alindi`);
    }
  };

  const urunSil = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemMax(key);
    if (max <= 0) { setBildirim("Odenen urun silinemez"); return; }
    const secili = seciliUrunler.get(key);
    if (!secili) { setBildirim("Once urune tiklayarak adet secin"); return; }
    apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "sil", urunId: kalem.urunId, adet: Math.min(secili, max), birimFiyat: kalem.birim });
  };

  const urunIkram = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemMax(key);
    if (max <= 0) { setBildirim("Odenen urun ikram edilemez"); return; }
    const secili = seciliUrunler.get(key);
    if (!secili) { setBildirim("Once urune tiklayarak adet secin"); return; }
    apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "ikram", urunId: kalem.urunId, adet: Math.min(secili, max), birimFiyat: kalem.birim });
  };

  const urunTasiBaslat = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const max = islemMax(key);
    if (max <= 0) { setBildirim("Odenen urun tasinamaz"); return; }
    const secili = seciliUrunler.get(key);
    if (!secili) { setBildirim("Once urune tiklayarak adet secin"); return; }
    setTasimaUrunId(kalem.urunId);
    setTasimaAdet(Math.min(secili, max));
    setTasimaFiyat(kalem.birim);
    setTopluTasima(false);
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
      await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "toplu_tasi", kalemler: Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet, birimFiyat: parseFloat(key.split(":")[1]) })), hedefMasaId });
    } else {
      await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "tasi", urunId: tasimaUrunId, adet: tasimaAdet, birimFiyat: tasimaFiyat, hedefMasaId });
    }
    setTasimaAcik(false);
    setTopluTasima(false);
  };

  const fiyatUygula = async (yeniFiyat: number) => {
    const kalem = kalemler.find(k => k.key === fiyatKey);
    if (!kalem) return;
    const secili = seciliUrunler.get(kalem.key) || kalem.toplamAdet;
    await apiIslem(`/api/masalar/${masaId}/kalem`, { islem: "fiyat", urunId: kalem.urunId, adet: secili, yeniFiyat, birimFiyat: kalem.birim });
    setFiyatAcik(false); setFiyatKey(null);
  };

  const duzleUygula = async (fark: number) => {
    const data = await apiIslem("/api/odeme", { masaId, tip: "DUZLEME", tutar: fark });
    if (data) { setDuzleAcik(false); if (!data.tamamen) setBildirim(`${kalan.toFixed(0)} → ${(kalan - fark).toFixed(0)} duzlendi`); }
  };

  const fisCikart = useCallback(() => {
    if (!masa) return;
    import("socket.io-client").then(({ io }) => {
      const socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket"] });
      socket.emit("fis:yazdir", { masaNo: masa.no, kalemler: kalemler.map(k => ({ ad: k.ad, adet: k.toplamAdet, birimFiyat: k.birim, toplam: k.toplam })), araToplam: toplam, odemeTip: "HESAP", tarih: new Date().toISOString() });
      setTimeout(() => socket.disconnect(), 2000);
    });
    setBildirim("Fis gonderildi");
  }, [masa, kalemler, toplam]);

  const transferYap = async (hedefId: number) => {
    await apiIslem(`/api/masalar/${masaId}/transfer`, { hedefMasaId: hedefId }, "Masa tasindi");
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
          <button onClick={() => setSiparisAcik(true)} className="rounded-xl bg-emerald-500/20 px-4 py-2.5 text-sm font-bold text-emerald-400 active:scale-95 transition-all">Siparis Ekle</button>
          {secimAktif ? (
            <button onClick={topluTasiBaslat} className="rounded-xl bg-blue-500/20 px-4 py-2.5 text-sm font-bold text-blue-400 active:scale-95 transition-all">Tasi ({seciliAdet})</button>
          ) : (
            <button onClick={() => { fetch("/api/masalar").then(r => r.json()).then(setMasalar); setTransferAcik(true); }} className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 active:scale-95 transition-all">Tasi</button>
          )}
          <button onClick={fisCikart} className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 active:scale-95 transition-all">Fis</button>
        </div>
      </div>

      {/* Urun Listesi */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-3 space-y-2">
        <div className="flex items-center justify-between mb-1 px-1">
          <h3 className="text-xs font-bold text-gray-500 uppercase">Siparis Detayi</h3>
          {secimAktif && <button onClick={() => setSeciliUrunler(new Map())} className="text-xs text-gray-500 hover:text-white">Temizle</button>}
        </div>

        {kalemler.map((k) => {
          const secili = seciliUrunler.get(k.key) || 0;
          const odenmisAdet = odenmisMap.get(k.urunId) || 0;
          const tamamenOdendi = odenmisAdet >= k.toplamAdet;
          const kalanAdet = k.toplamAdet - odenmisAdet;
          const aksiyonYapilabilir = kalanAdet > 0;

          return (
            <div key={k.key} className={`rounded-xl border-2 p-3 transition-all ${
              tamamenOdendi ? "bg-emerald-500/10 border-emerald-500/20 opacity-60"
                : secili > 0 ? "bg-amber-500/10 border-amber-500/30"
                : "bg-white/[0.02] border-transparent"
            }`}>
              {/* Urun bilgi + secim */}
              <div
                onClick={() => !tamamenOdendi && urunTikla(k.key, k.urunId)}
                className={`flex items-center justify-between ${tamamenOdendi ? "cursor-default" : "cursor-pointer"}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-xl text-lg font-black ${
                    tamamenOdendi ? "bg-emerald-500/30 text-emerald-400"
                      : secili > 0 ? "bg-amber-500 text-black"
                      : "bg-white/5 text-gray-400"
                  }`}>
                    {tamamenOdendi ? "OK" : secili > 0 ? secili : k.toplamAdet}
                  </div>
                  <div>
                    <span className={`text-base font-medium ${
                      tamamenOdendi ? "text-emerald-400/70 line-through" : secili > 0 ? "text-amber-400" : "text-gray-200"
                    }`}>{k.ad}</span>
                    <div className="text-xs text-gray-500">
                      {tamamenOdendi ? (
                        <span className="text-emerald-500/70">{k.toplamAdet} adet - Odendi</span>
                      ) : (
                        <>
                          {k.toplamAdet} adet - {k.birim.toFixed(0)} TL
                          {odenmisAdet > 0 && <span className="text-emerald-400/70"> - {odenmisAdet} odendi</span>}
                          {secili > 0 && <span className="text-amber-400/70"> - {secili} secili</span>}
                        </>
                      )}
                    </div>
                    {k.notlar.length > 0 && <p className="text-xs text-amber-400/80 mt-0.5">Not: {k.notlar.join(", ")}</p>}
                  </div>
                </div>
                <span className={`text-lg font-black ${
                  tamamenOdendi ? "text-emerald-400/50" : secili > 0 ? "text-amber-400" : "text-white"
                }`}>
                  {tamamenOdendi ? k.toplam.toFixed(0) : secili > 0 ? (k.birim * secili).toFixed(0) : (k.birim * kalanAdet).toFixed(0)} TL
                </span>
              </div>

              {/* Aksiyon butonlari — her zaman gorunur */}
              {!tamamenOdendi && (
                <div className="flex gap-2 mt-2 pt-2 border-t border-white/5">
                  <button onClick={() => urunIkram(k.key)} disabled={!aksiyonYapilabilir}
                    className="flex-1 rounded-lg bg-amber-500/10 py-2 text-xs font-bold text-amber-400 active:scale-95 transition-all disabled:opacity-20">
                    Ikram
                  </button>
                  <button onClick={() => urunSil(k.key)} disabled={!aksiyonYapilabilir}
                    className="flex-1 rounded-lg bg-red-500/10 py-2 text-xs font-bold text-red-400 active:scale-95 transition-all disabled:opacity-20">
                    Sil
                  </button>
                  <button onClick={() => urunTasiBaslat(k.key)} disabled={!aksiyonYapilabilir}
                    className="flex-1 rounded-lg bg-blue-500/10 py-2 text-xs font-bold text-blue-400 active:scale-95 transition-all disabled:opacity-20">
                    Tasi
                  </button>
                  <button onClick={() => { setFiyatKey(k.key); setFiyatAcik(true); }}
                    className="flex-1 rounded-lg bg-purple-500/10 py-2 text-xs font-bold text-purple-400 active:scale-95 transition-all">
                    Fiyat
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Hesap ozeti */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-2">
        <div className="flex justify-between text-sm"><span className="text-gray-500">Toplam</span><span className="text-white font-bold text-lg">{toplam.toFixed(0)} TL</span></div>
        {odenen > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">Odenen</span><span className="text-emerald-400 font-medium">-{odenen.toFixed(0)} TL</span></div>}
        {secimAktif && <div className="flex justify-between text-sm"><span className="text-amber-400/70">Secili ({seciliAdet} urun)</span><span className="text-amber-400 font-bold text-lg">{seciliToplam.toFixed(0)} TL</span></div>}
        <div className="flex justify-between items-center pt-1 border-t border-white/5">
          <span className="text-white font-black text-xl">KALAN</span>
          <span className="text-amber-400 font-black text-2xl">{kalan.toFixed(0)} TL</span>
        </div>
      </div>

      {/* Numpad + Odeme */}
      {kalan > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-3">
          <Numpad deger={numpadDeger} onChange={setNumpadDeger} placeholder={odenecekTutar.toFixed(0)} suffix="TL" altBilgi={numpadDeger ? "Manuel tutar" : secimAktif ? "Secili urunler toplami" : bolmeAktif ? `${bolmeAktif} kisiye bolundu` : "Kalan hesap"} />

          <div className="flex gap-2">
            <button onClick={() => setNumpadDeger(kalan.toFixed(0))} className="flex-1 h-12 rounded-xl text-sm font-bold bg-amber-500/15 text-amber-400 active:scale-95 transition-all">TAM ({kalan.toFixed(0)} TL)</button>

            {/* Hesap Bolme */}
            <div className="flex gap-1">
              {[2, 3, 4].map(n => {
                const aktif = bolmeAktif === n;
                return (
                  <button key={n} onClick={() => {
                    if (aktif) { setBolmeAktif(null); setNumpadDeger(""); }
                    else {
                      setBolmeAktif(n);
                      const kisiBasiTutar = Math.ceil(kalan / n);
                      setNumpadDeger(kisiBasiTutar.toFixed(0));
                    }
                  }}
                    className={`w-12 h-12 rounded-xl text-xs font-black active:scale-95 transition-all flex flex-col items-center justify-center leading-tight ${
                      aktif ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"
                    }`}>
                    <span className="text-[10px]">1/{n}</span>
                    {aktif && <span className="text-[9px] font-bold">{Math.ceil(kalan / n)} TL</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bolme aktifse kisi basi bilgi */}
          {bolmeAktif && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-amber-400/70">{bolmeAktif} kisiye bolundu</span>
                <span className="text-sm font-black text-amber-400">{Math.ceil(kalan / bolmeAktif)} TL / kisi</span>
              </div>
              <p className="text-[10px] text-gray-500 mt-1">Tane tane odemek icin NAKIT veya KART ile alin. Her odeme sonrasi kalan guncellenir.</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => odemeGonder("NAKIT")} disabled={islemYukleniyor} className="rounded-xl bg-emerald-500/20 py-4 text-base font-black text-emerald-400 active:scale-95 transition-all disabled:opacity-50">NAKIT</button>
            <button onClick={() => odemeGonder("KART")} disabled={islemYukleniyor} className="rounded-xl bg-blue-500/20 py-4 text-base font-black text-blue-400 active:scale-95 transition-all disabled:opacity-50">KART</button>
            <button onClick={() => setDuzleAcik(true)} disabled={islemYukleniyor} className="rounded-xl bg-purple-500/20 py-4 text-base font-black text-purple-400 active:scale-95 transition-all disabled:opacity-50">DUZLE</button>
          </div>
        </div>
      )}

      {/* Odeme gecmisi */}
      {masa.odemeler.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Odemeler</h3>
          {masa.odemeler.map((o) => {
            const renk: Record<string, string> = { NAKIT: "text-emerald-400 bg-emerald-500/10", KART: "text-blue-400 bg-blue-500/10", IKRAM: "text-amber-400 bg-amber-500/10", DUZLEME: "text-purple-400 bg-purple-500/10" };
            const saat = o.createdAt ? new Date(o.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
            return (
              <div key={o.id} className="py-2 border-b border-white/5 last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold rounded-lg px-2 py-1 ${renk[o.tip] || "text-gray-400"}`}>{o.tip}</span>
                    {saat && <span className="text-[10px] text-gray-600">{saat}</span>}
                  </div>
                  <span className="text-emerald-400 font-bold">{Number(o.tutar).toFixed(0)} TL</span>
                </div>
                {o.detay && <p className="text-[10px] text-gray-500 mt-1 ml-1 truncate">{(() => {
                  try {
                    const parsed = JSON.parse(o.detay);
                    if (Array.isArray(parsed)) return parsed.map((k: { adet: number; ad: string }) => `${k.adet}x ${k.ad}`).join(", ");
                  } catch { /* string format */ }
                  return o.detay;
                })()}</p>}
              </div>
            );
          })}
          {masa.odemeler.length > 1 && (
            <div className="flex justify-between pt-2 border-t border-white/10">
              <span className="text-xs font-bold text-gray-400">Toplam Odenen</span>
              <span className="text-emerald-400 font-black">{odenen.toFixed(0)} TL</span>
            </div>
          )}
        </div>
      )}

      {/* Iptal Siparisler */}
      {masa.iptalSiparislar && masa.iptalSiparislar.length > 0 && (
        <div className="rounded-2xl bg-red-500/5 border border-red-500/10 p-4">
          <h3 className="text-xs font-bold text-red-400/70 uppercase mb-2">Iptal Edilenler</h3>
          {masa.iptalSiparislar.map((s) => (
            <div key={s.id} className="py-1.5 border-b border-red-500/5 last:border-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] bg-red-500/15 text-red-400 rounded px-1.5 py-0.5 font-bold">IPTAL</span>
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
        const seciliAdetFiyat = seciliUrunler.get(kalem?.key || "") || kalem?.toplamAdet || 0;
        return kalem ? <FiyatModal kalem={kalem} seciliAdet={seciliAdetFiyat} yukleniyor={islemYukleniyor} onUygula={fiyatUygula} onKapat={() => { setFiyatAcik(false); setFiyatKey(null); }} /> : null;
      })()}

      {tasimaAcik && (
        <MasaSecimModal
          baslik={topluTasima ? "Secili Urunleri Tasi" : "Urun Tasi"}
          aciklama={topluTasima ? (
            <div className="space-y-1">
              {Array.from(seciliUrunler.entries()).map(([key, adet]) => { const k = kalemler.find(k => k.key === key); return k ? <p key={key}>{adet}x {k.ad}</p> : null; })}
              <p className="mt-2 text-gray-500">Hangi masaya?</p>
            </div>
          ) : <p>{tasimaAdet}x {kalemler.find(k => k.urunId === tasimaUrunId)?.ad} - Hangi masaya?</p>}
          masalar={masalar} haricMasaId={masaId} onSecim={tasimaYap} onKapat={() => setTasimaAcik(false)}
        />
      )}

      {transferAcik && (
        <MasaSecimModal baslik="Tum Masayi Tasi" masalar={masalar} haricMasaId={masaId} onSecim={transferYap} onKapat={() => setTransferAcik(false)} />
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
