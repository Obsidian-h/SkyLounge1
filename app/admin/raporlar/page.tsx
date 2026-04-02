"use client";

import { useState, useEffect, useCallback } from "react";

interface Rapor {
  tarih: string;
  toplamOdeme: number;
  toplamTutar: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number };
}

interface OdemeKayit {
  id: number;
  masaId: number;
  tip: string;
  tutar: string;
  detay: string | null;
  createdAt: string;
  masa: { no: number };
  kullanici: { ad: string };
}

type Periyot = "bugun" | "hafta" | "ay";

function tarihAraligi(p: Periyot): { bas: string; bit: string } {
  const bugun = new Date();
  const bit = bugun.toISOString().split("T")[0];
  if (p === "bugun") return { bas: bit, bit };
  if (p === "hafta") {
    const d = new Date(bugun);
    d.setDate(d.getDate() - 6);
    return { bas: d.toISOString().split("T")[0], bit };
  }
  const d = new Date(bugun);
  d.setDate(d.getDate() - 29);
  return { bas: d.toISOString().split("T")[0], bit };
}

function saatFormat(iso: string): string {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function tarihFormat(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" });
}

export default function RaporlarPage() {
  const [periyot, setPeriyot] = useState<Periyot>("bugun");
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [odemeler, setOdemeler] = useState<OdemeKayit[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const { bas, bit } = periyot === "bugun" ? { bas: tarih, bit: tarih } : tarihAraligi(periyot);

      // Rapor
      const rRes = await fetch(`/api/raporlar/gunluk?tarih=${bas}`);
      if (rRes.ok) setRapor(await rRes.json());

      // Periyot birden fazla gün ise tüm günleri topla
      if (periyot !== "bugun") {
        const gunler: Rapor[] = [];
        const d = new Date(bas);
        const son = new Date(bit);
        while (d <= son) {
          const t = d.toISOString().split("T")[0];
          const r = await fetch(`/api/raporlar/gunluk?tarih=${t}`);
          if (r.ok) gunler.push(await r.json());
          d.setDate(d.getDate() + 1);
        }
        if (gunler.length > 0) {
          setRapor({
            tarih: `${bas} → ${bit}`,
            toplamOdeme: gunler.reduce((t, g) => t + g.toplamOdeme, 0),
            toplamTutar: gunler.reduce((t, g) => t + g.toplamTutar, 0),
            odemeTipleri: {
              NAKIT: gunler.reduce((t, g) => t + g.odemeTipleri.NAKIT, 0),
              KART: gunler.reduce((t, g) => t + g.odemeTipleri.KART, 0),
              IKRAM: gunler.reduce((t, g) => t + g.odemeTipleri.IKRAM, 0),
            },
          });
        }
      }

      // Ödeme geçmişi
      const oRes = await fetch(`/api/odeme/gecmis?tarih=${periyot === "bugun" ? tarih : bas}`);
      if (oRes.ok) {
        let data: OdemeKayit[] = await oRes.json();
        // Birden fazla gün ise tüm günleri çek
        if (periyot !== "bugun") {
          const tumOdemeler: OdemeKayit[] = [];
          const d2 = new Date(bas);
          const son2 = new Date(bit);
          while (d2 <= son2) {
            const t = d2.toISOString().split("T")[0];
            const r = await fetch(`/api/odeme/gecmis?tarih=${t}`);
            if (r.ok) { const od = await r.json(); tumOdemeler.push(...od); }
            d2.setDate(d2.getDate() + 1);
          }
          data = tumOdemeler;
        }
        setOdemeler(data);
      }
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [periyot, tarih]);

  useEffect(() => { yukle(); }, [yukle]);

  const periyotlar: { key: Periyot; label: string }[] = [
    { key: "bugun", label: "Bugün" },
    { key: "hafta", label: "7 Gün" },
    { key: "ay", label: "30 Gün" },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-white">Raporlar</h2>
        <div className="flex items-center gap-2">
          {periyotlar.map(p => (
            <button key={p.key} onClick={() => setPeriyot(p.key)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${periyot === p.key ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"}`}>
              {p.label}
            </button>
          ))}
          {periyot === "bugun" && (
            <input type="date" value={tarih} onChange={e => setTarih(e.target.value)}
              className="rounded-xl bg-white/5 px-3 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-amber-500/50" />
          )}
        </div>
      </div>

      {yukleniyor ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Özet kartları */}
          {rapor && (
            <>
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-4 sm:col-span-1 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 p-5 text-center">
                  <p className="text-[10px] text-amber-400/70 uppercase font-bold mb-1">Toplam Ciro</p>
                  <p className="text-3xl font-black text-white">{rapor.toplamTutar.toFixed(0)} ₺</p>
                  <p className="text-[10px] text-gray-500 mt-1">{rapor.toplamOdeme} ödeme</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Nakit</p>
                  <p className="text-2xl font-black text-emerald-400">{rapor.odemeTipleri.NAKIT.toFixed(0)} ₺</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Kart</p>
                  <p className="text-2xl font-black text-blue-400">{rapor.odemeTipleri.KART.toFixed(0)} ₺</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">İkram</p>
                  <p className="text-2xl font-black text-amber-400">{rapor.odemeTipleri.IKRAM.toFixed(0)} ₺</p>
                </div>
              </div>

              {/* Oran çubuğu */}
              {rapor.toplamTutar > 0 && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                  <p className="text-xs text-gray-500 font-bold mb-2">Ödeme Dağılımı</p>
                  <div className="flex h-4 rounded-full overflow-hidden">
                    {rapor.odemeTipleri.NAKIT > 0 && (
                      <div className="bg-emerald-500" style={{ width: `${(rapor.odemeTipleri.NAKIT / rapor.toplamTutar) * 100}%` }} />
                    )}
                    {rapor.odemeTipleri.KART > 0 && (
                      <div className="bg-blue-500" style={{ width: `${(rapor.odemeTipleri.KART / rapor.toplamTutar) * 100}%` }} />
                    )}
                    {rapor.odemeTipleri.IKRAM > 0 && (
                      <div className="bg-amber-500" style={{ width: `${(rapor.odemeTipleri.IKRAM / rapor.toplamTutar) * 100}%` }} />
                    )}
                  </div>
                  <div className="flex justify-between mt-2 text-[10px]">
                    <span className="text-emerald-400">Nakit %{((rapor.odemeTipleri.NAKIT / rapor.toplamTutar) * 100).toFixed(0)}</span>
                    <span className="text-blue-400">Kart %{((rapor.odemeTipleri.KART / rapor.toplamTutar) * 100).toFixed(0)}</span>
                    <span className="text-amber-400">İkram %{((rapor.odemeTipleri.IKRAM / rapor.toplamTutar) * 100).toFixed(0)}</span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Ödeme geçmişi */}
          <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/5">
              <h3 className="text-xs font-bold text-gray-500 uppercase">Ödeme Geçmişi ({odemeler.length})</h3>
            </div>

            {odemeler.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-gray-600">Bu tarihte ödeme kaydı yok</p>
            ) : (
              <div className="max-h-[50vh] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-[#0f0f1a]">
                    <tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left font-medium">Saat</th>
                      <th className="px-4 py-2 text-left font-medium">Masa</th>
                      <th className="px-4 py-2 text-left font-medium">Tip</th>
                      <th className="px-4 py-2 text-left font-medium">Detay</th>
                      <th className="px-4 py-2 text-right font-medium">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {odemeler.map((o, i) => {
                      const tipRenk = o.tip === "NAKIT" ? "text-emerald-400" : o.tip === "KART" ? "text-blue-400" : "text-amber-400";
                      return (
                        <tr key={o.id} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                          <td className="px-4 py-2.5 text-gray-400">
                            {periyot !== "bugun" && <span className="text-gray-600 mr-1">{tarihFormat(o.createdAt)}</span>}
                            {saatFormat(o.createdAt)}
                          </td>
                          <td className="px-4 py-2.5"><span className="font-bold text-white">M{o.masa?.no}</span></td>
                          <td className={`px-4 py-2.5 font-bold ${tipRenk}`}>{o.tip}</td>
                          <td className="px-4 py-2.5 text-gray-500 text-xs max-w-[200px] truncate">{o.detay || "—"}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-white">{Number(o.tutar).toFixed(0)} ₺</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
