"use client";

import { useState, FormEvent } from "react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

interface UrunFormProps {
  urun?: {
    id: number;
    ad: string;
    fiyat: number;
    kategoriId: number;
    mutfakYazdir: boolean;
    aktif: boolean;
    sira: number;
  };
  kategoriler: { id: number; ad: string }[];
  onKaydet: () => void;
}

export default function UrunForm({ urun, kategoriler, onKaydet }: UrunFormProps) {
  const [ad, setAd] = useState(urun?.ad ?? "");
  const [fiyat, setFiyat] = useState(urun?.fiyat?.toString() ?? "");
  const [kategoriId, setKategoriId] = useState(urun?.kategoriId?.toString() ?? "");
  const [mutfakYazdir, setMutfakYazdir] = useState(urun?.mutfakYazdir ?? true);
  const [sira, setSira] = useState(urun?.sira?.toString() ?? "0");
  const [yukleniyor, setYukleniyor] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!ad.trim()) {
      toast("Urun adi gerekli", "error");
      return;
    }

    if (!fiyat || parseFloat(fiyat) <= 0) {
      toast("Gecerli bir fiyat girin", "error");
      return;
    }

    if (!kategoriId) {
      toast("Kategori secin", "error");
      return;
    }

    setYukleniyor(true);

    try {
      const body = {
        ad: ad.trim(),
        fiyat: parseFloat(fiyat),
        kategoriId: parseInt(kategoriId),
        mutfakYazdir,
        sira: parseInt(sira) || 0,
      };

      const url = urun ? `/api/urunler/${urun.id}` : "/api/urunler";
      const method = urun ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.hata || "Bir hata olustu");
      }

      toast(urun ? "Urun guncellendi" : "Urun eklendi", "success");
      onKaydet();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Urun Adi"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
        placeholder="Urun adi girin"
        required
      />

      <Input
        label="Fiyat (TL)"
        type="number"
        step="0.01"
        min="0"
        value={fiyat}
        onChange={(e) => setFiyat(e.target.value)}
        placeholder="0.00"
        required
      />

      <div className="space-y-1">
        <label className="block text-sm font-medium text-gray-700">
          Kategori
        </label>
        <select
          value={kategoriId}
          onChange={(e) => setKategoriId(e.target.value)}
          className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          required
        >
          <option value="">Kategori secin</option>
          {kategoriler.map((k) => (
            <option key={k.id} value={k.id}>
              {k.ad}
            </option>
          ))}
        </select>
      </div>

      <Input
        label="Sira"
        type="number"
        min="0"
        value={sira}
        onChange={(e) => setSira(e.target.value)}
        placeholder="0"
      />

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={mutfakYazdir}
          onChange={(e) => setMutfakYazdir(e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
        />
        <span className="text-sm text-gray-700">Mutfaga yazdir</span>
      </label>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={yukleniyor}>
          {urun ? "Guncelle" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
