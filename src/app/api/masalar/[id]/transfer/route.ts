import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!kullanici) {
    return NextResponse.json({ hata: "Yetkisiz erişim" }, { status: 401 });
  }

  const { id } = await params;
  const kaynakMasaId = parseIntSafe(id);
  if (kaynakMasaId === null) {
    return NextResponse.json({ hata: "Geçersiz masa ID" }, { status: 400 });
  }

  const body = await req.json();
  const { hedefMasaId } = body;

  if (!hedefMasaId || kaynakMasaId === hedefMasaId) {
    return NextResponse.json(
      { hata: "Geçerli bir hedef masa seçin" },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const kaynakMasa = await tx.masa.findUnique({ where: { id: kaynakMasaId } });
      if (!kaynakMasa) throw new Error("Kaynak masa bulunamadı");

      const hedefMasa = await tx.masa.findUnique({ where: { id: hedefMasaId } });
      if (!hedefMasa) throw new Error("Hedef masa bulunamadı");

      // Kaynak masadaki bu oturumdaki siparişleri taşı (IPTAL hariç)
      const siparisWhere: Record<string, unknown> = {
        masaId: kaynakMasaId,
        durum: { not: "IPTAL" },
      };
      if (kaynakMasa.sonAcilis) {
        siparisWhere.createdAt = { gte: kaynakMasa.sonAcilis };
      }

      const guncellenen = await tx.siparis.updateMany({
        where: siparisWhere,
        data: { masaId: hedefMasaId },
      });

      if (guncellenen.count === 0) {
        throw new Error("Taşınacak sipariş yok");
      }

      // Bu oturumdaki ödemeleri de taşı
      const odemelerWhere: Record<string, unknown> = { masaId: kaynakMasaId };
      if (kaynakMasa.sonAcilis) {
        odemelerWhere.createdAt = { gte: kaynakMasa.sonAcilis };
      }

      await tx.odeme.updateMany({
        where: odemelerWhere,
        data: { masaId: hedefMasaId },
      });

      // Kaynak masayı boşalt
      const guncelKaynak = await tx.masa.update({
        where: { id: kaynakMasaId },
        data: { durum: "BOS" },
      });

      // Hedef masanın sonAcilis'ını belirle:
      // Hedef masadaki TÜM aktif siparişlerin en eski createdAt'i
      const enEskiSiparis = await tx.siparis.findFirst({
        where: {
          masaId: hedefMasaId,
          durum: { not: "IPTAL" },
        },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      });

      const guncelHedef = await tx.masa.update({
        where: { id: hedefMasaId },
        data: {
          durum: "ACIK",
          sonAcilis: enEskiSiparis?.createdAt || new Date(),
        },
      });

      return { guncelKaynak, guncelHedef, tasinanSiparis: guncellenen.count };
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId: result.guncelKaynak.id, durum: "BOS" });
      io.emit("masa:guncelle", { masaId: result.guncelHedef.id, durum: "ACIK" });
    }

    return NextResponse.json({
      basarili: true,
      tasinanSiparis: result.tasinanSiparis,
    });
  } catch (error) {
    const mesaj = error instanceof Error ? error.message : "Masa taşıma başarısız";
    return NextResponse.json({ hata: mesaj }, { status: 400 });
  }
}
