"use client";

import { useEffect, useState, useCallback } from "react";
import Spinner from "@/components/ui/Spinner";
import Badge from "@/components/ui/Badge";
import { toast } from "@/components/ui/Toast";

interface Urun {
  id: number; ad: string; fiyat: number; kategoriId: number;
  mutfakYazdir: boolean; stok: number | null;
  kategori: { id: number; ad: string };
}
interface Kategori { id: number; ad: string; _count: { urunler: number }; }

export default function GarsonMenuPage() {
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    try {
      const [uRes, kRes] = await Promise.all([fetch("/api/urunler"), fetch("/api/kategoriler")]);
      const uData = await uRes.json();
      const kData = await kRes.json();
      setUrunler(uData);
      setKategoriler(kData);
      if (!seciliKat && kData.length > 0) setSeciliKat(kData[0].id);
    } catch (err) { toast(err instanceof Error ? err.message : "Hata", "error"); }
    finally { setYukleniyor(false); }
  }, [seciliKat]);

  useEffect(() => { yukle(); }, [yukle]);

  const filtrelenmis = seciliKat ? urunler.filter(u => u.kategoriId === seciliKat) : urunler;

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><Spinner boyut="lg" /></div>;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900">Menü</h2>

      <div className="flex gap-4">
        {/* Kategoriler */}
        <div className="w-48 shrink-0 space-y-1">
          {kategoriler.map(k => (
            <button key={k.id} onClick={() => setSeciliKat(k.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${seciliKat === k.id ? "bg-amber-50 text-amber-700" : "text-gray-600 hover:bg-gray-50"}`}>
              {k.ad} <span className="text-xs text-gray-400">({k._count.urunler})</span>
            </button>
          ))}
        </div>

        {/* Ürünler */}
        <div className="flex-1">
          <div className="rounded-xl border bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500">Ürün</th>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500">Fiyat</th>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500">Stok</th>
                </tr>
              </thead>
              <tbody>
                {filtrelenmis.map((u, i) => {
                  const hasStok = u.stok !== null && u.stok !== undefined;
                  const sv = u.stok ?? -1;
                  const stokLabel = !hasStok ? "Sınırsız" : sv === 0 ? "Tükendi" : sv <= 5 ? `Az: ${sv}` : `${sv}`;
                  const stokCls = !hasStok ? "text-gray-400" : sv === 0 ? "text-red-600 bg-red-50" : sv <= 5 ? "text-amber-600 bg-amber-50" : "text-emerald-600 bg-emerald-50";
                  return (
                    <tr key={u.id} className={`border-b last:border-b-0 ${i % 2 === 1 ? "bg-gray-50/50" : ""}`}>
                      <td className="px-4 py-2.5 font-medium text-gray-900">{u.ad}</td>
                      <td className="px-4 py-2.5 text-gray-700">{Number(u.fiyat).toFixed(2)} ₺</td>
                      <td className="px-4 py-2.5"><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${stokCls}`}>{stokLabel}</span></td>
                    </tr>
                  );
                })}
                {filtrelenmis.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-400">Ürün yok</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
