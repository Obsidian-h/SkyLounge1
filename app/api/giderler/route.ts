import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseBody } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const tarih = sp.get("tarih") || new Date().toISOString().split("T")[0];
  const bas = new Date(tarih); bas.setHours(0, 0, 0, 0);
  const bit = new Date(tarih); bit.setDate(bit.getDate() + 1); bit.setHours(0, 0, 0, 0);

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
