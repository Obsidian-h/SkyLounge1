"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import KullaniciForm from "@/components/admin/KullaniciForm";

interface Kullanici {
  id: number;
  ad: string;
  rol: string;
  aktif: boolean;
  createdAt: string;
}

const rolBadgeVariant: Record<string, "info" | "warning" | "danger"> = {
  GARSON: "info",
  KASA: "warning",
  ADMIN: "danger",
};

export default function KullanicilarPage() {
  const [kullanicilar, setKullanicilar] = useState<Kullanici[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [modalAcik, setModalAcik] = useState(false);
  const [duzenlenecek, setDuzenlenecek] = useState<Kullanici | undefined>(
    undefined
  );

  const veriYukle = useCallback(async () => {
    try {
      const res = await fetch("/api/kullanicilar");
      if (!res.ok) throw new Error("Kullanicilar yuklenemedi");
      const data = await res.json();
      setKullanicilar(data);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    veriYukle();
  }, [veriYukle]);

  const handleSil = async (k: Kullanici) => {
    const yeniDurum = !k.aktif;
    const mesaj = yeniDurum
      ? `${k.ad} tekrar aktif yapilsin mi?`
      : `${k.ad} pasife alinsin mi? (Giris yapamaz)`;
    if (!confirm(mesaj)) return;

    try {
      const res = await fetch(`/api/kullanicilar/${k.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: yeniDurum }),
      });
      if (!res.ok) throw new Error("Guncellenemedi");
      toast(yeniDurum ? "Kullanici aktif edildi" : "Kullanici pasife alindi", "success");
      veriYukle();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    }
  };

  const handleDuzenle = (kullanici: Kullanici) => {
    setDuzenlenecek(kullanici);
    setModalAcik(true);
  };

  const handleYeniEkle = () => {
    setDuzenlenecek(undefined);
    setModalAcik(true);
  };

  const handleKaydet = () => {
    setModalAcik(false);
    setDuzenlenecek(undefined);
    veriYukle();
  };

  if (yukleniyor) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner boyut="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Kullanicilar</h2>
          <p className="text-sm text-gray-500">
            {kullanicilar.length} kullanici
          </p>
        </div>
        <Button onClick={handleYeniEkle}>Yeni Kullanici</Button>
      </div>

      {/* Users table */}
      <div className="rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Ad
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Rol
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Durum
                </th>
                <th className="px-5 py-3 text-right font-medium text-gray-500">
                  Islemler
                </th>
              </tr>
            </thead>
            <tbody>
              {kullanicilar.map((k, i) => (
                <tr
                  key={k.id}
                  className={`border-b last:border-b-0 ${
                    i % 2 === 1 ? "bg-gray-50/50" : ""
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-gray-900">
                    {k.ad}
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={rolBadgeVariant[k.rol] || "default"}>
                      {k.rol}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={k.aktif ? "success" : "default"}>
                      {k.aktif ? "Aktif" : "Pasif"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDuzenle(k)}
                      >
                        Duzenle
                      </Button>
                      <Button
                        variant={k.aktif ? "danger" : "ghost"}
                        size="sm"
                        onClick={() => handleSil(k)}
                      >
                        {k.aktif ? "Pasife Al" : "Aktif Et"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {kullanicilar.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-8 text-center text-gray-500"
                  >
                    Henuz kullanici eklenmemis
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        acik={modalAcik}
        kapat={() => {
          setModalAcik(false);
          setDuzenlenecek(undefined);
        }}
        baslik={duzenlenecek ? "Kullanici Duzenle" : "Yeni Kullanici"}
      >
        <KullaniciForm
          kullanici={duzenlenecek}
          onKaydet={handleKaydet}
        />
      </Modal>
    </div>
  );
}
