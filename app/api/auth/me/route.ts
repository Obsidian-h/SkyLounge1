import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/lib/auth";

export async function GET() {
  const k = await mevcutKullanici();
  if (!k) return NextResponse.json({ hata: "Oturum yok" }, { status: 401 });
  return NextResponse.json({ kullanici: k });
}
