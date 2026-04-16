"use client";

import { useState, useEffect, useCallback } from "react";

interface UrunSatis { ad: string; kategori: string; adet: number; toplam: number; }
interface KategoriSatis { ad: string; adet: number; toplam: number; }
interface GarsonSatis { ad: string; siparisSayisi: number; toplam: number; }
interface SaatSatis { saat: number; adet: number; toplam: number; }
interface MasaSatis { masaNo: number; adet: number; toplam: number; }
interface OdemeKayitItem { id: number; masaNo: number; tip: string; tutar: number; kasaAd: string; detay: string | null; createdAt: string; }

interface IptalRapor { masaNo: number; urunAd: string; kategoriAd: string; adet: number; birimFiyat: number; toplam: number; islem: string; yapanAd: string; garsonAd: string | null; createdAt: string; }
interface NargileSatis { fiyat: number; adet: number; toplam: number; }
interface GiderItem { id: number; aciklama: string; tutar: number; kategori: string; tip: string; gunTarih: string | null; createdAt: string; }
interface GiderKategori { kategori: string; toplam: number; adet: number; }

interface DetayRapor {
  genelToplam: number; genelAdet: number; odemeSayisi: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number; DUZLEME: number };
  urunBazli: UrunSatis[]; kategoriBazli: KategoriSatis[];
  garsonBazli: GarsonSatis[]; saatBazli: SaatSatis[];
  masaBazli: MasaSatis[]; sonOdemeler: OdemeKayitItem[];
  iptalBazli?: IptalRapor[]; iptalToplam?: number; iptalAdet?: number;
  nargileBazli?: NargileSatis[]; nargileToplamAdet?: number; nargileToplamTutar?: number;
  giderler?: GiderItem[]; toplamGider?: number; giderKategoriBazli?: GiderKategori[];
}

interface GunKayit { id: number; tarih: string; durum: "ACIK" | "KAPALI"; nakit: number | null; kart: number | null; ikram: number | null; duzleme: number | null; toplam: number | null; kasaAd: string | null; acilisTarih: string; kapanisTarih: string | null; notlar: string | null; }
interface GecmisGun { tarih: string; masaSayisi: number; urunSayisi: number; toplam: number; }
interface GecmisMasa { masaNo: number; urunSayisi: number; toplam: number; ilkSaat: string; sonSaat: string; odemeler: { nakit: number; kart: number; ikram: number; duzleme: number }; }
interface IptalItem { urunAd: string; kategoriAd: string; adet: number; birimFiyat: number; toplam: number; islem: string; yapanAd: string; garsonAd: string | null; createdAt: string; }
interface GecmisDetay { satislar: { urunAd: string; kategoriAd: string; adet: number; birimFiyat: number; toplam: number; garsonAd: string; createdAt: string; siparisTarih: string }[]; odemeler: { tip: string; tutar: number; kasaAd: string; detay: string | null; createdAt: string }[]; iptaller?: IptalItem[]; }

type Sekme = "rapor" | "gecmis" | "gunler";

function saatF(iso: string) { return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); }
function tarihF(iso: string) { return new Date(iso).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }); }
function tarihUzunF(s: string) { const [y, m, d] = s.split("-"); return `${d}.${m}.${y}`; }

