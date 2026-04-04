"use client";

import { useState } from "react";
import Numpad from "../../components/numpad";

interface Props {
  kalan: number;
  yukleniyor: boolean;
  onUygula: (fark: number) => Promise<void>;
  onKapat: () => void;
}

export default function DuzleModal({ kalan, yukleniyor, onUygula, onKapat }: Props) {
  const [deger, setDeger] = useState("");
  const yeni = parseFloat(deger) || 0;
  const gecerli = deger !== "" && yeni >= 0 && yeni < kalan;
  const fark = kalan - yeni;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onKapat}>
      <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-black text-white text-center">Hesap Duzle</h3>
        <p className="text-center text-sm text-gray-400">
          Kalan: <span className="text-amber-400 font-bold text-lg">{kalan.toFixed(0)} TL</span>
        </p>
        <p className="text-center text-xs text-gray-500">Hesabı kaç TL yapmak istiyorsunuz?</p>

        <Numpad deger={deger} onChange={setDeger} placeholder="0" altBilgi="Yeni hesap tutarı" />

        {yeni > 0 && yeni < kalan && (
          <div className="rounded-xl bg-purple-500/10 p-3 text-center">
            <p className="text-sm text-purple-400 font-medium">{kalan.toFixed(0)} TL → {yeni.toFixed(0)} TL</p>
            <p className="text-lg font-black text-purple-400">{fark.toFixed(0)} TL duzlenecek</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button onClick={onKapat} className="rounded-xl bg-white/5 py-4 text-base font-bold text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
            İptal
          </button>
          <button onClick={() => onUygula(fark)} disabled={yukleniyor || !gecerli}
            className="rounded-xl bg-purple-500/20 py-4 text-base font-black text-purple-400 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-30">
            Duzle
          </button>
        </div>
      </div>
    </div>
  );
}
