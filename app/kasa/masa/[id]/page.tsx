"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Numpad from "../../components/numpad";

interface Kalem { id: number; adet: number; birimFiyat: string; not: string | null; urunId: number; urun: { id: number; ad: string }; }
interface Siparis { id: number; durum: string; kalemler: Kalem[]; kullanici: { ad: string }; }
interface Odeme { id: number; tip: string; tutar: string; detay: string | null; createdAt: string; }
interface MasaDetay { id: number; no: number; durum: string; siparislar: Siparis[]; odemeler: Odeme[]; iptalSiparislar?: Siparis[]; }
interface GrupluKalem { urunId: number; ad: string; toplamAdet: number; birim: number; toplam: number; key: string; notlar: string[]; }

export default function KasaMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [masa, setMasa] = useState<MasaDetay | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [odemeYukleniyor, setOdemeYukleniyor] = useState(false);
  const [bildirim, setBildirim] = useState("");
  const [numpadDeger, setNumpadDeger] = useState("");

  // Aksiyon menüsü
  const [aksiyonUrunId, setAksiyonUrunId] = useState<string | null>(null);

  // Taşıma modal (tekli + toplu)
  const [tasimaAcik, setTasimaAcik] = useState(false);
  const [tasimaUrunId, setTasimaUrunId] = useState<number | null>(null);
  const [tasimaAdet, setTasimaAdet] = useState(0);
  const [topluTasima, setTopluTasima] = useState(false);
  const [masalar, setMasalar] = useState<{ id: number; no: number; durum: string }[]>([]);

  // Fiyat değiştirme modal
  const [fiyatAcik, setFiyatAcik] = useState(false);
  const [fiyatDeger, setFiyatDeger] = useState("");

  // Düzleme modal
  const [duzleAcik, setDuzleAcik] = useState(false);
  const [duzleDeger, setDuzleDeger] = useState("");

  // Sipariş ekleme
  const [siparisAcik, setSiparisAcik] = useState(false);
  const [kategoriler, setKategoriler] = useState<{ id: number; ad: string }[]>([]);
  const [menuUrunler, setMenuUrunler] = useState<{ id: number; ad: string; fiyat: number; kategoriId: number }[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [sepet, setSepet] = useState<{ urunId: number; ad: string; fiyat: number; adet: number }[]>([]);
  const [gonderiyor, setGonderiyor] = useState(false);

  // Seçili ürünler: key (urunId:fiyat) → seçili adet
  const [seciliUrunler, setSeciliUrunler] = useState<Map<string, number>>(new Map());

  // Transfer (tüm masa)
  const [transferAcik, setTransferAcik] = useState(false);
  const ilkYukleme = useRef(true);

  // Long press için
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);

  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        setMasa(data);
        setSeciliUrunler(new Map());
        setAksiyonUrunId(null);
        // Boş masa → direkt sipariş ekleme aç (sadece ilk yüklemede)
        if (data.durum === "BOS" && ilkYukleme.current) {
          ilkYukleme.current = false;
          setSiparisAcik(true);
          // Menü verisi yükle
          const [kat, urun] = await Promise.all([
            fetch("/api/kategoriler").then(r => r.json()),
            fetch("/api/urunler").then(r => r.json()),
          ]);
          setKategoriler(kat);
          setMenuUrunler(urun);
          if (kat.length > 0) setSeciliKat(kat[0].id);
        }
      } else { router.push("/kasa"); }
    } catch { router.push("/kasa"); }
    finally { setYukleniyor(false); }
  }, [masaId, router]);

  useEffect(() => { yukle(); }, [yukle]);

  // Ödenmiş ürün adetlerini hesapla (detay JSON parse)
  const odenmisMap = useMemo(() => {
    const map = new Map<number, number>(); // urunId → ödenmiş adet
    if (!masa) return map;
    for (const o of masa.odemeler) {
      if (!o.detay) continue;
      try {
        const parsed = JSON.parse(o.detay);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item.urunId && item.adet) {
              map.set(item.urunId, (map.get(item.urunId) || 0) + item.adet);
            }
          }
        }
      } catch {
        // Eski format string — parse edilemez, atla
      }
    }
    return map;
  }, [masa]);

  // Hesap hesaplamaları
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
    const kl = Array.from(kalemMap.values()).map((k) => ({ ...k, toplam: k.birim * k.toplamAdet }));
    const t = kl.reduce((a, k) => a + k.toplam, 0);
    const o = masa.odemeler.reduce((a, od) => a + Number(od.tutar), 0);
    return { toplam: t, odenen: o, kalan: Math.max(0, t - o), kalemler: kl };
  }, [masa]);

  // Seçili toplamı hesapla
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

  // Ürüne tıkla — adet artır (her tık +1, ödenmemiş adete kadar)
  const urunTikla = (key: string, urunId: number) => {
    // Aksiyon menüsü açıksa kapat
    if (aksiyonUrunId !== null) { setAksiyonUrunId(null); return; }

    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;

    const odenmis = odenmisMap.get(urunId) || 0;
    const secilebilenMax = kalem.toplamAdet - odenmis;
    if (secilebilenMax <= 0) return;

    setSeciliUrunler(prev => {
      const yeni = new Map(prev);
      const mevcut = yeni.get(key) || 0;
      if (mevcut >= secilebilenMax) {
        yeni.delete(key);
      } else {
        yeni.set(key, mevcut + 1);
      }
      return yeni;
    });
  };

  // Uzun basma — aksiyon menüsü aç
  const urunLongPress = (key: string) => {
    setAksiyonUrunId(aksiyonUrunId === key ? null : key);
  };

  const startLongPress = (key: string) => {
    longPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      urunLongPress(key);
    }, 500);
  };

  const endLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  // Ödeme gönder
  const odemeGonder = async (tip: "NAKIT" | "KART") => {
    if (odemeYukleniyor) return;
    const tutar = odenecekTutar;
    if (isNaN(tutar) || tutar <= 0) { setBildirim("Geçerli tutar girin"); return; }

    // Seçili kalemleri gönder (parça hesap takibi için) — key'den urunId çıkar
    const odemeKalemler = secimAktif
      ? Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet }))
      : undefined;

    setOdemeYukleniyor(true);
    try {
      const res = await fetch("/api/odeme", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, tip, tutar, kalemler: odemeKalemler }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.tamamen) {
          setBildirim("Masa kapatıldı ✓");
          setTimeout(() => router.push("/kasa"), 800);
        } else {
          setNumpadDeger("");
          await yukle();
          const tipAd = tip === "NAKIT" ? "nakit" : "kart";
          const duzleme = data.duzlemeTutar || 0;
          setBildirim(duzleme > 0 ? `${tutar}₺ ${tipAd} + ${duzleme.toFixed(0)}₺ düzleme ✓` : `${tutar}₺ ${tipAd} alındı ✓`);
        }
      } else { setBildirim(data.hata || "Ödeme yapılamadı"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); }
  };



  // Ödenmemiş adet hesapla (taşı/sil/ikram limiti)
  const islemYapilabilirAdet = (key: string): number => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return 0;
    const odenmis = odenmisMap.get(kalem.urunId) || 0;
    return Math.max(0, kalem.toplamAdet - odenmis);
  };

  // Ürün sil
  const urunSil = async (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const maxAdet = islemYapilabilirAdet(key);
    if (maxAdet <= 0) { setBildirim("Ödenen ürün silinemez"); return; }
    const adet = Math.min(seciliUrunler.get(key) || maxAdet, maxAdet);
    setOdemeYukleniyor(true);
    try {
      const res = await fetch(`/api/masalar/${masaId}/kalem`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ islem: "sil", urunId: kalem.urunId, adet }),
      });
      const data = await res.json();
      if (res.ok) {
        setBildirim(data.mesaj);
        if (data.masaDurum === "BOS") setTimeout(() => router.push("/kasa"), 800);
        else await yukle();
      } else { setBildirim(data.hata || "Silinemedi"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); setAksiyonUrunId(null); }
  };

  // Ürün ikram
  const urunIkram = async (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const maxAdet = islemYapilabilirAdet(key);
    if (maxAdet <= 0) { setBildirim("Ödenen ürün ikram edilemez"); return; }
    const adet = Math.min(seciliUrunler.get(key) || maxAdet, maxAdet);
    setOdemeYukleniyor(true);
    try {
      const res = await fetch(`/api/masalar/${masaId}/kalem`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ islem: "ikram", urunId: kalem.urunId, adet }),
      });
      const data = await res.json();
      if (res.ok) {
        setBildirim(data.mesaj);
        if (data.masaDurum === "BOS") setTimeout(() => router.push("/kasa"), 800);
        else await yukle();
      } else { setBildirim(data.hata || "İkram yapılamadı"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); setAksiyonUrunId(null); }
  };

  // Ürün taşıma başlat (tekli — aksiyon menüsünden)
  const urunTasiBaslat = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    const maxAdet = islemYapilabilirAdet(key);
    if (maxAdet <= 0) { setBildirim("Ödenen ürün taşınamaz"); return; }
    setTasimaUrunId(kalem.urunId);
    setTasimaAdet(Math.min(seciliUrunler.get(key) || maxAdet, maxAdet));
    setTopluTasima(false);
    setAksiyonUrunId(null);
    fetch("/api/masalar").then(r => r.json()).then(setMasalar);
    setTasimaAcik(true);
  };

  // Toplu taşıma başlat (seçili ürünleri taşı)
  const topluTasiBaslat = () => {
    setTopluTasima(true);
    setTasimaUrunId(null);
    fetch("/api/masalar").then(r => r.json()).then(setMasalar);
    setTasimaAcik(true);
  };

  // Taşıma yap (tekli veya toplu)
  const tasimaYap = async (hedefMasaId: number) => {
    setOdemeYukleniyor(true);
    try {
      let res: Response;
      if (topluTasima) {
        // Toplu: seçili ürünleri taşı
        const tasiKalemler = Array.from(seciliUrunler.entries()).map(([key, adet]) => ({ urunId: parseInt(key.split(":")[0]), adet }));
        res = await fetch(`/api/masalar/${masaId}/kalem`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ islem: "toplu_tasi", kalemler: tasiKalemler, hedefMasaId }),
        });
      } else {
        // Tekli
        res = await fetch(`/api/masalar/${masaId}/kalem`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ islem: "tasi", urunId: tasimaUrunId, adet: tasimaAdet, hedefMasaId }),
        });
      }
      const data = await res.json();
      if (res.ok) {
        setBildirim(data.mesaj);
        if (data.masaDurum === "BOS") setTimeout(() => router.push("/kasa"), 800);
        else await yukle();
      } else { setBildirim(data.hata || "Taşıma yapılamadı"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); setTasimaAcik(false); setTasimaUrunId(null); setTopluTasima(false); }
  };

  // Fiyat değiştir başlat — ekstra tutar ekle/çıkar modu
  const [fiyatEksi, setFiyatEksi] = useState(false);
  const [fiyatKey, setFiyatKey] = useState<string | null>(null);
  const fiyatDegistirBaslat = (key: string) => {
    const kalem = kalemler.find(k => k.key === key);
    if (!kalem) return;
    setFiyatKey(key);
    setFiyatDeger("");
    setFiyatEksi(false);
    setFiyatAcik(true);
    setAksiyonUrunId(null);
  };

  // Fiyat değiştir uygula
  const fiyatDegistirUygula = async () => {
    const kalem = kalemler.find(k => k.key === fiyatKey);
    if (!kalem) return;
    const ekstra = parseFloat(fiyatDeger) || 0;
    if (ekstra <= 0) { setBildirim("Geçerli tutar girin"); return; }
    const yeniFiyat = fiyatEksi ? Math.max(0, kalem.birim - ekstra) : kalem.birim + ekstra;
    setOdemeYukleniyor(true);
    try {
      const res = await fetch(`/api/masalar/${masaId}/kalem`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ islem: "fiyat", urunId: kalem.urunId, adet: kalem.toplamAdet, yeniFiyat }),
      });
      const data = await res.json();
      if (res.ok) { setBildirim(data.mesaj); await yukle(); }
      else { setBildirim(data.hata || "Fiyat güncellenemedi"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); setFiyatAcik(false); setFiyatKey(null); }
  };

  // Fiş yazdır
  const fisCikart = useCallback(() => {
    if (!masa) return;
    import("socket.io-client").then(({ io }) => {
      const socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket"] });
      socket.emit("fis:yazdir", {
        masaNo: masa.no, kalemler: kalemler.map((k) => ({ ad: k.ad, adet: k.toplamAdet, birimFiyat: k.birim, toplam: k.toplam })),
        araToplam: toplam, odemeTip: "HESAP", tarih: new Date().toISOString(),
      });
      setTimeout(() => socket.disconnect(), 2000);
    });
    setBildirim("Fiş yazıcıya gönderildi 🖨️");
  }, [masa, kalemler, toplam]);

  // Masa transfer (tüm masa)
  const transferYap = async (hedefId: number) => {
    const res = await fetch(`/api/masalar/${masaId}/transfer`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hedefMasaId: hedefId }),
    });
    if (res.ok) { setBildirim("Masa taşındı ✓"); setTimeout(() => router.push("/kasa"), 800); }
    else { const d = await res.json(); setBildirim(d.hata || "Taşıma başarısız"); }
    setTransferAcik(false);
  };

  // Düzleme uygula
  const duzleUygula = async () => {
    const yeni = parseFloat(duzleDeger) || 0;
    if (yeni < 0 || yeni >= kalan) { setBildirim("Geçersiz tutar"); return; }
    const fark = kalan - yeni;
    setOdemeYukleniyor(true);
    try {
      const res = await fetch("/api/odeme", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, tip: "DUZLEME", tutar: fark }),
      });
      const data = await res.json();
      if (res.ok) {
        setDuzleAcik(false);
        if (data.tamamen) {
          setBildirim("Masa kapatıldı ✓");
          setTimeout(() => router.push("/kasa"), 800);
        } else {
          setBildirim(`${kalan.toFixed(0)}₺ → ${yeni.toFixed(0)}₺ düzlendi ✓`);
          setNumpadDeger("");
          await yukle();
        }
      } else { setBildirim(data.hata || "Düzleme yapılamadı"); }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setOdemeYukleniyor(false); }
  };

  // Sipariş ekleme — menü aç
  const menuAc = async () => {
    if (kategoriler.length === 0) {
      const [kat, urun] = await Promise.all([
        fetch("/api/kategoriler").then(r => r.json()),
        fetch("/api/urunler").then(r => r.json()),
      ]);
      setKategoriler(kat);
      setMenuUrunler(urun);
      if (kat.length > 0) setSeciliKat(kat[0].id);
    }
    setSepet([]);
    setSiparisAcik(true);
  };

  const sepeteEkle = (urun: { id: number; ad: string; fiyat: number }) => {
    setSepet(prev => {
      const mevcut = prev.find(s => s.urunId === urun.id);
      if (mevcut) return prev.map(s => s.urunId === urun.id ? { ...s, adet: s.adet + 1 } : s);
      return [...prev, { urunId: urun.id, ad: urun.ad, fiyat: Number(urun.fiyat), adet: 1 }];
    });
  };

  const sepetAdetDegistir = (urunId: number, delta: number) => {
    setSepet(prev => prev.map(s => s.urunId === urunId ? { ...s, adet: s.adet + delta } : s).filter(s => s.adet > 0));
  };

  const siparisGonder = async () => {
    if (sepet.length === 0 || gonderiyor) return;
    setGonderiyor(true);
    try {
      const res = await fetch("/api/siparisler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, kalemler: sepet.map(s => ({ urunId: s.urunId, adet: s.adet })) }),
      });
      if (res.ok) {
        setSiparisAcik(false);
        setSepet([]);
        setBildirim(`Sipariş gönderildi ✓ (${sepet.reduce((t, s) => t + s.adet, 0)} ürün)`);
        await yukle();
      } else {
        const d = await res.json();
        setBildirim(d.hata || "Sipariş gönderilemedi");
      }
    } catch { setBildirim("Bağlantı hatası"); }
    finally { setGonderiyor(false); }
  };

  const sepetToplam = sepet.reduce((t, s) => t + s.fiyat * s.adet, 0);
  const sepetAdet = sepet.reduce((t, s) => t + s.adet, 0);

  // Bildirim temizle
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 3000); return () => clearTimeout(t); } }, [bildirim]);

  if (yukleniyor || !masa) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 pb-4">
      {/* Bildirim */}
      {bildirim && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">
          {bildirim}
        </div>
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
          <button onClick={menuAc}
            className="rounded-xl bg-emerald-500/20 px-4 py-2.5 text-sm font-bold text-emerald-400 hover:bg-emerald-500/30 active:scale-95 transition-all">➕ Sipariş</button>
          {secimAktif ? (
            <button onClick={topluTasiBaslat}
              className="rounded-xl bg-blue-500/20 px-4 py-2.5 text-sm font-bold text-blue-400 hover:bg-blue-500/30 active:scale-95 transition-all">
              📦 Taşı ({Array.from(seciliUrunler.values()).reduce((a, b) => a + b, 0)})
            </button>
          ) : (
            <button onClick={() => { fetch("/api/masalar").then(r => r.json()).then(setMasalar); setTransferAcik(true); }}
              className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white active:scale-95 transition-all">🔄 Taşı</button>
          )}
          <button onClick={fisCikart}
            className="rounded-xl bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white active:scale-95 transition-all">🖨️</button>
        </div>
      </div>

      {/* Ürün Listesi — Tıkla-Seç */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-3 space-y-1">
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Sipariş Detayı {secimAktif && `· ${Array.from(seciliUrunler.values()).reduce((a, b) => a + b, 0)} ürün seçili`}
          </h3>
          {secimAktif && (
            <button onClick={() => setSeciliUrunler(new Map())} className="text-xs text-gray-500 hover:text-white transition-colors">Temizle</button>
          )}
        </div>

        {kalemler.map((k) => {
          const secili = seciliUrunler.get(k.key) || 0;
          const aksiyonAcik = aksiyonUrunId === k.key;
          const odenmisAdet = odenmisMap.get(k.urunId) || 0;
          const tamamenOdendi = odenmisAdet >= k.toplamAdet;
          const kalanAdet = k.toplamAdet - odenmisAdet;

          return (
            <div key={k.key} className="relative">
              {/* Ana satır */}
              <div
                onClick={() => { if (longPressTriggered.current) return; if (!tamamenOdendi) urunTikla(k.key, k.urunId); }}
                onContextMenu={(e) => { e.preventDefault(); if (!tamamenOdendi) urunLongPress(k.key); }}
                onTouchStart={() => { if (!tamamenOdendi) startLongPress(k.key); }}
                onTouchEnd={endLongPress}
                onTouchCancel={endLongPress}
                onMouseDown={() => { if (!tamamenOdendi) startLongPress(k.key); }}
                onMouseUp={endLongPress}
                onMouseLeave={endLongPress}
                className={`flex items-center justify-between py-3 px-4 rounded-xl transition-all select-none ${
                  tamamenOdendi
                    ? "bg-emerald-500/10 border-2 border-emerald-500/20 opacity-60 cursor-default"
                    : secili > 0
                      ? "bg-amber-500/15 border-2 border-amber-500/40 cursor-pointer"
                      : "hover:bg-white/[0.04] border-2 border-transparent cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Adet badge */}
                  <div className={`flex items-center justify-center min-w-[2.5rem] h-10 rounded-xl text-lg font-black transition-all ${
                    tamamenOdendi ? "bg-emerald-500/30 text-emerald-400"
                      : secili > 0 ? "bg-amber-500 text-black"
                      : "bg-white/5 text-gray-400"
                  }`}>
                    {tamamenOdendi ? "✓" : secili > 0 ? secili : k.toplamAdet}
                  </div>
                  <div>
                    <span className={`text-base font-medium ${
                      tamamenOdendi ? "text-emerald-400/70 line-through" : secili > 0 ? "text-amber-400" : "text-gray-200"
                    }`}>{k.ad}</span>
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
                      {k.notlar.length > 0 && (
                        <p className="text-xs text-amber-400/80 mt-0.5">📝 {k.notlar.join(", ")}</p>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`text-lg font-black ${
                  tamamenOdendi ? "text-emerald-400/50" : secili > 0 ? "text-amber-400" : "text-white"
                }`}>
                  {tamamenOdendi ? k.toplam.toFixed(0) : secili > 0 ? (k.birim * secili).toFixed(0) : (k.birim * kalanAdet).toFixed(0)}₺
                </span>
              </div>

              {/* Aksiyon menüsü (sağ tık / uzun bas) — sadece ödenmemiş ürünler */}
              {aksiyonAcik && !tamamenOdendi && (() => {
                const islemMax = kalanAdet;
                return (
                  <div className="mt-1 px-2 pb-1 space-y-1 animate-in slide-in-from-top-2">
                    {odenmisAdet > 0 && (
                      <p className="text-xs text-center text-amber-400/70">{odenmisAdet} ödenmiş — {islemMax} adet işlem yapılabilir</p>
                    )}
                    <div className="grid grid-cols-4 gap-2">
                      <button onClick={() => urunIkram(k.key)} disabled={islemMax <= 0}
                        className="rounded-xl bg-amber-500/15 py-3 text-sm font-bold text-amber-400 hover:bg-amber-500/25 active:scale-95 transition-all disabled:opacity-30">
                        🎁 İkram
                      </button>
                      <button onClick={() => urunSil(k.key)} disabled={islemMax <= 0}
                        className="rounded-xl bg-red-500/15 py-3 text-sm font-bold text-red-400 hover:bg-red-500/25 active:scale-95 transition-all disabled:opacity-30">
                        🗑 Sil
                      </button>
                      <button onClick={() => urunTasiBaslat(k.key)} disabled={islemMax <= 0}
                        className="rounded-xl bg-blue-500/15 py-3 text-sm font-bold text-blue-400 hover:bg-blue-500/25 active:scale-95 transition-all disabled:opacity-30">
                        📦 Taşı
                      </button>
                      <button onClick={() => fiyatDegistirBaslat(k.key)}
                        className="rounded-xl bg-purple-500/15 py-3 text-sm font-bold text-purple-400 hover:bg-purple-500/25 active:scale-95 transition-all">
                        💰 Fiyat
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Hesap özeti */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-2">
        <div className="flex justify-between text-sm"><span className="text-gray-500">Toplam</span><span className="text-white font-bold text-lg">{toplam.toFixed(0)}₺</span></div>
        {odenen > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">Ödenen</span><span className="text-emerald-400 font-medium">-{odenen.toFixed(0)}₺</span></div>}
        {secimAktif && <div className="flex justify-between text-sm"><span className="text-amber-400/70">Seçili ({Array.from(seciliUrunler.values()).reduce((a, b) => a + b, 0)} ürün)</span><span className="text-amber-400 font-bold text-lg">{seciliToplam.toFixed(0)}₺</span></div>}
        <div className="flex justify-between items-center pt-1 border-t border-white/5">
          <span className="text-white font-black text-xl">KALAN</span>
          <span className="text-amber-400 font-black text-2xl">{kalan.toFixed(0)}₺</span>
        </div>
      </div>

      {/* Numpad + Ödeme */}
      {kalan > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 space-y-3">
          <Numpad
            deger={numpadDeger}
            onChange={setNumpadDeger}
            placeholder={odenecekTutar.toFixed(0)}
            altBilgi={numpadDeger ? "Manuel tutar" : secimAktif ? "Seçili ürünler toplamı" : "Kalan hesap"}
          />
          {/* TAM butonu */}
          <button onClick={() => setNumpadDeger(kalan.toFixed(0))}
            className="w-full h-12 rounded-xl text-sm font-bold bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 active:scale-90 transition-all">
            TAM ({kalan.toFixed(0)}₺)
          </button>

          {/* Ödeme butonları */}
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => odemeGonder("NAKIT")} disabled={odemeYukleniyor}
              className="rounded-xl bg-emerald-500/20 py-4 text-base font-black text-emerald-400 hover:bg-emerald-500/30 active:scale-95 transition-all disabled:opacity-50">
              💵 NAKİT
            </button>
            <button onClick={() => odemeGonder("KART")} disabled={odemeYukleniyor}
              className="rounded-xl bg-blue-500/20 py-4 text-base font-black text-blue-400 hover:bg-blue-500/30 active:scale-95 transition-all disabled:opacity-50">
              💳 KART
            </button>
            <button onClick={() => { setDuzleDeger(""); setDuzleAcik(true); }} disabled={odemeYukleniyor}
              className="rounded-xl bg-purple-500/20 py-4 text-base font-black text-purple-400 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-50">
              ✂️ DÜZLE
            </button>
          </div>
        </div>
      )}

      {/* Ödeme geçmişi */}
      {masa.odemeler.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Ödemeler</h3>
          {masa.odemeler.map((o) => {
            const tipRenk: Record<string, string> = { NAKIT: "text-emerald-400 bg-emerald-500/10", KART: "text-blue-400 bg-blue-500/10", IKRAM: "text-amber-400 bg-amber-500/10", DUZLEME: "text-purple-400 bg-purple-500/10" };
            const tipLabel: Record<string, string> = { NAKIT: "💵 Nakit", KART: "💳 Kart", IKRAM: "🎁 İkram", DUZLEME: "✂️ Düzle" };
            const saat = o.createdAt ? new Date(o.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
            return (
              <div key={o.id} className="py-2 border-b border-white/5 last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold rounded-lg px-2 py-1 ${tipRenk[o.tip] || "text-gray-400"}`}>{tipLabel[o.tip] || o.tip}</span>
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
              {s.kalemler.map((k, i) => (
                <p key={i} className="text-xs text-red-400/50 line-through ml-2">{k.adet}x {k.urun.ad}</p>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Düzleme Modal */}
      {duzleAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setDuzleAcik(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-black text-white text-center">✂️ Hesap Düzle</h3>
            <p className="text-center text-sm text-gray-400">
              Kalan: <span className="text-amber-400 font-bold text-lg">{kalan.toFixed(0)}₺</span>
            </p>
            <p className="text-center text-xs text-gray-500">Hesabı kaç TL yapmak istiyorsunuz?</p>

            <Numpad deger={duzleDeger} onChange={setDuzleDeger} placeholder="0" altBilgi="Yeni hesap tutarı" />

            {(() => {
              const yeni = parseFloat(duzleDeger) || 0;
              if (yeni > 0 && yeni < kalan) {
                const fark = kalan - yeni;
                return (
                  <div className="rounded-xl bg-purple-500/10 p-3 text-center">
                    <p className="text-sm text-purple-400 font-medium">
                      {kalan.toFixed(0)}₺ → {yeni.toFixed(0)}₺
                    </p>
                    <p className="text-lg font-black text-purple-400">{fark.toFixed(0)}₺ düzlenecek</p>
                  </div>
                );
              }
              return null;
            })()}

            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setDuzleAcik(false)}
                className="rounded-xl bg-white/5 py-4 text-base font-bold text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
                İptal
              </button>
              <button
                onClick={duzleUygula}
                disabled={odemeYukleniyor || duzleDeger === "" || (parseFloat(duzleDeger) || 0) < 0 || (parseFloat(duzleDeger) || 0) >= kalan}
                className="rounded-xl bg-purple-500/20 py-4 text-base font-black text-purple-400 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-30">
                ✂️ Düzle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ürün Taşıma Modal (tekli + toplu) */}
      {tasimaAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setTasimaAcik(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#1a1a2e] p-5 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-1 text-base font-black text-white">📦 {topluTasima ? "Seçili Ürünleri Taşı" : "Ürün Taşı"}</h3>
            <div className="mb-4 text-sm text-gray-400">
              {topluTasima ? (
                <div className="space-y-1">
                  {Array.from(seciliUrunler.entries()).map(([key, adet]) => {
                    const k = kalemler.find(k => k.key === key);
                    return k ? <p key={key}>{adet}x {k.ad}</p> : null;
                  })}
                </div>
              ) : (
                <p>{tasimaAdet}x {kalemler.find(k => k.urunId === tasimaUrunId)?.ad}</p>
              )}
              <p className="mt-2 text-gray-500">→ Hangi masaya?</p>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {masalar.filter(m => m.id !== masaId).map((m) => (
                <button key={m.id} onClick={() => tasimaYap(m.id)}
                  className={`rounded-xl p-4 text-center transition-all active:scale-95 ${
                    m.durum === "DOLU" ? "bg-amber-500/10 border-2 border-amber-500/30 text-amber-400" : "bg-white/5 border-2 border-white/5 text-gray-400"
                  }`}>
                  <span className="text-xl font-black">{m.no}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setTasimaAcik(false)} className="mt-4 w-full rounded-xl bg-white/5 py-3 text-sm font-medium text-gray-400 active:scale-95 transition-all">İptal</button>
          </div>
        </div>
      )}

      {/* Fiyat Değiştirme Modal — Ekstra Tutar Ekle/Çıkar */}
      {fiyatAcik && fiyatKey && (() => {
        const fiyatKalem = kalemler.find(k => k.key === fiyatKey);
        const ekstra = parseFloat(fiyatDeger) || 0;
        const yeniFiyat = fiyatKalem ? (fiyatEksi ? Math.max(0, fiyatKalem.birim - ekstra) : fiyatKalem.birim + ekstra) : 0;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setFiyatAcik(false)}>
            <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-black text-white text-center">💰 Fiyat Güncelle</h3>
              <p className="text-center text-sm text-gray-400">
                {fiyatKalem?.ad} · <span className="text-white font-bold">{fiyatKalem?.birim.toFixed(0)}₺</span>
              </p>

              {/* Ekle / Çıkar toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setFiyatEksi(false)}
                  className={`rounded-xl py-3 text-base font-black transition-all active:scale-95 ${
                    !fiyatEksi ? "bg-emerald-500/25 text-emerald-400 border-2 border-emerald-500/40" : "bg-white/5 text-gray-400 border-2 border-transparent"
                  }`}>
                  ➕ Ekle
                </button>
                <button onClick={() => setFiyatEksi(true)}
                  className={`rounded-xl py-3 text-base font-black transition-all active:scale-95 ${
                    fiyatEksi ? "bg-red-500/25 text-red-400 border-2 border-red-500/40" : "bg-white/5 text-gray-400 border-2 border-transparent"
                  }`}>
                  ➖ Çıkar
                </button>
              </div>

              <Numpad
                deger={fiyatDeger}
                onChange={setFiyatDeger}
                placeholder="0"
                altBilgi={ekstra > 0 ? `${fiyatEksi ? "-" : "+"}${ekstra.toFixed(0)}₺ ekstra` : "Ekstra tutarı girin"}
              />

              {ekstra > 0 && fiyatKalem && (
                <div className="rounded-xl bg-white/[0.04] p-3 text-center">
                  <p className="text-sm text-gray-400">
                    {fiyatKalem.birim.toFixed(0)}₺ {fiyatEksi ? "−" : "+"} {ekstra.toFixed(0)}₺ = <span className="text-white font-black text-lg">{yeniFiyat.toFixed(0)}₺</span>
                  </p>
                  {fiyatKalem.toplamAdet > 1 && (
                    <p className="text-xs text-gray-500 mt-1">
                      {fiyatKalem.toplamAdet} adet × {yeniFiyat.toFixed(0)}₺ = {(yeniFiyat * fiyatKalem.toplamAdet).toFixed(0)}₺
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setFiyatAcik(false)}
                  className="rounded-xl bg-white/5 py-3.5 text-base font-bold text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
                  İptal
                </button>
                <button onClick={fiyatDegistirUygula} disabled={odemeYukleniyor || ekstra <= 0}
                  className="rounded-xl bg-purple-500/20 py-3.5 text-base font-black text-purple-400 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-30">
                  💰 Uygula
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Sipariş Ekleme Modal */}
      {siparisAcik && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#0f0f1a]">
          {/* Modal Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/5">
            <div className="flex items-center gap-3">
              <button onClick={() => { setSiparisAcik(false); if (masa?.durum === "BOS") router.push("/kasa"); }} className="rounded-xl bg-white/5 p-2.5 text-gray-400 hover:text-white active:scale-95 transition-all">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <h3 className="text-lg font-black text-white">Masa {masa.no} · Sipariş Ekle</h3>
            </div>
            {sepetAdet > 0 && (
              <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-black text-black">{sepetAdet} ürün</span>
            )}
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
              {menuUrunler.filter(u => !seciliKat || u.kategoriId === seciliKat).map(u => {
                const sepetteki = sepet.find(s => s.urunId === u.id);
                return (
                  <button key={u.id} onClick={() => sepeteEkle(u)}
                    className={`relative flex flex-col items-start rounded-2xl p-3 text-left transition-all active:scale-95 ${
                      sepetteki ? "bg-amber-500/15 border-2 border-amber-500/40" : "bg-white/[0.04] border-2 border-transparent hover:bg-white/[0.07]"
                    }`}>
                    <span className="text-sm font-medium text-white leading-tight">{u.ad}</span>
                    <span className="mt-1 text-xs text-amber-400 font-bold">{Number(u.fiyat).toFixed(0)}₺</span>
                    {sepetteki && (
                      <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-black">
                        {sepetteki.adet}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Alt Panel — Sepet */}
          {sepet.length > 0 && (
            <div className="border-t border-white/5 p-4 space-y-3">
              <div className="max-h-32 overflow-y-auto space-y-2">
                {sepet.map(s => (
                  <div key={s.urunId} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm text-white">{s.ad}</span>
                      <span className="text-xs text-gray-500 ml-2">{s.fiyat}₺</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => sepetAdetDegistir(s.urunId, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold active:scale-90">−</button>
                      <span className="w-7 text-center text-sm font-bold text-white">{s.adet}</span>
                      <button onClick={() => sepetAdetDegistir(s.urunId, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-white text-lg font-bold active:scale-90">+</button>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={siparisGonder} disabled={gonderiyor}
                className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-4 text-base font-black text-black transition-all active:scale-[0.98] disabled:opacity-50">
                {gonderiyor ? "Gönderiliyor..." : `Sipariş Gönder · ${sepetAdet} ürün · ${sepetToplam.toFixed(0)}₺`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Masa Transfer Modal (tüm masa) */}
      {transferAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setTransferAcik(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#1a1a2e] p-5 max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-base font-black text-white">🔄 Tüm Masayı Taşı</h3>
            <div className="grid grid-cols-4 gap-2">
              {masalar.filter(m => m.id !== masaId).map((m) => (
                <button key={m.id} onClick={() => transferYap(m.id)}
                  className={`rounded-xl p-4 text-center transition-all active:scale-95 ${
                    m.durum === "DOLU" ? "bg-amber-500/10 border-2 border-amber-500/30 text-amber-400" : "bg-white/5 border-2 border-white/5 text-gray-400"
                  }`}>
                  <span className="text-xl font-black">{m.no}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setTransferAcik(false)} className="mt-4 w-full rounded-xl bg-white/5 py-3 text-sm font-medium text-gray-400 active:scale-95 transition-all">İptal</button>
          </div>
        </div>
      )}
    </div>
  );
}
