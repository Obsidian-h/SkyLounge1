"use client";

interface Kategori {
  id: number;
  ad: string;
  _count?: { urunler: number };
}

interface KategoriSidebarProps {
  kategoriler: Kategori[];
  seciliId: number | null;
  onSec: (id: number) => void;
}

export default function KategoriSidebar({
  kategoriler,
  seciliId,
  onSec,
}: KategoriSidebarProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 sm:flex-col sm:overflow-x-visible sm:pb-0">
      {kategoriler.map((kat) => (
        <button
          key={kat.id}
          onClick={() => onSec(kat.id)}
          className={`shrink-0 rounded-lg px-4 py-2.5 text-left text-sm font-medium transition-colors ${
            seciliId === kat.id
              ? "bg-amber-600 text-white"
              : "bg-white text-gray-700 hover:bg-amber-50"
          }`}
        >
          {kat.ad}
          {kat._count && (
            <span className="ml-2 text-xs opacity-70">
              ({kat._count.urunler})
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
