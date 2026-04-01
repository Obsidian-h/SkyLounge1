import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const kullanici = await yetkiKontrol(["ADMIN"]);
  if (!kullanici) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const { id } = await params;
  const giderId = parseIntSafe(id);
  if (giderId === null) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });

  try {
    await prisma.gider.delete({ where: { id: giderId } });
    return NextResponse.json({ basarili: true });
  } catch (error) {
    console.error("Gider silinemedi:", error);
    return NextResponse.json({ hata: "Gider silinemedi" }, { status: 500 });
  }
}
