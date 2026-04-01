import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe } from "@/lib/utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const siparisId = parseIntSafe(id);
  if (siparisId === null) {
    return NextResponse.json({ hata: "Geçersiz sipariş ID" }, { status: 400 });
  }

  const body = await req.json();
  const { durum } = body;

  if (!durum || !["BEKLIYOR", "HAZIRLANIYOR", "HAZIR", "TESLIM", "IPTAL"].includes(durum)) {
    return NextResponse.json({ hata: "Geçersiz durum" }, { status: 400 });
  }

  try {
    const siparis = await prisma.siparis.update({
      where: { id: siparisId },
      data: { durum },
      include: {
        kalemler: { include: { urun: true } },
        kullanici: { select: { id: true, ad: true, rol: true } },
        masa: true,
      },
    });

    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("siparis:guncelle", {
        siparisId: siparis.id,
        durum: siparis.durum,
      });
    }

    // İptal edildiyse: masada başka aktif sipariş kaldı mı kontrol et
    if (durum === "IPTAL") {
      const kalanSiparis = await prisma.siparis.count({
        where: { masaId: siparis.masaId, durum: { not: "IPTAL" } },
      });

      if (kalanSiparis === 0) {
        // Tüm siparişler iptal — masayı temizle
        const siparisIds = await prisma.siparis.findMany({
          where: { masaId: siparis.masaId },
          select: { id: true },
        });
        const ids = siparisIds.map((s) => s.id);

        if (ids.length > 0) {
          await prisma.siparisKalem.deleteMany({ where: { siparisId: { in: ids } } });
          await prisma.siparis.deleteMany({ where: { id: { in: ids } } });
        }
        await prisma.odeme.deleteMany({ where: { masaId: siparis.masaId } });
        await prisma.masa.update({
          where: { id: siparis.masaId },
          data: { durum: "BOS" },
        });

        if (io) {
          io.emit("masa:guncelle", { masaId: siparis.masaId, durum: "BOS" });
        }
      }
    }

    return NextResponse.json(siparis);
  } catch (error) {
    console.error("Sipariş güncellenirken hata:", error);
    return NextResponse.json({ hata: "Sipariş güncellenemedi" }, { status: 500 });
  }
}
