"use client";

import { useEffect, useState } from "react";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";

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

export default function AdminDashboard() {
  const [rapor, setRapor] = useState<GunlukRapor | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    const bugun = new Date().toISOString().split("T")[0];
    fetch(`/api/raporlar/gunluk?tarih=${bugun}`)
      .then((r) => {
        if (!r.ok) throw new Error("Rapor alinamadi");
        return r.json();
      })
      .then(setRapor)
      .catch((err) => toast(err.message, "error"))
      .finally(() => setYukleniyor(false));
  }, []);

  if (yukleniyor) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner boyut="lg" />
      </div>
    );
  }

  if (!rapor) {
    return (
      <div className="py-20 text-center text-gray-500">
        Rapor yuklenemedi
      </div>
    );
  }

  const kartlar = [
    {
      baslik: "Toplam Siparis",
      deger: rapor.toplamSiparis,
      renk: "bg-blue-50 text-blue-700",
      ikonRenk: "text-blue-500",
    },
    {
      baslik: "Toplam Tutar",
      deger: `${Number(rapor.toplamTutar).toFixed(2)} TL`,
      renk: "bg-emerald-50 text-emerald-700",
      ikonRenk: "text-emerald-500",
    },
    {
      baslik: "Nakit",
      deger: `${Number(rapor.odemeTipleri.NAKIT).toFixed(2)} TL`,
      renk: "bg-amber-50 text-amber-700",
      ikonRenk: "text-amber-500",
    },
    {
      baslik: "Kart",
      deger: `${Number(rapor.odemeTipleri.KART).toFixed(2)} TL`,
      renk: "bg-purple-50 text-purple-700",
      ikonRenk: "text-purple-500",
    },
    {
      baslik: "Ikram",
      deger: `${Number(rapor.odemeTipleri.IKRAM).toFixed(2)} TL`,
      renk: "bg-rose-50 text-rose-700",
      ikonRenk: "text-rose-500",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
        <p className="text-sm text-gray-500">
          Gunluk ozet - {rapor.tarih}
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {kartlar.map((kart) => (
          <div
            key={kart.baslik}
            className={`rounded-xl p-4 ${kart.renk}`}
          >
            <p className="text-xs font-medium opacity-75">{kart.baslik}</p>
            <p className="mt-1 text-xl font-bold">{kart.deger}</p>
          </div>
        ))}
      </div>

      {/* Table breakdown by masa */}
      {rapor.masaBazli.length > 0 && (
        <div className="rounded-xl border bg-white">
          <div className="border-b px-5 py-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Masa Bazli Ozet
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="px-5 py-3 text-left font-medium text-gray-500">
                    Masa No
                  </th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">
                    Siparis Adedi
                  </th>
                  <th className="px-5 py-3 text-left font-medium text-gray-500">
                    Toplam
                  </th>
                </tr>
              </thead>
              <tbody>
                {rapor.masaBazli.map((m, i) => (
                  <tr
                    key={m.masaNo}
                    className={`border-b last:border-b-0 ${
                      i % 2 === 1 ? "bg-gray-50/50" : ""
                    }`}
                  >
                    <td className="px-5 py-3 font-medium text-gray-900">
                      Masa {m.masaNo}
                    </td>
                    <td className="px-5 py-3 text-gray-700">
                      {m.siparisAdedi}
                    </td>
                    <td className="px-5 py-3 text-gray-700">
                      {Number(m.toplam).toFixed(2)} TL
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
