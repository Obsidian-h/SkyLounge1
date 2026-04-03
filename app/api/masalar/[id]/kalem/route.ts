import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";

/**
 * Masadaki ürünler üzerinde işlem: sil, ikram, tasi, fiyat, toplu_tasi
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
    yeniFiyat?: number;
    kalemler?: Array<{ urunId: number; adet: number }>;
  }>(req);
  if (error) return error;

  const { islem } = body;
  if (!islem) return NextResponse.json({ hata: "islem gerekli" }, { status: 400 });

  // Toplu taşıma — birden fazla ürünü aynı anda taşı
  if (islem === "toplu_tasi") {
    if (!body.kalemler?.length || !body.hedefMasaId)
      return NextResponse.json({ hata: "kalemler ve hedefMasaId gerekli" }, { status: 400 });

    try {
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const masa = await tx.masa.findUnique({ where: { id: masaId } });
        if (!masa) throw new Error("Masa bulunamadı");
        const hedefMasa = await tx.masa.findUnique({ where: { id: body.hedefMasaId! } });
        if (!hedefMasa) throw new Error("Hedef masa bulunamadı");

        const tasinanlar: string[] = [];

        for (const bk of body.kalemler!) {
          const kalemler = await tx.siparisKalem.findMany({
            where: { urunId: bk.urunId, siparis: { masaId, durum: { not: "IPTAL" } } },
            include: { urun: true },
            orderBy: { id: "asc" },
          });
          if (kalemler.length === 0) throw new Error(`Ürün bulunamadı: ${bk.urunId}`);
          const toplamMevcut = kalemler.reduce((t, k) => t + k.adet, 0);
          if (bk.adet > toplamMevcut) throw new Error(`${kalemler[0].urun.ad}: yetersiz adet`);

          // Kalemden düş
          let kalan = bk.adet;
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

          // Hedef masaya ekle
          await tx.siparis.create({
            data: {
              masaId: body.hedefMasaId!,
              kullaniciId: k.id,
              durum: "BEKLIYOR",
              kalemler: {
                create: [{ urunId: bk.urunId, adet: bk.adet, birimFiyat: kalemler[0].birimFiyat, not: `M${masa.no}'den taşındı` }],
              },
            },
          });

          tasinanlar.push(`${bk.adet}x ${kalemler[0].urun.ad}`);
        }

        // Hedef masayı DOLU yap
        if (hedefMasa.durum === "BOS") {
          await tx.masa.update({ where: { id: body.hedefMasaId! }, data: { durum: "DOLU" } });
        }

        // Kaynak masa temizliği
        const masaDurum = await masaTemizle(tx, masaId);
        return { tasinanlar, masaDurum };
      });

      const io = getIO();
      if (io) {
        io.emit("masa:guncelle", { masaId, durum: result.masaDurum });
        io.emit("masa:guncelle", { masaId: body.hedefMasaId, durum: "DOLU" });
      }
      return NextResponse.json({ basarili: true, mesaj: `${result.tasinanlar.join(", ")} taşındı`, masaDurum: result.masaDurum });
    } catch (e) {
      return NextResponse.json({ hata: e instanceof Error ? e.message : "Taşıma yapılamadı" }, { status: 400 });
    }
  }

  // Tekil işlemler — urunId ve adet zorunlu
  const { urunId, adet } = body;
  if (!urunId || !adet || adet < 1)
    return NextResponse.json({ hata: "urunId ve adet gerekli" }, { status: 400 });
  if (!["sil", "ikram", "tasi", "fiyat"].includes(islem))
    return NextResponse.json({ hata: "Geçersiz işlem" }, { status: 400 });
  if (islem === "tasi" && !body.hedefMasaId)
    return NextResponse.json({ hata: "Taşıma için hedefMasaId gerekli" }, { status: 400 });
  if (islem === "fiyat" && (body.yeniFiyat === undefined || body.yeniFiyat < 0))
    return NextResponse.json({ hata: "Geçerli fiyat gerekli" }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) throw new Error("Masa bulunamadı");

      const kalemler = await tx.siparisKalem.findMany({
        where: { urunId, siparis: { masaId, durum: { not: "IPTAL" } } },
        include: { urun: { include: { kategori: true } }, siparis: { include: { kullanici: { select: { ad: true } } } } },
        orderBy: { id: "asc" },
      });

      if (kalemler.length === 0) throw new Error("Ürün bulunamadı");
      const toplamMevcut = kalemler.reduce((t, k) => t + k.adet, 0);
      if (adet > toplamMevcut) throw new Error(`Yetersiz adet: ${toplamMevcut} mevcut, ${adet} istendi`);

      const birimFiyat = kalemler[0].birimFiyat;
      const urunAd = kalemler[0].urun.ad;

      // === FİYAT DEĞİŞTİR ===
      if (islem === "fiyat") {
        for (const kalem of kalemler) {
          await tx.siparisKalem.update({ where: { id: kalem.id }, data: { birimFiyat: body.yeniFiyat! } });
        }
        return { urunAd, islem, adet: toplamMevcut, masaDurum: "DOLU", hedefMasaId: undefined };
      }

      // === İKRAM: Ürünü kalemde bırak, sadece ödeme kaydı oluştur ===
      if (islem === "ikram") {
        const ikramTutar = Number(birimFiyat) * adet;
        const detayJson = JSON.stringify([{ urunId, adet, ad: urunAd }]);

        await tx.odeme.create({
          data: { masaId, kullaniciId: k.id, tip: "IKRAM", tutar: ikramTutar, detay: detayJson },
        });
        await tx.odemeKayit.create({
          data: { masaNo: masa.no, tip: "IKRAM", tutar: ikramTutar, kasaAd: k.ad, detay: `${adet}x ${urunAd} ikram` },
        });

        const tamamen = await masaKapanmaKontrol(tx, masaId, masa.no);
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
              create: [{ urunId, adet, birimFiyat, not: `M${masa.no}'den taşındı` }],
            },
          },
        });

        if (hedefMasa.durum === "BOS") {
          await tx.masa.update({ where: { id: body.hedefMasaId! }, data: { durum: "DOLU" } });
        }
      }

      const masaDurum = await masaTemizle(tx, masaId);
      return { urunAd, islem, adet, masaDurum, hedefMasaId: body.hedefMasaId };
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId, durum: result.masaDurum });
      if (result.hedefMasaId) {
        io.emit("masa:guncelle", { masaId: result.hedefMasaId, durum: "DOLU" });
      }
    }

    const mesajlar: Record<string, string> = { sil: "silindi", ikram: "ikram edildi", tasi: "taşındı", fiyat: `fiyatı ${body.yeniFiyat}₺ olarak güncellendi` };
    return NextResponse.json({
      basarili: true,
      mesaj: `${result.adet}x ${result.urunAd} ${mesajlar[result.islem] || "işlendi"}`,
      masaDurum: result.masaDurum,
    });
  } catch (e) {
    console.error("Kalem işlem hatası:", e);
    return NextResponse.json({ hata: e instanceof Error ? e.message : "İşlem yapılamadı" }, { status: 400 });
  }
}

/** Boş siparişleri temizle, masada hiç kalem kalmadıysa BOS yap */
async function masaTemizle(tx: Prisma.TransactionClient, masaId: number): Promise<string> {
  // Tüm aktif siparişleri kalemlerle birlikte çek
  const siparisler = await tx.siparis.findMany({
    where: { masaId, durum: { not: "IPTAL" } },
    include: { kalemler: true },
  });

  // Kalemi olmayan siparişleri sil
  for (const s of siparisler) {
    if (s.kalemler.length === 0) {
      await tx.siparis.delete({ where: { id: s.id } });
    }
  }

  // Toplam kalan kalem sayısı
  const toplamKalem = siparisler.reduce((t, s) => t + s.kalemler.length, 0);

  if (toplamKalem === 0) {
    // Masada hiç ürün kalmadı → temizle ve kapat
    // İptal siparişleri de temizle
    const tumSiparisler = await tx.siparis.findMany({ where: { masaId }, select: { id: true } });
    const ids = tumSiparisler.map(s => s.id);
    if (ids.length > 0) {
      await tx.siparisKalem.deleteMany({ where: { siparisId: { in: ids } } });
      await tx.siparis.deleteMany({ where: { id: { in: ids } } });
    }
    await tx.odeme.deleteMany({ where: { masaId } });
    await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
    return "BOS";
  }
  return "DOLU";
}

/** Toplam ödeme >= toplam ürün tutarı ise masayı kapat */
async function masaKapanmaKontrol(tx: Prisma.TransactionClient, masaId: number, masaNo: number): Promise<boolean> {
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
    for (const s of siparisler) {
      for (const x of s.kalemler) {
        await tx.satisKayit.create({
          data: {
            masaNo,
            urunAd: x.urun.ad, kategoriAd: x.urun.kategori?.ad || "",
            adet: x.adet, birimFiyat: x.birimFiyat,
            toplam: Number(x.birimFiyat) * x.adet,
            garsonAd: s.kullanici?.ad || "",
          },
        });
      }
    }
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
