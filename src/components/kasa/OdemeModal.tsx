"use client";

import { useState, useCallback, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";

type OdemeTip = "NAKIT" | "KART" | "IKRAM";

interface OdemeModalProps {
  acik: boolean;
  kapat: () => void;
  masaId: number;
  kalanTutar: number;
  onOdemeYapildi: () => void;
}

const tipler: { value: OdemeTip; label: string; icon: string }[] = [
  { value: "NAKIT", label: "Nakit", icon: "M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" },
  { value: "KART", label: "Kart", icon: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" },
  { value: "IKRAM", label: "Ikram", icon: "M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" },
];

export default function OdemeModal({
  acik,
  kapat,
  masaId,
  kalanTutar,
  onOdemeYapildi,
}: OdemeModalProps) {
  const [seciliTip, setSeciliTip] = useState<OdemeTip>("NAKIT");
  const [tutar, setTutar] = useState<string>(kalanTutar.toFixed(2));
  const [gonderiyor, setGonderiyor] = useState(false);

  // kalanTutar değiştiğinde tutarı senkronize et
  useEffect(() => {
    if (acik) {
      setTutar(kalanTutar.toFixed(2));
      setSeciliTip("NAKIT");
      setGonderiyor(false);
    }
  }, [acik, kalanTutar]);

  const handleKapat = useCallback(() => {
    kapat();
  }, [kapat]);

  const handleTipSec = useCallback(
    (tip: OdemeTip) => {
      setSeciliTip(tip);
      if (tip === "IKRAM") {
        setTutar("0");
      } else {
        setTutar(kalanTutar.toFixed(2));
      }
    },
    [kalanTutar]
  );

  const handleGonder = useCallback(async () => {
    const odemeTutar = parseFloat(tutar);

    if (seciliTip !== "IKRAM") {
      if (isNaN(odemeTutar) || odemeTutar <= 0) {
        toast("Gecerli bir tutar giriniz", "error");
        return;
      }
      if (odemeTutar > kalanTutar) {
        toast("Tutar kalan miktardan fazla olamaz", "error");
        return;
      }
    }

    setGonderiyor(true);

    try {
      const res = await fetch("/api/odeme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masaId,
          tip: seciliTip,
          tutar: seciliTip === "IKRAM" ? 0 : odemeTutar,
        }),
      });

      if (res.ok) {
        const tipLabel =
          seciliTip === "NAKIT"
            ? "Nakit"
            : seciliTip === "KART"
              ? "Kart"
              : "Ikram";
        toast(
          seciliTip === "IKRAM"
            ? "Ikram olarak kapatildi"
            : `${tipLabel} odeme alindi: ${odemeTutar.toFixed(2)} TL`,
          "success"
        );
        onOdemeYapildi();
        handleKapat();
      } else {
        const data = await res.json();
        toast(data.hata || "Odeme yapilamadi", "error");
      }
    } catch {
      toast("Baglanti hatasi", "error");
    } finally {
      setGonderiyor(false);
    }
  }, [tutar, seciliTip, masaId, kalanTutar, onOdemeYapildi, handleKapat]);

  return (
    <Modal acik={acik} kapat={handleKapat} baslik="Odeme Al">
      <div className="space-y-5">
        {/* Kalan tutar */}
        <div className="rounded-lg bg-amber-50 p-3 text-center">
          <p className="text-xs text-amber-600">Kalan Tutar</p>
          <p className="text-2xl font-bold text-amber-700">
            {kalanTutar.toFixed(2)} TL
          </p>
        </div>

        {/* Odeme tipi secimi */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Odeme Tipi
          </label>
          <div className="grid grid-cols-3 gap-2">
            {tipler.map((tip) => (
              <button
                key={tip.value}
                onClick={() => handleTipSec(tip.value)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-sm font-medium transition-all ${
                  seciliTip === tip.value
                    ? "border-amber-500 bg-amber-50 text-amber-700"
                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                }`}
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d={tip.icon}
                  />
                </svg>
                {tip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tutar girisi (IKRAM icin gorunmez) */}
        {seciliTip !== "IKRAM" && (
          <div>
            <Input
              label="Tutar (TL)"
              type="number"
              step="0.01"
              min="0.01"
              max={kalanTutar}
              value={tutar}
              onChange={(e) => setTutar(e.target.value)}
            />
            {parseFloat(tutar) < kalanTutar &&
              parseFloat(tutar) > 0 && (
                <p className="mt-1 text-xs text-blue-600">
                  Kismi odeme: {parseFloat(tutar).toFixed(2)} TL odenecek,{" "}
                  {(kalanTutar - parseFloat(tutar)).toFixed(2)} TL kalacak
                </p>
              )}
          </div>
        )}

        {seciliTip === "IKRAM" && (
          <div className="rounded-lg bg-blue-50 p-3 text-center">
            <p className="text-sm text-blue-700">
              Tum kalan tutar ikram olarak kapatilacak
            </p>
          </div>
        )}

        {/* Butonlar */}
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={handleKapat}
            className="flex-1"
            disabled={gonderiyor}
          >
            Iptal
          </Button>
          <Button
            onClick={handleGonder}
            loading={gonderiyor}
            className="flex-1"
          >
            {seciliTip === "IKRAM"
              ? "Ikram Et"
              : `${parseFloat(tutar || "0").toFixed(2)} TL Onayla`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
