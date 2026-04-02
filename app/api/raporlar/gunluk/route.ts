import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const tarih = req.nextUrl.searchParams.get("tarih") || new Date().toISOString().split("T")[0];
  const bas = new Date(tarih); bas.setHours(0,0,0,0);
  const bit = new Date(tarih); bit.setDate(bit.getDate()+1); bit.setHours(0,0,0,0);

  const odemeler = await prisma.odeme.findMany({ where: { createdAt: { gte: bas, lt: bit } } });

  let toplam = new Decimal(0);
  const tipler = { NAKIT: new Decimal(0), KART: new Decimal(0), IKRAM: new Decimal(0), DUZLEME: new Decimal(0) };
  for (const o of odemeler) {
    toplam = toplam.add(new Decimal(o.tutar));
    tipler[o.tip] = tipler[o.tip].add(new Decimal(o.tutar));
  }

  return NextResponse.json({
    tarih, toplamOdeme: odemeler.length,
    toplamTutar: toplam.toNumber(),
    odemeTipleri: { NAKIT: tipler.NAKIT.toNumber(), KART: tipler.KART.toNumber(), IKRAM: tipler.IKRAM.toNumber(), DUZLEME: tipler.DUZLEME.toNumber() },
  });
}
