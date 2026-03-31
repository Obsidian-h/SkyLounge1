"use client";

import { useState, FormEvent } from "react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

interface KategoriFormProps {
  kategori?: {
    id: number;
    ad: string;
    sira: number;
  };
  onKaydet: () => void;
}

export default function KategoriForm({ kategori, onKaydet }: KategoriFormProps) {
  const [ad, setAd] = useState(kategori?.ad ?? "");
  const [sira, setSira] = useState(kategori?.sira?.toString() ?? "0");
  const [yukleniyor, setYukleniyor] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!ad.trim()) {
      toast("Kategori adi gerekli", "error");
      return;
    }

    setYukleniyor(true);

    try {
      const body = {
        ad: ad.trim(),
        sira: parseInt(sira) || 0,
      };

      const url = kategori ? `/api/kategoriler/${kategori.id}` : "/api/kategoriler";
      const method = kategori ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.hata || "Bir hata olustu");
      }

      toast(kategori ? "Kategori guncellendi" : "Kategori eklendi", "success");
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
        label="Kategori Adi"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
        placeholder="Kategori adi girin"
        required
      />

      <Input
        label="Sira"
        type="number"
        min="0"
        value={sira}
        onChange={(e) => setSira(e.target.value)}
        placeholder="0"
      />

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={yukleniyor}>
          {kategori ? "Guncelle" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
