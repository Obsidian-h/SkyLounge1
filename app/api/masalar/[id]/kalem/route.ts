import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";
import { aktifGunTarih } from "@/lib/aktif-gun";

/**
 * Masadaki ürünler üzerinde işlem: sil, ikram, tasi, fiyat, toplu_tasi
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const gunTarih = await aktifGunTarih();

  const masaId = parseIntSafe((await params).id);
  if (!masaId) return NextResponse.json({ hata: "Geçersiz masa ID" }, { status: 400 });

  const { data: body, error } = await parseBody<{
    islem?: string;
    urunId?: number;
    adet?: number;
    hedefMasaId?: number;
    yeniFiyat?: number;
    birimFiyat?: number;
    kalemler?: Array<{ urunId: number; adet: number; birimFiyat?: number }>;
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
        const hedefKalemler: Array<{ urunId: number; adet: number; birimFiyat: number; not: string | null }> = [];

        for (const bk of body.kalemler!) {
          // birimFiyat varsa sadece o fiyattaki kalemleri bul
          const where: Record<string, unknown> = { urunId: bk.urunId, siparis: { masaId, durum: { not: "IPTAL" } } };
          if (bk.birimFiyat !== undefined) where.birimFiyat = bk.birimFiyat;

          const kalemler = await tx.siparisKalem.findMany({
            where, include: { urun: true }, orderBy: { id: "asc" },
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

          hedefKalemler.push({ urunId: bk.urunId, adet: bk.adet, birimFiyat: Number(kalemler[0].birimFiyat), not: kalemler[0].not || null });
          tasinanlar.push(`${bk.adet}x ${kalemler[0].urun.ad}`);
        }

        // Hedef masaya tek siparis olarak ekle
        await tx.siparis.create({
          data: {
            masaId: body.hedefMasaId!,
            kullaniciId: k.id,
            durum: "BEKLIYOR",
            kalemler: { create: hedefKalemler },
          },
        });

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

      const kalemWhere: Record<string, unknown> = { urunId, siparis: { masaId, durum: { not: "IPTAL" } } };
      if (body.birimFiyat !== undefined) kalemWhere.birimFiyat = body.birimFiyat;

      const kalemler = await tx.siparisKalem.findMany({
        where: kalemWhere,
        include: { urun: { include: { kategori: true } }, siparis: { include: { kullanici: { select: { ad: true } } } } },
        orderBy: { id: "asc" },
      });

      if (kalemler.length === 0) throw new Error("Ürün bulunamadı");
      const toplamMevcut = kalemler.reduce((t, k) => t + k.adet, 0);
      if (adet > toplamMevcut) throw new Error(`Yetersiz adet: ${toplamMevcut} mevcut, ${adet} istendi`);

      const birimFiyat = kalemler[0].birimFiyat;
      const urunAd = kalemler[0].urun.ad;

      // === FİYAT DEĞİŞTİR (adet bazlı — seçili kadar değişir, geri kalan eski fiyatta kalır) ===
      if (islem === "fiyat") {
        if (adet >= toplamMevcut) {
          // Tamamının fiyatı değişiyor
          for (const kalem of kalemler) {
            await tx.siparisKalem.update({ where: { id: kalem.id }, data: { birimFiyat: body.yeniFiyat! } });
          }
        } else {
          // Kısmi fiyat değişikliği — kalem bölünecek
          let kalan = adet;
          for (const kalem of kalemler) {
            if (kalan <= 0) break;
            const degisecek = Math.min(kalan, kalem.adet);

            if (degisecek >= kalem.adet) {
              // Tüm kalemi yeni fiyata güncelle
              await tx.siparisKalem.update({ where: { id: kalem.id }, data: { birimFiyat: body.yeniFiyat! } });
            } else {
              // Kalemi böl: eski fiyatla kalan + yeni fiyatla ayrılan
              await tx.siparisKalem.update({ where: { id: kalem.id }, data: { adet: kalem.adet - degisecek } });
              await tx.siparisKalem.create({
                data: { siparisId: kalem.siparisId, urunId: kalem.urunId, adet: degisecek, birimFiyat: body.yeniFiyat!, not: kalem.not },
              });
            }
            kalan -= degisecek;
          }
        }
        return { urunAd, islem, adet, masaDurum: "DOLU", hedefMasaId: undefined };
      }

      // === İKRAM: Ürünü kalemde bırak, sadece ödeme kaydı oluştur ===
      if (islem === "ikram") {
        const ikramTutar = Number(birimFiyat) * adet;
        const detayJson = JSON.stringify([{ urunId, adet, ad: urunAd }]);

        // Ikram kaydini dusur
        await tx.iptalKayit.create({
          data: {
            masaNo: masa.no, urunAd, kategoriAd: kalemler[0].urun.kategori?.ad || "",
            adet, birimFiyat, toplam: ikramTutar,
            islem: "IKRAM", yapanAd: k.ad,
            garsonAd: kalemler[0].siparis?.kullanici?.ad || "", gunTarih,
          },
        });

        await tx.odeme.create({
          data: { masaId, kullaniciId: k.id, tip: "IKRAM", tutar: ikramTutar, detay: detayJson },
        });
        await tx.odemeKayit.create({
          data: { masaNo: masa.no, tip: "IKRAM", tutar: ikramTutar, kasaAd: k.ad, detay: `${adet}x ${urunAd} ikram`, gunTarih },
        });

        const masaDurum = await masaTemizle(tx, masaId);
        return { urunAd, islem, adet, masaDurum, hedefMasaId: undefined };
      }

      // === SİL veya TAŞI: Ürünü kalemden çıkar ===
      // Silme ise kayıt düş
      if (islem === "sil") {
        await tx.iptalKayit.create({
          data: {
            masaNo: masa.no, urunAd, kategoriAd: kalemler[0].urun.kategori?.ad || "",
            adet, birimFiyat, toplam: Number(birimFiyat) * adet,
            islem: "SIL", yapanAd: k.ad,
            garsonAd: kalemler[0].siparis?.kullanici?.ad || "", gunTarih,
          },
        });
      }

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

        // Tasima kaydini dusur
        await tx.iptalKayit.create({
          data: {
            masaNo: masa.no, urunAd, kategoriAd: kalemler[0].urun.kategori?.ad || "",
            adet, birimFiyat, toplam: Number(birimFiyat) * adet,
            islem: "TASI", yapanAd: k.ad,
            garsonAd: `M${masa.no} → M${hedefMasa.no}`, gunTarih,
          },
        });

        await tx.siparis.create({
          data: {
            masaId: body.hedefMasaId!,
            kullaniciId: k.id,
            durum: "BEKLIYOR",
            kalemler: {
              create: [{ urunId, adet, birimFiyat: kalemler[0].birimFiyat, not: kalemler[0].not || null }],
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

    const mesajlar: Record<string, string> = { sil: "silindi", ikram: "ikram edildi", tasi: "taşındı", fiyat: `fiyatı ${body.yeniFiyat} TL olarak güncellendi` };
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

/**
 * Boş siparişleri temizle, masayı kapatma kontrolü yap.
 * Masa kapanır eğer:
 * 1. Masada hiç kalem kalmadıysa
 * 2. Ödenen toplam >= kalan ürün toplamı (düzleme sonrası taşıma gibi)
 */
