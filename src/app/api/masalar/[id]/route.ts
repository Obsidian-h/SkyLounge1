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
    });

    if (!masa) {
      return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });
    }

    // Masa açıkken tüm siparişler (sadece IPTAL hariç, TESLIM dahil — hesap için lazım)
    const siparislar = await prisma.siparis.findMany({
      where: {
        masaId,
        durum: { not: "IPTAL" },
        ...(masa.sonAcilis ? { createdAt: { gte: masa.sonAcilis } } : {}),
      },
      include: {
        kalemler: {
          include: { urun: true },
        },
        kullanici: {
          select: { id: true, ad: true, rol: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Sadece bu oturumdaki ödemeler (sonAcilis'tan sonra)
    const odemelerWhere: Record<string, unknown> = { masaId };
    if (masa.sonAcilis) {
      odemelerWhere.createdAt = { gte: masa.sonAcilis };
    }

    const odemeler = await prisma.odeme.findMany({
      where: odemelerWhere,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      ...masa,
      siparislar,
      odemeler,
    });
  } catch (error) {
    console.error("Masa detayı alınırken hata:", error);
    return NextResponse.json(
      { hata: "Masa detayı alınamadı" },
      { status: 500 }
    );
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
    const masa = await prisma.$transaction(async (tx) => {
      const mevcutMasa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!mevcutMasa) {
        throw new Error("Masa bulunamadı");
      }

      const updateData: Record<string, unknown> = { durum };

      // BOS'tan ACIK'a geçişte sonAcilis güncelle
      if (mevcutMasa.durum === "BOS" && durum === "ACIK") {
        updateData.sonAcilis = new Date();
      }

      return tx.masa.update({
        where: { id: masaId },
        data: updateData,
      });
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId: masa.id, durum: masa.durum });
    }

    return NextResponse.json(masa);
  } catch (error) {
    console.error("Masa güncellenirken hata:", error);
    return NextResponse.json(
      { hata: "Masa güncellenemedi" },
      { status: 500 }
    );
  }
}
