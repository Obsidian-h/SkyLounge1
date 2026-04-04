"use client";

import { useState } from "react";
import Numpad from "../../components/numpad";
import type { GrupluKalem } from "./types";

interface Props {
  kalem: GrupluKalem;
  seciliAdet: number;
  yukleniyor: boolean;
  onUygula: (yeniFiyat: number) => Promise<void>;
  onKapat: () => void;
}

export default function FiyatModal({ kalem, seciliAdet, yukleniyor, onUygula, onKapat }: Props) {
  const [deger, setDeger] = useState("");
  const [eksi, setEksi] = useState(false);
  const ekstra = parseFloat(deger) || 0;
  const yeniFiyat = eksi ? Math.max(0, kalem.birim - ekstra) : kalem.birim + ekstra;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onKapat}>
      <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-black text-white text-center">Fiyat Guncelle</h3>
        <p className="text-center text-sm text-gray-400">
          {kalem.ad} · <span className="text-white font-bold">{kalem.birim.toFixed(0)} TL</span>
          {seciliAdet < kalem.toplamAdet && <span className="text-amber-400"> · {seciliAdet}/{kalem.toplamAdet} adet</span>}
        </p>

        {/* Ekle / Çıkar toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setEksi(false)}
            className={`rounded-xl py-3 text-base font-black transition-all active:scale-95 ${
              !eksi ? "bg-emerald-500/25 text-emerald-400 border-2 border-emerald-500/40" : "bg-white/5 text-gray-400 border-2 border-transparent"
            }`}>
            Ekle
          </button>
          <button onClick={() => setEksi(true)}
            className={`rounded-xl py-3 text-base font-black transition-all active:scale-95 ${
              eksi ? "bg-red-500/25 text-red-400 border-2 border-red-500/40" : "bg-white/5 text-gray-400 border-2 border-transparent"
            }`}>
            Cikar
          </button>
        </div>

        <Numpad deger={deger} onChange={setDeger} placeholder="0" altBilgi={ekstra > 0 ? `${eksi ? "-" : "+"}${ekstra.toFixed(0)} TL ekstra` : "Ekstra tutarı girin"} />

        {ekstra > 0 && (
          <div className="rounded-xl bg-white/[0.04] p-3 text-center">
            <p className="text-sm text-gray-400">
              {kalem.birim.toFixed(0)} TL {eksi ? "−" : "+"} {ekstra.toFixed(0)} TL = <span className="text-white font-black text-lg">{yeniFiyat.toFixed(0)} TL</span>
            </p>
            {seciliAdet > 1 && (
              <p className="text-xs text-gray-500 mt-1">{seciliAdet} adet x {yeniFiyat.toFixed(0)} TL = {(yeniFiyat * seciliAdet).toFixed(0)} TL</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button onClick={onKapat} className="rounded-xl bg-white/5 py-3.5 text-base font-bold text-gray-400 hover:bg-white/10 active:scale-95 transition-all">
            İptal
          </button>
          <button onClick={() => onUygula(yeniFiyat)} disabled={yukleniyor || ekstra <= 0}
            className="rounded-xl bg-purple-500/20 py-3.5 text-base font-black text-purple-400 hover:bg-purple-500/30 active:scale-95 transition-all disabled:opacity-30">
            Uygula
          </button>
        </div>
      </div>
    </div>
  );
}
