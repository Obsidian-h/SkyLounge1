import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Kullanıcılar
  const kullanicilar = [
    { ad: "Admin", pin: "1234", rol: "ADMIN" as const },
    { ad: "Kasa", pin: "5678", rol: "KASA" as const },
  ];

  for (const k of kullanicilar) {
    const hash = await bcrypt.hash(k.pin, 10);
    const mevcut = await prisma.kullanici.findFirst({ where: { ad: k.ad } });
    if (!mevcut) {
      await prisma.kullanici.create({ data: { ad: k.ad, pin: hash, rol: k.rol } });
    }
  }
  console.log("Kullanıcılar OK");

  // 24 Masa
  for (let i = 1; i <= 24; i++) {
    await prisma.masa.upsert({
      where: { no: i },
      update: {},
      create: { no: i },
    });
  }
  console.log("24 masa OK");

  // Kategoriler ve Ürünler
  const menu: { kategori: string; sira: number; urunler: { ad: string; fiyat: number; mutfakYazdir?: boolean }[] }[] = [
    {
      kategori: "Çaylar",
      sira: 1,
      urunler: [
        { ad: "İnce Belli Çay", fiyat: 45, mutfakYazdir: false },
        { ad: "Kupa Çay", fiyat: 75 },
        { ad: "Oralet", fiyat: 50 },
        { ad: "Ada Çay", fiyat: 115 },
        { ad: "Elma Çay", fiyat: 115 },
        { ad: "Ihlamur Çay", fiyat: 115 },
        { ad: "Kuşburnu Çay", fiyat: 115 },
        { ad: "Nane Limon Çay", fiyat: 115 },
        { ad: "Papatya Çay", fiyat: 115 },
        { ad: "Special Atom Çay", fiyat: 140 },
        { ad: "Yeşil Çay", fiyat: 115 },
      ],
    },
    {
      kategori: "Geleneksel Kahve",
      sira: 2,
      urunler: [
        { ad: "Türk Kahvesi", fiyat: 120 },
        { ad: "Double Türk Kahvesi", fiyat: 175 },
        { ad: "Menengiç Kahvesi", fiyat: 130 },
        { ad: "Osmanlı Dibek Kahvesi", fiyat: 130 },
        { ad: "Damla Sakız Türk Kahvesi", fiyat: 130 },
        { ad: "Sütlü Türk Kahvesi", fiyat: 140 },
      ],
    },
    {
      kategori: "Sıcak İçecekler",
      sira: 3,
      urunler: [
        { ad: "Nescafe", fiyat: 80 },
        { ad: "Sütlü Nescafe", fiyat: 100 },
        { ad: "Filtre Kahve", fiyat: 120 },
        { ad: "Espresso Shot", fiyat: 110 },
        { ad: "Espresso Double", fiyat: 125 },
        { ad: "Sahlep", fiyat: 100 },
        { ad: "Sıcak Çikolata", fiyat: 110 },
        { ad: "Latte", fiyat: 120 },
        { ad: "Cappuccino", fiyat: 120 },
        { ad: "Karamel Macchiato", fiyat: 125 },
        { ad: "Sıcak Süt", fiyat: 75 },
      ],
    },
    {
      kategori: "Soğuk İçecekler",
      sira: 4,
      urunler: [
        { ad: "Churchill", fiyat: 125 },
        { ad: "Ice Americano", fiyat: 150 },
        { ad: "Ice Cappuccino", fiyat: 150 },
        { ad: "Ice Caramel Latte", fiyat: 150 },
        { ad: "Ice Caramel Macchiato", fiyat: 160 },
        { ad: "Ice Latte", fiyat: 150 },
        { ad: "Ice Mocha", fiyat: 150 },
        { ad: "Ice White Chocolate Mocha", fiyat: 160 },
        { ad: "Meyveli Soda", fiyat: 65, mutfakYazdir: false },
        { ad: "Sade Soda", fiyat: 60, mutfakYazdir: false },
        { ad: "Su", fiyat: 25, mutfakYazdir: false },
      ],
    },
    {
      kategori: "Milkshake",
      sira: 5,
      urunler: [
        { ad: "Çikolatalı Milkshake", fiyat: 150 },
        { ad: "Çilekli Milkshake", fiyat: 150 },
        { ad: "Muzlu Milkshake", fiyat: 150 },
        { ad: "Karamelli Milkshake", fiyat: 150 },
        { ad: "Vanilyalı Milkshake", fiyat: 150 },
        { ad: "Oreolu Milkshake", fiyat: 150 },
      ],
    },
    {
      kategori: "Kutu İçecekler",
      sira: 6,
      urunler: [
        { ad: "Coca Cola", fiyat: 90, mutfakYazdir: false },
        { ad: "Fanta", fiyat: 90, mutfakYazdir: false },
        { ad: "Redbull", fiyat: 150, mutfakYazdir: false },
        { ad: "Pepsi", fiyat: 90, mutfakYazdir: false },
        { ad: "Fuse Tea", fiyat: 90, mutfakYazdir: false },
        { ad: "Meyve Suyu", fiyat: 90, mutfakYazdir: false },
        { ad: "Kutu Nescafe", fiyat: 100, mutfakYazdir: false },
        { ad: "Sprite", fiyat: 90, mutfakYazdir: false },
      ],
    },
    {
      kategori: "Atıştırmalık",
      sira: 7,
      urunler: [
        { ad: "Kaşarlı Tost", fiyat: 170 },
        { ad: "Kaşar-Sucuk Tost", fiyat: 200 },
        { ad: "Peynir-Domates Tost", fiyat: 190 },
        { ad: "Bazlama Kaşar Tost", fiyat: 200 },
        { ad: "Bazlama Kaşar-Sucuk Tost", fiyat: 210 },
        { ad: "Bazlama Peynir-Domates Tost", fiyat: 200 },
        { ad: "Kaşarlı Gözleme", fiyat: 160 },
        { ad: "Kaşar-Sucuk Gözleme", fiyat: 160 },
        { ad: "Peynir-Domates Gözleme", fiyat: 150 },
        { ad: "Klasik Burger", fiyat: 240 },
        { ad: "Klasik Pizza", fiyat: 275 },
        { ad: "Patso", fiyat: 150 },
        { ad: "Patates Tabağı", fiyat: 175 },
        { ad: "Nugget Tabağı", fiyat: 220 },
        { ad: "Sosis Tabağı", fiyat: 150 },
        { ad: "Soğan Halkası", fiyat: 110 },
        { ad: "Special Tabak", fiyat: 285 },
      ],
    },
    {
      kategori: "Nargile",
      sira: 8,
      urunler: [
        { ad: "Nargile", fiyat: 250 },
      ],
    },
  ];

  for (const kat of menu) {
    // Kategori oluştur/güncelle
    const kategori = await prisma.kategori.upsert({
      where: { ad: kat.kategori },
      update: { sira: kat.sira },
      create: { ad: kat.kategori, sira: kat.sira },
    });

    // Ürünler
    for (let i = 0; i < kat.urunler.length; i++) {
      const u = kat.urunler[i];
      const mevcut = await prisma.urun.findFirst({
        where: { ad: u.ad, kategoriId: kategori.id },
      });

      if (mevcut) {
        await prisma.urun.update({
          where: { id: mevcut.id },
          data: { fiyat: u.fiyat, sira: i + 1, mutfakYazdir: u.mutfakYazdir ?? true },
        });
      } else {
        await prisma.urun.create({
          data: {
            ad: u.ad,
            fiyat: u.fiyat,
            kategoriId: kategori.id,
            sira: i + 1,
            mutfakYazdir: u.mutfakYazdir ?? true,
          },
        });
      }
    }
    console.log(`${kat.kategori}: ${kat.urunler.length} ürün OK`);
  }

  console.log("Seed tamamlandı!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
