import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const baslangic = searchParams.get("baslangic");
  const bitis = searchParams.get("bitis");

  const where: Record<string, unknown> = {};
  if (baslangic && bitis) {
    where.tarih = { gte: new Date(baslangic), lte: new Date(bitis + "T23:59:59") };
  }

  try {
    const giderler = await prisma.gider.findMany({ where, orderBy: { tarih: "desc" } });
    return NextResponse.json(giderler);
  } catch (error) {
    console.error("Giderler alınamadı:", error);
    return NextResponse.json({ hata: "Giderler alınamadı" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const body = await req.json();
  const { aciklama, tutar, kategori, tarih } = body;

  if (!aciklama || !tutar || tutar <= 0) {
    return NextResponse.json({ hata: "Açıklama ve tutar gerekli" }, { status: 400 });
  }

  try {
    const gider = await prisma.gider.create({
      data: {
        aciklama,
        tutar,
        kategori: kategori || "Diger",
        tarih: tarih ? new Date(tarih) : new Date(),
      },
    });
    return NextResponse.json(gider, { status: 201 });
  } catch (error) {
    console.error("Gider eklenemedi:", error);
    return NextResponse.json({ hata: "Gider eklenemedi" }, { status: 500 });
  }
}
