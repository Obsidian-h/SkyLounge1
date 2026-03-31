"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import type { Masa } from "@/types";

interface MasaTransferModalProps {
  acik: boolean;
  kapat: () => void;
  kaynakMasaId: number;
  kaynakMasaNo: number;
  masalar: Masa[];
  onTransfer: () => void;
}

const durumRenk: Record<string, string> = {
  BOS: "bg-gray-50 border-gray-200 text-gray-700",
  ACIK: "bg-amber-50 border-amber-300 text-amber-700",
  HESAP: "bg-red-50 border-red-300 text-red-700",
};

const durumMetin: Record<string, string> = {
  BOS: "Boş",
  ACIK: "Açık",
  HESAP: "Hesap",
};

export default function MasaTransferModal({
  acik,
  kapat,
  kaynakMasaId,
  kaynakMasaNo,
  masalar,
  onTransfer,
}: MasaTransferModalProps) {
  const [seciliMasaId, setSeciliMasaId] = useState<number | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);

  const transfer = async () => {
    if (!seciliMasaId) return;
    setYukleniyor(true);
    try {
      const res = await fetch(`/api/masalar/${kaynakMasaId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hedefMasaId: seciliMasaId }),
      });
      if (res.ok) {
        setSeciliMasaId(null);
        kapat();
        onTransfer();
      } else {
        const data = await res.json();
        toast(data.hata || "Taşıma başarısız", "error");
      }
    } catch {
      toast("Bağlantı hatası", "error");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Modal acik={acik} kapat={kapat} baslik={`Masa ${kaynakMasaNo} → Taşı`} genislik="lg">
      <p className="mb-3 text-sm text-gray-500">Siparişleri taşımak istediğiniz masayı seçin:</p>
      <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto">
        {masalar.map((masa) => (
          <button
            key={masa.id}
            onClick={() => setSeciliMasaId(masa.id)}
            className={`rounded-lg border-2 p-3 text-center transition-all ${
              seciliMasaId === masa.id
                ? "border-amber-500 ring-2 ring-amber-500/20"
                : durumRenk[masa.durum]
            }`}
          >
            <span className="text-lg font-bold">{masa.no}</span>
            <span className="block text-xs">{durumMetin[masa.durum]}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="ghost" onClick={kapat} className="flex-1">
          İptal
        </Button>
        <Button
          onClick={transfer}
          loading={yukleniyor}
          disabled={!seciliMasaId}
          className="flex-1"
        >
          Taşı
        </Button>
      </div>
    </Modal>
  );
}
