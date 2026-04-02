import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseBody } from "@/lib/utils";

export async function GET() {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const ayarlar = await prisma.ayar.findMany();
  const obj: Record<string, string> = {};
  for (const a of ayarlar) obj[a.anahtar] = a.deger;
  return NextResponse.json(obj);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { data: body, error } = await parseBody(req);
  if (error) return error;
  for (const [anahtar, deger] of Object.entries(body)) {
    await prisma.ayar.upsert({ where: { anahtar }, update: { deger: String(deger) }, create: { anahtar, deger: String(deger) } });
  }
  return NextResponse.json({ basarili: true });
}
