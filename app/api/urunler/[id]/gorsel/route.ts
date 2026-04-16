import { NextRequest, NextResponse } from "next/server";
import { yetkiKontrol } from "@/lib/auth";
import { parseIntSafe } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { writeFile, unlink, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "urunler");
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });

  const urun = await prisma.urun.findUnique({ where: { id } });
  if (!urun) return NextResponse.json({ hata: "Ürün bulunamadı" }, { status: 404 });

  const formData = await req.formData();
  const file = formData.get("gorsel") as File | null;
  if (!file) return NextResponse.json({ hata: "Dosya bulunamadı" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ hata: "Dosya 5MB'dan büyük" }, { status: 400 });

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) return NextResponse.json({ hata: "Desteklenmeyen format (jpg/png/webp)" }, { status: 400 });

  if (!existsSync(UPLOAD_DIR)) await mkdir(UPLOAD_DIR, { recursive: true });

  // Eski gorsel varsa sil
  if (urun.gorsel) {
    const eskiDosya = path.join(process.cwd(), urun.gorsel.replace("/api/uploads/", "uploads/"));
    if (existsSync(eskiDosya)) await unlink(eskiDosya);
  }

  const dosyaAdi = `${id}${ext}`;
  const dosyaYolu = path.join(UPLOAD_DIR, dosyaAdi);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(dosyaYolu, buffer);

  const gorselUrl = `/api/uploads/urunler/${dosyaAdi}`;
  const guncellenmis = await prisma.urun.update({
    where: { id },
    data: { gorsel: gorselUrl },
    include: { kategori: true },
  });

  return NextResponse.json(guncellenmis);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });

  const urun = await prisma.urun.findUnique({ where: { id } });
  if (!urun) return NextResponse.json({ hata: "Ürün bulunamadı" }, { status: 404 });

  if (urun.gorsel) {
    const dosyaYolu = path.join(process.cwd(), urun.gorsel.replace("/api/uploads/", "uploads/"));
    if (existsSync(dosyaYolu)) await unlink(dosyaYolu);
    await prisma.urun.update({ where: { id }, data: { gorsel: null } });
  }

  return NextResponse.json({ basarili: true });
}
