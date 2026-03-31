"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { KullaniciBilgi } from "@/types";
import AdminSidebar, { AdminMobileNav } from "@/components/admin/AdminSidebar";
import Spinner from "@/components/ui/Spinner";
import { ToastContainer } from "@/components/ui/Toast";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [kullanici, setKullanici] = useState<KullaniciBilgi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.kullanici && d.kullanici.rol === "ADMIN") {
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
    <div className="flex min-h-dvh flex-col bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-white px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-gray-900">
            Sky Lounge <span className="text-amber-600">Admin</span>
          </h1>
          <p className="text-xs text-gray-500">{kullanici.ad}</p>
        </div>
        <button
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.replace("/");
          }}
          className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
        >
          Cikis
        </button>
      </header>

      {/* Mobile nav bar */}
      <AdminMobileNav />

      {/* Desktop sidebar + content */}
      <div className="flex flex-1">
        <AdminSidebar />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>

      <ToastContainer />
    </div>
  );
}
