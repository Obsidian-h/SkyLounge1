"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";

const menuItems = [
  { href: "/kasa", label: "Masalar", emoji: "🪑" },
  { href: "/kasa/raporlar", label: "Raporlar", emoji: "📊" },
  { href: "/kasa/giderler", label: "Giderler", emoji: "💸" },
];

export default function KasaLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ad, setAd] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.kullanici && ["KASA", "ADMIN"].includes(d.kullanici.rol)) {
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

  const isActive = (href: string) => {
    if (href === "/kasa") return pathname === "/kasa" || pathname.startsWith("/kasa/masa");
    return pathname.startsWith(href);
  };

  // Masa detay sayfasında sidebar gizle
  const masaDetay = pathname.startsWith("/kasa/masa/");

  return (
    <div className="min-h-dvh bg-[#0f0f1a]">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-[#1a1a2e]/95 backdrop-blur-sm px-5 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-xs font-black text-black">SL</div>
          <div>
            <p className="text-sm font-semibold text-white leading-none">Sky Lounge</p>
            <p className="text-[10px] text-gray-500">{ad}</p>
          </div>
        </div>
        <button
          onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/"); }}
          className="rounded-xl bg-white/5 px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
        >
          Çıkış
        </button>
      </header>

      {/* Mobile bottom nav — masa detayda gizle */}
      {!masaDetay && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-white/5 bg-[#1a1a2e]/95 backdrop-blur-sm md:hidden safe-area-pb">
          {menuItems.map((item) => (
            <Link key={item.href} href={item.href}
              className={`flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${
                isActive(item.href) ? "text-amber-400" : "text-gray-500"
              }`}>
              <span className="text-lg">{item.emoji}</span>
              {item.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex">
        {/* Desktop sidebar — masa detayda gizle */}
        {!masaDetay && (
          <aside className="sticky top-[57px] hidden h-[calc(100dvh-57px)] w-48 shrink-0 border-r border-white/5 bg-[#1a1a2e]/50 md:block">
            <nav className="flex flex-col gap-1 p-3 pt-4">
              {menuItems.map((item) => (
                <Link key={item.href} href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                    isActive(item.href)
                      ? "bg-amber-500/15 text-amber-400"
                      : "text-gray-400 hover:bg-white/5 hover:text-white"
                  }`}>
                  <span className="text-lg">{item.emoji}</span>
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        )}
        <main className={`flex-1 ${masaDetay ? "p-4" : "p-4 pb-24 md:pb-6 lg:p-6"}`}>{children}</main>
      </div>
    </div>
  );
}
