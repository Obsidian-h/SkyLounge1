import { prisma } from "./db";

/**
 * Aktif gunun tarihini dondurur.
 * Acik gun yoksa null doner.
 */
export async function aktifGunTarih(): Promise<string | null> {
  const gun = await prisma.gunKayit.findFirst({ where: { durum: "ACIK" }, select: { tarih: true } });
  return gun?.tarih || null;
}
