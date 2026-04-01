import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET() {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  try {
    const ayarlar = await prisma.ayar.findMany();
    const obj: Record<string, string> = {};
    for (const a of ayarlar) obj[a.anahtar] = a.deger;
    return NextResponse.json(obj);
  } catch { return NextResponse.json({}); }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const body = await req.json();
  try {
    for (const [anahtar, deger] of Object.entries(body)) {
      await prisma.ayar.upsert({
        where: { anahtar },
        update: { deger: String(deger) },
        create: { anahtar, deger: String(deger) },
      });
    }
    return NextResponse.json({ basarili: true });
  } catch (error) {
    console.error("Ayar kaydedilirken hata:", error);
    return NextResponse.json({ hata: "Kaydedilemedi" }, { status: 500 });
  }
}
