import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET(_req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  try {
    const kategoriler = await prisma.kategori.findMany({
      where: { aktif: true },
      include: {
        _count: {
          select: { urunler: { where: { aktif: true } } },
        },
      },
      orderBy: { sira: "asc" },
    });

    return NextResponse.json(kategoriler);
  } catch (error) {
    console.error("Kategoriler listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Kategoriler listelenemedi" },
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
  const { ad, sira } = body;

  if (!ad) {
    return NextResponse.json(
      { hata: "Kategori adı gerekli" },
      { status: 400 }
    );
  }

  try {
    const kategori = await prisma.kategori.create({
      data: {
        ad,
        sira: sira ?? 0,
      },
    });

    return NextResponse.json(kategori, { status: 201 });
  } catch (error) {
    console.error("Kategori oluşturulurken hata:", error);
    return NextResponse.json(
      { hata: "Kategori oluşturulamadı" },
      { status: 500 }
    );
  }
}
