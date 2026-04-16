import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { gunAraligi } from "@/lib/tarih";

// Satis gecmisi - gun bazli, masa bazli, detay
export async function GET(req: NextRequest) {
  const k = await yetkiKontrol(["KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const mod = sp.get("mod"); // "gunler" | "masalar" | "detay"
  const bas = sp.get("bas");
  const bit = sp.get("bit");
  const tarih = sp.get("tarih");
  const masaNo = sp.get("masaNo");

  if (mod === "gunler" && bas && bit) {
    // Tarih aralığındaki günleri listele - gunTarih varsa ona gore, yoksa createdAt
    // Tum tarihleri toplayalim (bas <= tarih <= bit)
    const tarihler: string[] = [];
    const d = new Date(bas);
    const bitD2 = new Date(bit);
    while (d <= bitD2) { tarihler.push(d.toISOString().split("T")[0]); d.setDate(d.getDate() + 1); }

    // gunTarih alani olan kayitlar
    const satislarGt = await prisma.satisKayit.findMany({ where: { gunTarih: { in: tarihler } } });
    const odemelerGt = await prisma.odemeKayit.findMany({ where: { gunTarih: { in: tarihler } } });
    // gunTarih olmayan eski kayitlar icin createdAt'e bak
    const { bas: basD } = gunAraligi(bas);
    const { bit: bitD } = gunAraligi(bit);
    const eskiFiltre = { gunTarih: null, createdAt: { gte: basD, lt: bitD } };
    const satislarEski = await prisma.satisKayit.findMany({ where: eskiFiltre });
    const odemelerEski = await prisma.odemeKayit.findMany({ where: eskiFiltre });

    const satislar = [...satislarGt, ...satislarEski];
    const odemeler = [...odemelerGt, ...odemelerEski];

    // Günlere ayır
    const gunMap = new Map<string, { tarih: string; masaSayisi: number; urunSayisi: number; toplam: number; masalar: Set<number> }>();
    for (const s of satislar) {
      const gun = s.gunTarih || new Date(new Date(s.createdAt).getTime() + 3 * 60 * 60 * 1000).toISOString().split("T")[0];
      const m = gunMap.get(gun);
      if (m) { m.urunSayisi += s.adet; m.toplam += Number(s.toplam); m.masalar.add(s.masaNo); }
      else gunMap.set(gun, { tarih: gun, masaSayisi: 0, urunSayisi: s.adet, toplam: Number(s.toplam), masalar: new Set([s.masaNo]) });
    }
    for (const o of odemeler) {
      const gun = o.gunTarih || new Date(new Date(o.createdAt).getTime() + 3 * 60 * 60 * 1000).toISOString().split("T")[0];
      if (!gunMap.has(gun)) gunMap.set(gun, { tarih: gun, masaSayisi: 0, urunSayisi: 0, toplam: 0, masalar: new Set() });
    }
    const gunler = Array.from(gunMap.values())
      .map(g => ({ tarih: g.tarih, masaSayisi: g.masalar.size, urunSayisi: g.urunSayisi, toplam: g.toplam }))
      .sort((a, b) => b.tarih.localeCompare(a.tarih));

    return NextResponse.json(gunler);
  }

  if (mod === "masalar" && tarih) {
    // Belirli bir gündeki masaları listele - gunTarih + eski kayitlar
    const { bas: basD, bit: bitD } = gunAraligi(tarih);
    const [satislarGt, satislarEski, odemelerGt, odemelerEski] = await Promise.all([
      prisma.satisKayit.findMany({ where: { gunTarih: tarih } }),
      prisma.satisKayit.findMany({ where: { gunTarih: null, createdAt: { gte: basD, lt: bitD } } }),
      prisma.odemeKayit.findMany({ where: { gunTarih: tarih } }),
      prisma.odemeKayit.findMany({ where: { gunTarih: null, createdAt: { gte: basD, lt: bitD } } }),
    ]);
    const satislar = [...satislarGt, ...satislarEski];
    const odemeler = [...odemelerGt, ...odemelerEski];

    const masaMap = new Map<number, { masaNo: number; urunSayisi: number; toplam: number; ilkSaat: string; sonSaat: string }>();
    for (const s of satislar) {
      const m = masaMap.get(s.masaNo);
      const saat = s.createdAt.toISOString();
      if (m) {
        m.urunSayisi += s.adet; m.toplam += Number(s.toplam);
        if (saat < m.ilkSaat) m.ilkSaat = saat;
        if (saat > m.sonSaat) m.sonSaat = saat;
      } else {
        masaMap.set(s.masaNo, { masaNo: s.masaNo, urunSayisi: s.adet, toplam: Number(s.toplam), ilkSaat: saat, sonSaat: saat });
      }
    }
    // Ödeme tiplerini de ekle
    const masaOdeme = new Map<number, { nakit: number; kart: number; ikram: number; duzleme: number }>();
    for (const o of odemeler) {
      const mo = masaOdeme.get(o.masaNo) || { nakit: 0, kart: 0, ikram: 0, duzleme: 0 };
      const tip = o.tip.toLowerCase() as "nakit" | "kart" | "ikram" | "duzleme";
      mo[tip] += Number(o.tutar);
      masaOdeme.set(o.masaNo, mo);
    }

    const masalar = Array.from(masaMap.values())
      .map(m => ({ ...m, odemeler: masaOdeme.get(m.masaNo) || { nakit: 0, kart: 0, ikram: 0, duzleme: 0 } }))
      .sort((a, b) => a.masaNo - b.masaNo);

    return NextResponse.json(masalar);
  }

  if (mod === "detay" && tarih && masaNo) {
    // Belirli gün + masa detayı - gunTarih + eski kayitlar
    const { bas: basD, bit: bitD } = gunAraligi(tarih);
    const masaNoInt = parseInt(masaNo);
    const gtFiltre = { gunTarih: tarih, masaNo: masaNoInt };
    const eskiFiltre = { gunTarih: null, createdAt: { gte: basD, lt: bitD }, masaNo: masaNoInt };

    const [satislarGt, satislarEski, odemelerGt, odemelerEski, iptallerGt, iptallerEski] = await Promise.all([
      prisma.satisKayit.findMany({ where: gtFiltre, orderBy: { createdAt: "asc" } }),
      prisma.satisKayit.findMany({ where: eskiFiltre, orderBy: { createdAt: "asc" } }),
      prisma.odemeKayit.findMany({ where: gtFiltre, orderBy: { createdAt: "asc" } }),
      prisma.odemeKayit.findMany({ where: eskiFiltre, orderBy: { createdAt: "asc" } }),
      prisma.iptalKayit.findMany({ where: gtFiltre, orderBy: { createdAt: "asc" } }),
      prisma.iptalKayit.findMany({ where: { gunTarih: null, createdAt: { gte: basD, lt: bitD }, masaNo: masaNoInt }, orderBy: { createdAt: "asc" } }),
    ]);
    const satislar = [...satislarGt, ...satislarEski].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const odemeler = [...odemelerGt, ...odemelerEski].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const iptaller = [...iptallerGt, ...iptallerEski].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    return NextResponse.json({
      satislar: satislar.map(s => ({
        urunAd: s.urunAd, kategoriAd: s.kategoriAd, adet: s.adet,
        birimFiyat: Number(s.birimFiyat), toplam: Number(s.toplam),
        garsonAd: s.garsonAd, createdAt: s.createdAt,
        siparisTarih: s.siparisTarih || s.createdAt,
      })),
      odemeler: odemeler.map(o => ({
        tip: o.tip, tutar: Number(o.tutar), kasaAd: o.kasaAd,
        detay: o.detay, createdAt: o.createdAt,
      })),
      iptaller: iptaller.map(i => ({
        urunAd: i.urunAd, kategoriAd: i.kategoriAd, adet: i.adet,
        birimFiyat: Number(i.birimFiyat), toplam: Number(i.toplam),
        islem: i.islem, yapanAd: i.yapanAd, garsonAd: i.garsonAd,
        createdAt: i.createdAt,
      })),
    });
  }

  return NextResponse.json({ hata: "Geçersiz parametreler" }, { status: 400 });
}
