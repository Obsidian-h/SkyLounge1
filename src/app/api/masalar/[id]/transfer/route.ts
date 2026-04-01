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
  const kullanici = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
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
    return NextResponse.json({ hata: "Geçerli bir hedef masa seçin" }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const hedefMasa = await tx.masa.findUnique({ where: { id: hedefMasaId } });
      if (!hedefMasa) throw new Error("Hedef masa bulunamadı");

      // Siparişleri taşı
      const guncellenen = await tx.siparis.updateMany({
        where: { masaId: kaynakMasaId, durum: { not: "IPTAL" } },
        data: { masaId: hedefMasaId },
      });

      if (guncellenen.count === 0) throw new Error("Taşınacak sipariş yok");

      // Ödemeleri de taşı (kısmi ödeme varsa kalan tutar doğru hesaplansın)
      await tx.odeme.updateMany({
        where: { masaId: kaynakMasaId },
        data: { masaId: hedefMasaId },
      });

      // Kaynak → BOS, Hedef → ACIK
      await tx.masa.update({ where: { id: kaynakMasaId }, data: { durum: "BOS" } });
      const guncelHedef = await tx.masa.update({ where: { id: hedefMasaId }, data: { durum: "ACIK" } });

      return { kaynakMasaId, guncelHedef, tasinanSiparis: guncellenen.count };
    });

    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId: result.kaynakMasaId, durum: "BOS" });
      io.emit("masa:guncelle", { masaId: result.guncelHedef.id, durum: "ACIK" });
    }

    return NextResponse.json({ basarili: true, tasinanSiparis: result.tasinanSiparis });
  } catch (error) {
    const mesaj = error instanceof Error ? error.message : "Masa taşıma başarısız";
    return NextResponse.json({ hata: mesaj }, { status: 400 });
  }
}
