import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import type { Rol } from "@prisma/client";

const JWT_SECRET: string = process.env.JWT_SECRET ?? (() => { throw new Error("JWT_SECRET environment variable is required"); })();
const COOKIE = "skylounge-token";

export type KullaniciBilgi = { id: number; ad: string; rol: Rol };

export async function pinIleGiris(pin: string): Promise<KullaniciBilgi | null> {
  const kullanicilar = await prisma.kullanici.findMany({ where: { aktif: true } });
  for (const k of kullanicilar) {
    if (await bcrypt.compare(pin, k.pin)) return { id: k.id, ad: k.ad, rol: k.rol };
  }
  return null;
}

export function tokenOlustur(k: KullaniciBilgi): string {
  return jwt.sign(k, JWT_SECRET, { expiresIn: "12h" });
}

export function tokenDogrula(token: string): KullaniciBilgi | null {
  try { return jwt.verify(token, JWT_SECRET) as unknown as KullaniciBilgi; }
  catch { return null; }
}

export async function mevcutKullanici(): Promise<KullaniciBilgi | null> {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  return t ? tokenDogrula(t) : null;
}

export async function yetkiKontrol(roller: Rol[]): Promise<KullaniciBilgi | null> {
  const k = await mevcutKullanici();
  if (!k || !roller.includes(k.rol)) return null;
  return k;
}

export { COOKIE };
