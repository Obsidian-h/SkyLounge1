"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";

const navItems = [
  { href: "/admin/menu", label: "Menü", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/admin/masalar", label: "Masalar", icon: "M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" },
  { href: "/admin/kullanicilar", label: "Kullanıcılar", icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
  { href: "/admin/raporlar", label: "Raporlar", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
  { href: "/admin/qr", label: "QR Menü", icon: "M3 3h7v7H3V3zm1 1v5h5V4H4zm10-1h7v7h-7V3zm1 1v5h5V4h-5zM3 14h7v7H3v-7zm1 1v5h5v-5H4zm11 0h1v1h-1v-1zm3 0h1v1h-1v-1zm-3 3h1v1h-1v-1zm1.5-1.5h1v1h-1v-1zm1.5 3h1v1h-1v-1zm3-3h1v1h-1v-1zm0 3h1v1h-1v-1z" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ad, setAd] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => {
      if (d.kullanici?.rol === "ADMIN") setAd(d.kullanici.ad);
      else router.replace("/");
    }).catch(() => router.replace("/")).finally(() => setYukleniyor(false));
  }, [router]);

  if (yukleniyor) return <div className="flex min-h-dvh items-center justify-center bg-[#0f0f1a]"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;

  return (
    <div className="min-h-dvh bg-[#0f0f1a]">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-[#1a1a2e]/95 backdrop-blur-sm px-5 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-xs font-black text-black">SL</div>
          <div>
            <p className="text-sm font-semibold text-white leading-none">Admin</p>
            <p className="text-[10px] text-gray-500">{ad}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {navItems.map(n => (
            <Link key={n.href} href={n.href}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${pathname.startsWith(n.href) ? "bg-amber-500/15 text-amber-400" : "text-gray-400 hover:text-white hover:bg-white/5"}`}>
              {n.label}
            </Link>
          ))}
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/"); }}
            className="ml-2 rounded-lg px-3 py-1.5 text-xs text-gray-500 hover:text-white hover:bg-white/5 transition-colors">Çıkış</button>
        </div>
      </header>
      <main className="p-5 lg:p-6">{children}</main>
    </div>
  );
}
