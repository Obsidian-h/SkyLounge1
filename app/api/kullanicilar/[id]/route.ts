import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe, parseBody } from "@/lib/utils";
import bcrypt from "bcryptjs";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const { data: body, error } = await parseBody(req);
  if (error) return error;
  const data: Record<string, unknown> = {};
  if (body.ad !== undefined) data.ad = body.ad;
  if (body.rol !== undefined) data.rol = body.rol;
  if (body.aktif !== undefined) data.aktif = body.aktif;
  if (body.pin !== undefined) data.pin = await bcrypt.hash(String(body.pin), 10);
  const u = await prisma.kullanici.update({
    where: { id }, data,
    select: { id: true, ad: true, rol: true, aktif: true, createdAt: true },
  });
  return NextResponse.json(u);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  await prisma.kullanici.update({ where: { id }, data: { aktif: false },
    select: { id: true, ad: true, rol: true, aktif: true } });
  return NextResponse.json({ basarili: true });
}
