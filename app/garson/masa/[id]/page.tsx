"use client";

import { useParams, useRouter } from "next/navigation";

export default function GarsonMasaPage() {
  const params = useParams();
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center py-20 text-white">
      <p className="text-2xl font-bold mb-4">Masa {params.id} — Sipariş</p>
      <p className="text-gray-400 mb-8">Sipariş alma ekranı yapım aşamasında</p>
      <button
        onClick={() => router.push("/garson")}
        className="rounded-xl bg-white/10 px-6 py-3 text-sm font-medium text-white hover:bg-white/20 transition-colors"
      >
        ← Masalara Dön
      </button>
    </div>
  );
}
