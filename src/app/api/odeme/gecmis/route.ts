import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tarih = searchParams.get("tarih");

  try {
    const where: Record<string, unknown> = {};

    if (tarih) {
      const gun = new Date(tarih);
      const gunSonu = new Date(tarih);
      gunSonu.setDate(gunSonu.getDate() + 1);

      where.createdAt = {
        gte: gun,
        lt: gunSonu,
      };
    }

    const odemeler = await prisma.odeme.findMany({
      where,
      include: {
        masa: true,
        kullanici: {
          select: { id: true, ad: true, rol: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(odemeler);
  } catch (error) {
    console.error("Ödeme geçmişi alınırken hata:", error);
    return NextResponse.json(
      { hata: "Ödeme geçmişi alınamadı" },
      { status: 500 }
    );
  }
}
