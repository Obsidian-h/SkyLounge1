import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe, parseBody } from "@/lib/utils";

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
  const { data: body, error } = await parseBody<{ ad?: string; fiyat?: number; kategoriId?: number; sira?: number }>(req);
  if (error) return error;
  if (!body.ad || body.fiyat === undefined || !body.kategoriId) return NextResponse.json({ hata: "Ad, fiyat, kategoriId gerekli" }, { status: 400 });
  const urun = await prisma.urun.create({ data: { ad: body.ad, fiyat: body.fiyat, kategoriId: body.kategoriId, sira: body.sira ?? 0 }, include: { kategori: true } });
  return NextResponse.json(urun, { status: 201 });
}
