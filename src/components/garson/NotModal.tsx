"use client";

import { useState } from "react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";

interface NotModalProps {
  acik: boolean;
  kapat: () => void;
  mevcutNot?: string;
  onKaydet: (not: string) => void;
}

export default function NotModal({
  acik,
  kapat,
  mevcutNot = "",
  onKaydet,
}: NotModalProps) {
  const [not, setNot] = useState(mevcutNot);

  const kaydet = () => {
    onKaydet(not.trim());
    kapat();
  };

  return (
    <Modal acik={acik} kapat={kapat} baslik="Sipariş Notu" genislik="sm">
      <textarea
        value={not}
        onChange={(e) => setNot(e.target.value)}
        placeholder="Örn: şekersiz, az sütlü..."
        className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
        rows={3}
        autoFocus
      />
      <div className="mt-4 flex gap-2">
        <Button variant="ghost" onClick={kapat} className="flex-1">
          İptal
        </Button>
        <Button onClick={kaydet} className="flex-1">
          Kaydet
        </Button>
      </div>
    </Modal>
  );
}
