import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const katId = req.nextUrl.searchParams.get("kategoriId");
  const where: Record<string, unknown> = { aktif: true };
  if (katId) {
    const kid = parseIntSafe(katId);
    if (!kid) return NextResponse.json({ hata: "Geçersiz kategoriId" }, { status: 400 });
    where.kategoriId = kid;
  }
  const data = await prisma.urun.findMany({ where, include: { kategori: true }, orderBy: { sira: "asc" } });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { ad, fiyat, kategoriId, sira } = await req.json();
  if (!ad || fiyat === undefined || !kategoriId) return NextResponse.json({ hata: "Ad, fiyat, kategoriId gerekli" }, { status: 400 });
  const urun = await prisma.urun.create({ data: { ad, fiyat, kategoriId, sira: sira ?? 0 }, include: { kategori: true } });
  return NextResponse.json(urun, { status: 201 });
}
