import { NextRequest, NextResponse } from "next/server";
import { pinIleGiris, tokenOlustur, COOKIE_NAME } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const { pin } = await request.json();

    if (!pin || typeof pin !== "string") {
      return NextResponse.json(
        { hata: "PIN gerekli" },
        { status: 400 }
      );
    }

    const kullanici = await pinIleGiris(pin);

    if (!kullanici) {
      return NextResponse.json(
        { hata: "Gecersiz PIN" },
        { status: 401 }
      );
    }

    const token = tokenOlustur(kullanici);

    const response = NextResponse.json({
      basarili: true,
      kullanici,
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 12, // 12 saat
      path: "/",
    });

    return response;
  } catch {
    return NextResponse.json(
      { hata: "Sunucu hatasi" },
      { status: 500 }
    );
  }
}
