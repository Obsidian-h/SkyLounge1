import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";

export async function GET(_req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  try {
    const masalar = await prisma.masa.findMany({
      orderBy: { no: "asc" },
    });

    return NextResponse.json(masalar);
  } catch (error) {
    console.error("Masalar listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Masalar listelenemedi" },
      { status: 500 }
    );
  }
}
