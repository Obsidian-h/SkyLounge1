import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const masaIdStr = searchParams.get("masaId");
  const durum = searchParams.get("durum");
  const baslangic = searchParams.get("baslangic");
  const bitis = searchParams.get("bitis");

  try {
    const where: Record<string, unknown> = {};
    if (masaIdStr) {
      const masaId = parseIntSafe(masaIdStr);
      if (masaId === null) {
        return NextResponse.json({ hata: "Geçersiz masaId" }, { status: 400 });
      }
      where.masaId = masaId;
    }
    if (durum) where.durum = durum;
    if (baslangic && bitis) {
      where.createdAt = {
        gte: new Date(baslangic),
        lt: new Date(bitis + "T23:59:59.999Z"),
      };
    }

    const siparisler = await prisma.siparis.findMany({
      where,
      include: {
        kalemler: {
          include: { urun: true },
        },
        kullanici: {
          select: { id: true, ad: true, rol: true },
        },
        masa: {
          select: { id: true, no: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(siparisler);
  } catch (error) {
    console.error("Siparişler listelenirken hata:", error);
    return NextResponse.json(
      { hata: "Siparişler listelenemedi" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await req.json();
  const { masaId, kalemler } = body;

  if (!masaId || !kalemler || !Array.isArray(kalemler) || kalemler.length === 0) {
    return NextResponse.json(
      { hata: "masaId ve en az bir kalem gerekli" },
      { status: 400 }
    );
  }

  try {
    // Ürün fiyatlarını al
    const urunIds = kalemler.map((k: { urunId: number }) => k.urunId);
    const urunler = await prisma.urun.findMany({
      where: { id: { in: urunIds }, aktif: true },
    });

    type UrunType = (typeof urunler)[number];
    const urunMap = new Map<number, UrunType>(urunler.map((u) => [u.id, u]));

    // Tüm ürünlerin mevcut olduğunu kontrol et
    for (const kalem of kalemler) {
      if (!urunMap.has(kalem.urunId)) {
        return NextResponse.json(
          { hata: `Ürün bulunamadı: ${kalem.urunId}` },
          { status: 400 }
        );
      }
    }

    // Transaction: masa kontrol + sipariş oluştur + masa durumunu güncelle
    const siparis = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Masanın var olduğunu transaction içinde kontrol et
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) {
        throw new Error(`Masa bulunamadı: ${masaId}`);
      }

      const yeniSiparis = await tx.siparis.create({
        data: {
          masaId,
          kullaniciId: kullanici.id,
          durum: "BEKLIYOR",
          kalemler: {
            create: kalemler.map((k: { urunId: number; adet: number; not?: string }) => ({
              urunId: k.urunId,
              adet: k.adet,
              not: k.not || null,
              birimFiyat: urunMap.get(k.urunId)!.fiyat,
            })),
          },
        },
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

      // Masa BOS ise ACIK yap
      if (masa.durum === "BOS") {
        await tx.masa.update({
          where: { id: masaId },
          data: { durum: "ACIK" },
        });
      }

      return yeniSiparis;
    });

    // Socket.io bildirimleri — room-scoped
    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("siparis:yeni", siparis);
      io.emit("masa:guncelle", { masaId: siparis.masa.id, durum: "ACIK" });

      // Mutfak yazdırma gereken kalemler
      const mutfakKalemleri = siparis.kalemler.filter(
        (k) => urunMap.get(k.urunId)?.mutfakYazdir
      );
      if (mutfakKalemleri.length > 0) {
        io.to("room:printer").emit("mutfak:yazdir", {
          masaNo: siparis.masa.no,
          garsonAd: siparis.kullanici.ad,
          kalemler: mutfakKalemleri.map((k) => ({
            ad: k.urun.ad,
            adet: k.adet,
            not: k.not || undefined,
          })),
          tarih: siparis.createdAt.toISOString(),
        });
      }
    }

    return NextResponse.json(siparis, { status: 201 });
  } catch (error) {
    console.error("Sipariş oluşturulurken hata:", error);
    return NextResponse.json(
      { hata: "Sipariş oluşturulamadı" },
      { status: 500 }
    );
  }
}
