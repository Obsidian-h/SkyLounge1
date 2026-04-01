import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const urunId = parseIntSafe(id);
  if (urunId === null) {
    return NextResponse.json({ hata: "Geçersiz ürün ID" }, { status: 400 });
  }
  const body = await req.json();
  const { ad, fiyat, kategoriId, mutfakYazdir, aktif, sira } = body;

  const data: Record<string, unknown> = {};
  if (ad !== undefined) data.ad = ad;
  if (fiyat !== undefined) data.fiyat = fiyat;
  if (kategoriId !== undefined) data.kategoriId = kategoriId;
  if (mutfakYazdir !== undefined) data.mutfakYazdir = mutfakYazdir;
  if (aktif !== undefined) data.aktif = aktif;
  if (sira !== undefined) data.sira = sira;
  if ("stok" in body) data.stok = body.stok;

  try {
    const urun = await prisma.urun.update({
      where: { id: urunId },
      data,
      include: { kategori: true },
    });

    return NextResponse.json(urun);
  } catch (error) {
    console.error("Ürün güncellenirken hata:", error);
    return NextResponse.json(
      { hata: "Ürün güncellenemedi" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const urunId = parseIntSafe(id);
  if (urunId === null) {
    return NextResponse.json({ hata: "Geçersiz ürün ID" }, { status: 400 });
  }

  try {
    const urun = await prisma.urun.update({
      where: { id: urunId },
      data: { aktif: false },
    });

    return NextResponse.json(urun);
  } catch (error) {
    console.error("Ürün silinirken hata:", error);
    return NextResponse.json(
      { hata: "Ürün silinemedi" },
      { status: 500 }
    );
  }
}
