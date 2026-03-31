"use client";

import UrunCard from "./UrunCard";
import type { SepetItem } from "@/types";

interface Urun {
  id: number;
  ad: string;
  fiyat: number | string;
  kategoriId: number;
}

interface UrunGridProps {
  urunler: Urun[];
  sepet: SepetItem[];
  onEkle: (urunId: number) => void;
}

export default function UrunGrid({ urunler, sepet, onEkle }: UrunGridProps) {
  if (urunler.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-gray-400">
        Bu kategoride ürün yok
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
      {urunler.map((urun) => {
        const sepetItem = sepet.find((s) => s.urunId === urun.id);
        return (
          <UrunCard
            key={urun.id}
            urun={urun}
            onEkle={onEkle}
            adet={sepetItem?.adet}
          />
        );
      })}
    </div>
  );
}
