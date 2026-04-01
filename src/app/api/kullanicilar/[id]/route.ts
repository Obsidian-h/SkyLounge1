import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";
import bcrypt from "bcryptjs";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const kullaniciId = parseIntSafe(id);
  if (kullaniciId === null) {
    return NextResponse.json({ hata: "Geçersiz kullanıcı ID" }, { status: 400 });
  }
  const body = await req.json();
  const { ad, pin, rol, aktif } = body;

  const data: Record<string, unknown> = {};
  if (ad !== undefined) data.ad = ad;
  if (rol !== undefined) data.rol = rol;
  if (aktif !== undefined) data.aktif = aktif;

  if (pin !== undefined) {
    data.pin = await bcrypt.hash(pin, 10);
  }

  try {
    const guncellenen = await prisma.kullanici.update({
      where: { id: kullaniciId },
      data,
      select: {
        id: true,
        ad: true,
        rol: true,
        aktif: true,
        createdAt: true,
      },
    });

    return NextResponse.json(guncellenen);
  } catch (error) {
    console.error("Kullanıcı güncellenirken hata:", error);
    return NextResponse.json(
      { hata: "Kullanıcı güncellenemedi" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const kullaniciId = parseIntSafe(id);
  if (kullaniciId === null) {
    return NextResponse.json({ hata: "Geçersiz kullanıcı ID" }, { status: 400 });
  }

  try {
    // Kullanıcının siparişlerini kontrol et
    const siparisler = await prisma.siparis.findMany({
      where: { kullaniciId },
    });

    if (siparisler.length > 0) {
      // Aktif siparişi varsa silinemez
      return NextResponse.json(
        { hata: "Bu kullanıcının aktif siparişleri var, önce siparişleri kapatın" },
        { status: 400 }
      );
    }

    // Ödemelerini sil sonra kullanıcıyı sil
    await prisma.odeme.deleteMany({ where: { kullaniciId } });
    const silinen = await prisma.kullanici.delete({
      where: { id: kullaniciId },
    });

    return NextResponse.json({ basarili: true, silinen: silinen.ad });
  } catch (error) {
    console.error("Kullanıcı silinirken hata:", error);
    return NextResponse.json(
      { hata: "Kullanıcı silinemedi" },
      { status: 500 }
    );
  }
}
