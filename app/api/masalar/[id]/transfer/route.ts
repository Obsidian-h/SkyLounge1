import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const kaynakId = parseIntSafe((await params).id);
  if (!kaynakId) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const { data: body, error } = await parseBody<{ hedefMasaId?: number }>(req);
  if (error) return error;
  const { hedefMasaId } = body;
  if (!hedefMasaId || kaynakId === hedefMasaId) return NextResponse.json({ hata: "Geçerli hedef masa seçin" }, { status: 400 });

  try {
    const r = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const hedef = await tx.masa.findUnique({ where: { id: hedefMasaId } });
      if (!hedef) throw new Error("Hedef masa bulunamadı");
      const g = await tx.siparis.updateMany({ where: { masaId: kaynakId, durum: { not: "IPTAL" } }, data: { masaId: hedefMasaId } });
      if (g.count === 0) throw new Error("Taşınacak sipariş yok");
      await tx.odeme.updateMany({ where: { masaId: kaynakId }, data: { masaId: hedefMasaId } });
      await tx.masa.update({ where: { id: kaynakId }, data: { durum: "BOS" } });
      await tx.masa.update({ where: { id: hedefMasaId }, data: { durum: "DOLU" } });
      return g.count;
    });
    const io = getIO();
    if (io) {
      io.emit("masa:guncelle", { masaId: kaynakId, durum: "BOS" });
      io.emit("masa:guncelle", { masaId: hedefMasaId, durum: "DOLU" });
    }
    return NextResponse.json({ basarili: true, tasinan: r });
  } catch (e) {
    return NextResponse.json({ hata: e instanceof Error ? e.message : "Hata" }, { status: 400 });
  }
}
