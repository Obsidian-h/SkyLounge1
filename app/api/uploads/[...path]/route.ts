import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const segments = (await params).path;
  const dosyaYolu = path.join(process.cwd(), "uploads", ...segments);

  // Path traversal koruması
  const resolved = path.resolve(dosyaYolu);
  if (!resolved.startsWith(path.join(process.cwd(), "uploads"))) {
    return NextResponse.json({ hata: "Geçersiz yol" }, { status: 400 });
  }

  if (!existsSync(resolved)) {
    return NextResponse.json({ hata: "Dosya bulunamadı" }, { status: 404 });
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const buffer = await readFile(resolved);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
