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
  if (body.sira !== undefined) data.sira = body.sira;
  if (body.aktif !== undefined) data.aktif = body.aktif;
  const kat = await prisma.kategori.update({ where: { id }, data });
  return NextResponse.json(kat);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  await prisma.kategori.update({ where: { id }, data: { aktif: false } });
  return NextResponse.json({ basarili: true });
}
