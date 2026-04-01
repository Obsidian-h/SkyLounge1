import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";

export async function GET(_req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  try {
    const masalar = await prisma.masa.findMany({
      orderBy: { no: "asc" },
      include: {
        siparislar: {
          where: { durum: { not: "IPTAL" } },
          select: { id: true },
        },
      },
    });

    // Masa durumunu otomatik düzelt: sipariş yoksa BOS yap (tek sorgu)
    const bozukMasaIds = masalar
      .filter((m) => m.durum !== "BOS" && m.siparislar.length === 0)
      .map((m) => m.id);

    if (bozukMasaIds.length > 0) {
      await prisma.masa.updateMany({
        where: { id: { in: bozukMasaIds } },
        data: { durum: "BOS" },
      });
      for (const masa of masalar) {
        if (bozukMasaIds.includes(masa.id)) masa.durum = "BOS";
      }
    }

    // siparislar field'ını response'dan çıkar
    const temizMasalar = masalar.map(({ siparislar, ...m }) => m);
    return NextResponse.json(temizMasalar);
  } catch (error) {
    console.error("Masalar listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Masalar listelenemedi" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const body = await req.json();
  const { no, ad, alan } = body;
  if (!no) return NextResponse.json({ hata: "Masa no gerekli" }, { status: 400 });

  try {
    const masa = await prisma.masa.create({
      data: { no: Number(no), ad: ad || null, alan: alan || "Genel" },
    });
    const io = getIO();
    if (io) io.emit("masa:guncelle", { masaId: masa.id, durum: "BOS" });
    return NextResponse.json(masa, { status: 201 });
  } catch {
    return NextResponse.json({ hata: "Bu masa no zaten var" }, { status: 400 });
  }
}
