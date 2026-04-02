import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseBody } from "@/lib/utils";

export async function GET() {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const masalar = await prisma.masa.findMany({ orderBy: { no: "asc" } });
  return NextResponse.json(masalar);
}

export async function POST(req: NextRequest) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { data: body, error } = await parseBody<{ no?: number }>(req);
  if (error) return error;
  if (!body.no) return NextResponse.json({ hata: "Masa no gerekli" }, { status: 400 });
  try {
    const masa = await prisma.masa.create({ data: { no: Number(body.no) } });
    const io = getIO();
    if (io) io.emit("masa:guncelle", { masaId: masa.id, durum: "BOS" });
    return NextResponse.json(masa, { status: 201 });
  } catch { return NextResponse.json({ hata: "Bu masa no zaten var" }, { status: 400 }); }
}
