import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/lib/auth";

export async function GET() {
  const kullanici = await mevcutKullanici();

  if (!kullanici) {
    return NextResponse.json(
      { hata: "Oturum bulunamadi" },
      { status: 401 }
    );
  }

  return NextResponse.json({ kullanici });
}
