"use client";

import { useMemo } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import type { MasaDetay, SiparisDetay, SiparisDurum, Odeme } from "@/types";

interface HesapDetayProps {
  masaDetay: MasaDetay;
  onOdemeAc: () => void;
  onFisCikart?: () => void;
  onDurumDegistir?: (siparisId: number, yeniDurum: SiparisDurum) => void;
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
  HAZIRLANIYOR: "HAZIR",
  HAZIR: null,
  TESLIM: null,
};

interface GrupluKalem {
  urunId: number;
  ad: string;
  adet: number;
  birimFiyat: number;
  toplam: number;
}

export default function HesapDetay({
  masaDetay,
  onOdemeAc,
  onFisCikart,
  onDurumDegistir,
}: HesapDetayProps) {
  // Group all order items by product name for the bill summary
  const { grupluKalemler, genelToplam, odenenToplam, kalanTutar } =
    useMemo(() => {
      const kalemMap = new Map<number, GrupluKalem>();

      for (const siparis of masaDetay.siparislar) {
        for (const kalem of siparis.kalemler) {
          const key = kalem.urunId;
          const mevcut = kalemMap.get(key);
          const fiyat = Number(kalem.birimFiyat);
          if (mevcut) {
            mevcut.adet += kalem.adet;
            mevcut.toplam += fiyat * kalem.adet;
          } else {
            kalemMap.set(key, {
              urunId: kalem.urunId,
              ad: kalem.urun.ad,
              adet: kalem.adet,
              birimFiyat: fiyat,
              toplam: fiyat * kalem.adet,
            });
          }
        }
      }

      const gruplu = Array.from(kalemMap.values());
      const toplam = gruplu.reduce((t, k) => t + k.toplam, 0);
      const odenen = masaDetay.odemeler.reduce(
        (t: number, o: MasaDetay["odemeler"][number]) => t + Number(o.tutar),
        0
      );

      return {
        grupluKalemler: gruplu,
        genelToplam: toplam,
        odenenToplam: odenen,
        kalanTutar: Math.max(0, toplam - odenen),
      };
    }, [masaDetay]);

  const bosMasa =
    masaDetay.siparislar.length === 0 && masaDetay.odemeler.length === 0;

  return (
    <div className="space-y-4">
      {/* Masa Header */}
      <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">
            Masa {masaDetay.no}
          </h2>
          <Badge
            variant={
              masaDetay.durum === "BOS"
                ? "default"
                : masaDetay.durum === "ACIK"
                  ? "warning"
                  : "danger"
            }
          >
            {masaDetay.durum === "BOS"
              ? "Bos"
              : masaDetay.durum === "ACIK"
                ? "Acik"
                : "Hesap"}
          </Badge>
        </div>
      </div>

      {bosMasa ? (
        <div className="flex flex-col items-center justify-center rounded-xl bg-white py-12 text-gray-400 shadow-sm ring-1 ring-gray-100">
          <p className="text-sm font-medium">Bu masada aktif siparis yok</p>
        </div>
      ) : (
        <>
          {/* Active orders with status change */}
          {masaDetay.siparislar.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-gray-700">
                Aktif Siparisler
              </h3>
              {masaDetay.siparislar.map((siparis: SiparisDetay) => {
                const badge =
                  durumBadge[siparis.durum] || durumBadge.BEKLIYOR;
                const sonraki = sonrakiDurum[siparis.durum];

                return (
                  <div
                    key={siparis.id}
                    className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-100"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs text-gray-500">
                        #{siparis.id} &middot; {siparis.kullanici.ad}
                      </span>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    <ul className="space-y-0.5">
                      {siparis.kalemler.map((kalem: SiparisDetay["kalemler"][number]) => (
                        <li
                          key={kalem.id}
                          className="text-sm text-gray-600"
                        >
                          {kalem.adet}x {kalem.urun.ad}
                          {kalem.not && (
                            <span className="ml-1 text-xs text-gray-400">
                              ({kalem.not})
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {onDurumDegistir && (
                      <div className="mt-2 flex gap-2">
                        <button
                          onClick={() => onDurumDegistir(siparis.id, "IPTAL" as SiparisDurum)}
                          className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100"
                        >
                          İptal
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Grouped bill items */}
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">
              Hesap Detayi
            </h3>

            {grupluKalemler.length > 0 ? (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-gray-400">
                    <th className="pb-2 font-medium">Ürün</th>
                    <th className="pb-2 text-center font-medium">Adet</th>
                    <th className="pb-2 text-right font-medium">Birim</th>
                    <th className="pb-2 text-right font-medium">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {grupluKalemler.map((kalem) => (
                    <tr key={kalem.urunId} className="border-b border-gray-50">
                      <td className="py-2 font-medium text-gray-900">{kalem.ad}</td>
                      <td className="py-2 text-center text-gray-600">{kalem.adet}</td>
                      <td className="py-2 text-right text-gray-500">{kalem.birimFiyat.toFixed(2)} ₺</td>
                      <td className="py-2 text-right font-semibold text-gray-900">{kalem.toplam.toFixed(2)} ₺</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-gray-400">Kalem yok</p>
            )}

            {/* Totals */}
            <div className="mt-3 space-y-2 border-t-2 border-gray-200 pt-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Ara Toplam</span>
                <span className="font-medium text-gray-700">{genelToplam.toFixed(2)} ₺</span>
              </div>
              {odenenToplam > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Ödenen</span>
                  <span className="font-medium text-emerald-600">-{odenenToplam.toFixed(2)} ₺</span>
                </div>
              )}
              <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2">
                <span className="text-base font-bold text-gray-900">TOPLAM</span>
                <span className="text-xl font-black text-amber-600">{kalanTutar.toFixed(2)} ₺</span>
              </div>
            </div>
          </div>

          {/* Payment history */}
          {masaDetay.odemeler.length > 0 && (
            <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
              <h3 className="mb-3 text-sm font-semibold text-gray-700">
                Odeme Gecmisi
              </h3>
              <div className="space-y-1.5">
                {masaDetay.odemeler.map((odeme: Odeme) => (
                  <div
                    key={odeme.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-gray-600">{odeme.tip}</span>
                    <span className="font-medium text-gray-900">
                      {Number(odeme.tutar).toFixed(2)} TL
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Payment + Fiş buttons */}
          {kalanTutar > 0 && (
            <Button onClick={onOdemeAc} size="lg" className="w-full">
              Odeme Al ({kalanTutar.toFixed(2)} TL)
            </Button>
          )}
          {grupluKalemler.length > 0 && onFisCikart && (
            <button
              onClick={onFisCikart}
              className="w-full rounded-xl border-2 border-gray-200 py-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50"
            >
              🖨️ Fiş Çıkart
            </button>
          )}
        </>
      )}
    </div>
  );
}
