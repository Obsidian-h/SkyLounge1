"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import type { KullaniciBilgi } from "@/types";
import Spinner from "@/components/ui/Spinner";

export default function GarsonLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [kullanici, setKullanici] = useState<KullaniciBilgi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.kullanici && (d.kullanici.rol === "GARSON" || d.kullanici.rol === "KASA" || d.kullanici.rol === "ADMIN")) {
          setKullanici(d.kullanici);
        } else {
          router.replace("/");
        }
      })
      .catch(() => router.replace("/"))
      .finally(() => setYukleniyor(false));
  }, [router]);

  if (yukleniyor) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner boyut="lg" />
      </div>
    );
  }

  if (!kullanici) return null;

  return (
    <div className="min-h-dvh bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-white px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-gray-900">Sky Lounge</h1>
          <p className="text-xs text-gray-500">{kullanici.ad}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/garson" className={`rounded-lg px-3 py-1.5 text-sm font-medium ${pathname === "/garson" ? "bg-amber-50 text-amber-700" : "text-gray-500 hover:bg-gray-100"}`}>Masalar</Link>
          <Link href="/garson/menu" className={`rounded-lg px-3 py-1.5 text-sm font-medium ${pathname === "/garson/menu" ? "bg-amber-50 text-amber-700" : "text-gray-500 hover:bg-gray-100"}`}>Menü</Link>
          <button onClick={() => { document.documentElement.classList.toggle("dark"); localStorage.setItem("darkMode", document.documentElement.classList.contains("dark") ? "true" : "false"); }} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
          </button>
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/"); }} className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100">Çıkış</button>
        </div>
      </header>

      <main className="p-4">{children}</main>
    </div>
  );
}
