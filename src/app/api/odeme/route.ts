import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { Decimal } from "@prisma/client/runtime/library";

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const body = await req.json();
  const { masaId, tip, tutar } = body;

  if (!masaId || !tip || !["NAKIT", "KART", "IKRAM"].includes(tip)) {
    return NextResponse.json(
      { hata: "masaId ve geçerli ödeme tipi gerekli" },
      { status: 400 }
    );
  }

  let odemeTutar = tip === "IKRAM" ? 0 : tutar;

  if (tip !== "IKRAM" && (odemeTutar === undefined || odemeTutar <= 0)) {
    return NextResponse.json(
      { hata: "Geçerli bir tutar gerekli" },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) throw new Error("Masa bulunamadı");
      if (masa.durum === "BOS") throw new Error("Bu masa boş, ödeme alınamaz");

      // Masadaki siparişler (basit: masaId'ye bağlı ne varsa)
      const siparisler = await tx.siparis.findMany({
        where: { masaId, durum: { not: "IPTAL" } },
        include: { kalemler: true },
      });

      // Toplam hesap
      let toplamTutar = new Decimal(0);
      for (const s of siparisler) {
        for (const k of s.kalemler) {
          toplamTutar = toplamTutar.add(new Decimal(k.birimFiyat).mul(k.adet));
        }
      }

      // Mevcut ödemeler
      const mevcutOdemeler = await tx.odeme.findMany({ where: { masaId } });
      let oncekiOdenen = new Decimal(0);
      for (const o of mevcutOdemeler) {
        oncekiOdenen = oncekiOdenen.add(new Decimal(o.tutar));
      }

      // Fazla ödeme kontrolü
      if (tip !== "IKRAM") {
        const kalanTutar = toplamTutar.sub(oncekiOdenen);
        if (new Decimal(odemeTutar).gt(kalanTutar)) {
          throw new Error("Tutar kalan miktardan fazla olamaz");
        }
      }

      // İkram: kalan tutarı ikram tutarı olarak kaydet
      if (tip === "IKRAM") {
        const kalanTutar = toplamTutar.sub(oncekiOdenen);
        odemeTutar = Math.max(0, kalanTutar.toNumber());
      }

      // Sipariş detayını kaydet
      const kalemlerDetay = await tx.siparisKalem.findMany({
        where: { siparisId: { in: siparisler.map(s => s.id) } },
        include: { urun: { select: { ad: true } } },
      });
      const detay = kalemlerDetay.map(k => `${k.adet}x ${k.urun.ad}`).join(", ");

      // Ödeme oluştur
      const odeme = await tx.odeme.create({
        data: {
          masaId,
          kullaniciId: kullanici.id,
          tip,
          tutar: new Decimal(odemeTutar),
          detay: detay || null,
        },
        include: { masa: true },
      });

      // Tam ödendi mi?
      const toplamOdenen = oncekiOdenen.add(new Decimal(odemeTutar));
      const tamamenOdendi = tip === "IKRAM" || toplamOdenen.gte(toplamTutar);


      let guncelMasa = odeme.masa;

      if (tamamenOdendi) {
        // Masayı kapat: siparişleri ve ödemeleri sil, masa BOS yap
        // Önce SiparisKalem sil (FK), sonra Siparis, sonra Odeme
        const siparisIds = siparisler.map((s) => s.id);
        if (siparisIds.length > 0) {
          await tx.siparisKalem.deleteMany({ where: { siparisId: { in: siparisIds } } });
          await tx.siparis.deleteMany({ where: { id: { in: siparisIds } } });
        }
        await tx.odeme.deleteMany({ where: { masaId } });

        guncelMasa = await tx.masa.update({
          where: { id: masaId },
          data: { durum: "BOS" },
        });
      }

      return { odeme, guncelMasa, tamamenOdendi };
    });

    const io = getIO();
    if (io) {
      io.to("room:kasa").emit("odeme:yapildi", {
        masaId: result.guncelMasa.id,
        tutar: odemeTutar,
        tip,
      });
      io.emit("masa:guncelle", {
        masaId: result.guncelMasa.id,
        durum: result.guncelMasa.durum,
      });
    }

    return NextResponse.json({ basarili: true, tamamenOdendi: result.tamamenOdendi }, { status: 201 });
  } catch (error) {
    const mesaj = error instanceof Error ? error.message : "Ödeme yapılamadı";
    console.error("Ödeme hatası:", error);
    return NextResponse.json({ hata: mesaj }, { status: 400 });
  }
}
