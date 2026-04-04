import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });

  const masa = await prisma.masa.findUnique({
    where: { id },
    include: {
      siparislar: {
        where: { durum: { not: "IPTAL" } },
        include: { kalemler: { include: { urun: true } }, kullanici: { select: { id: true, ad: true } } },
        orderBy: { createdAt: "desc" },
      },
      odemeler: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!masa) return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });

  // İptal siparişleri ayrı çek (bugünkü)
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const iptalSiparislar = await prisma.siparis.findMany({
    where: { masaId: id, durum: "IPTAL", createdAt: { gte: bugun } },
    include: { kalemler: { include: { urun: true } }, kullanici: { select: { id: true, ad: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ ...masa, iptalSiparislar });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const { data: body, error } = await parseBody<{ durum?: string }>(req);
  if (error) return error;
  if (!body.durum || !["BOS", "DOLU"].includes(body.durum)) return NextResponse.json({ hata: "Geçersiz durum" }, { status: 400 });
  const masa = await prisma.masa.update({ where: { id }, data: { durum: body.durum as "BOS" | "DOLU" } });
  const io = getIO();
  if (io) io.emit("masa:guncelle", { masaId: masa.id, durum: masa.durum });
  return NextResponse.json(masa);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const masa = await prisma.masa.findUnique({ where: { id }, include: { siparislar: { where: { durum: { notIn: ["IPTAL", "TESLIM"] } } } } });
  if (!masa) return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });
  if (masa.siparislar.length > 0) return NextResponse.json({ hata: "Aktif siparişi olan masa silinemez" }, { status: 400 });
  const tumSip = await prisma.siparis.findMany({ where: { masaId: id }, select: { id: true } });
  const ids = tumSip.map(s => s.id);
  if (ids.length > 0) {
    await prisma.siparisKalem.deleteMany({ where: { siparisId: { in: ids } } });
    await prisma.siparis.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.odeme.deleteMany({ where: { masaId: id } });
  await prisma.masa.delete({ where: { id } });
  return NextResponse.json({ basarili: true });
}
