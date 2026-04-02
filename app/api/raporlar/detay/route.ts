import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const bas = sp.get("bas");
  const bit = sp.get("bit");

  if (!bas || !bit) return NextResponse.json({ hata: "bas ve bit tarihleri gerekli" }, { status: 400 });

  const basTarih = new Date(bas); basTarih.setHours(0, 0, 0, 0);
  const bitTarih = new Date(bit); bitTarih.setDate(bitTarih.getDate() + 1); bitTarih.setHours(0, 0, 0, 0);

  const kayitlar = await prisma.satisKayit.findMany({
    where: { createdAt: { gte: basTarih, lt: bitTarih } },
    orderBy: { createdAt: "desc" },
  });

  // Ürün bazlı
  const urunMap = new Map<string, { ad: string; kategori: string; adet: number; toplam: Decimal }>();
  for (const r of kayitlar) {
    const m = urunMap.get(r.urunAd);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else urunMap.set(r.urunAd, { ad: r.urunAd, kategori: r.kategoriAd, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const urunBazli = Array.from(urunMap.values())
    .map(u => ({ ...u, toplam: u.toplam.toNumber() }))
    .sort((a, b) => b.adet - a.adet);

  // Kategori bazlı
  const katMap = new Map<string, { ad: string; adet: number; toplam: Decimal }>();
  for (const r of kayitlar) {
    const m = katMap.get(r.kategoriAd);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else katMap.set(r.kategoriAd, { ad: r.kategoriAd, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const kategoriBazli = Array.from(katMap.values())
    .map(k => ({ ...k, toplam: k.toplam.toNumber() }))
    .sort((a, b) => b.toplam - a.toplam);

  // Garson bazlı
  const garsonMap = new Map<string, { ad: string; siparisSayisi: number; toplam: Decimal }>();
  for (const r of kayitlar) {
    const m = garsonMap.get(r.garsonAd);
    if (m) { m.siparisSayisi += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else garsonMap.set(r.garsonAd, { ad: r.garsonAd, siparisSayisi: r.adet, toplam: new Decimal(r.toplam) });
  }
  const garsonBazli = Array.from(garsonMap.values())
    .map(g => ({ ...g, toplam: g.toplam.toNumber() }))
    .sort((a, b) => b.toplam - a.toplam);

  // Saat bazlı (0-23)
  const saatMap = new Map<number, { saat: number; adet: number; toplam: Decimal }>();
  for (const r of kayitlar) {
    const saat = new Date(r.createdAt).getHours();
    const m = saatMap.get(saat);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else saatMap.set(saat, { saat, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const saatBazli = Array.from(saatMap.values())
    .map(s => ({ ...s, toplam: s.toplam.toNumber() }))
    .sort((a, b) => a.saat - b.saat);

  // Masa bazlı
  const masaMap = new Map<number, { masaNo: number; adet: number; toplam: Decimal }>();
  for (const r of kayitlar) {
    const m = masaMap.get(r.masaNo);
    if (m) { m.adet += r.adet; m.toplam = m.toplam.add(new Decimal(r.toplam)); }
    else masaMap.set(r.masaNo, { masaNo: r.masaNo, adet: r.adet, toplam: new Decimal(r.toplam) });
  }
  const masaBazli = Array.from(masaMap.values())
    .map(m => ({ ...m, toplam: m.toplam.toNumber() }))
    .sort((a, b) => b.toplam - a.toplam);

  // Genel toplam
  let genelToplam = new Decimal(0);
  let genelAdet = 0;
  for (const r of kayitlar) { genelToplam = genelToplam.add(new Decimal(r.toplam)); genelAdet += r.adet; }

  // Ödeme tipleri
  const tipMap = { NAKIT: new Decimal(0), KART: new Decimal(0), IKRAM: new Decimal(0) };
  let odemeSayisi = 0;
  for (const r of kayitlar) {
    const t = r.odemeTip as keyof typeof tipMap;
    if (tipMap[t] !== undefined) tipMap[t] = tipMap[t].add(new Decimal(r.toplam));
    odemeSayisi++;
  }

  return NextResponse.json({
    genelToplam: genelToplam.toNumber(),
    genelAdet,
    odemeSayisi,
    odemeTipleri: { NAKIT: tipMap.NAKIT.toNumber(), KART: tipMap.KART.toNumber(), IKRAM: tipMap.IKRAM.toNumber() },
    urunBazli,
    kategoriBazli,
    garsonBazli,
    saatBazli,
    masaBazli,
  });
}
