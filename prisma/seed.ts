import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Kullanicilar
  const kullanicilar = [
    { ad: "Admin", pin: "1234", rol: "ADMIN" as const },
    { ad: "Kasa", pin: "5678", rol: "KASA" as const },
    { ad: "Ahmet", pin: "1111", rol: "GARSON" as const },
    { ad: "Ayşe", pin: "2222", rol: "GARSON" as const },
  ];

  for (const k of kullanicilar) {
    const hash = await bcrypt.hash(k.pin, 10);
    await prisma.kullanici.upsert({
      where: { id: kullanicilar.indexOf(k) + 1 },
      update: { ad: k.ad, pin: hash, rol: k.rol },
      create: { ad: k.ad, pin: hash, rol: k.rol },
    });
  }
  console.log("Kullanıcılar oluşturuldu");

  // 24 Masa
  for (let i = 1; i <= 24; i++) {
    await prisma.masa.upsert({
      where: { no: i },
      update: {},
      create: { no: i },
    });
  }
  console.log("24 masa oluşturuldu");

  // Kategoriler
  const kategoriler = [
    { ad: "Sıcak İçecekler", sira: 1 },
    { ad: "Soğuk İçecekler", sira: 2 },
    { ad: "Tatlılar", sira: 3 },
    { ad: "Atıştırmalıklar", sira: 4 },
    { ad: "Kahvaltı", sira: 5 },
  ];

  for (const kat of kategoriler) {
    await prisma.kategori.upsert({
      where: { ad: kat.ad },
      update: { sira: kat.sira },
      create: kat,
    });
  }
  console.log("Kategoriler oluşturuldu");

  // Ürünler
  const urunler = [
    // Sıcak İçecekler
    { ad: "Türk Kahvesi", fiyat: 45, kategoriAd: "Sıcak İçecekler", sira: 1 },
    { ad: "Filtre Kahve", fiyat: 55, kategoriAd: "Sıcak İçecekler", sira: 2 },
    { ad: "Latte", fiyat: 65, kategoriAd: "Sıcak İçecekler", sira: 3 },
    { ad: "Cappuccino", fiyat: 65, kategoriAd: "Sıcak İçecekler", sira: 4 },
    { ad: "Americano", fiyat: 55, kategoriAd: "Sıcak İçecekler", sira: 5 },
    { ad: "Çay", fiyat: 25, kategoriAd: "Sıcak İçecekler", sira: 6 },
    { ad: "Sıcak Çikolata", fiyat: 60, kategoriAd: "Sıcak İçecekler", sira: 7 },
    // Soğuk İçecekler
    { ad: "Su", fiyat: 10, kategoriAd: "Soğuk İçecekler", sira: 1, mutfakYazdir: false },
    { ad: "Soda", fiyat: 15, kategoriAd: "Soğuk İçecekler", sira: 2, mutfakYazdir: false },
    { ad: "Ayran", fiyat: 20, kategoriAd: "Soğuk İçecekler", sira: 3 },
    { ad: "Ice Latte", fiyat: 70, kategoriAd: "Soğuk İçecekler", sira: 4 },
    { ad: "Limonata", fiyat: 50, kategoriAd: "Soğuk İçecekler", sira: 5 },
    { ad: "Portakal Suyu", fiyat: 45, kategoriAd: "Soğuk İçecekler", sira: 6 },
    // Tatlılar
    { ad: "Cheesecake", fiyat: 90, kategoriAd: "Tatlılar", sira: 1 },
    { ad: "Brownie", fiyat: 75, kategoriAd: "Tatlılar", sira: 2 },
    { ad: "Tiramisu", fiyat: 95, kategoriAd: "Tatlılar", sira: 3 },
    { ad: "Waffle", fiyat: 85, kategoriAd: "Tatlılar", sira: 4 },
    // Atıştırmalıklar
    { ad: "Tost", fiyat: 60, kategoriAd: "Atıştırmalıklar", sira: 1 },
    { ad: "Sandviç", fiyat: 75, kategoriAd: "Atıştırmalıklar", sira: 2 },
    { ad: "Poğaça", fiyat: 30, kategoriAd: "Atıştırmalıklar", sira: 3 },
    { ad: "Kurabiye", fiyat: 35, kategoriAd: "Atıştırmalıklar", sira: 4 },
    // Kahvaltı
    { ad: "Serpme Kahvaltı", fiyat: 250, kategoriAd: "Kahvaltı", sira: 1 },
    { ad: "Sahanda Yumurta", fiyat: 65, kategoriAd: "Kahvaltı", sira: 2 },
    { ad: "Menemen", fiyat: 70, kategoriAd: "Kahvaltı", sira: 3 },
  ];

  const kategoriMap = new Map<string, number>();
  const allKat = await prisma.kategori.findMany();
  for (const k of allKat) {
    kategoriMap.set(k.ad, k.id);
  }

  for (const u of urunler) {
    const kategoriId = kategoriMap.get(u.kategoriAd)!;
    const mevcut = await prisma.urun.findFirst({ where: { ad: u.ad, kategoriId } });
    if (mevcut) {
      await prisma.urun.update({
        where: { id: mevcut.id },
        data: { fiyat: u.fiyat, sira: u.sira, mutfakYazdir: u.mutfakYazdir ?? true },
      });
    } else {
      await prisma.urun.create({
        data: {
          ad: u.ad,
          fiyat: u.fiyat,
          kategoriId,
          sira: u.sira,
          mutfakYazdir: u.mutfakYazdir ?? true,
        },
      });
    }
  }
  console.log("Ürünler oluşturuldu");

  console.log("Seed tamamlandı!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
