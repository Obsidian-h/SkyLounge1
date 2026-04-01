import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { Decimal } from "@prisma/client/runtime/library";

export async function POST(req: NextRequest) {
  const kullanici = await yetkiKontrol(["KASA"]);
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

  const odemeTutar = tip === "IKRAM" ? 0 : tutar;

  if (tip !== "IKRAM" && (odemeTutar === undefined || odemeTutar <= 0)) {
    return NextResponse.json(
      { hata: "Geçerli bir tutar gerekli" },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Masayı al — sonAcilis'a ihtiyacımız var
      const masa = await tx.masa.findUnique({ where: { id: masaId } });
      if (!masa) {
        throw new Error("Masa bulunamadı");
      }
      if (masa.durum === "BOS") {
        throw new Error("Bu masa şu anda boş, ödeme alınamaz");
      }

      // Ödeme oluştur
      const odeme = await tx.odeme.create({
        data: {
          masaId,
          kullaniciId: kullanici.id,
          tip,
          tutar: new Decimal(odemeTutar),
        },
        include: {
          masa: true,
          kullanici: {
            select: { id: true, ad: true, rol: true },
          },
        },
      });

      // Bu oturumdaki siparişleri al (IPTAL hariç)
      const siparisWhere: Record<string, unknown> = {
        masaId,
        durum: { not: "IPTAL" },
      };
      if (masa.sonAcilis) {
        siparisWhere.createdAt = { gte: masa.sonAcilis };
      }

      const aktivSiparisler = await tx.siparis.findMany({
        where: siparisWhere,
        include: {
          kalemler: {
            include: { urun: true },
          },
        },
      });

      // Toplam hesap tutarını hesapla
      let toplamTutar = new Decimal(0);
      for (const siparis of aktivSiparisler) {
        for (const kalem of siparis.kalemler) {
          toplamTutar = toplamTutar.add(
            new Decimal(kalem.birimFiyat).mul(kalem.adet)
          );
        }
      }

      // Sadece bu oturumdaki ödemeleri al (sonAcilis'tan sonra)
      const odemelerWhere: Record<string, unknown> = { masaId };
      if (masa.sonAcilis) {
        odemelerWhere.createdAt = { gte: masa.sonAcilis };
      }

      const oturumOdemeleri = await tx.odeme.findMany({
        where: odemelerWhere,
      });

      let toplamOdenen = new Decimal(0);
      for (const o of oturumOdemeleri) {
        toplamOdenen = toplamOdenen.add(new Decimal(o.tutar));
      }

      // toplamOdenen, az önce oluşturulan ödemeyi de içeriyor
      // Fazla ödeme kontrolü: toplam ödenen > toplam hesap ise hata
      if (tip !== "IKRAM" && toplamOdenen.gt(toplamTutar)) {
        throw new Error(`Fazla ödeme yapılamaz. Hesap: ${toplamTutar.toFixed(2)}, Ödenen: ${toplamOdenen.toFixed(2)}`);
      }

      // IKRAM → tam ödendi say | Normal → toplam karşılaştır
      const tamamenOdendi = tip === "IKRAM" || toplamOdenen.gte(toplamTutar);

      let guncelMasa = odeme.masa;

      if (tamamenOdendi) {
        // Bu oturumdaki siparişleri TESLIM yap
        const kapatWhere: Record<string, unknown> = {
          masaId,
          durum: { not: "IPTAL" },
        };
        if (masa.sonAcilis) {
          kapatWhere.createdAt = { gte: masa.sonAcilis };
        }

        await tx.siparis.updateMany({
          where: kapatWhere,
          data: { durum: "TESLIM" },
        });

        // Masayı boşalt
        guncelMasa = await tx.masa.update({
          where: { id: masaId },
          data: { durum: "BOS" },
        });
      }

      return { odeme, guncelMasa, aktivSiparisler, tamamenOdendi };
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

    return NextResponse.json(result.odeme, { status: 201 });
  } catch (error) {
    const mesaj = error instanceof Error ? error.message : "Ödeme yapılamadı";
    console.error("Ödeme yapılırken hata:", error);
    return NextResponse.json({ hata: mesaj }, { status: 400 });
  }
}
