import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const kategoriId = searchParams.get("kategoriId");

  try {
    const where: Record<string, unknown> = { aktif: true };
    if (kategoriId) {
      const kid = parseIntSafe(kategoriId);
      if (kid === null) {
        return NextResponse.json({ hata: "Geçersiz kategoriId" }, { status: 400 });
      }
      where.kategoriId = kid;
    }

    const urunler = await prisma.urun.findMany({
      where,
      include: { kategori: true },
      orderBy: { sira: "asc" },
    });

    return NextResponse.json(urunler);
  } catch (error) {
    console.error("Ürünler listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Ürünler listelenemedi" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await req.json();
  const { ad, fiyat, kategoriId, mutfakYazdir, sira } = body;

  if (!ad || fiyat === undefined || !kategoriId) {
    return NextResponse.json(
      { hata: "Ad, fiyat ve kategoriId gerekli" },
      { status: 400 }
    );
  }

  try {
    const urun = await prisma.urun.create({
      data: {
        ad,
        fiyat,
        kategoriId,
        mutfakYazdir: mutfakYazdir ?? true,
        sira: sira ?? 0,
      },
      include: { kategori: true },
    });

    return NextResponse.json(urun, { status: 201 });
  } catch (error) {
    console.error("Ürün oluşturulurken hata:", error);
    return NextResponse.json(
      { hata: "Ürün oluşturulamadı" },
      { status: 500 }
    );
  }
}
