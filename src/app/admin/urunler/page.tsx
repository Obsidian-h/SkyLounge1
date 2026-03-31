"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import UrunForm from "@/components/admin/UrunForm";

interface Urun {
  id: number;
  ad: string;
  fiyat: number;
  kategoriId: number;
  mutfakYazdir: boolean;
  aktif: boolean;
  sira: number;
  kategori: { id: number; ad: string };
}

interface Kategori {
  id: number;
  ad: string;
}

export default function UrunlerPage() {
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [modalAcik, setModalAcik] = useState(false);
  const [duzenlenecek, setDuzenlenecek] = useState<Urun | undefined>(undefined);

  const veriYukle = useCallback(async () => {
    try {
      const [urunRes, katRes] = await Promise.all([
        fetch("/api/urunler"),
        fetch("/api/kategoriler"),
      ]);

      if (!urunRes.ok || !katRes.ok) throw new Error("Veri yuklenemedi");

      const urunData = await urunRes.json();
      const katData = await katRes.json();

      setUrunler(urunData);
      setKategoriler(katData);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    veriYukle();
  }, [veriYukle]);

  const handleSil = async (id: number) => {
    if (!confirm("Bu urunu silmek istediginize emin misiniz?")) return;

    try {
      const res = await fetch(`/api/urunler/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Silinemedi");
      toast("Urun silindi", "success");
      veriYukle();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    }
  };

  const handleDuzenle = (urun: Urun) => {
    setDuzenlenecek(urun);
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
          <h2 className="text-2xl font-bold text-gray-900">Urunler</h2>
          <p className="text-sm text-gray-500">{urunler.length} urun</p>
        </div>
        <Button onClick={handleYeniEkle}>Yeni Urun</Button>
      </div>

      {/* Products table */}
      <div className="rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Ad
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Fiyat
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Kategori
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Mutfak
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Sira
                </th>
                <th className="px-5 py-3 text-right font-medium text-gray-500">
                  Islemler
                </th>
              </tr>
            </thead>
            <tbody>
              {urunler.map((urun, i) => (
                <tr
                  key={urun.id}
                  className={`border-b last:border-b-0 ${
                    i % 2 === 1 ? "bg-gray-50/50" : ""
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-gray-900">
                    {urun.ad}
                  </td>
                  <td className="px-5 py-3 text-gray-700">
                    {Number(urun.fiyat).toFixed(2)} TL
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant="info">{urun.kategori.ad}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={urun.mutfakYazdir ? "success" : "default"}>
                      {urun.mutfakYazdir ? "Evet" : "Hayir"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-gray-700">{urun.sira}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDuzenle(urun)}
                      >
                        Duzenle
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleSil(urun.id)}
                      >
                        Sil
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {urunler.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-gray-500"
                  >
                    Henuz urun eklenmemis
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
        baslik={duzenlenecek ? "Urun Duzenle" : "Yeni Urun"}
      >
        <UrunForm
          urun={duzenlenecek}
          kategoriler={kategoriler}
          onKaydet={handleKaydet}
        />
      </Modal>
    </div>
  );
}
