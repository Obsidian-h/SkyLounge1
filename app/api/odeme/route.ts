import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseBody } from "@/lib/utils";
import { Decimal } from "@prisma/client/runtime/library";

interface OdemeBody {
  masaId?: number;
  tip?: string;
  tutar?: number;
  kalemler?: Array<{ urunId: number; adet: number }>;
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { data: body, error } = await parseBody<OdemeBody>(req);
  if (error) return error;
  const { masaId, tip } = body;
  if (!masaId || !tip || !["NAKIT", "KART", "IKRAM", "DUZLEME"].includes(tip))
    return NextResponse.json({ hata: "masaId ve ödeme tipi gerekli" }, { status: 400 });

  const rawTutar = Number(body.tutar) || 0;
  if (isNaN(rawTutar) || rawTutar < 0) return NextResponse.json({ hata: "Geçersiz tutar" }, { status: 400 });
  let odemeTutar = rawTutar;
  if (tip !== "IKRAM" && tip !== "DUZLEME" && odemeTutar <= 0)
    return NextResponse.json({ hata: "Geçerli tutar gerekli" }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) throw new Error("Masa bulunamadı");
      if (masa.durum === "BOS") throw new Error("Masa boş");

      const siparisler = await tx.siparis.findMany({
        where: { masaId, durum: { not: "IPTAL" } },
        include: {
          kalemler: { include: { urun: { include: { kategori: true } } } },
          kullanici: { select: { ad: true } },
        },
      });

      let toplamTutar = new Decimal(0);
      const tumKalemler = siparisler.flatMap(s => s.kalemler);
      for (const x of tumKalemler) toplamTutar = toplamTutar.add(new Decimal(x.birimFiyat).mul(x.adet));

      const odemeler = await tx.odeme.findMany({ where: { masaId } });
      let oncekiOdenen = new Decimal(0);
      for (const o of odemeler) oncekiOdenen = oncekiOdenen.add(new Decimal(o.tutar));

      const kalanTutar = toplamTutar.sub(oncekiOdenen);

      // Seçili ürün toplamını SERVER-SIDE hesapla (client'a güvenme)
      // Aynı üründen farklı fiyatlı kalemler olabilir (fiyat değiştirilmişse)
      // Her kalem için toplam mevcut adeti ve fiyatı bul, en uygun eşleşmeyi yap
      let seciliToplam = 0;
      if (body.kalemler && body.kalemler.length > 0) {
        for (const bk of body.kalemler) {
          // Aynı urunId'ye sahip tüm kalemleri topla, ağırlıklı ortalama fiyat hesapla
          const eslesenler = tumKalemler.filter(tk => tk.urunId === bk.urunId);
          if (eslesenler.length === 0) continue;
          let toplamAdet = 0;
          let toplamTutar = 0;
          for (const e of eslesenler) { toplamAdet += e.adet; toplamTutar += Number(e.birimFiyat) * e.adet; }
          const ortFiyat = toplamAdet > 0 ? toplamTutar / toplamAdet : 0;
          seciliToplam += ortFiyat * bk.adet;
        }
      }
      const secimliBiOdeme = seciliToplam > 0;

      // İkram
      if (tip === "IKRAM") {
        if (odemeTutar > 0) {
          odemeTutar = Math.min(odemeTutar, kalanTutar.toNumber());
        } else {
          odemeTutar = Math.max(0, kalanTutar.toNumber());
        }
      }

      // Düzleme
      if (tip === "DUZLEME") {
        if (odemeTutar <= 0 || odemeTutar > kalanTutar.toNumber())
          throw new Error("Düzleme tutarı kalan miktardan fazla olamaz");
      }

      // Fazla ödeme kontrolü
      if (tip !== "IKRAM" && tip !== "DUZLEME") {
        const limit = secimliBiOdeme ? new Decimal(seciliToplam) : kalanTutar;
        if (new Decimal(odemeTutar).gt(limit))
          throw new Error(`Tutar ${secimliBiOdeme ? "seçili ürün toplamından" : "kalan miktardan"} fazla olamaz`);
      }

      // Detay
      let detay: string;
      if (body.kalemler && body.kalemler.length > 0) {
        const kalemDetay = body.kalemler.map(bk => {
          const urun = tumKalemler.find(tk => tk.urunId === bk.urunId);
          return { urunId: bk.urunId, adet: bk.adet, ad: urun?.urun.ad || "" };
        });
        detay = JSON.stringify(kalemDetay);
      } else {
        detay = tumKalemler.map(x => `${x.adet}x ${x.urun.ad}`).join(", ");
      }

      // Ana ödeme
      const tipCast = tip as "NAKIT" | "KART" | "IKRAM" | "DUZLEME";
      await tx.odeme.create({
        data: { masaId, kullaniciId: k.id, tip: tipCast, tutar: new Decimal(odemeTutar), detay },
      });
      await tx.odemeKayit.create({
        data: { masaNo: masa.no, tip: tipCast, tutar: new Decimal(odemeTutar), kasaAd: k.ad, detay },
      });

      // Otomatik düzleme: seçili toplam > ödenen → fark düzlenir
      let duzlemeTutar = 0;
      if (secimliBiOdeme && tip !== "DUZLEME" && tip !== "IKRAM") {
        const fark = seciliToplam - odemeTutar;
        if (fark > 0.5) {
          duzlemeTutar = fark;
          const duzDetay = `Otomatik düzleme (${odemeTutar} TL ödendi, ${seciliToplam} TL seçili)`;
          await tx.odeme.create({
            data: { masaId, kullaniciId: k.id, tip: "DUZLEME", tutar: new Decimal(duzlemeTutar), detay: duzDetay },
          });
          await tx.odemeKayit.create({
            data: { masaNo: masa.no, tip: "DUZLEME", tutar: new Decimal(duzlemeTutar), kasaAd: k.ad, detay: duzDetay },
          });
        }
      }

      // Toplam kontrol
      const toplamOdenen = oncekiOdenen.add(new Decimal(odemeTutar)).add(new Decimal(duzlemeTutar));
      const tamamen = toplamOdenen.gte(toplamTutar);

      let guncelMasa = masa;
      if (tamamen) {
        for (const s of siparisler) {
          for (const x of s.kalemler) {
            await tx.satisKayit.create({
              data: {
                masaNo: masa.no, urunAd: x.urun.ad,
                kategoriAd: x.urun.kategori?.ad || "",
                adet: x.adet, birimFiyat: x.birimFiyat,
                toplam: new Decimal(x.birimFiyat).mul(x.adet),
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
        guncelMasa = await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
      }

      return { guncelMasa, tamamen, duzlemeTutar };
    });

    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("odeme:yapildi", { masaId: result.guncelMasa.id, tutar: odemeTutar, tip });
      io.emit("masa:guncelle", { masaId: result.guncelMasa.id, durum: result.guncelMasa.durum });
    }
    return NextResponse.json({
      basarili: true,
      tamamen: result.tamamen,
      duzlemeTutar: result.duzlemeTutar,
    }, { status: 201 });
  } catch (e) {
    console.error("Ödeme hatası:", e);
    return NextResponse.json({ hata: e instanceof Error ? e.message : "Ödeme yapılamadı" }, { status: 400 });
  }
}
