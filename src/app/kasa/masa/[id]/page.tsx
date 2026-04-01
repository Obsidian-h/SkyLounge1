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

  const yukle = useCallback(async () => {
    try {
      const res = await fetch(`/api/masalar/${masaId}`);
      if (res.ok) {
        const data = await res.json();
        // Masa kapandıysa (ödeme sonrası BOS) → kasa'ya dön
        if (data.durum === "BOS" && data.siparislar?.length === 0) {
          router.push(`/garson/masa/${masaId}`);
          return;
        }
        setMasaDetay(data);
      } else {
        toast("Masa bilgisi alinamadi", "error");
        router.push("/kasa");
      }
    } catch {
      toast("Baglanti hatasi", "error");
      router.push("/kasa");
    } finally {
      setYukleniyor(false);
    }
  }, [masaId, router]);

  useEffect(() => {
    yukle();
    fetch("/api/masalar").then(r => r.json()).then(setMasalar).catch(() => {});
  }, [yukle]);

  // Calculate remaining amount for payment modal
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

  // Handle siparis status change
  const durumDegistir = useCallback(
    async (siparisId: number, yeniDurum: SiparisDurum) => {
      try {
        const res = await fetch(`/api/siparisler/${siparisId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ durum: yeniDurum }),
        });

        if (res.ok) {
          // Reload masa detail to get fresh data
          await yukle();
        } else {
          const data = await res.json();
          toast(data.hata || "Durum guncellenemedi", "error");
        }
      } catch {
        toast("Baglanti hatasi", "error");
      }
    },
    [yukle]
  );

  if (yukleniyor) {
    return <Spinner className="py-20" boyut="lg" />;
  }

  if (!masaDetay) return null;

  return (
    <div className="mx-auto max-w-lg">
      {/* Back button */}
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => router.push("/kasa")}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <h2 className="text-lg font-semibold text-gray-900">
          Masa {masaDetay.no} - Hesap
        </h2>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => router.push(`/garson/masa/${masaId}`)}
            className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-600 hover:bg-emerald-100"
          >
            + Sipariş Ekle
          </button>
          {masaDetay.siparislar.length > 0 && (
            <button
              onClick={() => setTransferModalAcik(true)}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-amber-600 hover:bg-amber-50"
            >
              Masa Taşı
            </button>
          )}
        </div>
      </div>

      {/* Hesap detay */}
      <HesapDetay
        masaDetay={masaDetay}
        onOdemeAc={() => setOdemeModalAcik(true)}
        onDurumDegistir={durumDegistir}
      />

      {/* Odeme modal */}
      <OdemeModal
        acik={odemeModalAcik}
        kapat={() => setOdemeModalAcik(false)}
        masaId={masaId}
        kalanTutar={kalanTutar}
        onOdemeYapildi={yukle}
      />

      {/* Transfer modal */}
      <MasaTransferModal
        acik={transferModalAcik}
        kapat={() => setTransferModalAcik(false)}
        kaynakMasaId={masaId}
        kaynakMasaNo={masaDetay.no}
        masalar={masalar.filter(m => m.id !== masaId)}
        onTransfer={() => {
          toast("Masa taşındı!", "success");
          router.push("/kasa");
        }}
      />
    </div>
  );
}
