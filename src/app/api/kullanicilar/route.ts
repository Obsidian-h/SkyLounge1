import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function GET(_req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  try {
    const kullanicilar = await prisma.kullanici.findMany({
      select: {
        id: true,
        ad: true,
        rol: true,
        aktif: true,
        createdAt: true,
      },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(kullanicilar);
  } catch (error) {
    console.error("Kullanıcılar listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Kullanıcılar listelenemedi" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["ADMIN", "KASA"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await req.json();
  const { ad, pin, rol } = body;

  if (!ad || !pin || !rol) {
    return NextResponse.json(
      { hata: "Ad, pin ve rol gerekli" },
      { status: 400 }
    );
  }

  if (!["GARSON", "KASA", "ADMIN"].includes(rol)) {
    return NextResponse.json({ hata: "Geçersiz rol" }, { status: 400 });
  }

  try {
    const hashedPin = await bcrypt.hash(pin, 10);

    const yeniKullanici = await prisma.kullanici.create({
      data: {
        ad,
        pin: hashedPin,
        rol,
      },
      select: {
        id: true,
        ad: true,
        rol: true,
        aktif: true,
        createdAt: true,
      },
    });

    return NextResponse.json(yeniKullanici, { status: 201 });
  } catch (error) {
    console.error("Kullanıcı oluşturulurken hata:", error);
    return NextResponse.json(
      { hata: "Kullanıcı oluşturulamadı" },
      { status: 500 }
    );
  }
}
