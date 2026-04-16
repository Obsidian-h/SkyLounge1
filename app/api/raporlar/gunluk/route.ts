import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";
import { gunAraligi } from "@/lib/tarih";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const tarih = req.nextUrl.searchParams.get("tarih") || new Date().toISOString().split("T")[0];
  const { bas, bit } = gunAraligi(tarih);
  const eskiFiltre = { gunTarih: null, createdAt: { gte: bas, lt: bit } };

  // gunTarih + eski kayitlar
  const [satislarGt, satislarEski, odemeGt, odemeEski, giderler, aktifOdemeler] = await Promise.all([
    prisma.satisKayit.findMany({ where: { gunTarih: tarih } }),
    prisma.satisKayit.findMany({ where: eskiFiltre }),
    prisma.odemeKayit.findMany({ where: { gunTarih: tarih } }),
    prisma.odemeKayit.findMany({ where: eskiFiltre }),
    prisma.gider.findMany({ where: { createdAt: { gte: bas, lt: bit } } }),
    prisma.odeme.findMany({ where: { createdAt: { gte: bas, lt: bit } } }),
  ]);
  const satislar = [...satislarGt, ...satislarEski];
  const odemeKayitlar = [...odemeGt, ...odemeEski];

  // Ödeme tipleri — kalıcı + aktif birleştir
  const tipler = { NAKIT: new Decimal(0), KART: new Decimal(0), IKRAM: new Decimal(0), DUZLEME: new Decimal(0) };
  let ikramSayisi = 0;
  let duzlemeSayisi = 0;

  for (const o of odemeKayitlar) {
    const t = o.tip as keyof typeof tipler;
    if (tipler[t] !== undefined) tipler[t] = tipler[t].add(new Decimal(o.tutar));
    if (o.tip === "IKRAM") ikramSayisi++;
    if (o.tip === "DUZLEME") duzlemeSayisi++;
  }
  for (const o of aktifOdemeler) {
    const t = o.tip as keyof typeof tipler;
    if (tipler[t] !== undefined) tipler[t] = tipler[t].add(new Decimal(o.tutar));
    if (o.tip === "IKRAM") ikramSayisi++;
    if (o.tip === "DUZLEME") duzlemeSayisi++;
  }

  const gercekGelir = tipler.NAKIT.add(tipler.KART);
  const toplamGider = giderler.reduce((t, g) => t + Number(g.tutar), 0);

  // Ürün satışları (SatisKayit'ten)
  const urunMap = new Map<string, { ad: string; kategori: string; adet: number; tutar: number }>();
  for (const s of satislar) {
    const m = urunMap.get(s.urunAd);
    const t = Number(s.toplam);
    if (m) { m.adet += s.adet; m.tutar += t; }
    else urunMap.set(s.urunAd, { ad: s.urunAd, kategori: s.kategoriAd, adet: s.adet, tutar: t });
  }
  const urunSatislari = Array.from(urunMap.values()).sort((a, b) => b.adet - a.adet);

  // Nargile takibi
  let nargileAdet = 0;
  let nargileTutar = 0;
  const nargileSatislari: { ad: string; adet: number; tutar: number }[] = [];
  for (const u of urunSatislari) {
    if (u.ad.toLowerCase().includes("nargile")) {
      nargileAdet += u.adet;
      nargileTutar += u.tutar;
      nargileSatislari.push(u);
    }
  }

  // Masa bazlı
  const masaMap = new Map<number, { masaNo: number; toplam: number }>();
  for (const s of satislar) {
    const m = masaMap.get(s.masaNo);
    if (m) m.toplam += Number(s.toplam);
    else masaMap.set(s.masaNo, { masaNo: s.masaNo, toplam: Number(s.toplam) });
  }
  const masaBazli = Array.from(masaMap.values()).sort((a, b) => b.toplam - a.toplam);

  return NextResponse.json({
    tarih,
    gercekGelir: gercekGelir.toNumber(),
    toplamGider,
    netKar: gercekGelir.toNumber() - toplamGider,
    odemeTipleri: { NAKIT: tipler.NAKIT.toNumber(), KART: tipler.KART.toNumber(), IKRAM: tipler.IKRAM.toNumber(), DUZLEME: tipler.DUZLEME.toNumber() },
    ikramSayisi,
    duzlemeSayisi,
    nargileAdet,
    nargileTutar,
    nargileSatislari,
    urunSatislari,
    masaBazli,
    giderSayisi: giderler.length,
  });
}