async function masaTemizle(tx: Prisma.TransactionClient, masaId: number): Promise<string> {
  const masa = await tx.masa.findUnique({ where: { id: masaId } });
  if (!masa) return "BOS";

  // Tüm aktif siparişleri kalemlerle birlikte çek
  const siparisler = await tx.siparis.findMany({
    where: { masaId, durum: { not: "IPTAL" } },
    include: { kalemler: { include: { urun: { include: { kategori: true } } } }, kullanici: { select: { ad: true } } },
  });

  // Kalemi olmayan siparişleri sil
  for (const s of siparisler) {
    if (s.kalemler.length === 0) {
      await tx.siparis.delete({ where: { id: s.id } });
    }
  }

  // Kalan kalemler
  const kalanSiparisler = siparisler.filter(s => s.kalemler.length > 0);
  const toplamKalem = kalanSiparisler.reduce((t, s) => t + s.kalemler.length, 0);

  // Durum 1: Masada hiç ürün kalmadı
  if (toplamKalem === 0) {
    await masaKapat(tx, masaId, []);
    return "BOS";
  }

  // Durum 2: Ödenen >= kalan ürün toplamı (düzleme sonrası taşıma)
  let urunToplam = 0;
  for (const s of kalanSiparisler) for (const k of s.kalemler) urunToplam += Number(k.birimFiyat) * k.adet;

  const odemeler = await tx.odeme.findMany({ where: { masaId } });
  let odenenToplam = 0;
  for (const o of odemeler) odenenToplam += Number(o.tutar);

  if (odenenToplam >= urunToplam && urunToplam > 0) {
    // Aktif gun tarihini al
    const aktifGun = await tx.gunKayit.findFirst({ where: { durum: "ACIK" }, select: { tarih: true } });
    const gt = aktifGun?.tarih || null;
    // Satış kayıtları oluştur ve masayı kapat
    for (const s of kalanSiparisler) {
      for (const x of s.kalemler) {
        await tx.satisKayit.create({
          data: {
            masaNo: masa.no, urunAd: x.urun.ad, kategoriAd: x.urun.kategori?.ad || "",
            adet: x.adet, birimFiyat: x.birimFiyat,
            toplam: Number(x.birimFiyat) * x.adet, garsonAd: s.kullanici?.ad || "", gunTarih: gt,
            siparisTarih: s.createdAt,
          },
        });
      }
    }
    await masaKapat(tx, masaId, kalanSiparisler.map(s => s.id));
    return "BOS";
  }

  return "DOLU";
}

/** Masayı kapat — tüm siparişler, kalemler, ödemeler sil, masa BOS yap */
async function masaKapat(tx: Prisma.TransactionClient, masaId: number, sipIds: number[]) {
  if (sipIds.length === 0) {
    // Tüm siparişleri bul (iptal dahil)
    const tumSip = await tx.siparis.findMany({ where: { masaId }, select: { id: true } });
    sipIds = tumSip.map(s => s.id);
  }
  if (sipIds.length > 0) {
    await tx.siparisKalem.deleteMany({ where: { siparisId: { in: sipIds } } });
    await tx.siparis.deleteMany({ where: { id: { in: sipIds } } });
  }
  await tx.odeme.deleteMany({ where: { masaId } });
  await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
}


