import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseBody } from "@/lib/utils";
import { gunAraligi } from "@/lib/tarih";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const tarih = req.nextUrl.searchParams.get("tarih") || new Date().toISOString().split("T")[0];
  const { bas, bit } = gunAraligi(tarih);

  const giderler = await prisma.gider.findMany({
    where: { createdAt: { gte: bas, lt: bit } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(giderler);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { data: body, error } = await parseBody<{ aciklama?: string; tutar?: number; kategori?: string }>(req);
  if (error) return error;
  if (!body.aciklama || !body.tutar || body.tutar <= 0)
    return NextResponse.json({ hata: "Açıklama ve tutar gerekli" }, { status: 400 });

  const gider = await prisma.gider.create({
    data: { aciklama: body.aciklama, tutar: body.tutar, kategori: body.kategori || "Genel" },
  });
  return NextResponse.json(gider, { status: 201 });
}
