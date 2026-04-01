"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);

  const giris = async (p: string) => {
    if (p.length !== 4) return;
    setYukleniyor(true);
    setHata("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: p }),
      });
      const data = await res.json();
      if (res.ok && data.basarili) {
        if (data.kullanici.rol === "GARSON") router.push("/garson");
        else if (data.kullanici.rol === "KASA") router.push("/kasa");
        else router.push("/admin");
      } else {
        setHata("Geçersiz PIN");
        setPin("");
      }
    } catch {
      setHata("Bağlantı hatası");
    } finally {
      setYukleniyor(false);
    }
  };

  const tusaBas = (n: string) => {
    const yeni = pin + n;
    setPin(yeni);
    if (yeni.length === 4) giris(yeni);
  };

  const sil = () => setPin(pin.slice(0, -1));

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#1a1a2e] px-4">
      <h1 className="mb-2 text-3xl font-black text-white tracking-tight">SKY LOUNGE</h1>
      <p className="mb-8 text-sm text-gray-400">PIN kodunuzu girin</p>

      {/* PIN gösterge */}
      <div className="mb-6 flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-4 w-4 rounded-full transition-all ${i < pin.length ? "bg-amber-400 scale-110" : "bg-gray-600"}`} />
        ))}
      </div>

      {hata && <p className="mb-4 text-sm text-red-400">{hata}</p>}

      {/* Numpad */}
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} onClick={() => tusaBas(String(n))} disabled={yukleniyor}
            className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16213e] text-2xl font-semibold text-white transition-all active:scale-90 active:bg-amber-500/20 disabled:opacity-50">
            {n}
          </button>
        ))}
        <div />
        <button onClick={() => tusaBas("0")} disabled={yukleniyor}
          className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16213e] text-2xl font-semibold text-white transition-all active:scale-90 active:bg-amber-500/20 disabled:opacity-50">
          0
        </button>
        <button onClick={sil} disabled={yukleniyor}
          className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16213e] text-xl text-gray-400 transition-all active:scale-90">
          ⌫
        </button>
      </div>
    </div>
  );
}
