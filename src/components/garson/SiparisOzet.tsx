"use client";

import type { SepetItem } from "@/types";
import Button from "../ui/Button";

interface SiparisOzetProps {
  sepet: SepetItem[];
  onAdetDegistir: (urunId: number, adet: number) => void;
  onNotEkle: (urunId: number) => void;
  onGonder: () => void;
  loading?: boolean;
}

export default function SiparisOzet({
  sepet,
  onAdetDegistir,
  onNotEkle,
  onGonder,
  loading,
}: SiparisOzetProps) {
  const toplam = sepet.reduce((t, s) => t + s.fiyat * s.adet, 0);

  if (sepet.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-gray-400">
        <svg className="h-12 w-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
        </svg>
        <span className="text-sm">Sepet boş</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto space-y-2 pb-2">
        {sepet.map((item) => (
          <div
            key={item.urunId}
            className="rounded-lg bg-gray-50 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-900">
                {item.ad}
              </span>
              <span className="text-sm font-bold text-gray-900">
                {(item.fiyat * item.adet).toFixed(0)} ₺
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                onClick={() => onAdetDegistir(item.urunId, item.adet - 1)}
                className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
              >
                -
              </button>
              <span className="w-6 text-center text-sm font-medium">
                {item.adet}
              </span>
              <button
                onClick={() => onAdetDegistir(item.urunId, item.adet + 1)}
                className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
              >
                +
              </button>
              <button
                onClick={() => onNotEkle(item.urunId)}
                className="ml-auto text-xs text-amber-600 hover:text-amber-700"
              >
                {item.not ? `📝 ${item.not}` : "+ Not"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t pt-3 mt-auto">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-gray-600">Toplam</span>
          <span className="text-lg font-bold text-gray-900">
            {toplam.toFixed(0)} ₺
          </span>
        </div>
        <Button
          onClick={onGonder}
          loading={loading}
          className="w-full"
          size="lg"
        >
          Sipariş Gönder
        </Button>
      </div>
    </div>
  );
}