export default function RaporlarPage() {
  const [sekme, setSekme] = useState<Sekme>("rapor");
  const [basTarih, setBasTarih] = useState(new Date().toISOString().split("T")[0]);
  const [bitTarih, setBitTarih] = useState(new Date().toISOString().split("T")[0]);
  const [detay, setDetay] = useState<DetayRapor | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [urunArama, setUrunArama] = useState("");
  const [acikBolumler, setAcikBolumler] = useState<Set<string>>(new Set());

  // Gider ekleme
  const [giderModal, setGiderModal] = useState(false);
  const [giderAciklama, setGiderAciklama] = useState("");
  const [giderTutar, setGiderTutar] = useState("");
  const [giderKategori, setGiderKategori] = useState("Genel");
  const [giderTip, setGiderTip] = useState("GUNLUK");
  const [giderTarih, setGiderTarih] = useState(new Date().toISOString().split("T")[0]);

  // Gun ac/kapat
  const [aktifGun, setAktifGun] = useState<GunKayit | null>(null);
  const [gunModal, setGunModal] = useState<"ac" | "kapat" | null>(null);
  const [gunTarih, setGunTarih] = useState(new Date().toISOString().split("T")[0]);
  const [gunNot, setGunNot] = useState("");
  const [bildirim, setBildirim] = useState("");

  // Gecmis
  const [gunKayitlari, setGunKayitlari] = useState<GunKayit[]>([]);
  const [gecmisGunler, setGecmisGunler] = useState<GecmisGun[]>([]);
  const [gecmisMasalar, setGecmisMasalar] = useState<GecmisMasa[]>([]);
  const [gecmisDetay, setGecmisDetay] = useState<GecmisDetay | null>(null);
  const [seciliGun, setSeciliGun] = useState<string | null>(null);
  const [seciliMasa, setSeciliMasa] = useState<number | null>(null);

  // Gun sonu detay
  const [gunDetayAcik, setGunDetayAcik] = useState<GunKayit | null>(null);
  const [gunDetayRapor, setGunDetayRapor] = useState<DetayRapor | null>(null);
  const [gunDetayYukleniyor, setGunDetayYukleniyor] = useState(false);

  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 2500); return () => clearTimeout(t); } }, [bildirim]);

  // Aktif gun kontrol
  const gunKontrol = useCallback(async () => {
    const res = await fetch("/api/gun");
    if (res.ok) { const d = await res.json(); setAktifGun(d.aktifGun); }
  }, []);
  useEffect(() => { gunKontrol(); }, [gunKontrol]);

  // Rapor yukle
  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/raporlar/detay?bas=${basTarih}&bit=${bitTarih}`);
      if (res.ok) setDetay(await res.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [basTarih, bitTarih]);

  useEffect(() => { if (sekme === "rapor") yukle(); }, [yukle, sekme]);

  // Gecmis gunleri yukle
  const gecmisYukle = useCallback(async () => {
    setYukleniyor(true);
    setSeciliGun(null); setSeciliMasa(null); setGecmisDetay(null);
    try {
      const res = await fetch(`/api/raporlar/gecmis?mod=gunler&bas=${basTarih}&bit=${bitTarih}`);
      if (res.ok) setGecmisGunler(await res.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [basTarih, bitTarih]);

  useEffect(() => { if (sekme === "gecmis") gecmisYukle(); }, [gecmisYukle, sekme]);

  // Gun kayitlarini yukle
  const gunlerYukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const res = await fetch("/api/gun?liste=1");
      if (res.ok) setGunKayitlari(await res.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, []);

  useEffect(() => { if (sekme === "gunler") gunlerYukle(); }, [gunlerYukle, sekme]);

  // Gecmis masa detay
  const masalariYukle = async (tarih: string) => {
    setSeciliGun(tarih); setSeciliMasa(null); setGecmisDetay(null);
    const res = await fetch(`/api/raporlar/gecmis?mod=masalar&tarih=${tarih}`);
    if (res.ok) setGecmisMasalar(await res.json());
  };

  const masaDetayYukle = async (masaNo: number) => {
    if (!seciliGun) return;
    setSeciliMasa(masaNo);
    const res = await fetch(`/api/raporlar/gecmis?mod=detay&tarih=${seciliGun}&masaNo=${masaNo}`);
    if (res.ok) setGecmisDetay(await res.json());
  };

  // Gun detay yukle
  const gunDetayYukle = async (gun: GunKayit) => {
    setGunDetayAcik(gun);
    setGunDetayYukleniyor(true);
    try {
      const res = await fetch(`/api/raporlar/detay?bas=${gun.tarih}&bit=${gun.tarih}`);
      if (res.ok) setGunDetayRapor(await res.json());
    } catch (e) { console.error(e); }
    finally { setGunDetayYukleniyor(false); }
  };

  // PDF olarak yazdir
  const gunSonuPdfYazdir = (gun: GunKayit, rapor: DetayRapor | null) => {
    const w = window.open("", "_blank");
    if (!w) return;
    const gercek = gun.durum === "KAPALI" ? ((gun.nakit || 0) + (gun.kart || 0)) : (rapor ? rapor.odemeTipleri.NAKIT + rapor.odemeTipleri.KART : 0);
    const urunler = rapor?.urunBazli || [];
    const kategoriler = rapor?.kategoriBazli || [];
    w.document.write(`<!DOCTYPE html><html><head><title>Gun Sonu - ${tarihUzunF(gun.tarih)}</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #1a1a2e; font-size: 13px; }
      .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #1a1a2e; padding-bottom: 15px; }
      .header h1 { font-size: 22px; font-weight: 900; letter-spacing: 2px; }
      .header p { font-size: 14px; color: #666; margin-top: 4px; }
      .header .tarih { font-size: 18px; font-weight: 700; margin-top: 8px; }
      .ozet { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
      .ozet-kart { border: 1px solid #ddd; border-radius: 8px; padding: 12px; text-align: center; }
      .ozet-kart .baslik { font-size: 10px; text-transform: uppercase; color: #888; font-weight: 700; }
      .ozet-kart .deger { font-size: 20px; font-weight: 900; margin-top: 4px; }
      .bolum { margin-bottom: 20px; }
      .bolum h3 { font-size: 12px; text-transform: uppercase; color: #888; font-weight: 700; margin-bottom: 8px; border-bottom: 1px solid #eee; padding-bottom: 4px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { text-align: left; padding: 6px 8px; border-bottom: 2px solid #ddd; font-weight: 700; color: #555; font-size: 10px; text-transform: uppercase; }
      td { padding: 5px 8px; border-bottom: 1px solid #f0f0f0; }
      .text-right { text-align: right; }
      .bold { font-weight: 700; }
      .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #aaa; border-top: 1px solid #eee; padding-top: 10px; }
      @media print { body { padding: 20px; } }
    </style></head><body>
      <div class="header">
        <h1>SKY LOUNGE</h1>
        <p>Gun Sonu Raporu</p>
        <div class="tarih">${tarihUzunF(gun.tarih)}</div>
        ${gun.kasaAd ? `<p>Kasa: ${gun.kasaAd}</p>` : ""}
      </div>
      <div class="ozet">
        <div class="ozet-kart"><div class="baslik">Gercek Gelir</div><div class="deger">${gercek.toFixed(0)} TL</div></div>
        <div class="ozet-kart"><div class="baslik">Nakit</div><div class="deger">${(gun.durum === "KAPALI" ? gun.nakit || 0 : rapor?.odemeTipleri.NAKIT || 0).toFixed(0)} TL</div></div>
        <div class="ozet-kart"><div class="baslik">Kart</div><div class="deger">${(gun.durum === "KAPALI" ? gun.kart || 0 : rapor?.odemeTipleri.KART || 0).toFixed(0)} TL</div></div>
        <div class="ozet-kart"><div class="baslik">Toplam Ciro</div><div class="deger">${(gun.durum === "KAPALI" ? gun.toplam || 0 : rapor?.genelToplam || 0).toFixed(0)} TL</div></div>
      </div>
      ${(gun.ikram || 0) > 0 || (gun.duzleme || 0) > 0 ? `<div class="ozet" style="grid-template-columns: repeat(2, 1fr);">
        ${(gun.ikram || 0) > 0 ? `<div class="ozet-kart"><div class="baslik">Ikram</div><div class="deger">${(gun.ikram || 0).toFixed(0)} TL</div></div>` : ""}
        ${(gun.duzleme || 0) > 0 ? `<div class="ozet-kart"><div class="baslik">Duzleme</div><div class="deger">${(gun.duzleme || 0).toFixed(0)} TL</div></div>` : ""}
      </div>` : ""}
      ${kategoriler.length > 0 ? `<div class="bolum"><h3>Kategoriler</h3><table>
        <tr><th>Kategori</th><th class="text-right">Adet</th><th class="text-right">Toplam</th></tr>
        ${kategoriler.map(k => `<tr><td>${k.ad}</td><td class="text-right">${k.adet}</td><td class="text-right bold">${k.toplam.toFixed(0)} TL</td></tr>`).join("")}
      </table></div>` : ""}
      ${urunler.length > 0 ? `<div class="bolum"><h3>Urun Satislari</h3><table>
        <tr><th>#</th><th>Urun</th><th>Kategori</th><th class="text-right">Adet</th><th class="text-right">Toplam</th></tr>
        ${urunler.map((u, i) => `<tr><td>${i + 1}</td><td>${u.ad}</td><td>${u.kategori}</td><td class="text-right">${u.adet}</td><td class="text-right bold">${u.toplam.toFixed(0)} TL</td></tr>`).join("")}
      </table></div>` : ""}
      ${gun.notlar ? `<div class="bolum"><h3>Notlar</h3><p>${gun.notlar}</p></div>` : ""}
      <div class="footer">Sky Lounge Adisyon Sistemi - ${tarihUzunF(gun.tarih)}</div>
      <script>window.onload = () => { window.print(); }</script>
    </body></html>`);
    w.document.close();
  };

  // Gun ac
  const gunAc = async () => {
    const res = await fetch("/api/gun", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tarih: gunTarih }),
    });
    if (res.ok) { setBildirim("Gun acildi"); setGunModal(null); gunKontrol(); }
    else { const d = await res.json(); setBildirim(d.hata || "Hata"); }
  };

  // Gun kapat
  const gunKapat = async () => {
    const res = await fetch("/api/gun", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tarih: gunTarih, notlar: gunNot || undefined }),
    });
    if (res.ok) {
      const kapatilan = await res.json() as GunKayit;
      setBildirim("Gun sonu alindi");
      setGunModal(null);
      setGunNot("");
      gunKontrol();
      // Detay raporu cekip PDF secenegi sun
      try {
        const detayRes = await fetch(`/api/raporlar/detay?bas=${kapatilan.tarih}&bit=${kapatilan.tarih}`);
        if (detayRes.ok) {
          const detayData = await detayRes.json();
          if (confirm("Gun sonu alindi. PDF olarak kaydetmek ister misiniz?")) {
            gunSonuPdfYazdir(kapatilan, detayData);
          }
        }
      } catch { /* PDF opsiyonel */ }
    }
    else { const d = await res.json(); setBildirim(d.hata || "Hata"); }
  };

  // Gider ekle
  const giderEkle = async () => {
    if (!giderAciklama.trim() || !giderTutar) return;
    const res = await fetch("/api/giderler", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aciklama: giderAciklama, tutar: Number(giderTutar), kategori: giderKategori, tip: giderTip, gunTarih: giderTarih }),
    });
    if (res.ok) {
      setBildirim("Gider eklendi");
      setGiderModal(false); setGiderAciklama(""); setGiderTutar(""); setGiderKategori("Genel"); setGiderTip("GUNLUK");
      yukle();
    } else { const d = await res.json(); setBildirim(d.hata || "Hata"); }
  };

  const giderSil = async (id: number) => {
    if (!confirm("Gider silinecek?")) return;
    await fetch(`/api/giderler/${id}`, { method: "DELETE" });
    setBildirim("Gider silindi");
    yukle();
  };

  const r = detay;
  const gercekGelir = r ? r.odemeTipleri.NAKIT + r.odemeTipleri.KART : 0;
  const maxSaat = r ? Math.max(...r.saatBazli.map(s => s.toplam), 1) : 1;

  // Urun filtreleme
  const filtrelenmisUrunler = r?.urunBazli.filter(u =>
    !urunArama || u.ad.toLowerCase().includes(urunArama.toLowerCase()) || u.kategori.toLowerCase().includes(urunArama.toLowerCase())
  ) || [];

  return (
    <div className="space-y-5">
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      {/* Baslik + Gun durumu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-white">Raporlar</h2>
          {aktifGun && <p className="text-xs text-emerald-400 mt-0.5">Gun acik: {tarihUzunF(aktifGun.tarih)}</p>}
        </div>
        <div className="flex gap-2">
          {!aktifGun ? (
            <button onClick={() => { setGunTarih(new Date().toISOString().split("T")[0]); setGunModal("ac"); }}
              className="rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25 transition-colors">Gun Ac</button>
          ) : (
            <button onClick={() => { setGunTarih(aktifGun.tarih); setGunModal("kapat"); }}
              className="rounded-xl bg-red-500/15 px-4 py-2 text-xs font-bold text-red-400 hover:bg-red-500/25 transition-colors">Gun Sonu</button>
          )}
        </div>
      </div>

      {/* Sekmeler */}
      <div className="flex gap-2">
        {(["rapor", "gecmis", "gunler"] as Sekme[]).map(s => (
          <button key={s} onClick={() => setSekme(s)}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${sekme === s ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400"}`}>
            {s === "rapor" ? "Rapor" : s === "gecmis" ? "Satis Gecmisi" : "Gun Sonlari"}
          </button>
        ))}
      </div>

      {/* Tarih Araligi */}
      {(sekme === "rapor" || sekme === "gecmis") && (
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Baslangic:</span>
            <input type="date" value={basTarih} onChange={e => setBasTarih(e.target.value)}
              className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white border border-white/10 outline-none" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Bitis:</span>
            <input type="date" value={bitTarih} onChange={e => setBitTarih(e.target.value)}
              className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white border border-white/10 outline-none" />
          </div>
          <div className="flex gap-1">
            <button onClick={() => { const t = new Date().toISOString().split("T")[0]; setBasTarih(t); setBitTarih(t); }}
              className="rounded-lg bg-white/5 px-3 py-2 text-xs text-gray-400 hover:text-white">Bugun</button>
            <button onClick={() => { const d = new Date(); const b = d.toISOString().split("T")[0]; d.setDate(d.getDate() - 6); setBasTarih(d.toISOString().split("T")[0]); setBitTarih(b); }}
              className="rounded-lg bg-white/5 px-3 py-2 text-xs text-gray-400 hover:text-white">7 Gun</button>
            <button onClick={() => { const d = new Date(); const b = d.toISOString().split("T")[0]; d.setDate(d.getDate() - 29); setBasTarih(d.toISOString().split("T")[0]); setBitTarih(b); }}
              className="rounded-lg bg-white/5 px-3 py-2 text-xs text-gray-400 hover:text-white">30 Gun</button>
          </div>
        </div>
      )}

      {yukleniyor && <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>}

      {/* ===== RAPOR SEKMESI ===== */}
      {sekme === "rapor" && !yukleniyor && r && (
        <>
          {/* Ana Kartlar */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kart baslik="Gercek Gelir" deger={`${gercekGelir.toFixed(0)} TL`} alt="Nakit + Kart" renk="emerald" buyuk />
            <Kart baslik="Toplam Gider" deger={`${(r.toplamGider || 0).toFixed(0)} TL`} renk="red" />
            <Kart baslik="Net Kar" deger={`${(gercekGelir - (r.toplamGider || 0)).toFixed(0)} TL`} renk={gercekGelir - (r.toplamGider || 0) >= 0 ? "emerald" : "red"} buyuk />
            <Kart baslik="Toplam Ciro" deger={`${r.genelToplam.toFixed(0)} TL`} alt={`${r.genelAdet} urun`} renk="white" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kart baslik="Nakit" deger={`${r.odemeTipleri.NAKIT.toFixed(0)} TL`} renk="emerald" />
            <Kart baslik="Kart" deger={`${r.odemeTipleri.KART.toFixed(0)} TL`} renk="blue" />
            <Kart baslik="Ikram" deger={`${r.odemeTipleri.IKRAM.toFixed(0)} TL`} renk="amber" />
            <Kart baslik="Duzleme" deger={`${r.odemeTipleri.DUZLEME.toFixed(0)} TL`} renk="purple" />
          </div>

          {/* Odeme Dagilimi */}
          {r.genelToplam > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <p className="text-xs text-gray-500 font-bold mb-3">Odeme Dagilimi</p>
              <div className="flex h-5 rounded-full overflow-hidden">
                {r.odemeTipleri.NAKIT > 0 && <div className="bg-emerald-500" style={{ width: `${(r.odemeTipleri.NAKIT / r.genelToplam) * 100}%` }} />}
                {r.odemeTipleri.KART > 0 && <div className="bg-blue-500" style={{ width: `${(r.odemeTipleri.KART / r.genelToplam) * 100}%` }} />}
                {r.odemeTipleri.IKRAM > 0 && <div className="bg-amber-500" style={{ width: `${(r.odemeTipleri.IKRAM / r.genelToplam) * 100}%` }} />}
                {r.odemeTipleri.DUZLEME > 0 && <div className="bg-purple-500" style={{ width: `${(r.odemeTipleri.DUZLEME / r.genelToplam) * 100}%` }} />}
              </div>
              <div className="flex flex-wrap gap-4 mt-2 text-xs">
                <span className="text-emerald-400">Nakit %{((r.odemeTipleri.NAKIT / r.genelToplam) * 100).toFixed(0)}</span>
                <span className="text-blue-400">Kart %{((r.odemeTipleri.KART / r.genelToplam) * 100).toFixed(0)}</span>
                {r.odemeTipleri.IKRAM > 0 && <span className="text-amber-400">Ikram %{((r.odemeTipleri.IKRAM / r.genelToplam) * 100).toFixed(0)}</span>}
                {r.odemeTipleri.DUZLEME > 0 && <span className="text-purple-400">Duzleme %{((r.odemeTipleri.DUZLEME / r.genelToplam) * 100).toFixed(0)}</span>}
              </div>
            </div>
          )}

          {/* Saatlik Grafik */}
          {r.saatBazli.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <p className="text-xs text-gray-500 font-bold mb-4">Saatlik Satis</p>
              <div className="flex items-end gap-1 h-32">
                {Array.from({ length: 24 }, (_, i) => {
                  const s = r.saatBazli.find(x => x.saat === i);
                  const h = s ? (s.toplam / maxSaat) * 100 : 0;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      {s && s.toplam > 0 && <span className="text-[8px] text-gray-500">{s.toplam.toFixed(0)}</span>}
                      <div className="w-full rounded-t bg-amber-500/60" style={{ height: `${Math.max(h, 1)}%` }} />
                      <span className="text-[8px] text-gray-600">{String(i).padStart(2, "0")}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nargile Satislari - her zaman gorunur */}
          <div className="rounded-2xl bg-cyan-500/5 border border-cyan-500/20 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-cyan-400">Nargile Satislari</p>
              <div className="text-right">
                <span className="text-xl font-black text-cyan-400">{(r.nargileToplamTutar || 0).toFixed(0)} TL</span>
                <span className="text-xs text-cyan-400/60 ml-2">{r.nargileToplamAdet || 0} adet</span>
              </div>
            </div>
            {r.nargileBazli && r.nargileBazli.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {r.nargileBazli.map(n => (
                  <div key={n.fiyat} className="rounded-xl bg-cyan-500/10 border border-cyan-500/15 p-3 text-center">
                    <p className="text-lg font-black text-white">{n.fiyat.toFixed(0)} TL</p>
                    <p className="text-xs text-cyan-400 font-bold mt-0.5">{n.adet} adet</p>
                    <p className="text-[10px] text-cyan-400/60 mt-0.5">Toplam: {n.toplam.toFixed(0)} TL</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-cyan-400/40 text-center py-2">Bu donemde nargile satisi yok</p>
            )}
          </div>

          {/* Urun Satislari - Arama + Kategori Filtre */}
          {r.urunBazli.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              <button onClick={() => setAcikBolumler(prev => { const n = new Set(prev); n.has("urunler") ? n.delete("urunler") : n.add("urunler"); return n; })}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                <p className="text-xs text-gray-500 font-bold">Urun Satislari ({r.urunBazli.length} urun)</p>
                <svg className={`h-4 w-4 text-gray-500 transition-transform ${acikBolumler.has("urunler") ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
              {acikBolumler.has("urunler") && (
              <div className="border-t border-white/5">
              <div className="px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <input value={urunArama} onChange={e => setUrunArama(e.target.value)}
                    placeholder="Urun ara..."
                    className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-white placeholder-gray-600 outline-none focus:ring-1 focus:ring-amber-500/50 w-48" />
                </div>
                {/* Kategori filtreleri */}
                <div className="flex gap-1.5 flex-wrap">
                  <button onClick={() => setUrunArama("")}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold transition-colors ${!urunArama ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"}`}>
                    Tumu
                  </button>
                  {r.kategoriBazli.map(k => (
                    <button key={k.ad} onClick={() => setUrunArama(urunArama === k.ad ? "" : k.ad)}
                      className={`rounded-full px-3 py-1 text-[10px] font-bold transition-colors ${urunArama === k.ad ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"}`}>
                      {k.ad} <span className="opacity-60">({k.adet})</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#0f0f1a]">
                    <tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left">#</th>
                      <th className="px-4 py-2 text-left">Urun</th>
                      <th className="px-4 py-2 text-left">Kategori</th>
                      <th className="px-4 py-2 text-right">Adet</th>
                      <th className="px-4 py-2 text-right">Birim</th>
                      <th className="px-4 py-2 text-right">Toplam</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtrelenmisUrunler.map((u, i) => (
                      <tr key={u.ad} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                        <td className="px-4 py-2 text-gray-600">{i + 1}</td>
                        <td className="px-4 py-2 text-white font-medium">{u.ad}</td>
                        <td className="px-4 py-2 text-gray-500 text-xs">{u.kategori}</td>
                        <td className="px-4 py-2 text-right text-gray-300 font-bold">{u.adet}</td>
                        <td className="px-4 py-2 text-right text-gray-500">{(u.toplam / u.adet).toFixed(0)} TL</td>
                        <td className="px-4 py-2 text-right text-amber-400 font-bold">{u.toplam.toFixed(0)} TL</td>
                      </tr>
                    ))}
                    {filtrelenmisUrunler.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-600">Sonuc bulunamadi</td></tr>
                    )}
                  </tbody>
                  {filtrelenmisUrunler.length > 0 && (
                    <tfoot>
                      <tr className="border-t border-white/10 bg-white/[0.02]">
                        <td colSpan={3} className="px-4 py-2 text-xs text-gray-500 font-bold">Toplam</td>
                        <td className="px-4 py-2 text-right text-white font-black">{filtrelenmisUrunler.reduce((t, u) => t + u.adet, 0)}</td>
                        <td className="px-4 py-2"></td>
                        <td className="px-4 py-2 text-right text-amber-400 font-black">{filtrelenmisUrunler.reduce((t, u) => t + u.toplam, 0).toFixed(0)} TL</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              </div>
              )}
            </div>
          )}

          {/* Kategori + Garson */}
          <div className="grid gap-4 lg:grid-cols-2">
            {r.kategoriBazli.length > 0 && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                <p className="text-xs text-gray-500 font-bold mb-3">Kategoriler</p>
                <div className="space-y-2">
                  {r.kategoriBazli.map(k => (
                    <div key={k.ad} className="flex items-center justify-between">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="text-sm text-white truncate">{k.ad}</span>
                        <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: `${r.genelToplam > 0 ? (k.toplam / r.genelToplam) * 100 : 0}%` }} />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 ml-3 shrink-0">
                        <span className="text-xs text-gray-500">{k.adet} adet</span>
                        <span className="text-sm font-bold text-amber-400 w-16 text-right">{k.toplam.toFixed(0)} TL</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {r.garsonBazli.length > 0 && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                <p className="text-xs text-gray-500 font-bold mb-3">Garsonlar</p>
                <div className="space-y-2">
                  {r.garsonBazli.map((g, i) => (
                    <div key={g.ad} className="flex items-center gap-3">
                      <span className="w-6 h-6 flex items-center justify-center rounded bg-white/5 text-xs font-bold text-gray-500">{i + 1}</span>
                      <span className="text-sm text-white flex-1">{g.ad}</span>
                      <span className="text-xs text-gray-500">{g.siparisSayisi} urun</span>
                      <span className="text-sm font-bold text-amber-400 w-16 text-right">{g.toplam.toFixed(0)} TL</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Masa Bazli */}
          {r.masaBazli.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <p className="text-xs text-gray-500 font-bold mb-3">Masa Bazli</p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                {r.masaBazli.map(m => (
                  <div key={m.masaNo} className="rounded-xl bg-white/[0.04] p-3 text-center">
                    <p className="text-xs text-gray-500">M{m.masaNo}</p>
                    <p className="text-sm font-bold text-white">{m.toplam.toFixed(0)} TL</p>
                    <p className="text-[10px] text-gray-600">{m.adet} urun</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Giderler */}
          <div className="rounded-2xl bg-red-500/5 border border-red-500/10 overflow-hidden">
            <div className="flex items-center">
              <button onClick={() => setAcikBolumler(prev => { const n = new Set(prev); n.has("giderler") ? n.delete("giderler") : n.add("giderler"); return n; })}
                className="flex-1 px-4 py-3 flex items-center justify-between hover:bg-red-500/[0.03] transition-colors">
                <p className="text-xs text-red-400 font-bold">Giderler</p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-400/70">{(r.giderler || []).length} kalem · {(r.toplamGider || 0).toFixed(0)} TL</span>
                  <svg className={`h-4 w-4 text-red-400/50 transition-transform ${acikBolumler.has("giderler") ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </button>
              <button onClick={() => { setGiderTarih(aktifGun?.tarih || new Date().toISOString().split("T")[0]); setGiderModal(true); }}
                className="px-3 py-3 text-xs font-bold text-red-400 hover:bg-red-500/10 transition-colors border-l border-red-500/10">+ Ekle</button>
            </div>
            {acikBolumler.has("giderler") && (
            <div className="border-t border-red-500/10">
              {/* Kategori bazli ozet */}
              {r.giderKategoriBazli && r.giderKategoriBazli.length > 0 && (
                <div className="px-4 py-3 border-b border-red-500/10 flex flex-wrap gap-3">
                  {r.giderKategoriBazli.map(gk => (
                    <div key={gk.kategori} className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400">{gk.kategori}:</span>
                      <span className="text-xs text-red-400 font-bold">{gk.toplam.toFixed(0)} TL</span>
                      <span className="text-[10px] text-gray-600">({gk.adet})</span>
                    </div>
                  ))}
                </div>
              )}
              {/* Gider listesi */}
              {(r.giderler || []).length > 0 ? (
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-[#0f0f1a]">
                      <tr className="text-xs text-gray-500 border-b border-red-500/10">
                        <th className="px-4 py-2 text-left">Tarih</th>
                        <th className="px-4 py-2 text-left">Aciklama</th>
                        <th className="px-4 py-2 text-left">Kategori</th>
                        <th className="px-4 py-2 text-left">Tip</th>
                        <th className="px-4 py-2 text-right">Tutar</th>
                        <th className="px-4 py-2 text-right"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(r.giderler || []).map((g, i) => (
                        <tr key={g.id} className={`border-b border-red-500/5 ${i % 2 === 1 ? "bg-red-500/[0.03]" : ""}`}>
                          <td className="px-4 py-2 text-gray-400 text-xs">{g.gunTarih ? tarihUzunF(g.gunTarih) : tarihF(g.createdAt)}</td>
                          <td className="px-4 py-2 text-white">{g.aciklama}</td>
                          <td className="px-4 py-2"><span className="text-[10px] rounded-md bg-white/5 px-1.5 py-0.5 text-gray-400">{g.kategori}</span></td>
                          <td className="px-4 py-2"><span className={`text-[10px] font-bold rounded-md px-1.5 py-0.5 ${g.tip === "AYLIK" ? "bg-blue-500/15 text-blue-400" : "bg-gray-500/15 text-gray-400"}`}>{g.tip === "AYLIK" ? "Aylik" : "Gunluk"}</span></td>
                          <td className="px-4 py-2 text-right text-red-400 font-bold">{g.tutar.toFixed(0)} TL</td>
                          <td className="px-4 py-1 text-right">
                            <button onClick={() => giderSil(g.id)} className="rounded p-1 hover:bg-red-500/20 text-gray-600 hover:text-red-400 transition-colors">
                              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center text-red-400/40 py-6 text-xs">Bu donemde gider yok</p>
              )}
            </div>
            )}
          </div>

          {/* Iptal / Silinen Urunler */}
          {r.iptalBazli && r.iptalBazli.length > 0 && (
            <div className="rounded-2xl bg-red-500/5 border border-red-500/10 overflow-hidden">
              <button onClick={() => setAcikBolumler(prev => { const n = new Set(prev); n.has("iptaller") ? n.delete("iptaller") : n.add("iptaller"); return n; })}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-red-500/[0.03] transition-colors">
                <p className="text-xs text-red-400 font-bold">Silinen / Iptal Edilen Urunler</p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-400/70">{r.iptalAdet} urun · {(r.iptalToplam || 0).toFixed(0)} TL</span>
                  <svg className={`h-4 w-4 text-red-400/50 transition-transform ${acikBolumler.has("iptaller") ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </button>
              {acikBolumler.has("iptaller") && (
              <div className="max-h-64 overflow-y-auto border-t border-red-500/10">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#0f0f1a]">
                    <tr className="text-xs text-gray-500 border-b border-red-500/10">
                      <th className="px-4 py-2 text-left">Saat</th>
                      <th className="px-4 py-2 text-left">Masa</th>
                      <th className="px-4 py-2 text-left">Urun</th>
                      <th className="px-4 py-2 text-left">Islem</th>
                      <th className="px-4 py-2 text-left">Yapan</th>
                      <th className="px-4 py-2 text-right">Adet</th>
                      <th className="px-4 py-2 text-right">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.iptalBazli.map((ip, i) => (
                      <tr key={i} className={`border-b border-red-500/5 ${i % 2 === 1 ? "bg-red-500/[0.03]" : ""}`}>
                        <td className="px-4 py-2 text-gray-400 text-xs">{tarihF(ip.createdAt)} {saatF(ip.createdAt)}</td>
                        <td className="px-4 py-2 text-white font-bold">M{ip.masaNo}</td>
                        <td className="px-4 py-2 text-red-400 line-through">{ip.urunAd}</td>
                        <td className="px-4 py-2"><span className={`text-xs font-bold rounded-md px-1.5 py-0.5 ${ip.islem === "IPTAL" ? "bg-red-500/15 text-red-400" : "bg-orange-500/15 text-orange-400"}`}>{ip.islem}</span></td>
                        <td className="px-4 py-2 text-gray-500 text-xs">{ip.yapanAd}</td>
                        <td className="px-4 py-2 text-right text-red-400">{ip.adet}</td>
                        <td className="px-4 py-2 text-right text-red-400 font-bold">{ip.toplam.toFixed(0)} TL</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

          {/* Son Odemeler */}
          {r.sonOdemeler.length > 0 && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              <button onClick={() => setAcikBolumler(prev => { const n = new Set(prev); n.has("odemeler") ? n.delete("odemeler") : n.add("odemeler"); return n; })}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                <p className="text-xs text-gray-500 font-bold">Son Odemeler ({r.sonOdemeler.length})</p>
                <svg className={`h-4 w-4 text-gray-500 transition-transform ${acikBolumler.has("odemeler") ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              </button>
              {acikBolumler.has("odemeler") && (
              <div className="max-h-80 overflow-y-auto border-t border-white/5">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#0f0f1a]">
                    <tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left">Saat</th>
                      <th className="px-4 py-2 text-left">Masa</th>
                      <th className="px-4 py-2 text-left">Kasa</th>
                      <th className="px-4 py-2 text-left">Tip</th>
                      <th className="px-4 py-2 text-left">Detay</th>
                      <th className="px-4 py-2 text-right">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.sonOdemeler.map((o, i) => {
                      const tipRenk: Record<string, string> = { NAKIT: "text-emerald-400", KART: "text-blue-400", IKRAM: "text-amber-400", DUZLEME: "text-purple-400" };
                      return (
                        <tr key={o.id} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                          <td className="px-4 py-2 text-gray-400">{tarihF(o.createdAt)} {saatF(o.createdAt)}</td>
                          <td className="px-4 py-2 font-bold text-white">M{o.masaNo}</td>
                          <td className="px-4 py-2 text-gray-500">{o.kasaAd}</td>
                          <td className={`px-4 py-2 font-bold ${tipRenk[o.tip] || "text-gray-400"}`}>{o.tip}</td>
                          <td className="px-4 py-2 text-gray-500 text-xs max-w-[200px] truncate">{o.detay || "-"}</td>
                          <td className="px-4 py-2 text-right font-bold text-white">{o.tutar.toFixed(0)} TL</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ===== SATIS GECMISI SEKMESI ===== */}
      {sekme === "gecmis" && !yukleniyor && (
        <div className="space-y-4">
          {/* Geri butonu + Breadcrumb */}
          <div className="flex items-center gap-3">
            {(seciliGun || seciliMasa) && (
              <button onClick={() => {
                if (seciliMasa) { setSeciliMasa(null); setGecmisDetay(null); }
                else { setSeciliGun(null); setGecmisMasalar([]); }
              }}
                className="rounded-xl bg-white/5 p-2.5 text-gray-400 hover:text-white active:scale-95 transition-all">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
            )}
            <div className="flex items-center gap-2 text-sm">
              <button onClick={() => { setSeciliGun(null); setSeciliMasa(null); setGecmisDetay(null); }}
                className={`${!seciliGun ? "text-amber-400 font-bold" : "text-gray-400 hover:text-white"}`}>Gunler</button>
              {seciliGun && (
                <>
                  <span className="text-gray-600">/</span>
                  <button onClick={() => { setSeciliMasa(null); setGecmisDetay(null); }}
                    className={`${seciliGun && !seciliMasa ? "text-amber-400 font-bold" : "text-gray-400 hover:text-white"}`}>{tarihUzunF(seciliGun)}</button>
                </>
              )}
              {seciliMasa && (
                <>
                  <span className="text-gray-600">/</span>
                  <span className="text-amber-400 font-bold">Masa {seciliMasa}</span>
                </>
              )}
            </div>
          </div>

          {/* Gun Listesi */}
          {!seciliGun && (
            <div className="space-y-2">
              {gecmisGunler.length === 0 && <p className="text-center text-gray-600 py-12">Bu tarih araliginda veri yok</p>}
              {gecmisGunler.map(g => (
                <button key={g.tarih} onClick={() => masalariYukle(g.tarih)}
                  className="w-full flex items-center justify-between rounded-2xl bg-white/[0.04] border border-white/5 p-4 hover:bg-white/[0.06] transition-colors text-left">
                  <div>
                    <p className="text-white font-bold">{tarihUzunF(g.tarih)}</p>
                    <p className="text-xs text-gray-500">{g.masaSayisi} masa · {g.urunSayisi} urun</p>
                  </div>
                  <span className="text-lg font-black text-amber-400">{g.toplam.toFixed(0)} TL</span>
                </button>
              ))}
            </div>
          )}

          {/* Masa Listesi */}
          {seciliGun && !seciliMasa && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {gecmisMasalar.map(m => (
                <button key={m.masaNo} onClick={() => masaDetayYukle(m.masaNo)}
                  className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 hover:bg-white/[0.06] transition-colors text-left">
                  <p className="text-2xl font-black text-amber-400 mb-1">M{m.masaNo}</p>
                  <p className="text-xs text-gray-500">{m.urunSayisi} urun</p>
                  <p className="text-lg font-bold text-white mt-1">{m.toplam.toFixed(0)} TL</p>
                  <div className="flex gap-2 mt-2 text-[10px]">
                    {m.odemeler.nakit > 0 && <span className="text-emerald-400">N:{m.odemeler.nakit.toFixed(0)}</span>}
                    {m.odemeler.kart > 0 && <span className="text-blue-400">K:{m.odemeler.kart.toFixed(0)}</span>}
                    {m.odemeler.ikram > 0 && <span className="text-amber-400">I:{m.odemeler.ikram.toFixed(0)}</span>}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Masa Detayi */}
          {seciliMasa && gecmisDetay && (
            <div className="space-y-4">
              {/* Tum urunler kronolojik */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
                <div className="px-4 py-3 border-b border-white/5">
                  <p className="text-xs text-gray-500 font-bold">Urunler (Kronolojik)</p>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left">Saat</th>
                      <th className="px-4 py-2 text-left">Urun</th>
                      <th className="px-4 py-2 text-left">Durum</th>
                      <th className="px-4 py-2 text-left">Garson / Detay</th>
                      <th className="px-4 py-2 text-right">Adet</th>
                      <th className="px-4 py-2 text-right">Fiyat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // Satislar (odenen urunler) + iptaller (sil/iptal/tasi/ikram) tek listede
                      type Satir = { saat: string; urunAd: string; durum: string; detay: string; adet: number; fiyat: number; ts: number };
                      const satirlar: Satir[] = [];
                      for (const s of gecmisDetay.satislar) {
                        satirlar.push({ saat: s.siparisTarih, urunAd: s.urunAd, durum: "ODENDI", detay: s.garsonAd, adet: s.adet, fiyat: s.birimFiyat, ts: new Date(s.siparisTarih).getTime() });
                      }
                      for (const ip of (gecmisDetay.iptaller || [])) {
                        satirlar.push({ saat: ip.createdAt, urunAd: ip.urunAd, durum: ip.islem, detay: ip.islem === "TASI" ? (ip.garsonAd || ip.yapanAd) : ip.yapanAd, adet: ip.adet, fiyat: ip.birimFiyat, ts: new Date(ip.createdAt).getTime() });
                      }
                      satirlar.sort((a, b) => a.ts - b.ts);

                      const durumStil: Record<string, { bg: string; text: string; urun: string }> = {
                        ODENDI: { bg: "bg-emerald-500/15 text-emerald-400", text: "Odendi", urun: "text-white" },
                        SIL: { bg: "bg-red-500/15 text-red-400", text: "Silindi", urun: "text-red-400 line-through" },
                        IPTAL: { bg: "bg-red-500/15 text-red-400", text: "Iptal", urun: "text-red-400 line-through" },
                        TASI: { bg: "bg-blue-500/15 text-blue-400", text: "Tasindi", urun: "text-blue-400" },
                        IKRAM: { bg: "bg-amber-500/15 text-amber-400", text: "Ikram", urun: "text-amber-400" },
                      };

                      return satirlar.map((s, i) => {
                        const stil = durumStil[s.durum] || durumStil.ODENDI;
                        return (
                          <tr key={i} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                            <td className="px-4 py-2 text-gray-400 text-xs">{saatF(s.saat)}</td>
                            <td className={`px-4 py-2 font-medium ${stil.urun}`}>{s.urunAd}</td>
                            <td className="px-4 py-2"><span className={`text-[10px] font-bold rounded-md px-1.5 py-0.5 ${stil.bg}`}>{stil.text}</span></td>
                            <td className="px-4 py-2 text-gray-500 text-xs">{s.detay}</td>
                            <td className="px-4 py-2 text-right text-gray-300">{s.adet}</td>
                            <td className="px-4 py-2 text-right text-gray-400">{s.fiyat.toFixed(0)} TL</td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              {/* Odemeler (Nakit, Kart, Ikram, Duzleme) */}
              {gecmisDetay.odemeler.length > 0 && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
                <div className="px-4 py-3 border-b border-white/5">
                  <p className="text-xs text-gray-500 font-bold">Odemeler</p>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left">Saat</th>
                      <th className="px-4 py-2 text-left">Tip</th>
                      <th className="px-4 py-2 text-left">Kasa</th>
                      <th className="px-4 py-2 text-left">Detay</th>
                      <th className="px-4 py-2 text-right">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gecmisDetay.odemeler.map((o, i) => {
                      const tipRenk: Record<string, string> = { NAKIT: "text-emerald-400", KART: "text-blue-400", IKRAM: "text-amber-400", DUZLEME: "text-purple-400" };
                      return (
                        <tr key={i} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                          <td className="px-4 py-2 text-gray-400 text-xs">{saatF(o.createdAt)}</td>
                          <td className={`px-4 py-2 font-bold ${tipRenk[o.tip] || "text-gray-400"}`}>{o.tip}</td>
                          <td className="px-4 py-2 text-gray-500">{o.kasaAd}</td>
                          <td className="px-4 py-2 text-gray-500 text-xs">{o.detay || "-"}</td>
                          <td className="px-4 py-2 text-right font-bold text-white">{o.tutar.toFixed(0)} TL</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {/* Odeme ozeti */}
                {(() => {
                  const ozet = { NAKIT: 0, KART: 0, IKRAM: 0, DUZLEME: 0 };
                  for (const o of gecmisDetay.odemeler) { const t = o.tip as keyof typeof ozet; if (ozet[t] !== undefined) ozet[t] += o.tutar; }
                  return (
                    <div className="px-4 py-3 border-t border-white/5 flex flex-wrap gap-4 text-xs">
                      {ozet.NAKIT > 0 && <span className="text-emerald-400 font-bold">Nakit: {ozet.NAKIT.toFixed(0)} TL</span>}
                      {ozet.KART > 0 && <span className="text-blue-400 font-bold">Kart: {ozet.KART.toFixed(0)} TL</span>}
                      {ozet.IKRAM > 0 && <span className="text-amber-400 font-bold">Ikram: {ozet.IKRAM.toFixed(0)} TL</span>}
                      {ozet.DUZLEME > 0 && <span className="text-purple-400 font-bold">Duzleme: {ozet.DUZLEME.toFixed(0)} TL</span>}
                    </div>
                  );
                })()}
              </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== GUN SONLARI SEKMESI ===== */}
      {sekme === "gunler" && !yukleniyor && (
        <div className="space-y-3">
          {gunKayitlari.length === 0 && <p className="text-center text-gray-600 py-12">Henuz gun sonu kaydı yok</p>}
          {gunKayitlari.map(g => (
            <button key={g.id} onClick={() => gunDetayYukle(g)}
              className={`w-full text-left rounded-2xl border p-4 hover:bg-white/[0.06] transition-colors ${g.durum === "ACIK" ? "bg-emerald-500/5 border-emerald-500/20" : "bg-white/[0.04] border-white/5"}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold text-lg">{tarihUzunF(g.tarih)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${g.durum === "ACIK" ? "bg-emerald-500/20 text-emerald-400" : "bg-gray-500/20 text-gray-400"}`}>
                    {g.durum === "ACIK" ? "ACIK" : "KAPALI"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {g.kasaAd && <span className="text-xs text-gray-500">{g.kasaAd}</span>}
                  <svg className="h-4 w-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </div>
              </div>
              {g.durum === "KAPALI" && g.toplam !== null && (
                <div className="flex flex-wrap gap-4 text-sm">
                  <span className="text-emerald-400 font-bold">Nakit: {g.nakit?.toFixed(0)} TL</span>
                  <span className="text-blue-400 font-bold">Kart: {g.kart?.toFixed(0)} TL</span>
                  {(g.ikram ?? 0) > 0 && <span className="text-amber-400">Ikram: {g.ikram?.toFixed(0)} TL</span>}
                  {(g.duzleme ?? 0) > 0 && <span className="text-purple-400">Duzleme: {g.duzleme?.toFixed(0)} TL</span>}
                  <span className="text-white font-black">Toplam: {g.toplam?.toFixed(0)} TL</span>
                </div>
              )}
              {g.notlar && <p className="text-xs text-gray-500 mt-2">{g.notlar}</p>}
            </button>
          ))}
        </div>
      )}

      {/* Gun Sonu Detay Modal */}
      {gunDetayAcik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => { setGunDetayAcik(null); setGunDetayRapor(null); }}>
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            {/* Baslik */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Gun Sonu - {tarihUzunF(gunDetayAcik.tarih)}</h3>
                <p className="text-xs text-gray-500">{gunDetayAcik.kasaAd && `Kasa: ${gunDetayAcik.kasaAd}`}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => gunSonuPdfYazdir(gunDetayAcik, gunDetayRapor)}
                  className="rounded-xl bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25 transition-colors">
                  PDF Indir
                </button>
                <button onClick={() => { setGunDetayAcik(null); setGunDetayRapor(null); }}
                  className="rounded-xl bg-white/5 px-3 py-2 text-gray-400 hover:text-white">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>
            </div>

            {/* Ozet Kartlar */}
            {gunDetayAcik.durum === "KAPALI" && gunDetayAcik.toplam !== null && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
                  <p className="text-[10px] text-gray-500 font-bold">GERCEK GELIR</p>
                  <p className="text-lg font-black text-emerald-400">{((gunDetayAcik.nakit || 0) + (gunDetayAcik.kart || 0)).toFixed(0)} TL</p>
                </div>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
                  <p className="text-[10px] text-gray-500 font-bold">NAKIT</p>
                  <p className="text-lg font-black text-emerald-400">{(gunDetayAcik.nakit || 0).toFixed(0)} TL</p>
                </div>
                <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-3 text-center">
                  <p className="text-[10px] text-gray-500 font-bold">KART</p>
                  <p className="text-lg font-black text-blue-400">{(gunDetayAcik.kart || 0).toFixed(0)} TL</p>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-3 text-center">
                  <p className="text-[10px] text-gray-500 font-bold">TOPLAM</p>
                  <p className="text-lg font-black text-white">{(gunDetayAcik.toplam || 0).toFixed(0)} TL</p>
                </div>
              </div>
            )}
            {((gunDetayAcik.ikram || 0) > 0 || (gunDetayAcik.duzleme || 0) > 0) && (
              <div className="flex gap-4 text-sm">
                {(gunDetayAcik.ikram || 0) > 0 && <span className="text-amber-400 font-bold">Ikram: {(gunDetayAcik.ikram || 0).toFixed(0)} TL</span>}
                {(gunDetayAcik.duzleme || 0) > 0 && <span className="text-purple-400 font-bold">Duzleme: {(gunDetayAcik.duzleme || 0).toFixed(0)} TL</span>}
              </div>
            )}

            {/* Detay Rapor */}
            {gunDetayYukleniyor && <div className="flex items-center justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>}

            {gunDetayRapor && !gunDetayYukleniyor && (
              <>
                {/* Kategoriler */}
                {gunDetayRapor.kategoriBazli.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 font-bold mb-2">Kategoriler</p>
                    <div className="space-y-1.5">
                      {gunDetayRapor.kategoriBazli.map(k => (
                        <div key={k.ad} className="flex items-center justify-between">
                          <span className="text-sm text-white">{k.ad}</span>
                          <div className="flex gap-3">
                            <span className="text-xs text-gray-500">{k.adet} adet</span>
                            <span className="text-sm font-bold text-amber-400 w-16 text-right">{k.toplam.toFixed(0)} TL</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Urun Satislari */}
                {gunDetayRapor.urunBazli.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 font-bold mb-2">Urun Satislari</p>
                    <div className="max-h-60 overflow-y-auto rounded-xl bg-white/[0.02] border border-white/5">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-[#1a1a2e]">
                          <tr className="text-xs text-gray-500 border-b border-white/5">
                            <th className="px-3 py-2 text-left">Urun</th>
                            <th className="px-3 py-2 text-left">Kategori</th>
                            <th className="px-3 py-2 text-right">Adet</th>
                            <th className="px-3 py-2 text-right">Toplam</th>
                          </tr>
                        </thead>
                        <tbody>
                          {gunDetayRapor.urunBazli.map((u, i) => (
                            <tr key={u.ad} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                              <td className="px-3 py-1.5 text-white">{u.ad}</td>
                              <td className="px-3 py-1.5 text-gray-500 text-xs">{u.kategori}</td>
                              <td className="px-3 py-1.5 text-right text-gray-300">{u.adet}</td>
                              <td className="px-3 py-1.5 text-right text-amber-400 font-bold">{u.toplam.toFixed(0)} TL</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Garsonlar */}
                {gunDetayRapor.garsonBazli.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 font-bold mb-2">Garsonlar</p>
                    <div className="space-y-1.5">
                      {gunDetayRapor.garsonBazli.map(g => (
                        <div key={g.ad} className="flex items-center justify-between">
                          <span className="text-sm text-white">{g.ad}</span>
                          <div className="flex gap-3">
                            <span className="text-xs text-gray-500">{g.siparisSayisi} urun</span>
                            <span className="text-sm font-bold text-amber-400 w-16 text-right">{g.toplam.toFixed(0)} TL</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {gunDetayAcik.notlar && <p className="text-xs text-gray-500 border-t border-white/5 pt-3">Not: {gunDetayAcik.notlar}</p>}
          </div>
        </div>
      )}

      {/* Gider Ekle Modal */}
      {giderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setGiderModal(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Gider Ekle</h3>
            <div>
              <label className="text-xs text-gray-400">Tarih</label>
              <input type="date" value={giderTarih} onChange={e => setGiderTarih(e.target.value)}
                className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50 mt-1" />
            </div>
            <input autoFocus value={giderAciklama} onChange={e => setGiderAciklama(e.target.value)} placeholder="Aciklama"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50" />
            <input type="number" value={giderTutar} onChange={e => setGiderTutar(e.target.value)} placeholder="Tutar (TL)"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
            <select value={giderKategori} onChange={e => setGiderKategori(e.target.value)}
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50">
              {["Genel", "Malzeme", "Kira", "Fatura", "Personel", "Temizlik", "Diger"].map(k => (
                <option key={k} value={k} className="bg-[#1a1a2e]">{k}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button onClick={() => setGiderTip("GUNLUK")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${giderTip === "GUNLUK" ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400"}`}>Gunluk</button>
              <button onClick={() => setGiderTip("AYLIK")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${giderTip === "AYLIK" ? "bg-blue-500 text-white" : "bg-white/5 text-gray-400"}`}>Aylik</button>
            </div>
            {giderTip === "AYLIK" && <p className="text-[10px] text-blue-400/60">Aylik giderler raporlarda gune bolunur (tutar/30)</p>}
            <div className="flex gap-2">
              <button onClick={() => setGiderModal(false)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">Iptal</button>
              <button onClick={giderEkle} className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-bold text-white">Ekle</button>
            </div>
          </div>
        </div>
      )}

      {/* Gun Ac Modal */}
      {gunModal === "ac" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setGunModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Gun Ac</h3>
            <div>
              <label className="text-xs text-gray-400">Tarih</label>
              <input type="date" value={gunTarih} onChange={e => setGunTarih(e.target.value)}
                className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50 mt-1" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setGunModal(null)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">Iptal</button>
              <button onClick={gunAc} className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black">Gun Ac</button>
            </div>
          </div>
        </div>
      )}

      {/* Gun Sonu Modal */}
      {gunModal === "kapat" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setGunModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Gun Sonu Al</h3>
            <p className="text-xs text-gray-400">Gunun satislari kaydedilecek ve gun kapatilacak.</p>
            {aktifGun && <p className="text-sm text-amber-400 font-bold">Acik gun: {tarihUzunF(aktifGun.tarih)}</p>}
            <div>
              <label className="text-xs text-gray-400">Not (opsiyonel)</label>
              <input value={gunNot} onChange={e => setGunNot(e.target.value)} placeholder="Ek not..."
                className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50 mt-1" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setGunModal(null)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">Iptal</button>
              <button onClick={gunKapat} className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-bold text-white">Gun Sonu Al</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Kart({ baslik, deger, alt, renk, buyuk }: { baslik: string; deger: string; alt?: string; renk: string; buyuk?: boolean }) {
  const renkler: Record<string, string> = {
    emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/20 text-emerald-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/20 text-blue-400",
    amber: "from-amber-500/20 to-amber-500/5 border-amber-500/20 text-amber-400",
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/20 text-purple-400",
    red: "from-red-500/20 to-red-500/5 border-red-500/20 text-red-400",
    white: "from-white/[0.04] to-white/[0.02] border-white/5 text-white",
  };
  return (
    <div className={`rounded-2xl bg-gradient-to-br border p-4 text-center ${renkler[renk] || renkler.white} ${buyuk ? "col-span-2 lg:col-span-1" : ""}`}>
      <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">{baslik}</p>
      <p className={`font-black ${buyuk ? "text-3xl" : "text-xl"}`}>{deger}</p>
      {alt && <p className="text-[10px] text-gray-500 mt-1">{alt}</p>}
    </div>
  );
}
