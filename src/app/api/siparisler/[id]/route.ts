import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe } from "@/lib/utils";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA"]);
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
        kalemler: {
          include: { urun: true },
        },
        kullanici: {
          select: { id: true, ad: true, rol: true },
        },
        masa: true,
      },
    });

    // Room-scoped emit: sadece kasa'ya gönder
    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("siparis:guncelle", {
        siparisId: siparis.id,
        durum: siparis.durum,
      });
    }

    return NextResponse.json(siparis);
  } catch (error) {
    console.error("Sipariş güncellenirken hata:", error);
    return NextResponse.json(
      { hata: "Sipariş güncellenemedi" },
      { status: 500 }
    );
  }
}
