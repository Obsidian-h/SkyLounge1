import { NextRequest, NextResponse } from "next/server";
import { pinIleGiris, tokenOlustur, COOKIE } from "@/lib/auth";
import { rateLimit, rateLimitReset } from "@/lib/rate-limit";
import { parseBody } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const { allowed, retryAfterMs } = rateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { hata: `Çok fazla deneme. ${Math.ceil(retryAfterMs / 1000)} saniye sonra tekrar deneyin.` },
        { status: 429 },
      );
    }

    const { data: body, error } = await parseBody<{ pin?: string }>(req);
    if (error) return error;
    if (!body.pin || typeof body.pin !== "string") return NextResponse.json({ hata: "PIN gerekli" }, { status: 400 });

    const k = await pinIleGiris(body.pin);
    if (!k) return NextResponse.json({ hata: "Geçersiz PIN" }, { status: 401 });
    rateLimitReset(ip);

    const res = NextResponse.json({ basarili: true, kullanici: k });
    res.cookies.set(COOKIE, tokenOlustur(k), {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", maxAge: 60 * 60 * 12, path: "/",
    });
    return res;
  } catch { return NextResponse.json({ hata: "Sunucu hatası" }, { status: 500 }); }
}
