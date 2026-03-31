"use client";

import { useState, FormEvent } from "react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";

interface KullaniciFormProps {
  kullanici?: {
    id: number;
    ad: string;
    rol: string;
    aktif: boolean;
  };
  onKaydet: () => void;
}

export default function KullaniciForm({ kullanici, onKaydet }: KullaniciFormProps) {
  const [ad, setAd] = useState(kullanici?.ad ?? "");
  const [pin, setPin] = useState("");
  const [rol, setRol] = useState(kullanici?.rol ?? "GARSON");
  const [yukleniyor, setYukleniyor] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!ad.trim()) {
      toast("Kullanici adi gerekli", "error");
      return;
    }

    if (!kullanici && !pin) {
      toast("PIN gerekli", "error");
      return;
    }

    if (pin && pin.length !== 4) {
      toast("PIN 4 haneli olmali", "error");
      return;
    }

    if (pin && !/^\d{4}$/.test(pin)) {
      toast("PIN sadece rakamlardan olusmali", "error");
      return;
    }

    setYukleniyor(true);

    try {
      const body: Record<string, unknown> = {
        ad: ad.trim(),
        rol,
      };

      if (pin) {
        body.pin = pin;
      }

      const url = kullanici
        ? `/api/kullanicilar/${kullanici.id}`
        : "/api/kullanicilar";
      const method = kullanici ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.hata || "Bir hata olustu");
      }

      toast(
        kullanici ? "Kullanici guncellendi" : "Kullanici eklendi",
        "success"
      );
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
        label="Ad"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
        placeholder="Kullanici adi"
        required
      />

      <Input
        label={kullanici ? "Yeni PIN (bos birakilabilir)" : "PIN"}
        type="password"
        inputMode="numeric"
        maxLength={4}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        placeholder="4 haneli PIN"
        required={!kullanici}
      />

      <div className="space-y-1">
        <label className="block text-sm font-medium text-gray-700">Rol</label>
        <select
          value={rol}
          onChange={(e) => setRol(e.target.value)}
          className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
        >
          <option value="GARSON">Garson</option>
          <option value="KASA">Kasa</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={yukleniyor}>
          {kullanici ? "Guncelle" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
