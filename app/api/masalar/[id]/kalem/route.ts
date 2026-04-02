import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";

/**
 * Masadaki ürünler üzerinde işlem: sil, ikram, taşı
 *
 * POST body:
 * - islem: "sil" | "ikram" | "tasi"
 * - urunId: number
 * - adet: number (kaç tane etkilenecek)
 * - hedefMasaId?: number (sadece "tasi" için)
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const masaId = parseIntSafe((await params).id);
  if (!masaId) return NextResponse.json({ hata: "Geçersiz masa ID" }, { status: 400 });

  const { data: body, error } = await parseBody<{
    islem?: string;
    urunId?: number;
    adet?: number;
    hedefMasaId?: number;
  }>(req);
  if (error) return error;

  const { islem, urunId, adet } = body;
  if (!islem || !urunId || !adet || adet < 1)
    return NextResponse.json({ hata: "islem, urunId ve adet gerekli" }, { status: 400 });
  if (!["sil", "ikram", "tasi"].includes(islem))
    return NextResponse.json({ hata: "Geçersiz işlem" }, { status: 400 });
  if (islem === "tasi" && !body.hedefMasaId)
    return NextResponse.json({ hata: "Taşıma için hedefMasaId gerekli" }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Bu masadaki ilgili ürünün kalemlerini bul
      const kalemler = await tx.siparisKalem.findMany({
        where: {
          urunId,
          siparis: { masaId, durum: { not: "IPTAL" } },
        },
        include: { urun: { include: { kategori: true } }, siparis: { include: { kullanici: { select: { ad: true } } } } },
        orderBy: { id: "asc" },
      });

      // Toplam mevcut adedi hesapla
      const toplamMevcut = kalemler.reduce((t, k) => t + k.adet, 0);
      if (adet > toplamMevcut) throw new Error(`Yetersiz adet: ${toplamMevcut} mevcut, ${adet} istendi`);

      // Kalemlerden istenen miktarı düş
      let kalan = adet;
      const etkilenen: typeof kalemler = [];

      for (const kalem of kalemler) {
        if (kalan <= 0) break;
        const dusmesi = Math.min(kalan, kalem.adet);
        etkilenen.push(kalem);

        if (dusmesi >= kalem.adet) {
          // Tüm kalemi sil
          await tx.siparisKalem.delete({ where: { id: kalem.id } });
        } else {
          // Adeti düşür
          await tx.siparisKalem.update({ where: { id: kalem.id }, data: { adet: kalem.adet - dusmesi } });
        }
        kalan -= dusmesi;
      }

      const birimFiyat = kalemler[0].birimFiyat;
      const urunAd = kalemler[0].urun.ad;

      // İşlem bazlı ek aksiyonlar
      if (islem === "ikram") {
        // İkram olarak kaydet (kalıcı rapor)
        const ikramTutar = Number(birimFiyat) * adet;
        await tx.odeme.create({
          data: { masaId, kullaniciId: k.id, tip: "IKRAM", tutar: ikramTutar, detay: `${adet}x ${urunAd} ikram` },
        });
        await tx.odemeKayit.create({
          data: {
            masaNo: (await tx.masa.findUnique({ where: { id: masaId } }))!.no,
            tip: "IKRAM",
            tutar: ikramTutar,
            kasaAd: k.ad,
            detay: `${adet}x ${urunAd} ikram`,
          },
        });
      }

      if (islem === "tasi") {
        // Hedef masaya sipariş oluştur
        const hedefMasa = await tx.masa.findUnique({ where: { id: body.hedefMasaId! } });
        if (!hedefMasa) throw new Error("Hedef masa bulunamadı");

        await tx.siparis.create({
          data: {
            masaId: body.hedefMasaId!,
            kullaniciId: k.id,
            durum: "BEKLIYOR",
            kalemler: {
              create: [{ urunId, adet, birimFiyat, not: `Masa ${(await tx.masa.findUnique({ where: { id: masaId } }))!.no}'den taşındı` }],
            },
          },
        });

        // Hedef masayı DOLU yap
        if (hedefMasa.durum === "BOS") {
          await tx.masa.update({ where: { id: body.hedefMasaId! }, data: { durum: "DOLU" } });
        }
      }

      // Kaynak masada kalan sipariş var mı kontrol et
      const kalanSiparisler = await tx.siparis.findMany({
        where: { masaId, durum: { not: "IPTAL" } },
        include: { kalemler: true },
      });
      // Kalemi olmayan siparişleri temizle
      for (const s of kalanSiparisler) {
        if (s.kalemler.length === 0) {
          await tx.siparis.delete({ where: { id: s.id } });
        }
      }

      // Masada hiç aktif sipariş kalmadıysa boşalt
      const aktifSiparis = await tx.siparis.count({ where: { masaId, durum: { not: "IPTAL" }, kalemler: { some: {} } } });
      let masaDurum = "DOLU";
      if (aktifSiparis === 0) {
        await tx.odeme.deleteMany({ where: { masaId } });
        await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
        masaDurum = "BOS";
      }

      return { urunAd, islem, adet, masaDurum, hedefMasaId: body.hedefMasaId };
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId, durum: result.masaDurum });
      if (result.islem === "tasi" && result.hedefMasaId) {
        io.emit("masa:guncelle", { masaId: result.hedefMasaId, durum: "DOLU" });
      }
    }

    return NextResponse.json({
      basarili: true,
      mesaj: `${result.adet}x ${result.urunAd} ${
        result.islem === "sil" ? "silindi" : result.islem === "ikram" ? "ikram edildi" : "taşındı"
      }`,
      masaDurum: result.masaDurum,
    });
  } catch (e) {
    console.error("Kalem işlem hatası:", e);
    return NextResponse.json({ hata: e instanceof Error ? e.message : "İşlem yapılamadı" }, { status: 400 });
  }
}
