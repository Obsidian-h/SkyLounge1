import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const tarih = req.nextUrl.searchParams.get("tarih");
  const where: Record<string, unknown> = {};
  if (tarih) {
    const gun = new Date(tarih);
    const sonraki = new Date(tarih);
    sonraki.setDate(sonraki.getDate() + 1);
    where.createdAt = { gte: gun, lt: sonraki };
  }
  const data = await prisma.odeme.findMany({
    where, include: { masa: true, kullanici: { select: { id: true, ad: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(data);
}
