"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import KategoriSidebar from "@/components/garson/KategoriSidebar";
import UrunGrid from "@/components/garson/UrunGrid";
import SiparisOzet from "@/components/garson/SiparisOzet";
import NotModal from "@/components/garson/NotModal";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import type { SepetItem } from "@/types";

interface Kategori {
  id: number;
  ad: string;
  _count: { urunler: number };
}

interface Urun {
  id: number;
  ad: string;
  fiyat: number;
  kategoriId: number;
}

export default function GarsonMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [seciliKategori, setSeciliKategori] = useState<number | null>(null);
  const [sepet, setSepet] = useState<SepetItem[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [gonderiyor, setGonderiyor] = useState(false);
  const [masaNo, setMasaNo] = useState<number>(0);

  // Not modal
  const [notModal, setNotModal] = useState<{
    acik: boolean;
    urunId: number | null;
  }>({ acik: false, urunId: null });

  useEffect(() => {
    Promise.all([
      fetch("/api/kategoriler").then((r) => r.json()),
      fetch("/api/urunler").then((r) => r.json()),
      fetch(`/api/masalar/${masaId}`).then((r) => r.json()),
    ]).then(([katData, urunData, masaData]) => {
      setKategoriler(katData);
      setUrunler(urunData);
      setMasaNo(masaData.no);
      if (katData.length > 0) setSeciliKategori(katData[0].id);
      setYukleniyor(false);
    });
  }, [masaId]);

  const filtrelenmisUrunler = seciliKategori
    ? urunler.filter((u) => u.kategoriId === seciliKategori)
    : urunler;

  const urunEkle = useCallback(
    (urunId: number) => {
      setSepet((prev) => {
        const mevcut = prev.find((s) => s.urunId === urunId);
        if (mevcut) {
          return prev.map((s) =>
            s.urunId === urunId ? { ...s, adet: s.adet + 1 } : s
          );
        }
        const urun = urunler.find((u) => u.id === urunId);
        if (!urun) return prev;
        return [
          ...prev,
          {
            urunId: urun.id,
            ad: urun.ad,
            fiyat: Number(urun.fiyat),
            adet: 1,
          },
        ];
      });
    },
    [urunler]
  );

  const adetDegistir = useCallback((urunId: number, adet: number) => {
    if (adet <= 0) {
      setSepet((prev) => prev.filter((s) => s.urunId !== urunId));
    } else {
      setSepet((prev) =>
        prev.map((s) => (s.urunId === urunId ? { ...s, adet } : s))
      );
    }
  }, []);

  const notKaydet = useCallback((not: string) => {
    if (notModal.urunId === null) return;
    setSepet((prev) =>
      prev.map((s) =>
        s.urunId === notModal.urunId ? { ...s, not: not || undefined } : s
      )
    );
  }, [notModal.urunId]);

  const siparisGonder = async () => {
    if (sepet.length === 0) return;
    setGonderiyor(true);
    try {
      const res = await fetch("/api/siparisler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masaId,
          kalemler: sepet.map((s) => ({
            urunId: s.urunId,
            adet: s.adet,
            not: s.not,
          })),
        }),
      });
      if (res.ok) {
        toast("Sipariş gönderildi!", "success");
        setSepet([]);
        router.push("/garson");
      } else {
        const data = await res.json();
        toast(data.hata || "Sipariş gönderilemedi", "error");
      }
    } catch {
      toast("Bağlantı hatası", "error");
    } finally {
      setGonderiyor(false);
    }
  };

  if (yukleniyor) {
    return <Spinner className="py-20" boyut="lg" />;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/garson")}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-lg font-semibold text-gray-900">
            Masa {masaNo}
          </h2>
        </div>
      </div>

      {/* Kategori + Ürün + Sepet */}
      <div className="flex flex-col gap-4 sm:flex-row">
        {/* Sol: Kategori + Ürünler */}
        <div className="flex-1 space-y-3">
          <KategoriSidebar
            kategoriler={kategoriler}
            seciliId={seciliKategori}
            onSec={setSeciliKategori}
          />
          <UrunGrid
            urunler={filtrelenmisUrunler}
            sepet={sepet}
            onEkle={urunEkle}
          />
        </div>

        {/* Sag: Sepet */}
        <div className="w-full rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100 sm:w-72">
          <h3 className="mb-3 text-sm font-semibold text-gray-900">
            Sipariş ({sepet.reduce((t, s) => t + s.adet, 0)})
          </h3>
          <SiparisOzet
            sepet={sepet}
            onAdetDegistir={adetDegistir}
            onNotEkle={(urunId) =>
              setNotModal({ acik: true, urunId })
            }
            onGonder={siparisGonder}
            loading={gonderiyor}
          />
        </div>
      </div>

      {/* Not Modal */}
      <NotModal
        acik={notModal.acik}
        kapat={() => setNotModal({ acik: false, urunId: null })}
        mevcutNot={
          notModal.urunId
            ? sepet.find((s) => s.urunId === notModal.urunId)?.not
            : undefined
        }
        onKaydet={notKaydet}
      />
    </div>
  );
}
