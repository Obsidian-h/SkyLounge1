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
  const kategoriId = parseIntSafe(id);
  if (kategoriId === null) {
    return NextResponse.json({ hata: "Geçersiz kategori ID" }, { status: 400 });
  }
  const body = await req.json();
  const { ad, sira, aktif } = body;

  const data: Record<string, unknown> = {};
  if (ad !== undefined) data.ad = ad;
  if (sira !== undefined) data.sira = sira;
  if (aktif !== undefined) data.aktif = aktif;

  try {
    const kategori = await prisma.kategori.update({
      where: { id: kategoriId },
      data,
    });

    return NextResponse.json(kategori);
  } catch (error) {
    console.error("Kategori güncellenirken hata:", error);
    return NextResponse.json(
      { hata: "Kategori güncellenemedi" },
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
  const kategoriId = parseIntSafe(id);
  if (kategoriId === null) {
    return NextResponse.json({ hata: "Geçersiz kategori ID" }, { status: 400 });
  }

  try {
    const kategori = await prisma.kategori.update({
      where: { id: kategoriId },
      data: { aktif: false },
    });

    return NextResponse.json(kategori);
  } catch (error) {
    console.error("Kategori silinirken hata:", error);
    return NextResponse.json(
      { hata: "Kategori silinemedi" },
      { status: 500 }
    );
  }
}
