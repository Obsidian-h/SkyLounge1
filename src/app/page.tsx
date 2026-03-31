"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PinPad from "@/components/auth/PinPad";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const girisYap = async (pin: string) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (res.ok && data.basarili) {
        switch (data.kullanici.rol) {
          case "GARSON":
            router.push("/garson");
            break;
          case "KASA":
            router.push("/kasa");
            break;
          case "ADMIN":
            router.push("/admin");
            break;
        }
      } else {
        setError("Geçersiz PIN");
        setLoading(false);
      }
    } catch {
      setError("Bağlantı hatası");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-amber-50 to-white px-4">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold text-gray-900">Sky Lounge</h1>
        <p className="mt-1 text-sm text-gray-500">Adisyon Sistemi</p>
      </div>
      <div className="w-full max-w-xs rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-100">
        <p className="mb-6 text-center text-sm text-gray-500">
          PIN kodunuzu girin
        </p>
        <PinPad onSubmit={girisYap} loading={loading} error={error} />
      </div>
    </div>
  );
}
