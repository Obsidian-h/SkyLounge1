"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import UrunForm from "@/components/admin/UrunForm";
import KategoriForm from "@/components/admin/KategoriForm";

interface Urun {
  id: number; ad: string; fiyat: number; kategoriId: number;
  mutfakYazdir: boolean; aktif: boolean; sira: number; stok: number | null;
  kategori: { id: number; ad: string };
}
interface Kategori { id: number; ad: string; sira: number; aktif: boolean; _count: { urunler: number }; }

export default function MenuPage() {
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [seciliKat, setSeciliKat] = useState<number | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const [urunModalAcik, setUrunModalAcik] = useState(false);
  const [duzenlenecekUrun, setDuzenlenecekUrun] = useState<Urun | undefined>();
  const [katModalAcik, setKatModalAcik] = useState(false);
  const [duzenlenecekKat, setDuzenlenecekKat] = useState<Kategori | undefined>();
  const [stokModal, setStokModal] = useState<Urun | null>(null);
  const [stokTip, setStokTip] = useState<"unlimited" | "tracked">("unlimited");
  const [stokAdet, setStokAdet] = useState(0);

  const veriYukle = useCallback(async () => {
    try {
      const [urunRes, katRes] = await Promise.all([fetch("/api/urunler"), fetch("/api/kategoriler")]);
      if (!urunRes.ok || !katRes.ok) throw new Error("Veri yuklenemedi");
      const katData = await katRes.json();
      setUrunler(await urunRes.json());
      setKategoriler(katData);
      if (!seciliKat && katData.length > 0) setSeciliKat(katData[0].id);
    } catch (err) { toast(err instanceof Error ? err.message : "Hata", "error"); }
    finally { setYukleniyor(false); }
  }, [seciliKat]);

  useEffect(() => { veriYukle(); }, [veriYukle]);

  const handleUrunSil = async (id: number) => {
    if (!confirm("Ürün silinecek?")) return;
    try { const res = await fetch(`/api/urunler/${id}`, { method: "DELETE" }); if (!res.ok) throw new Error(); toast("Silindi", "success"); veriYukle(); }
    catch { toast("Silinemedi", "error"); }
  };

  const handleKatSil = async (id: number) => {
    if (!confirm("Kategori silinecek?")) return;
    try { const res = await fetch(`/api/kategoriler/${id}`, { method: "DELETE" }); if (!res.ok) throw new Error(); toast("Silindi", "success"); veriYukle(); }
    catch { toast("Silinemedi", "error"); }
  };

  const stokKaydet = async () => {
    if (!stokModal) return;
    const yeniStok = stokTip === "unlimited" ? null : stokAdet;
    try {
      const res = await fetch(`/api/urunler/${stokModal.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stok: yeniStok }),
      });
      if (!res.ok) throw new Error();
      toast("Stok güncellendi", "success"); setStokModal(null); veriYukle();
    } catch { toast("Güncellenemedi", "error"); }
  };

  const filtrelenmis = seciliKat ? urunler.filter(u => u.kategoriId === seciliKat) : urunler;
  const seciliKatAd = kategoriler.find(k => k.id === seciliKat)?.ad || "";

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><Spinner boyut="lg" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Menü Yönetimi</h2>
          <p className="text-sm text-gray-500">{urunler.length} ürün · {kategoriler.length} kategori</p>
        </div>
      </div>

      <div className="flex gap-4" style={{ minHeight: "calc(100vh - 200px)" }}>
        {/* Sol: Kategoriler */}
        <div className="w-56 shrink-0 space-y-2">
          <div className="rounded-xl border bg-white p-3">
            <h3 className="mb-2 text-xs font-semibold uppercase text-gray-400">Kategoriler</h3>
            <div className="space-y-1">
              {kategoriler.map(k => (
                <div key={k.id}
                  onClick={() => setSeciliKat(k.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${seciliKat === k.id ? "bg-amber-50 text-amber-700" : "text-gray-600 hover:bg-gray-50"}`}
                >
                  <span>{k.ad}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-400">{k._count.urunler}</span>
                    <button onClick={(e) => { e.stopPropagation(); setDuzenlenecekKat(k); setKatModalAcik(true); }} className="rounded p-0.5 hover:bg-gray-200"><svg className="h-3.5 w-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button>
                    <button onClick={(e) => { e.stopPropagation(); handleKatSil(k.id); }} className="rounded p-0.5 hover:bg-red-100"><svg className="h-3.5 w-3.5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => { setDuzenlenecekKat(undefined); setKatModalAcik(true); }} className="mt-2 w-full rounded-lg border-2 border-dashed border-amber-300 py-2 text-xs font-medium text-amber-500 hover:bg-amber-50">+ Kategori</button>
          </div>
        </div>

        {/* Sağ: Ürünler */}
        <div className="flex-1">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">{seciliKatAd} ({filtrelenmis.length})</h3>
            <Button size="sm" onClick={() => { setDuzenlenecekUrun(undefined); setUrunModalAcik(true); }}>+ Ürün</Button>
          </div>
          <div className="rounded-xl border bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="px-4 py-2.5 text-left font-medium text-gray-500">Ürün</th>
                    <th className="px-4 py-2.5 text-left font-medium text-gray-500">Fiyat</th>
                    <th className="px-4 py-2.5 text-left font-medium text-gray-500">Stok</th>
                    <th className="px-4 py-2.5 text-left font-medium text-gray-500">Mutfak</th>
                    <th className="px-4 py-2.5 text-right font-medium text-gray-500">İşlem</th>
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
                        <td className="px-4 py-2.5"><Badge variant={u.mutfakYazdir ? "success" : "default"}>{u.mutfakYazdir ? "Evet" : "Hayır"}</Badge></td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => { setStokModal(u); setStokTip(u.stok !== null && u.stok !== undefined ? "tracked" : "unlimited"); setStokAdet(u.stok || 0); }} className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-100">Stok</button>
                            <Button variant="ghost" size="sm" onClick={() => { setDuzenlenecekUrun(u); setUrunModalAcik(true); }}>Düzenle</Button>
                            <Button variant="danger" size="sm" onClick={() => handleUrunSil(u.id)}>Sil</Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filtrelenmis.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Ürün yok</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Ürün Modal */}
      <Modal acik={urunModalAcik} kapat={() => { setUrunModalAcik(false); setDuzenlenecekUrun(undefined); }} baslik={duzenlenecekUrun ? "Ürün Düzenle" : "Yeni Ürün"}>
        <UrunForm urun={duzenlenecekUrun} kategoriler={kategoriler} onKaydet={() => { setUrunModalAcik(false); setDuzenlenecekUrun(undefined); veriYukle(); }} />
      </Modal>

      {/* Kategori Modal */}
      <Modal acik={katModalAcik} kapat={() => { setKatModalAcik(false); setDuzenlenecekKat(undefined); }} baslik={duzenlenecekKat ? "Kategori Düzenle" : "Yeni Kategori"}>
        <KategoriForm kategori={duzenlenecekKat} onKaydet={() => { setKatModalAcik(false); setDuzenlenecekKat(undefined); veriYukle(); }} />
      </Modal>

      {/* Stok Modal */}
      <Modal acik={!!stokModal} kapat={() => setStokModal(null)} baslik={`Stok - ${stokModal?.ad || ""}`}>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">Mevcut: <strong>{stokModal?.stok !== null && stokModal?.stok !== undefined ? stokModal.stok : "Sınırsız"}</strong></p>
          <div>
            <label className="text-xs font-medium text-gray-500">Stok Tipi</label>
            <select value={stokTip} onChange={e => setStokTip(e.target.value as "unlimited" | "tracked")} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
              <option value="unlimited">Sınırsız (kahve gibi)</option>
              <option value="tracked">Sayılı (şişe/paket)</option>
            </select>
          </div>
          {stokTip === "tracked" && (
            <div>
              <label className="text-xs font-medium text-gray-500">Adet</label>
              <input type="number" value={stokAdet} onChange={e => setStokAdet(Number(e.target.value))} min={0} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </div>
          )}
          <Button onClick={stokKaydet} className="w-full">Güncelle</Button>
        </div>
      </Modal>
    </div>
  );
}
