import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { gunAraligi } from "@/lib/tarih";
import { Decimal } from "@prisma/client/runtime/library";

// Aktif gunu getir veya tum gun kayitlarini listele
export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const liste = req.nextUrl.searchParams.get("liste");
  if (liste === "1") {
    const kayitlar = await prisma.gunKayit.findMany({ orderBy: { acilisTarih: "desc" }, take: 90 });
    return NextResponse.json(kayitlar.map(g => ({
      ...g, nakit: g.nakit ? Number(g.nakit) : null, kart: g.kart ? Number(g.kart) : null,
      ikram: g.ikram ? Number(g.ikram) : null, duzleme: g.duzleme ? Number(g.duzleme) : null,
      toplam: g.toplam ? Number(g.toplam) : null,
    })));
  }

  const aktif = await prisma.gunKayit.findFirst({ where: { durum: "ACIK" } });
  return NextResponse.json({ aktifGun: aktif ? { ...aktif, nakit: aktif.nakit ? Number(aktif.nakit) : null } : null });
}

// Gun ac
export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const body = await req.json();
  const tarih = body.tarih as string;
  if (!tarih) return NextResponse.json({ hata: "Tarih gerekli" }, { status: 400 });

  // Zaten acik gun var mi?
  const aktif = await prisma.gunKayit.findFirst({ where: { durum: "ACIK" } });
  if (aktif) return NextResponse.json({ hata: "Zaten açık bir gün var. Önce gün sonunu alın." }, { status: 400 });

  const gun = await prisma.gunKayit.create({ data: { tarih, kasaAd: k.ad } });
  return NextResponse.json(gun);
}

// Gun kapat (gun sonu)
export async function PATCH(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const body = await req.json();
  const tarih = body.tarih as string; // kapanış tarihi
  const notlar = body.notlar as string | undefined;

  const aktif = await prisma.gunKayit.findFirst({ where: { durum: "ACIK" } });
  if (!aktif) return NextResponse.json({ hata: "Açık gün bulunamadı" }, { status: 400 });

  // Gunun satis verilerini hesapla - gunTarih + eski kayitlar
  const { bas, bit } = gunAraligi(aktif.tarih);
  const [odemeGt, odemeEski] = await Promise.all([
    prisma.odemeKayit.findMany({ where: { gunTarih: aktif.tarih } }),
    prisma.odemeKayit.findMany({ where: { gunTarih: null, createdAt: { gte: bas, lt: bit } } }),
  ]);
  const odemeKayitlar = [...odemeGt, ...odemeEski];
  const tipler = { NAKIT: new Decimal(0), KART: new Decimal(0), IKRAM: new Decimal(0), DUZLEME: new Decimal(0) };

  for (const o of odemeKayitlar) {
    const t = o.tip as keyof typeof tipler;
    if (tipler[t] !== undefined) tipler[t] = tipler[t].add(new Decimal(o.tutar));
  }

  const toplam = tipler.NAKIT.add(tipler.KART).add(tipler.IKRAM).add(tipler.DUZLEME);

  const guncellenmis = await prisma.gunKayit.update({
    where: { id: aktif.id },
    data: {
      durum: "KAPALI",
      kapanisTarih: tarih ? new Date() : new Date(),
      nakit: tipler.NAKIT,
      kart: tipler.KART,
      ikram: tipler.IKRAM,
      duzleme: tipler.DUZLEME,
      toplam,
      notlar,
      kasaAd: k.ad,
    },
  });

  return NextResponse.json({
    ...guncellenmis,
    nakit: Number(guncellenmis.nakit), kart: Number(guncellenmis.kart),
    ikram: Number(guncellenmis.ikram), duzleme: Number(guncellenmis.duzleme),
    toplam: Number(guncellenmis.toplam),
  });
}
