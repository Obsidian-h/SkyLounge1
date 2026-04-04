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

  const tarihFiltre = { createdAt: { gte: basTarih, lt: bitTarih } };

  // Satış kayıtları (ürün bazlı)
  const satislar = await prisma.satisKayit.findMany({ where: tarihFiltre, orderBy: { createdAt: "desc" } });

  // Ödeme kayıtları (tip bazlı — doğru kaynak)
  const odemelerKayit = await prisma.odemeKayit.findMany({ where: tarihFiltre, orderBy: { createdAt: "desc" } });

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

  return NextResponse.json({
    genelToplam: genelCiro.toNumber(),
    genelAdet,
    odemeSayisi,
    odemeTipleri: { NAKIT: tipToplam.NAKIT.toNumber(), KART: tipToplam.KART.toNumber(), IKRAM: tipToplam.IKRAM.toNumber(), DUZLEME: tipToplam.DUZLEME.toNumber() },
    urunBazli,
    kategoriBazli,
    garsonBazli,
    saatBazli,
    masaBazli,
    sonOdemeler: odemelerKayit.slice(0, 50).map(o => ({
      id: o.id, masaNo: o.masaNo, tip: o.tip, tutar: Number(o.tutar),
      kasaAd: o.kasaAd, detay: o.detay, createdAt: o.createdAt,
    })),
  });
}
