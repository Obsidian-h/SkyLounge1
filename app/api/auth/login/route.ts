import { NextRequest, NextResponse } from "next/server";
import { pinIleGiris, tokenOlustur, COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { pin } = await req.json();
    if (!pin || typeof pin !== "string") return NextResponse.json({ hata: "PIN gerekli" }, { status: 400 });

    const k = await pinIleGiris(pin);
    if (!k) return NextResponse.json({ hata: "Geçersiz PIN" }, { status: 401 });

    const res = NextResponse.json({ basarili: true, kullanici: k });
    res.cookies.set(COOKIE, tokenOlustur(k), {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", maxAge: 60 * 60 * 12, path: "/",
    });
    return res;
  } catch { return NextResponse.json({ hata: "Sunucu hatası" }, { status: 500 }); }
}
