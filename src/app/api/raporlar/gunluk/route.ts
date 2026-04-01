import { NextRequest, NextResponse } from "next/server";
import { OdemeTip } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tarih = searchParams.get("tarih") || new Date().toISOString().split("T")[0];

  const gunBaslangic = new Date(tarih);
  gunBaslangic.setHours(0, 0, 0, 0);
  const gunBitis = new Date(tarih);
  gunBitis.setDate(gunBitis.getDate() + 1);
  gunBitis.setHours(0, 0, 0, 0);

  try {
    // Get all siparisler for the day
    const siparisler = await prisma.siparis.findMany({
      where: {
        createdAt: {
          gte: gunBaslangic,
          lt: gunBitis,
        },
        durum: { not: "IPTAL" },
      },
      include: {
        kalemler: true,
        masa: true,
      },
    });

    // Get all odemeler for the day
    const odemeler = await prisma.odeme.findMany({
      where: {
        createdAt: {
          gte: gunBaslangic,
          lt: gunBitis,
        },
      },
      include: {
        masa: true,
      },
    });

    // Calculate totals
    const toplamSiparis = siparisler.length;

    let toplamTutar = new Decimal(0);
    for (const odeme of odemeler) {
      toplamTutar = toplamTutar.add(new Decimal(odeme.tutar));
    }

    // Breakdown by payment type
    const odemeTipleri: Record<OdemeTip, Decimal> = {
      NAKIT: new Decimal(0),
      KART: new Decimal(0),
      IKRAM: new Decimal(0),
    };

    // İkram sayısını ayrıca hesapla
    let ikramSayisi = 0;
    for (const odeme of odemeler) {
      if (odeme.tip === "IKRAM") {
        ikramSayisi++;
      }
      odemeTipleri[odeme.tip] = odemeTipleri[odeme.tip].add(
        new Decimal(odeme.tutar)
      );
    }

    // Masa bazli summary
    const masaMap = new Map<number, { masaNo: number; siparisAdedi: number; toplam: Decimal }>();

    for (const siparis of siparisler) {
      const masaNo = siparis.masa.no;
      if (!masaMap.has(masaNo)) {
        masaMap.set(masaNo, { masaNo, siparisAdedi: 0, toplam: new Decimal(0) });
      }
      const entry = masaMap.get(masaNo)!;
      entry.siparisAdedi++;
      for (const kalem of siparis.kalemler) {
        entry.toplam = entry.toplam.add(
          new Decimal(kalem.birimFiyat).mul(kalem.adet)
        );
      }
    }

    const masaBazli = Array.from(masaMap.values())
      .sort((a, b) => a.masaNo - b.masaNo)
      .map((m) => ({
        masaNo: m.masaNo,
        siparisAdedi: m.siparisAdedi,
        toplam: m.toplam.toNumber(),
      }));

    return NextResponse.json({
      tarih,
      toplamSiparis,
      toplamTutar: toplamTutar.toNumber(),
      odemeTipleri: {
        NAKIT: odemeTipleri.NAKIT.toNumber(),
        KART: odemeTipleri.KART.toNumber(),
        IKRAM: odemeTipleri.IKRAM.toNumber(),
      },
      ikramSayisi,
      masaBazli,
    });
  } catch (error) {
    console.error("Günlük rapor alınırken hata:", error);
    return NextResponse.json(
      { hata: "Günlük rapor alınamadı" },
      { status: 500 }
    );
  }
}
