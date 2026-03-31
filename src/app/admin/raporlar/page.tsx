"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import RaporTablo from "@/components/admin/RaporTablo";

type AktifTab = "gunluk" | "urun";

interface GunlukRapor {
  tarih: string;
  toplamSiparis: number;
  toplamTutar: number;
  odemeTipleri: {
    NAKIT: number;
    KART: number;
    IKRAM: number;
  };
  masaBazli: {
    masaNo: number;
    siparisAdedi: number;
    toplam: number;
  }[];
}

interface UrunRapor {
  baslangic: string;
  bitis: string;
  urunBazli: {
    urunId: number;
    urunAd: string;
    kategoriAd: string;
    toplamAdet: number;
    toplamTutar: number;
  }[];
}

export default function RaporlarPage() {
  const bugun = new Date().toISOString().split("T")[0];

  const [aktifTab, setAktifTab] = useState<AktifTab>("gunluk");
  const [yukleniyor, setYukleniyor] = useState(false);

  // Gunluk rapor state
  const [gunlukTarih, setGunlukTarih] = useState(bugun);
  const [gunlukRapor, setGunlukRapor] = useState<GunlukRapor | null>(null);

  // Urun rapor state
  const [baslangicTarih, setBaslangicTarih] = useState(bugun);
  const [bitisTarih, setBitisTarih] = useState(bugun);
  const [urunRapor, setUrunRapor] = useState<UrunRapor | null>(null);

  const gunlukRaporGetir = async () => {
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/raporlar/gunluk?tarih=${gunlukTarih}`);
      if (!res.ok) throw new Error("Rapor alinamadi");
      const data = await res.json();
      setGunlukRapor(data);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    } finally {
      setYukleniyor(false);
    }
  };

  const urunRaporGetir = async () => {
    if (!baslangicTarih || !bitisTarih) {
      toast("Baslangic ve bitis tarihlerini secin", "error");
      return;
    }

    setYukleniyor(true);
    try {
      const res = await fetch(
        `/api/raporlar/urun?baslangic=${baslangicTarih}&bitis=${bitisTarih}`
      );
      if (!res.ok) throw new Error("Rapor alinamadi");
      const data = await res.json();
      setUrunRapor(data);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    } finally {
      setYukleniyor(false);
    }
  };

  // Build table data for gunluk rapor
  const gunlukOzetSatirlari: (string | number)[][] = gunlukRapor
    ? [
        ["Toplam Siparis", gunlukRapor.toplamSiparis],
        ["Toplam Tutar", `${Number(gunlukRapor.toplamTutar).toFixed(2)} TL`],
        ["Nakit", `${Number(gunlukRapor.odemeTipleri.NAKIT).toFixed(2)} TL`],
        ["Kart", `${Number(gunlukRapor.odemeTipleri.KART).toFixed(2)} TL`],
        ["Ikram", `${Number(gunlukRapor.odemeTipleri.IKRAM).toFixed(2)} TL`],
      ]
    : [];

  const gunlukMasaSatirlari: (string | number)[][] = gunlukRapor
    ? gunlukRapor.masaBazli.map((m) => [
        `Masa ${m.masaNo}`,
        m.siparisAdedi,
        `${Number(m.toplam).toFixed(2)} TL`,
      ])
    : [];

  // Build table data for urun rapor
  const urunSatirlari: (string | number)[][] = urunRapor
    ? urunRapor.urunBazli.map((u) => [
        u.urunAd,
        u.kategoriAd,
        u.toplamAdet,
        `${Number(u.toplamTutar).toFixed(2)} TL`,
      ])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Raporlar</h2>
        <p className="text-sm text-gray-500">Satis ve urun raporlari</p>
      </div>

      {/* Tab buttons */}
      <div className="flex gap-2">
        <Button
          variant={aktifTab === "gunluk" ? "primary" : "ghost"}
          onClick={() => setAktifTab("gunluk")}
        >
          Gunluk Rapor
        </Button>
        <Button
          variant={aktifTab === "urun" ? "primary" : "ghost"}
          onClick={() => setAktifTab("urun")}
        >
          Urun Raporu
        </Button>
      </div>

      {/* Gunluk rapor */}
      {aktifTab === "gunluk" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Input
                label="Tarih"
                type="date"
                value={gunlukTarih}
                onChange={(e) => setGunlukTarih(e.target.value)}
              />
            </div>
            <Button onClick={gunlukRaporGetir} loading={yukleniyor}>
              Rapor Getir
            </Button>
          </div>

          {yukleniyor && (
            <div className="flex items-center justify-center py-10">
              <Spinner boyut="md" />
            </div>
          )}

          {!yukleniyor && gunlukRapor && (
            <div className="space-y-4">
              <RaporTablo
                baslik={`Gunluk Ozet - ${gunlukRapor.tarih}`}
                basliklar={["Kalem", "Deger"]}
                satirlar={gunlukOzetSatirlari}
              />

              <RaporTablo
                baslik="Masa Bazli Detay"
                basliklar={["Masa", "Siparis Adedi", "Toplam"]}
                satirlar={gunlukMasaSatirlari}
              />
            </div>
          )}
        </div>
      )}

      {/* Urun rapor */}
      {aktifTab === "urun" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Input
                label="Baslangic"
                type="date"
                value={baslangicTarih}
                onChange={(e) => setBaslangicTarih(e.target.value)}
              />
            </div>
            <div className="w-48">
              <Input
                label="Bitis"
                type="date"
                value={bitisTarih}
                onChange={(e) => setBitisTarih(e.target.value)}
              />
            </div>
            <Button onClick={urunRaporGetir} loading={yukleniyor}>
              Rapor Getir
            </Button>
          </div>

          {yukleniyor && (
            <div className="flex items-center justify-center py-10">
              <Spinner boyut="md" />
            </div>
          )}

          {!yukleniyor && urunRapor && (
            <RaporTablo
              baslik={`Urun Raporu (${urunRapor.baslangic} - ${urunRapor.bitis})`}
              basliklar={["Urun", "Kategori", "Adet", "Toplam"]}
              satirlar={urunSatirlari}
            />
          )}
        </div>
      )}
    </div>
  );
}
