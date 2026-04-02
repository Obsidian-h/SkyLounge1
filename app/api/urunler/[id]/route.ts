import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe, parseBody } from "@/lib/utils";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const { data: body, error } = await parseBody(req);
  if (error) return error;
  const data: Record<string, unknown> = {};
  if (body.ad !== undefined) data.ad = body.ad;
  if (body.fiyat !== undefined) data.fiyat = body.fiyat;
  if (body.kategoriId !== undefined) data.kategoriId = body.kategoriId;
  if (body.aktif !== undefined) data.aktif = body.aktif;
  if (body.sira !== undefined) data.sira = body.sira;
  const urun = await prisma.urun.update({ where: { id }, data, include: { kategori: true } });
  return NextResponse.json(urun);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  await prisma.urun.update({ where: { id }, data: { aktif: false } });
  return NextResponse.json({ basarili: true });
}
