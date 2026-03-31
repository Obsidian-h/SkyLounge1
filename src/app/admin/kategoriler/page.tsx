"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import KategoriForm from "@/components/admin/KategoriForm";

interface Kategori {
  id: number;
  ad: string;
  sira: number;
  aktif: boolean;
  _count: { urunler: number };
}

export default function KategorilerPage() {
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [modalAcik, setModalAcik] = useState(false);
  const [duzenlenecek, setDuzenlenecek] = useState<Kategori | undefined>(
    undefined
  );

  const veriYukle = useCallback(async () => {
    try {
      const res = await fetch("/api/kategoriler");
      if (!res.ok) throw new Error("Kategoriler yuklenemedi");
      const data = await res.json();
      setKategoriler(data);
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
    if (!confirm("Bu kategoriyi silmek istediginize emin misiniz?")) return;

    try {
      const res = await fetch(`/api/kategoriler/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Silinemedi");
      toast("Kategori silindi", "success");
      veriYukle();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Bir hata olustu", "error");
    }
  };

  const handleDuzenle = (kategori: Kategori) => {
    setDuzenlenecek(kategori);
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
          <h2 className="text-2xl font-bold text-gray-900">Kategoriler</h2>
          <p className="text-sm text-gray-500">
            {kategoriler.length} kategori
          </p>
        </div>
        <Button onClick={handleYeniEkle}>Yeni Kategori</Button>
      </div>

      {/* Categories table */}
      <div className="rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Ad
                </th>
                <th className="px-5 py-3 text-left font-medium text-gray-500">
                  Urun Sayisi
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
              {kategoriler.map((kat, i) => (
                <tr
                  key={kat.id}
                  className={`border-b last:border-b-0 ${
                    i % 2 === 1 ? "bg-gray-50/50" : ""
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-gray-900">
                    {kat.ad}
                  </td>
                  <td className="px-5 py-3 text-gray-700">
                    {kat._count.urunler}
                  </td>
                  <td className="px-5 py-3 text-gray-700">{kat.sira}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDuzenle(kat)}
                      >
                        Duzenle
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleSil(kat.id)}
                      >
                        Sil
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {kategoriler.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-8 text-center text-gray-500"
                  >
                    Henuz kategori eklenmemis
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
        baslik={duzenlenecek ? "Kategori Duzenle" : "Yeni Kategori"}
      >
        <KategoriForm
          kategori={duzenlenecek}
          onKaydet={handleKaydet}
        />
      </Modal>
    </div>
  );
}
