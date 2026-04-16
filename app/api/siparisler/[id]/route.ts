import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { yetkiKontrol } from "@/lib/auth";
import { getIO } from "@/lib/get-io";
import { parseIntSafe, parseBody } from "@/lib/utils";
import { aktifGunTarih } from "@/lib/aktif-gun";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await yetkiKontrol(["GARSON", "KASA", "ADMIN"]);
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const id = parseIntSafe((await params).id);
  if (!id) return NextResponse.json({ hata: "Geçersiz ID" }, { status: 400 });
  const { data: body, error } = await parseBody<{ durum?: string }>(req);
  if (error) return error;
  if (!body.durum || !["BEKLIYOR", "HAZIR", "TESLIM", "IPTAL"].includes(body.durum))
    return NextResponse.json({ hata: "Geçersiz durum" }, { status: 400 });

  try {
    const siparis = await prisma.siparis.update({
      where: { id }, data: { durum: body.durum as "BEKLIYOR" | "HAZIR" | "TESLIM" | "IPTAL" },
      include: { kalemler: { include: { urun: true } }, kullanici: { select: { id: true, ad: true } }, masa: true },
    });

    const io = getIO();
    if (io) io.to("room:kasa").emit("siparis:guncelle", { siparisId: siparis.id, durum: siparis.durum });

    // Iptal kaydi dusur
    if (body.durum === "IPTAL" && siparis.kalemler.length > 0) {
      const gunTarih = await aktifGunTarih();
      for (const kalem of siparis.kalemler) {
        await prisma.iptalKayit.create({
          data: {
            masaNo: siparis.masa.no, urunAd: kalem.urun.ad, kategoriAd: "",
            adet: kalem.adet, birimFiyat: kalem.birimFiyat,
            toplam: Number(kalem.birimFiyat) * kalem.adet,
            islem: "IPTAL", yapanAd: k.ad,
            garsonAd: siparis.kullanici?.ad || "", gunTarih,
          },
        });
      }
    }

    // Tüm siparişler iptal → masayı temizle
    if (body.durum === "IPTAL") {
      const kalan = await prisma.siparis.count({ where: { masaId: siparis.masaId, durum: { not: "IPTAL" } } });
      if (kalan === 0) {
        const sips = await prisma.siparis.findMany({ where: { masaId: siparis.masaId }, select: { id: true } });
        const ids = sips.map(s => s.id);
        if (ids.length) {
          await prisma.siparisKalem.deleteMany({ where: { siparisId: { in: ids } } });
          await prisma.siparis.deleteMany({ where: { id: { in: ids } } });
        }
        await prisma.odeme.deleteMany({ where: { masaId: siparis.masaId } });
        await prisma.masa.update({ where: { id: siparis.masaId }, data: { durum: "BOS" } });
        if (io) io.emit("masa:guncelle", { masaId: siparis.masaId, durum: "BOS" });
      }
    }
    return NextResponse.json(siparis);
  } catch (e) {
    console.error("Sipariş güncelleme hatası:", e);
    return NextResponse.json({ hata: "Güncellenemedi" }, { status: 500 });
  }
}
