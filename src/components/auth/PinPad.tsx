"use client";

import { useState } from "react";

interface PinPadProps {
  onSubmit: (pin: string) => void;
  loading?: boolean;
  error?: string;
}

export default function PinPad({ onSubmit, loading, error }: PinPadProps) {
  const [pin, setPin] = useState("");

  const tusEkle = (rakam: string) => {
    if (pin.length < 4) {
      const yeni = pin + rakam;
      setPin(yeni);
      if (yeni.length === 4) {
        onSubmit(yeni);
      }
    }
  };

  const sil = () => setPin((p) => p.slice(0, -1));
  const temizle = () => setPin("");

  const tuslar = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

  return (
    <div className="flex flex-col items-center gap-6">
      {/* PIN göstergesi */}
      <div className="flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-4 w-4 rounded-full transition-all ${
              i < pin.length
                ? "bg-amber-500 scale-110"
                : "bg-gray-200"
            }`}
          />
        ))}
      </div>

      {error && (
        <p className="text-sm text-red-500 animate-pulse">{error}</p>
      )}

      {loading && (
        <p className="text-sm text-gray-500">Giriş yapılıyor...</p>
      )}

      {/* Numpad */}
      <div className="grid grid-cols-3 gap-3">
        {tuslar.map((tus, i) => {
          if (tus === "") return <div key={i} />;
          if (tus === "⌫") {
            return (
              <button
                key={i}
                onClick={sil}
                onDoubleClick={temizle}
                disabled={loading}
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-xl text-gray-600 transition-all hover:bg-gray-200 active:scale-95 disabled:opacity-50"
              >
                ⌫
              </button>
            );
          }
          return (
            <button
              key={i}
              onClick={() => tusEkle(tus)}
              disabled={loading || pin.length >= 4}
              className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-2xl font-medium text-gray-900 shadow-sm ring-1 ring-gray-200 transition-all hover:bg-gray-50 active:scale-95 active:bg-amber-50 disabled:opacity-50"
            >
              {tus}
            </button>
          );
        })}
      </div>
    </div>
  );
}
