"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import HesapDetay from "@/components/kasa/HesapDetay";
import OdemeModal from "@/components/kasa/OdemeModal";
import MasaTransferModal from "@/components/kasa/MasaTransferModal";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import type { MasaDetay, Masa, SiparisDurum } from "@/types";

export default function KasaMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);

  const [masaDetay, setMasaDetay] = useState<MasaDetay | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [odemeModalAcik, setOdemeModalAcik] = useState(false);
  const [transferModalAcik, setTransferModalAcik] = useState(false);
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [kapatildi, setKapatildi] = useState(false);

  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        // Ödeme sonrası masa kapandıysa
        if (data.durum === "BOS" && kapatildi) {
          toast("Masa kapatıldı", "success");
          router.push("/kasa");
          return;
        }
        setMasaDetay(data);
      } else {
        toast("Masa bilgisi alınamadı", "error");
        router.push("/kasa");
      }
    } catch {
      toast("Bağlantı hatası", "error");
      router.push("/kasa");
    } finally {
      setYukleniyor(false);
    }
  }, [masaId, router, kapatildi]);

  useEffect(() => {
    yukle();
    fetch("/api/masalar").then((r) => r.json()).then(setMasalar).catch(() => {});
  }, [yukle]);

  const kalanTutar = masaDetay
    ? (() => {
        let toplam = 0;
        for (const siparis of masaDetay.siparislar) {
          for (const kalem of siparis.kalemler) {
            toplam += Number(kalem.birimFiyat) * kalem.adet;
          }
        }
        const odenen = masaDetay.odemeler.reduce(
          (t: number, o: { tutar: unknown }) => t + Number(o.tutar),
          0
        );
        return Math.max(0, toplam - odenen);
      })()
    : 0;

  const durumDegistir = useCallback(
    async (siparisId: number, yeniDurum: SiparisDurum) => {
      try {
        const res = await fetch(`/api/siparisler/${siparisId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ durum: yeniDurum }),
        });
        if (res.ok) {
          await yukle();
        } else {
          const data = await res.json();
          toast(data.hata || "Durum güncellenemedi", "error");
        }
      } catch {
        toast("Bağlantı hatası", "error");
      }
    },
    [yukle]
  );

  const odemeYapildi = useCallback(async () => {
    setKapatildi(true);
    await yukle();
  }, [yukle]);

  if (yukleniyor) {
    return <Spinner className="py-20" boyut="lg" />;
  }

  if (!masaDetay) return null;

  const bosMasa = masaDetay.siparislar.length === 0 && masaDetay.odemeler.length === 0;

  const fisCikart = useCallback(async () => {
    if (!masaDetay) return;

    // Kalemleri grupla
    const kalemMap = new Map<number, { ad: string; adet: number; birimFiyat: number }>();
    for (const siparis of masaDetay.siparislar) {
      for (const kalem of siparis.kalemler) {
        const mevcut = kalemMap.get(kalem.urunId);
        const fiyat = Number(kalem.birimFiyat);
        if (mevcut) {
          mevcut.adet += kalem.adet;
        } else {
          kalemMap.set(kalem.urunId, { ad: kalem.urun.ad, adet: kalem.adet, birimFiyat: fiyat });
        }
      }
    }

    const fisKalemleri = Array.from(kalemMap.values()).map((k) => ({
      ad: k.ad,
      adet: k.adet,
      birimFiyat: k.birimFiyat,
      toplam: k.birimFiyat * k.adet,
    }));

    const araToplam = fisKalemleri.reduce((t, k) => t + k.toplam, 0);

    // Lazy import — SSR'da sorun çıkarmaz
    const { getSocket } = await import("@/lib/socket");
    const socket = getSocket();
    socket.emit("fis:yazdir", {
      masaNo: masaDetay.no,
      kalemler: fisKalemleri,
      araToplam,
      odemeTip: "HESAP",
      tarih: new Date().toISOString(),
    });

    toast("Fiş yazıcıya gönderildi", "success");
  }, [masaDetay]);

  return (
    <div className="mx-auto max-w-lg">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => router.push("/kasa")}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-lg font-semibold text-gray-900">
          Masa {masaDetay.no} - Hesap
        </h2>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => router.push(`/kasa/masa/${masaId}/siparis`)}
            className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-600 hover:bg-emerald-100"
          >
            + Sipariş
          </button>
          {masaDetay.siparislar.length > 0 && (
            <button
              onClick={() => setTransferModalAcik(true)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-amber-600 hover:bg-amber-50"
            >
              Taşı
            </button>
          )}
        </div>
      </div>

      {/* Hesap detay */}
      <HesapDetay
        masaDetay={masaDetay}
        onOdemeAc={() => setOdemeModalAcik(true)}
        onFisCikart={fisCikart}
        onDurumDegistir={durumDegistir}
      />

      {/* Boş masa mesajında sipariş yönlendirme */}
      {bosMasa && (
        <button
          onClick={() => router.push(`/kasa/masa/${masaId}/siparis`)}
          className="mt-4 w-full rounded-xl bg-emerald-500 py-3 text-center font-medium text-white hover:bg-emerald-600"
        >
          Sipariş Ver
        </button>
      )}

      <OdemeModal
        acik={odemeModalAcik}
        kapat={() => setOdemeModalAcik(false)}
        masaId={masaId}
        kalanTutar={kalanTutar}
        onOdemeYapildi={odemeYapildi}
      />

      <MasaTransferModal
        acik={transferModalAcik}
        kapat={() => setTransferModalAcik(false)}
        kaynakMasaId={masaId}
        kaynakMasaNo={masaDetay.no}
        masalar={masalar.filter((m) => m.id !== masaId)}
        onTransfer={() => {
          toast("Masa taşındı!", "success");
          router.push("/kasa");
        }}
      />
    </div>
  );
}
