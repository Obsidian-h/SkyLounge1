"use client";

import type { Masa } from "@/types";
import Link from "next/link";

interface MasaCardProps {
  masa: Masa;
  hedef: string;
}

const durumRenk: Record<string, string> = {
  BOS: "bg-gray-50 border-gray-200 hover:border-gray-300",
  ACIK: "bg-amber-50 border-amber-300 hover:border-amber-400",
  HESAP: "bg-red-50 border-red-300 hover:border-red-400",
};

const durumMetin: Record<string, string> = {
  BOS: "Boş",
  ACIK: "Açık",
  HESAP: "Hesap",
};

const durumDot: Record<string, string> = {
  BOS: "bg-gray-400",
  ACIK: "bg-amber-500",
  HESAP: "bg-red-500",
};

export default function MasaCard({ masa, hedef }: MasaCardProps) {
  return (
    <Link href={hedef}>
      <div
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 p-4 transition-all active:scale-95 ${durumRenk[masa.durum]}`}
        style={{ aspectRatio: "1" }}
      >
        <span className="text-2xl font-bold text-gray-900">{masa.no}</span>
        <div className="mt-1 flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${durumDot[masa.durum]}`} />
          <span className="text-xs font-medium text-gray-600">
            {durumMetin[masa.durum]}
          </span>
        </div>
      </div>
    </Link>
  );
}
