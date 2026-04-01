import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET() {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const data = await prisma.kategori.findMany({
    where: { aktif: true },
    include: { _count: { select: { urunler: { where: { aktif: true } } } } },
    orderBy: { sira: "asc" },
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { ad, sira } = await req.json();
  if (!ad) return NextResponse.json({ hata: "Ad gerekli" }, { status: 400 });
  const kat = await prisma.kategori.create({ data: { ad, sira: sira ?? 0 } });
  return NextResponse.json(kat, { status: 201 });
}
