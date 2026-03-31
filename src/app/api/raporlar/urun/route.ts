import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const baslangic = searchParams.get("baslangic");
  const bitis = searchParams.get("bitis");

  if (!baslangic || !bitis) {
    return NextResponse.json(
      { hata: "baslangic ve bitis tarihleri gerekli" },
      { status: 400 }
    );
  }

  const baslangicTarih = new Date(baslangic);
  baslangicTarih.setHours(0, 0, 0, 0);
  const bitisTarih = new Date(bitis);
  bitisTarih.setDate(bitisTarih.getDate() + 1);
  bitisTarih.setHours(0, 0, 0, 0);

  try {
    // Get all siparis kalemleri in the date range (excluding cancelled)
    const kalemler = await prisma.siparisKalem.findMany({
      where: {
        siparis: {
          createdAt: {
            gte: baslangicTarih,
            lt: bitisTarih,
          },
          durum: { not: "IPTAL" },
        },
      },
      include: {
        urun: {
          include: { kategori: true },
        },
      },
    });

    // Aggregate by urun
    const urunMap = new Map<
      number,
      {
        urunId: number;
        urunAd: string;
        kategoriAd: string;
        toplamAdet: number;
        toplamTutar: Decimal;
      }
    >();

    for (const kalem of kalemler) {
      const key = kalem.urunId;
      if (!urunMap.has(key)) {
        urunMap.set(key, {
          urunId: kalem.urun.id,
          urunAd: kalem.urun.ad,
          kategoriAd: kalem.urun.kategori.ad,
          toplamAdet: 0,
          toplamTutar: new Decimal(0),
        });
      }
      const entry = urunMap.get(key)!;
      entry.toplamAdet += kalem.adet;
      entry.toplamTutar = entry.toplamTutar.add(
        new Decimal(kalem.birimFiyat).mul(kalem.adet)
      );
    }

    const urunBazli = Array.from(urunMap.values())
      .sort((a, b) => b.toplamAdet - a.toplamAdet)
      .map((u) => ({
        urunId: u.urunId,
        urunAd: u.urunAd,
        kategoriAd: u.kategoriAd,
        toplamAdet: u.toplamAdet,
        toplamTutar: u.toplamTutar.toNumber(),
      }));

    return NextResponse.json({
      baslangic,
      bitis,
      urunBazli,
    });
  } catch (error) {
    console.error("Ürün raporu alınırken hata:", error);
    return NextResponse.json(
      { hata: "Ürün raporu alınamadı" },
      { status: 500 }
    );
  }
}
