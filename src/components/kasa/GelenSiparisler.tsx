"use client";

import { useCallback } from "react";
import Badge from "@/components/ui/Badge";
import type { SiparisDetay, SiparisDurum } from "@/types";

interface GelenSiparislerProps {
  siparisler: SiparisDetay[];
  onDurumDegistir: (siparisId: number, yeniDurum: SiparisDurum) => void;
}

const durumBadge: Record<
  string,
  { label: string; variant: "warning" | "info" | "success" | "default" }
> = {
  BEKLIYOR: { label: "Bekliyor", variant: "warning" },
  HAZIRLANIYOR: { label: "Hazirlanıyor", variant: "info" },
  HAZIR: { label: "Hazır", variant: "success" },
  TESLIM: { label: "Teslim", variant: "default" },
};

const sonrakiDurum: Record<string, SiparisDurum | null> = {
  BEKLIYOR: "HAZIR",
  HAZIRLANIYOR: "HAZIR", // eski siparişler için
  HAZIR: null,
  TESLIM: null,
};

function zamanFarkiMetni(tarih: string | Date): string {
  const simdi = Date.now();
  const fark = simdi - new Date(tarih).getTime();
  const dakika = Math.floor(fark / 60000);
  if (dakika < 1) return "az once";
  if (dakika < 60) return `${dakika} dk once`;
  const saat = Math.floor(dakika / 60);
  return `${saat} saat once`;
}

export default function GelenSiparisler({
  siparisler,
  onDurumDegistir,
}: GelenSiparislerProps) {
  const siparisToplam = useCallback((siparis: SiparisDetay): number => {
    return siparis.kalemler.reduce(
      (toplam: number, kalem: SiparisDetay["kalemler"][number]) =>
        toplam + Number(kalem.birimFiyat) * kalem.adet,
      0
    );
  }, []);

  if (siparisler.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <svg
          className="mb-3 h-12 w-12"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
          />
        </svg>
        <p className="text-sm font-medium">Bekleyen siparis yok</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {siparisler.map((siparis) => {
        const badge = durumBadge[siparis.durum] || durumBadge.BEKLIYOR;
        const sonraki = sonrakiDurum[siparis.durum];
        const toplam = siparisToplam(siparis);

        return (
          <div
            key={siparis.id}
            className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
          >
            {/* Header: Masa no, garson, badge, zaman */}
            <div className="mb-3 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-gray-900">
                    Masa {siparis.masa?.no ?? siparis.masaId}
                  </span>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  {siparis.kullanici.ad} &middot;{" "}
                  {zamanFarkiMetni(siparis.createdAt)}
                </p>
              </div>
              <span className="text-lg font-semibold text-amber-600">
                {toplam.toFixed(2)} TL
              </span>
            </div>

            {/* Kalemler */}
            <ul className="mb-3 space-y-1">
              {siparis.kalemler.map((kalem: SiparisDetay["kalemler"][number]) => (
                <li
                  key={kalem.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-gray-700">
                    <span className="font-medium">{kalem.adet}x</span>{" "}
                    {kalem.urun.ad}
                    {kalem.not && (
                      <span className="ml-1 text-xs text-gray-400">
                        ({kalem.not})
                      </span>
                    )}
                  </span>
                  <span className="text-gray-500">
                    {(Number(kalem.birimFiyat) * kalem.adet).toFixed(2)} TL
                  </span>
                </li>
              ))}
            </ul>

            {/* Durum butonları */}
            <div className="flex gap-2">
              {sonraki && (
                <button
                  onClick={() => onDurumDegistir(siparis.id, sonraki)}
                  className="flex-1 rounded-lg bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-100"
                >
                  Hazır ✓
                </button>
              )}
              <button
                onClick={() => onDurumDegistir(siparis.id, "IPTAL" as SiparisDurum)}
                className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-100"
              >
                İptal
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
