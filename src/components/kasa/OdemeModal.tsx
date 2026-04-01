"use client";

import { useState, useCallback, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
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
  { value: "IKRAM", label: "İkram", icon: "M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" },
];

export default function OdemeModal({ acik, kapat, masaId, kalanTutar, onOdemeYapildi }: OdemeModalProps) {
  const [seciliTip, setSeciliTip] = useState<OdemeTip>("NAKIT");
  const [nakit, setNakit] = useState("");
  const [kart, setKart] = useState("");
  const [gonderiyor, setGonderiyor] = useState(false);

  useEffect(() => {
    if (acik) { setSeciliTip("NAKIT"); setNakit(kalanTutar.toFixed(2)); setKart("0"); setGonderiyor(false); }
  }, [acik, kalanTutar]);

  const handleTipSec = useCallback((tip: OdemeTip) => {
    setSeciliTip(tip);
    if (tip === "NAKIT") { setNakit(kalanTutar.toFixed(2)); setKart("0"); }
    else if (tip === "KART") { setNakit("0"); setKart(kalanTutar.toFixed(2)); }
    else { setNakit("0"); setKart("0"); }
  }, [kalanTutar]);

  const nakitNum = parseFloat(nakit) || 0;
  const kartNum = parseFloat(kart) || 0;
  const alinan = seciliTip === "IKRAM" ? kalanTutar : nakitNum + kartNum;
  const fark = kalanTutar - alinan;

  const handleGonder = useCallback(async () => {
    if (seciliTip !== "IKRAM" && alinan <= 0) { toast("Tutar giriniz", "error"); return; }
    setGonderiyor(true);
    try {
      const odemeTutar = seciliTip === "IKRAM" ? 0 : alinan;
      const res = await fetch("/api/odeme", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, tip: seciliTip, tutar: odemeTutar }),
      });
      if (res.ok) {
        toast(seciliTip === "IKRAM" ? "İkram olarak kapatıldı" : `Ödeme: ₺${odemeTutar.toFixed(2)}`, "success");
        onOdemeYapildi(); kapat();
      } else { const data = await res.json(); toast(data.hata || "Ödeme yapılamadı", "error"); }
    } catch { toast("Bağlantı hatası", "error"); }
    finally { setGonderiyor(false); }
  }, [seciliTip, alinan, masaId, onOdemeYapildi, kapat]);

  return (
    <Modal acik={acik} kapat={kapat} baslik="Ödeme Al">
      <div className="space-y-4">
        <div className="rounded-lg bg-amber-50 p-3 text-center">
          <p className="text-xs text-amber-600">Hesap Tutarı</p>
          <p className="text-2xl font-bold text-amber-700">₺{kalanTutar.toFixed(2)}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {tipler.map((tip) => (
            <button key={tip.value} onClick={() => handleTipSec(tip.value)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-sm font-medium transition-all ${seciliTip === tip.value ? "border-amber-500 bg-amber-50 text-amber-700" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}>
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={tip.icon} /></svg>
              {tip.label}
            </button>
          ))}
        </div>
        {seciliTip !== "IKRAM" && (
          <div className="space-y-3 rounded-lg bg-gray-50 p-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-gray-600 w-14">Nakit</label>
              <input type="number" step="0.01" min="0" value={nakit} onChange={(e) => setNakit(e.target.value)} className="flex-1 rounded-lg border px-3 py-2 text-right text-sm font-bold" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-gray-600 w-14">Kart</label>
              <input type="number" step="0.01" min="0" value={kart} onChange={(e) => setKart(e.target.value)} className="flex-1 rounded-lg border px-3 py-2 text-right text-sm font-bold" />
            </div>
            <div className="text-center text-sm font-semibold pt-1">
              {fark > 0 && <span className="text-red-500">Eksik: ₺{fark.toFixed(2)}</span>}
              {fark === 0 && <span className="text-emerald-600">Tamam</span>}
              {fark < 0 && <span className="text-blue-600">Para üstü: ₺{Math.abs(fark).toFixed(2)}</span>}
            </div>
          </div>
        )}
        {seciliTip === "IKRAM" && (
          <div className="rounded-lg bg-rose-50 p-3 text-center"><p className="text-sm text-rose-700">Tüm hesap ikram olarak kapatılacak</p></div>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={kapat} className="flex-1" disabled={gonderiyor}>İptal</Button>
          <Button onClick={handleGonder} loading={gonderiyor} className="flex-1">
            {seciliTip === "IKRAM" ? "İkram Et" : `₺${alinan.toFixed(2)} Onayla`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
