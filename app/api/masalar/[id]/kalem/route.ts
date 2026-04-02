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
 *
 * İkram: Ürün kalemde kalır ama Odeme kaydı oluşur → "ödenmiş" görünür
 * Sil: Ürün kalemden silinir, ödeme oluşmaz
 * Taşı: Ürün kalemden silinir, hedef masaya yeni sipariş oluşur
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
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) throw new Error("Masa bulunamadı");

      // Bu masadaki ilgili ürünün kalemlerini bul
      const kalemler = await tx.siparisKalem.findMany({
        where: {
          urunId,
          siparis: { masaId, durum: { not: "IPTAL" } },
        },
        include: { urun: { include: { kategori: true } }, siparis: { include: { kullanici: { select: { ad: true } } } } },
        orderBy: { id: "asc" },
      });

      const toplamMevcut = kalemler.reduce((t, k) => t + k.adet, 0);
      if (adet > toplamMevcut) throw new Error(`Yetersiz adet: ${toplamMevcut} mevcut, ${adet} istendi`);

      const birimFiyat = kalemler[0].birimFiyat;
      const urunAd = kalemler[0].urun.ad;

      // === İKRAM: Ürünü kalemde bırak, sadece ödeme kaydı oluştur ===
      if (islem === "ikram") {
        const ikramTutar = Number(birimFiyat) * adet;
        const detayJson = JSON.stringify([{ urunId, adet, ad: urunAd }]);

        // Geçici ödeme (masa kapanınca silinecek)
        await tx.odeme.create({
          data: { masaId, kullaniciId: k.id, tip: "IKRAM", tutar: ikramTutar, detay: detayJson },
        });
        // Kalıcı ödeme (raporlama)
        await tx.odemeKayit.create({
          data: { masaNo: masa.no, tip: "IKRAM", tutar: ikramTutar, kasaAd: k.ad, detay: `${adet}x ${urunAd} ikram` },
        });

        // Masa kapanması kontrolü: toplam ödeme >= toplam ürün tutarı mı?
        const tamamen = await masaKapanmaKontrol(tx, masaId);

        return { urunAd, islem, adet, masaDurum: tamamen ? "BOS" : "DOLU", hedefMasaId: undefined };
      }

      // === SİL veya TAŞI: Ürünü kalemden çıkar ===
      let kalan = adet;
      for (const kalem of kalemler) {
        if (kalan <= 0) break;
        const dusmesi = Math.min(kalan, kalem.adet);

        if (dusmesi >= kalem.adet) {
          await tx.siparisKalem.delete({ where: { id: kalem.id } });
        } else {
          await tx.siparisKalem.update({ where: { id: kalem.id }, data: { adet: kalem.adet - dusmesi } });
        }
        kalan -= dusmesi;
      }

      if (islem === "tasi") {
        const hedefMasa = await tx.masa.findUnique({ where: { id: body.hedefMasaId! } });
        if (!hedefMasa) throw new Error("Hedef masa bulunamadı");

        await tx.siparis.create({
          data: {
            masaId: body.hedefMasaId!,
            kullaniciId: k.id,
            durum: "BEKLIYOR",
            kalemler: {
              create: [{ urunId, adet, birimFiyat, not: `Masa ${masa.no}'den taşındı` }],
            },
          },
        });

        if (hedefMasa.durum === "BOS") {
          await tx.masa.update({ where: { id: body.hedefMasaId! }, data: { durum: "DOLU" } });
        }
      }

      // Boş siparişleri temizle
      const kalanSiparisler = await tx.siparis.findMany({
        where: { masaId, durum: { not: "IPTAL" } },
        include: { kalemler: true },
      });
      for (const s of kalanSiparisler) {
        if (s.kalemler.length === 0) {
          await tx.siparis.delete({ where: { id: s.id } });
        }
      }

      // Masada aktif sipariş kaldı mı?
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

/**
 * Masa toplam ödeme >= toplam ürün tutarı ise masayı kapat
 */
async function masaKapanmaKontrol(tx: Prisma.TransactionClient, masaId: number): Promise<boolean> {
  const siparisler = await tx.siparis.findMany({
    where: { masaId, durum: { not: "IPTAL" } },
    include: { kalemler: { include: { urun: { include: { kategori: true } } } }, kullanici: { select: { ad: true } } },
  });

  let toplamTutar = 0;
  for (const s of siparisler) for (const k of s.kalemler) toplamTutar += Number(k.birimFiyat) * k.adet;

  const odemeler = await tx.odeme.findMany({ where: { masaId } });
  let toplamOdenen = 0;
  for (const o of odemeler) toplamOdenen += Number(o.tutar);

  if (toplamOdenen >= toplamTutar && toplamTutar > 0) {
    // Kalıcı satış kayıtları
    for (const s of siparisler) {
      for (const x of s.kalemler) {
        await tx.satisKayit.create({
          data: {
            masaNo: (await tx.masa.findUnique({ where: { id: masaId } }))!.no,
            urunAd: x.urun.ad,
            kategoriAd: x.urun.kategori?.ad || "",
            adet: x.adet,
            birimFiyat: x.birimFiyat,
            toplam: Number(x.birimFiyat) * x.adet,
            garsonAd: s.kullanici?.ad || "",
          },
        });
      }
    }

    // Temizle
    const sipIds = siparisler.map(s => s.id);
    if (sipIds.length) {
      await tx.siparisKalem.deleteMany({ where: { siparisId: { in: sipIds } } });
      await tx.siparis.deleteMany({ where: { id: { in: sipIds } } });
    }
    await tx.odeme.deleteMany({ where: { masaId } });
    await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
    return true;
  }

  return false;
}
