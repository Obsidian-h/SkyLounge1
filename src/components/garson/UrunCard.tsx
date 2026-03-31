"use client";

interface UrunCardProps {
  urun: {
    id: number;
    ad: string;
    fiyat: number | string;
  };
  onEkle: (urunId: number) => void;
  adet?: number;
}

export default function UrunCard({ urun, onEkle, adet }: UrunCardProps) {
  return (
    <button
      onClick={() => onEkle(urun.id)}
      className="relative flex flex-col items-center justify-center rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-200 transition-all hover:ring-amber-300 hover:shadow-md active:scale-95"
    >
      {adet && adet > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
          {adet}
        </span>
      )}
      <span className="text-sm font-medium text-gray-900 text-center leading-tight">
        {urun.ad}
      </span>
      <span className="mt-1 text-sm font-bold text-amber-600">
        {Number(urun.fiyat).toFixed(0)} ₺
      </span>
    </button>
  );
}
