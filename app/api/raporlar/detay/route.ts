import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";
import { gunAraligi } from "@/lib/tarih";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const basStr = sp.get("bas");
  const bitStr = sp.get("bit");
  if (!basStr || !bitStr) return NextResponse.json({ hata: "bas ve bit gerekli" }, { status: 400 });

  const { bas: basTarih } = gunAraligi(basStr);
  const { bit: bitTarih } = gunAraligi(bitStr);

  // gunTarih alani olan + eski kayitlar (gunTarih null)
  const tarihler: string[] = [];
  const d = new Date(basStr);
  const bitD2 = new Date(bitStr);
  while (d <= bitD2) { tarihler.push(d.toISOString().split("T")[0]); d.setDate(d.getDate() + 1); }

  const eskiFiltre = { gunTarih: null, createdAt: { gte: basTarih, lt: bitTarih } };

  const [satislarGt, satislarEski, odemelerGt, odemelerEski, iptallerGt, iptallerEski, giderlerGt, giderlerEski] = await Promise.all([
    prisma.satisKayit.findMany({ where: { gunTarih: { in: tarihler } }, orderBy: { createdAt: "desc" } }),
    prisma.satisKayit.findMany({ where: eskiFiltre, orderBy: { createdAt: "desc" } }),
    prisma.odemeKayit.findMany({ where: { gunTarih: { in: tarihler } }, orderBy: { createdAt: "desc" } }),
    prisma.odemeKayit.findMany({ where: eskiFiltre, orderBy: { createdAt: "desc" } }),
    prisma.iptalKayit.findMany({ where: { gunTarih: { in: tarihler } }, orderBy: { createdAt: "desc" } }),
    prisma.iptalKayit.findMany({ where: { gunTarih: null, createdAt: { gte: basTarih, lt: bitTarih } }, orderBy: { createdAt: "desc" } }),
    prisma.gider.findMany({ where: { gunTarih: { in: tarihler } }, orderBy: { createdAt: "desc" } }),
    prisma.gider.findMany({ where: { gunTarih: null, createdAt: { gte: basTarih, lt: bitTarih } }, orderBy: { createdAt: "desc" } }),
  ]);
  const satislar = [...satislarGt, ...satislarEski];
  const odemelerKayit = [...odemelerGt, ...odemelerEski];
  const iptalKayitlar = [...iptallerGt, ...iptallerEski];
  const tumGiderler = [...giderlerGt, ...giderlerEski];

  // --- ÜRÜN BAZLI ---
  const urunMap = new Map<string, { ad: string; kategori: string; adet: number; toplam: Decimal }>();
  for (const r of satislar) {
    const m = urunMap.get(r.urunAd);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else urunMap.set(r.urunAd, { ad: r.urunAd, kategori: r.kategoriAd, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const urunBazli = Array.from(urunMap.values()).map(u => ({ ...u, toplam: u.toplam.toNumber() })).sort((a, b) => b.adet - a.adet);

  // --- KATEGORİ BAZLI ---
  const katMap = new Map<string, { ad: string; adet: number; toplam: Decimal }>();
  for (const r of satislar) {
    const m = katMap.get(r.kategoriAd);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else katMap.set(r.kategoriAd, { ad: r.kategoriAd, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const kategoriBazli = Array.from(katMap.values()).map(k => ({ ...k, toplam: k.toplam.toNumber() })).sort((a, b) => b.toplam - a.toplam);

  // --- GARSON BAZLI ---
  const garsonMap = new Map<string, { ad: string; siparisSayisi: number; toplam: Decimal }>();
  for (const r of satislar) {
    const m = garsonMap.get(r.garsonAd);
    if (m) { m.siparisSayisi += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else garsonMap.set(r.garsonAd, { ad: r.garsonAd, siparisSayisi: r.adet, toplam: new Decimal(r.toplam) });
  }
  const garsonBazli = Array.from(garsonMap.values()).map(g => ({ ...g, toplam: g.toplam.toNumber() })).sort((a, b) => b.toplam - a.toplam);

  // --- SAAT BAZLI ---
  const saatMap = new Map<number, { saat: number; adet: number; toplam: Decimal }>();
  for (const r of satislar) {
    const saat = (new Date(r.createdAt).getUTCHours() + 3) % 24; // UTC+3 Turkiye
    const m = saatMap.get(saat);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else saatMap.set(saat, { saat, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const saatBazli = Array.from(saatMap.values()).map(s => ({ ...s, toplam: s.toplam.toNumber() })).sort((a, b) => a.saat - b.saat);

  // --- MASA BAZLI ---
  const masaMap = new Map<number, { masaNo: number; adet: number; toplam: Decimal }>();
  for (const r of satislar) {
    const m = masaMap.get(r.masaNo);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else masaMap.set(r.masaNo, { masaNo: r.masaNo, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const masaBazli = Array.from(masaMap.values()).map(m => ({ ...m, toplam: m.toplam.toNumber() })).sort((a, b) => b.toplam - a.toplam);

  // --- ÖDEME TİPLERİ (OdemeKayit'ten — doğru kaynak) ---
  const tipToplam = { NAKIT: new Decimal(0), KART: new Decimal(0), IKRAM: new Decimal(0), DUZLEME: new Decimal(0) };
  let odemeSayisi = 0;
  let genelCiro = new Decimal(0);
  for (const o of odemelerKayit) {
    const t = o.tip as keyof typeof tipToplam;
    if (tipToplam[t] !== undefined) tipToplam[t] = tipToplam[t].add(new Decimal(o.tutar));
    genelCiro = genelCiro.add(new Decimal(o.tutar));
    odemeSayisi++;
  }

  // --- GENEL ---
  let genelUrunToplam = new Decimal(0);
  let genelAdet = 0;
  for (const r of satislar) { genelUrunToplam = genelUrunToplam.add(new Decimal(r.toplam)); genelAdet += r.adet; }

  // --- NARGİLE BAZLI (fiyat bazlı gruplama) ---
  const nargileFiyatMap = new Map<number, { fiyat: number; adet: number; toplam: number }>();
  let nargileToplamAdet = 0;
  let nargileToplamTutar = 0;
  for (const r of satislar) {
    if (r.urunAd.toLowerCase().includes("nargile") || r.kategoriAd.toLowerCase().includes("nargile")) {
      const fiyat = Number(r.birimFiyat);
      const m = nargileFiyatMap.get(fiyat);
      if (m) { m.adet += r.adet; m.toplam += Number(r.toplam); }
      else nargileFiyatMap.set(fiyat, { fiyat, adet: r.adet, toplam: Number(r.toplam) });
      nargileToplamAdet += r.adet;
      nargileToplamTutar += Number(r.toplam);
    }
  }
  const nargileBazli = Array.from(nargileFiyatMap.values()).sort((a, b) => b.adet - a.adet);

  // --- GİDER BAZLI ---
  const gunSayisi = tarihler.length || 1;
  let toplamGider = 0;
  const giderKatMap = new Map<string, { kategori: string; toplam: number; adet: number }>();
  const giderListesi = tumGiderler.map(g => {
    const tutar = Number(g.tutar);
    // Aylik giderleri gun sayisina bol
    const etkiliFiyat = g.tip === "AYLIK" ? tutar / 30 * gunSayisi : tutar;
    toplamGider += etkiliFiyat;
    const m = giderKatMap.get(g.kategori);
    if (m) { m.toplam += etkiliFiyat; m.adet++; }
    else giderKatMap.set(g.kategori, { kategori: g.kategori, toplam: etkiliFiyat, adet: 1 });
    return { id: g.id, aciklama: g.aciklama, tutar, kategori: g.kategori, tip: g.tip, gunTarih: g.gunTarih, createdAt: g.createdAt };
  });
  const giderKategoriBazli = Array.from(giderKatMap.values()).sort((a, b) => b.toplam - a.toplam);

  // --- IPTAL/SILME BAZLI ---
  const iptalBazli = iptalKayitlar.map(i => ({
    masaNo: i.masaNo, urunAd: i.urunAd, kategoriAd: i.kategoriAd,
    adet: i.adet, birimFiyat: Number(i.birimFiyat), toplam: Number(i.toplam),
    islem: i.islem, yapanAd: i.yapanAd, garsonAd: i.garsonAd,
    createdAt: i.createdAt,
  }));
  let iptalToplam = 0;
  let iptalAdet = 0;
  for (const i of iptalKayitlar) { iptalToplam += Number(i.toplam); iptalAdet += i.adet; }

  return NextResponse.json({
    genelToplam: genelCiro.toNumber(),
    genelAdet,
    odemeSayisi,
    odemeTipleri: { NAKIT: tipToplam.NAKIT.toNumber(), KART: tipToplam.KART.toNumber(), IKRAM: tipToplam.IKRAM.toNumber(), DUZLEME: tipToplam.DUZLEME.toNumber() },
    urunBazli,
    kategoriBazli,
    garsonBazli,
    nargileBazli,
    nargileToplamAdet,
    nargileToplamTutar,
    giderler: giderListesi,
    toplamGider,
    giderKategoriBazli,
    saatBazli,
    masaBazli,
    iptalBazli,
    iptalToplam,
    iptalAdet,
    sonOdemeler: odemelerKayit.slice(0, 50).map(o => ({
      id: o.id, masaNo: o.masaNo, tip: o.tip, tutar: Number(o.tutar),
      kasaAd: o.kasaAd, detay: o.detay, createdAt: o.createdAt,
    })),
  });
}
