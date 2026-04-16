import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseBody } from "@/lib/utils";
import { gunAraligi } from "@/lib/tarih";
import { aktifGunTarih } from "@/lib/aktif-gun";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const tarih = req.nextUrl.searchParams.get("tarih");
  const bas = req.nextUrl.searchParams.get("bas");
  const bit = req.nextUrl.searchParams.get("bit");

  // Tarih araligi sorgusu (admin raporlar icin)
  if (bas && bit) {
    const tarihler: string[] = [];
    const d = new Date(bas);
    const bitD = new Date(bit);
    while (d <= bitD) { tarihler.push(d.toISOString().split("T")[0]); d.setDate(d.getDate() + 1); }

    const { bas: basD } = gunAraligi(bas);
    const { bit: bitD2 } = gunAraligi(bit);

    const [giderlerGt, giderlerEski] = await Promise.all([
      prisma.gider.findMany({ where: { gunTarih: { in: tarihler } }, orderBy: { createdAt: "desc" } }),
      prisma.gider.findMany({ where: { gunTarih: null, createdAt: { gte: basD, lt: bitD2 } }, orderBy: { createdAt: "desc" } }),
    ]);
    const giderler = [...giderlerGt, ...giderlerEski];
    return NextResponse.json(giderler.map(g => ({ ...g, tutar: Number(g.tutar) })));
  }

  // Tek gun sorgusu
  const t = tarih || new Date().toISOString().split("T")[0];
  const { bas: basD, bit: bitD2 } = gunAraligi(t);

  const [giderlerGt, giderlerEski] = await Promise.all([
    prisma.gider.findMany({ where: { gunTarih: t }, orderBy: { createdAt: "desc" } }),
    prisma.gider.findMany({ where: { gunTarih: null, createdAt: { gte: basD, lt: bitD2 } }, orderBy: { createdAt: "desc" } }),
  ]);
  const giderler = [...giderlerGt, ...giderlerEski];
  return NextResponse.json(giderler.map(g => ({ ...g, tutar: Number(g.tutar) })));
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { data: body, error } = await parseBody<{ aciklama?: string; tutar?: number; kategori?: string; tip?: string; gunTarih?: string }>(req);
  if (error) return error;
  if (!body.aciklama || !body.tutar || body.tutar <= 0)
    return NextResponse.json({ hata: "Açıklama ve tutar gerekli" }, { status: 400 });

  const gunTarih = body.gunTarih || await aktifGunTarih() || new Date().toISOString().split("T")[0];
  const tip = body.tip === "AYLIK" ? "AYLIK" : "GUNLUK";

  const gider = await prisma.gider.create({
    data: { aciklama: body.aciklama, tutar: body.tutar, kategori: body.kategori || "Genel", tip, gunTarih },
  });
  return NextResponse.json({ ...gider, tutar: Number(gider.tutar) }, { status: 201 });
}
