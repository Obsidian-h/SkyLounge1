import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseBody } from "@/lib/utils";
import { Decimal } from "@prisma/client/runtime/library";

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { data: body, error } = await parseBody<{ masaId?: number; tip?: string; tutar?: number; kalemler?: Array<{ urunId: number; adet: number }>; seciliToplam?: number }>(req);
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
      for (const s of siparisler) for (const x of s.kalemler) toplamTutar = toplamTutar.add(new Decimal(x.birimFiyat).mul(x.adet));

      const odemeler = await tx.odeme.findMany({ where: { masaId } });
      let oncekiOdenen = new Decimal(0);
      for (const o of odemeler) oncekiOdenen = oncekiOdenen.add(new Decimal(o.tutar));

      // İkram: tutar gönderilmişse onu kullan (ürün ikramı), yoksa kalan tamamı
      if (tip === "IKRAM") {
        if (odemeTutar > 0) {
          const kalanT = toplamTutar.sub(oncekiOdenen);
          odemeTutar = Math.min(odemeTutar, kalanT.toNumber());
        } else {
          odemeTutar = Math.max(0, toplamTutar.sub(oncekiOdenen).toNumber());
        }
      }

      // Düzleme: tutarı düzleme olarak kaydet
      if (tip === "DUZLEME") {
        const kalanT = toplamTutar.sub(oncekiOdenen).toNumber();
        if (odemeTutar <= 0 || odemeTutar > kalanT) throw new Error("Düzleme tutarı kalan miktardan fazla olamaz");
      }

      // Fazla ödeme kontrolü
      if (tip !== "IKRAM" && tip !== "DUZLEME") {
        const kalan = toplamTutar.sub(oncekiOdenen);
        if (new Decimal(odemeTutar).gt(kalan)) throw new Error("Tutar kalan miktardan fazla olamaz");
      }

      // Detay — seçili kalemler varsa JSON olarak kaydet
      const tumKalemler = siparisler.flatMap(s => s.kalemler);
      let detay: string;
      if (body.kalemler && body.kalemler.length > 0) {
        // Seçili ürün bilgisi ile kaydet (parça hesap takibi)
        const kalemDetay = body.kalemler.map(bk => {
          const urun = tumKalemler.find(tk => tk.urunId === bk.urunId);
          return { urunId: bk.urunId, adet: bk.adet, ad: urun?.urun.ad || "" };
        });
        detay = JSON.stringify(kalemDetay);
      } else {
        detay = tumKalemler.map(x => `${x.adet}x ${x.urun.ad}`).join(", ");
      }

      // Ödeme oluştur (geçici — masa kapanınca silinecek)
      await tx.odeme.create({
        data: { masaId, kullaniciId: k.id, tip: tip as "NAKIT" | "KART" | "IKRAM" | "DUZLEME", tutar: new Decimal(odemeTutar), detay },
      });

      // Kalıcı ödeme kaydı (raporlama için — asla silinmez)
      await tx.odemeKayit.create({
        data: {
          masaNo: masa.no,
          tip: tip as "NAKIT" | "KART" | "IKRAM" | "DUZLEME",
          tutar: new Decimal(odemeTutar),
          kasaAd: k.ad,
          detay,
        },
      });

      // Otomatik düzleme: seçili ürün toplamı > ödenen tutar ise farkı düzle
      let duzlemeTutar = 0;
      if (body.seciliToplam && tip !== "DUZLEME" && tip !== "IKRAM") {
        const fark = body.seciliToplam - odemeTutar;
        if (fark > 0.5) { // 0.5₺'den büyük farkları düzle (kuruş yuvarlama görmezden gel)
          duzlemeTutar = fark;
          await tx.odeme.create({
            data: { masaId, kullaniciId: k.id, tip: "DUZLEME", tutar: new Decimal(duzlemeTutar), detay: `Otomatik düzleme (${odemeTutar}₺ ödendi, ${body.seciliToplam}₺ seçili)` },
          });
          await tx.odemeKayit.create({
            data: { masaNo: masa.no, tip: "DUZLEME", tutar: new Decimal(duzlemeTutar), kasaAd: k.ad, detay: `Otomatik düzleme` },
          });
        }
      }

      const toplamOdenen = oncekiOdenen.add(new Decimal(odemeTutar)).add(new Decimal(duzlemeTutar));
      const tamamen = toplamOdenen.gte(toplamTutar);

      let guncelMasa = masa;
      if (tamamen) {
        // Kalıcı satış kayıtları (ürün bazlı — asla silinmez)
        for (const s of siparisler) {
          for (const x of s.kalemler) {
            await tx.satisKayit.create({
              data: {
                masaNo: masa.no,
                urunAd: x.urun.ad,
                kategoriAd: x.urun.kategori?.ad || "",
                adet: x.adet,
                birimFiyat: x.birimFiyat,
                toplam: new Decimal(x.birimFiyat).mul(x.adet),
                garsonAd: s.kullanici?.ad || "",
              },
            });
          }
        }

        // Geçici verileri temizle
        const sipIds = siparisler.map(s => s.id);
        if (sipIds.length) {
          await tx.siparisKalem.deleteMany({ where: { siparisId: { in: sipIds } } });
          await tx.siparis.deleteMany({ where: { id: { in: sipIds } } });
        }
        await tx.odeme.deleteMany({ where: { masaId } });
        guncelMasa = await tx.masa.update({ where: { id: masaId }, data: { durum: "BOS" } });
      }

      return { guncelMasa, tamamen };
    });

    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("odeme:yapildi", { masaId: result.guncelMasa.id, tutar: odemeTutar, tip });
      io.emit("masa:guncelle", { masaId: result.guncelMasa.id, durum: result.guncelMasa.durum });
    }
    return NextResponse.json({ basarili: true, tamamen: result.tamamen }, { status: 201 });
  } catch (e) {
    console.error("Ödeme hatası:", e);
    return NextResponse.json({ hata: e instanceof Error ? e.message : "Ödeme yapılamadı" }, { status: 400 });
  }
}
