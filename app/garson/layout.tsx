"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function GarsonLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ad, setAd] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.kullanici && ["GARSON", "KASA", "ADMIN"].includes(d.kullanici.rol)) {
          setAd(d.kullanici.ad);
        } else {
          router.replace("/");
        }
      })
      .catch(() => router.replace("/"))
      .finally(() => setYukleniyor(false));
  }, [router]);

  if (yukleniyor) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0f0f1a]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0f0f1a]">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-[#1a1a2e]/95 backdrop-blur-sm px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-xs font-black text-black">SL</div>
          <div>
            <p className="text-sm font-semibold text-white leading-none">Sky Lounge</p>
            <p className="text-[10px] text-gray-500">{ad}</p>
          </div>
        </div>
        <button
          onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/"); }}
          className="rounded-lg px-3 py-1.5 text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
        >
          Çıkış
        </button>
      </header>

      <main className="p-4">{children}</main>
    </div>
  );
}
