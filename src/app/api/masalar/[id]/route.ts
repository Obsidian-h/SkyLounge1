import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe } from "@/lib/utils";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const masaId = parseIntSafe(id);
  if (masaId === null) {
    return NextResponse.json({ hata: "Geçersiz masa ID" }, { status: 400 });
  }

  try {
    const masa = await prisma.masa.findUnique({
      where: { id: masaId },
      include: {
        siparislar: {
          where: { durum: { not: "IPTAL" } },
          include: {
            kalemler: { include: { urun: true } },
            kullanici: { select: { id: true, ad: true, rol: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        odemeler: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!masa) {
      return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });
    }

    return NextResponse.json(masa);
  } catch (error) {
    console.error("Masa detayı alınırken hata:", error);
    return NextResponse.json({ hata: "Masa detayı alınamadı" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const masaId = parseIntSafe(id);
  if (masaId === null) {
    return NextResponse.json({ hata: "Geçersiz masa ID" }, { status: 400 });
  }

  const body = await req.json();
  const { durum } = body;

  if (!durum || !["BOS", "ACIK", "HESAP"].includes(durum)) {
    return NextResponse.json({ hata: "Geçersiz durum" }, { status: 400 });
  }

  try {
    const masa = await prisma.masa.update({
      where: { id: masaId },
      data: { durum },
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId: masa.id, durum: masa.durum });
    }

    return NextResponse.json(masa);
  } catch (error) {
    console.error("Masa güncellenirken hata:", error);
    return NextResponse.json({ hata: "Masa güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { id } = await params;
  const masaId = parseIntSafe(id);
  if (masaId === null) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });

  try {
    const masa = await prisma.masa.findUnique({
      where: { id: masaId },
      include: { siparislar: { where: { durum: { notIn: ["IPTAL", "TESLIM"] } } } },
    });
    if (!masa) return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });
    if (masa.siparislar.length > 0) return NextResponse.json({ hata: "Aktif siparişi olan masa silinemez" }, { status: 400 });

    // Tüm bağlı verileri temizle (IPTAL dahil)
    const tumSiparisler = await prisma.siparis.findMany({ where: { masaId }, select: { id: true } });
    const sipIds = tumSiparisler.map((s) => s.id);
    if (sipIds.length > 0) {
      await prisma.siparisKalem.deleteMany({ where: { siparisId: { in: sipIds } } });
      await prisma.siparis.deleteMany({ where: { id: { in: sipIds } } });
    }
    await prisma.odeme.deleteMany({ where: { masaId } });
    await prisma.masa.delete({ where: { id: masaId } });

    const io = getIO();
    if (io) io.emit("masa:guncelle", { masaId, durum: "BOS" });
    return NextResponse.json({ basarili: true });
  } catch (error) {
    console.error("Masa silinirken hata:", error);
    return NextResponse.json({ hata: "Masa silinemedi" }, { status: 500 });
  }
}
