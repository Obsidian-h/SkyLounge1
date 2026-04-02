import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const where: Record<string, unknown> = {};
  const masaIdStr = sp.get("masaId");
  const durum = sp.get("durum");
  if (masaIdStr) { const mid = parseIntSafe(masaIdStr); if (!mid) return NextResponse.json({ hata: "Geçersiz masaId" }, { status: 400 }); where.masaId = mid; }
  if (durum) where.durum = durum;
  const data = await prisma.siparis.findMany({
    where, include: { kalemler: { include: { urun: true } }, kullanici: { select: { id: true, ad: true } }, masa: { select: { id: true, no: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { data: body, error } = await parseBody<{ masaId?: number; kalemler?: Array<{ urunId: number; adet: number; not?: string }> }>(req);
  if (error) return error;
  const { masaId, kalemler } = body;
  if (!masaId || !kalemler?.length) return NextResponse.json({ hata: "masaId ve kalemler gerekli" }, { status: 400 });

  const urunIds = kalemler.map((x: { urunId: number }) => x.urunId);
  const urunler = await prisma.urun.findMany({ where: { id: { in: urunIds }, aktif: true } });
  const urunMap = new Map(urunler.map((u) => [u.id, u]));
  for (const x of kalemler) { if (!urunMap.has(x.urunId)) return NextResponse.json({ hata: `Ürün bulunamadı: ${x.urunId}` }, { status: 400 }); }

  try {
    const siparis = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) throw new Error("Masa bulunamadı");

      const s = await tx.siparis.create({
        data: {
          masaId, kullaniciId: k.id,
          kalemler: { create: kalemler.map((x: { urunId: number; adet: number; not?: string }) => ({ urunId: x.urunId, adet: x.adet, not: x.not || null, birimFiyat: urunMap.get(x.urunId)!.fiyat })) },
        },
        include: { kalemler: { include: { urun: true } }, kullanici: { select: { id: true, ad: true } }, masa: true },
      });

      if (masa.durum === "BOS") await tx.masa.update({ where: { id: masaId }, data: { durum: "DOLU" } });
      return s;
    });

    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("siparis:yeni", siparis);
      io.emit("masa:guncelle", { masaId: siparis.masa.id, durum: "DOLU" });
      // Mutfak fişi
      io.to("room:printer").emit("mutfak:yazdir", {
        masaNo: siparis.masa.no,
        garsonAd: siparis.kullanici.ad,
        kalemler: siparis.kalemler.map(x => ({ ad: x.urun.ad, adet: x.adet, not: x.not || undefined })),
        tarih: siparis.createdAt.toISOString(),
      });
    }
    return NextResponse.json(siparis, { status: 201 });
  } catch (e) {
    console.error("Sipariş hatası:", e);
    return NextResponse.json({ hata: "Sipariş oluşturulamadı" }, { status: 500 });
  }
}
