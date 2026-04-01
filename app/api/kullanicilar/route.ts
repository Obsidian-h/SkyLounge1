import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function GET() {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const data = await prisma.kullanici.findMany({
    select: { id: true, ad: true, rol: true, aktif: true, createdAt: true },
    orderBy: { id: "asc" },
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { ad, pin, rol } = await req.json();
  if (!ad || !pin || !rol) return NextResponse.json({ hata: "Ad, pin, rol gerekli" }, { status: 400 });
  if (!["GARSON", "KASA", "ADMIN"].includes(rol)) return NextResponse.json({ hata: "Geçersiz rol" }, { status: 400 });
  const hash = await bcrypt.hash(pin, 10);
  const yeni = await prisma.kullanici.create({
    data: { ad, pin: hash, rol },
    select: { id: true, ad: true, rol: true, aktif: true, createdAt: true },
  });
  return NextResponse.json(yeni, { status: 201 });
}
