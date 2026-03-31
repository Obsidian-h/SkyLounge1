import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import type { Rol } from "@prisma/client";
import type { KullaniciBilgi } from "@/types";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret";
const COOKIE_NAME = "skylounge-token";

export async function pinIleGiris(pin: string): Promise<KullaniciBilgi | null> {
  const kullanicilar = await prisma.kullanici.findMany({
    where: { aktif: true },
  });

  for (const k of kullanicilar) {
    const eslesme = await bcrypt.compare(pin, k.pin);
    if (eslesme) {
      return { id: k.id, ad: k.ad, rol: k.rol };
    }
  }
  return null;
}

export function tokenOlustur(kullanici: KullaniciBilgi): string {
  return jwt.sign(kullanici, JWT_SECRET, { expiresIn: "12h" });
}

export function tokenDogrula(token: string): KullaniciBilgi | null {
  try {
    return jwt.verify(token, JWT_SECRET) as KullaniciBilgi;
  } catch {
    return null;
  }
}

export async function mevcutKullanici(): Promise<KullaniciBilgi | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return tokenDogrula(token);
}

export async function yetkiKontrol(
  izinliRoller: Rol[]
): Promise<KullaniciBilgi | null> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return null;
  if (!izinliRoller.includes(kullanici.rol)) return null;
  return kullanici;
}

export { COOKIE_NAME };
