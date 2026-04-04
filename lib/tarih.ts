/**
 * Türkiye timezone'unda gün başlangıç/bitiş UTC Date'leri oluşturur.
 * Docker UTC'de çalışsa bile doğru Türkiye günü döner.
 */
export function gunAraligi(tarih: string): { bas: Date; bit: Date } {
  // tarih: "2026-04-03" formatında
  const [yil, ay, gun] = tarih.split("-").map(Number);

  // Türkiye UTC+3 — gün başlangıcı UTC'de 21:00 (önceki gün)
  const bas = new Date(Date.UTC(yil, ay - 1, gun, 0, 0, 0) - 3 * 60 * 60 * 1000);
  const bit = new Date(bas.getTime() + 24 * 60 * 60 * 1000);

  return { bas, bit };
}
