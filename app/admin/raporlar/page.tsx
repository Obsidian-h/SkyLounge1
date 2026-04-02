"use client";

import { useState, useEffect, useCallback } from "react";

interface OdemeKayit { id: number; tip: string; tutar: string; detay: string | null; createdAt: string; masa: { no: number }; kullanici: { ad: string }; }
interface UrunSatis { ad: string; kategori: string; adet: number; toplam: number; }
interface KategoriSatis { ad: string; adet: number; toplam: number; }
interface GarsonSatis { ad: string; siparisSayisi: number; toplam: number; }
interface SaatSatis { saat: number; adet: number; toplam: number; }
interface MasaSatis { masaNo: number; adet: number; toplam: number; }

interface DetayRapor {
  genelToplam: number; genelAdet: number;
  urunBazli: UrunSatis[]; kategoriBazli: KategoriSatis[];
  garsonBazli: GarsonSatis[]; saatBazli: SaatSatis[]; masaBazli: MasaSatis[];
}

interface OzetRapor { toplamOdeme: number; toplamTutar: number; odemeTipleri: { NAKIT: number; KART: number; IKRAM: number }; }

type Periyot = "bugun" | "hafta" | "ay";
type Sekme = "ozet" | "urunler" | "kategoriler" | "garsonlar" | "saatler" | "masalar" | "odemeler";

function tarihAraligi(p: Periyot, tarih: string): { bas: string; bit: string } {
  if (p === "bugun") return { bas: tarih, bit: tarih };
  const bugun = new Date();
  const bit = bugun.toISOString().split("T")[0];
  const d = new Date(bugun);
  d.setDate(d.getDate() - (p === "hafta" ? 6 : 29));
  return { bas: d.toISOString().split("T")[0], bit };
}

function saatF(iso: string) { return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); }
function tarihF(iso: string) { return new Date(iso).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }); }

export default function RaporlarPage() {
  const [periyot, setPeriyot] = useState<Periyot>("bugun");
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [sekme, setSekme] = useState<Sekme>("ozet");
  const [ozet, setOzet] = useState<OzetRapor | null>(null);
  const [detay, setDetay] = useState<DetayRapor | null>(null);
  const [odemeler, setOdemeler] = useState<OdemeKayit[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const { bas, bit } = tarihAraligi(periyot, tarih);

      // Paralel fetch
      const [rRes, dRes, oRes] = await Promise.all([
        fetch(`/api/raporlar/gunluk?tarih=${bas}`),
        fetch(`/api/raporlar/detay?bas=${bas}&bit=${bit}`),
        fetch(`/api/odeme/gecmis?tarih=${bas}`),
      ]);

      if (rRes.ok) {
        const r = await rRes.json();
        // Periyot birden fazla gün ise topla
        if (periyot !== "bugun") {
          const gunler: OzetRapor[] = [r];
          const d = new Date(bas); d.setDate(d.getDate() + 1);
          const son = new Date(bit);
          while (d <= son) {
            const t = d.toISOString().split("T")[0];
            const gr = await fetch(`/api/raporlar/gunluk?tarih=${t}`);
            if (gr.ok) gunler.push(await gr.json());
            d.setDate(d.getDate() + 1);
          }
          setOzet({
            toplamOdeme: gunler.reduce((t, g) => t + g.toplamOdeme, 0),
            toplamTutar: gunler.reduce((t, g) => t + g.toplamTutar, 0),
            odemeTipleri: {
              NAKIT: gunler.reduce((t, g) => t + g.odemeTipleri.NAKIT, 0),
              KART: gunler.reduce((t, g) => t + g.odemeTipleri.KART, 0),
              IKRAM: gunler.reduce((t, g) => t + g.odemeTipleri.IKRAM, 0),
            },
          });
        } else { setOzet(r); }
      }

      if (dRes.ok) setDetay(await dRes.json());

      if (oRes.ok) {
        if (periyot !== "bugun") {
          const tum: OdemeKayit[] = [];
          const d2 = new Date(bas); const son2 = new Date(bit);
          while (d2 <= son2) {
            const t = d2.toISOString().split("T")[0];
            const or2 = await fetch(`/api/odeme/gecmis?tarih=${t}`);
            if (or2.ok) tum.push(...(await or2.json()));
            d2.setDate(d2.getDate() + 1);
          }
          setOdemeler(tum);
        } else { setOdemeler(await oRes.json()); }
      }
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [periyot, tarih]);

  useEffect(() => { yukle(); }, [yukle]);

  const sekmeler: { key: Sekme; label: string }[] = [
    { key: "ozet", label: "Özet" }, { key: "urunler", label: "Ürünler" },
    { key: "kategoriler", label: "Kategoriler" }, { key: "garsonlar", label: "Garsonlar" },
    { key: "saatler", label: "Saatler" }, { key: "masalar", label: "Masalar" },
    { key: "odemeler", label: "Ödemeler" },
  ];

  const maxSaat = detay ? Math.max(...detay.saatBazli.map(s => s.toplam), 1) : 1;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-xl font-black text-white">Raporlar</h2>
        <div className="flex items-center gap-2">
          {(["bugun", "hafta", "ay"] as Periyot[]).map(p => (
            <button key={p} onClick={() => setPeriyot(p)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${periyot === p ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"}`}>
              {p === "bugun" ? "Bugün" : p === "hafta" ? "7 Gün" : "30 Gün"}
            </button>
          ))}
          {periyot === "bugun" && (
            <input type="date" value={tarih} onChange={e => setTarih(e.target.value)}
              className="rounded-xl bg-white/5 px-3 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-amber-500/50" />
          )}
        </div>
      </div>

      {/* Sekmeler */}
      <div className="flex gap-1 mb-5 overflow-x-auto pb-1">
        {sekmeler.map(s => (
          <button key={s.key} onClick={() => setSekme(s.key)}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${sekme === s.key ? "bg-white/10 text-white" : "text-gray-500 hover:text-gray-300"}`}>
            {s.label}
          </button>
        ))}
      </div>

      {yukleniyor ? (
        <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>
      ) : (
        <>
          {/* ÖZET */}
          {sekme === "ozet" && ozet && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="col-span-2 lg:col-span-1 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 p-5 text-center">
                  <p className="text-[10px] text-amber-400/70 uppercase font-bold mb-1">Toplam Ciro</p>
                  <p className="text-3xl font-black text-white">{ozet.toplamTutar.toFixed(0)} ₺</p>
                  <p className="text-[10px] text-gray-500 mt-1">{ozet.toplamOdeme} ödeme</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Nakit</p>
                  <p className="text-2xl font-black text-emerald-400">{ozet.odemeTipleri.NAKIT.toFixed(0)} ₺</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Kart</p>
                  <p className="text-2xl font-black text-blue-400">{ozet.odemeTipleri.KART.toFixed(0)} ₺</p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 text-center">
                  <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">İkram</p>
                  <p className="text-2xl font-black text-amber-400">{ozet.odemeTipleri.IKRAM.toFixed(0)} ₺</p>
                </div>
              </div>
              {ozet.toplamTutar > 0 && (
                <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                  <p className="text-xs text-gray-500 font-bold mb-2">Ödeme Dağılımı</p>
                  <div className="flex h-4 rounded-full overflow-hidden">
                    {ozet.odemeTipleri.NAKIT > 0 && <div className="bg-emerald-500" style={{ width: `${(ozet.odemeTipleri.NAKIT / ozet.toplamTutar) * 100}%` }} />}
                    {ozet.odemeTipleri.KART > 0 && <div className="bg-blue-500" style={{ width: `${(ozet.odemeTipleri.KART / ozet.toplamTutar) * 100}%` }} />}
                    {ozet.odemeTipleri.IKRAM > 0 && <div className="bg-amber-500" style={{ width: `${(ozet.odemeTipleri.IKRAM / ozet.toplamTutar) * 100}%` }} />}
                  </div>
                  <div className="flex justify-between mt-2 text-[10px]">
                    <span className="text-emerald-400">Nakit %{((ozet.odemeTipleri.NAKIT / ozet.toplamTutar) * 100).toFixed(0)}</span>
                    <span className="text-blue-400">Kart %{((ozet.odemeTipleri.KART / ozet.toplamTutar) * 100).toFixed(0)}</span>
                    <span className="text-amber-400">İkram %{((ozet.odemeTipleri.IKRAM / ozet.toplamTutar) * 100).toFixed(0)}</span>
                  </div>
                </div>
              )}
              {detay && detay.genelAdet > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
                    <p className="text-[10px] text-gray-500 uppercase font-bold">Satılan Ürün</p>
                    <p className="text-2xl font-black text-white mt-1">{detay.genelAdet}</p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
                    <p className="text-[10px] text-gray-500 uppercase font-bold">Ürün Çeşidi</p>
                    <p className="text-2xl font-black text-white mt-1">{detay.urunBazli.length}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ÜRÜNLER */}
          {sekme === "urunler" && detay && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-gray-500 border-b border-white/5">
                  <th className="px-4 py-3 text-left font-medium">#</th>
                  <th className="px-4 py-3 text-left font-medium">Ürün</th>
                  <th className="px-4 py-3 text-left font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Adet</th>
                  <th className="px-4 py-3 text-right font-medium">Toplam</th>
                </tr></thead>
                <tbody>
                  {detay.urunBazli.map((u, i) => (
                    <tr key={u.ad} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                      <td className="px-4 py-2.5 text-gray-600">{i + 1}</td>
                      <td className="px-4 py-2.5 text-white font-medium">{u.ad}</td>
                      <td className="px-4 py-2.5 text-gray-500">{u.kategori}</td>
                      <td className="px-4 py-2.5 text-right text-gray-300 font-bold">{u.adet}</td>
                      <td className="px-4 py-2.5 text-right text-amber-400 font-bold">{u.toplam.toFixed(0)} ₺</td>
                    </tr>
                  ))}
                  {detay.urunBazli.length === 0 && <tr><td colSpan={5} className="px-4 py-12 text-center text-gray-600">Veri yok</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {/* KATEGORİLER */}
          {sekme === "kategoriler" && detay && (
            <div className="space-y-2 max-w-lg">
              {detay.kategoriBazli.map(k => {
                const oran = detay.genelToplam > 0 ? (k.toplam / detay.genelToplam) * 100 : 0;
                return (
                  <div key={k.ad} className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-white">{k.ad}</span>
                      <span className="text-sm font-bold text-amber-400">{k.toplam.toFixed(0)} ₺</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${oran}%` }} />
                      </div>
                      <span className="text-[10px] text-gray-500 w-12 text-right">{k.adet} adet</span>
                    </div>
                  </div>
                );
              })}
              {detay.kategoriBazli.length === 0 && <p className="text-center text-gray-600 py-12">Veri yok</p>}
            </div>
          )}

          {/* GARSONLAR */}
          {sekme === "garsonlar" && detay && (
            <div className="space-y-2 max-w-lg">
              {detay.garsonBazli.map((g, i) => (
                <div key={g.ad} className="flex items-center gap-4 rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-lg font-black text-gray-400">{i + 1}</div>
                  <div className="flex-1">
                    <span className="text-sm font-medium text-white">{g.ad}</span>
                    <p className="text-[10px] text-gray-500">{g.siparisSayisi} ürün satıldı</p>
                  </div>
                  <span className="text-lg font-black text-amber-400">{g.toplam.toFixed(0)} ₺</span>
                </div>
              ))}
              {detay.garsonBazli.length === 0 && <p className="text-center text-gray-600 py-12">Veri yok</p>}
            </div>
          )}

          {/* SAATLER */}
          {sekme === "saatler" && detay && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
              <p className="text-xs text-gray-500 font-bold mb-4">Saatlik Satış Yoğunluğu</p>
              <div className="flex items-end gap-1 h-40">
                {Array.from({ length: 24 }, (_, i) => {
                  const s = detay.saatBazli.find(x => x.saat === i);
                  const h = s ? (s.toplam / maxSaat) * 100 : 0;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <div className="w-full rounded-t bg-amber-500/60 hover:bg-amber-500 transition-colors relative group"
                        style={{ height: `${Math.max(h, 2)}%` }}>
                        {s && s.toplam > 0 && (
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block bg-[#1a1a2e] border border-white/10 rounded px-2 py-1 text-[10px] text-white whitespace-nowrap z-10">
                            {s.toplam.toFixed(0)}₺ · {s.adet} adet
                          </div>
                        )}
                      </div>
                      <span className="text-[8px] text-gray-600">{String(i).padStart(2, "0")}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MASALAR */}
          {sekme === "masalar" && detay && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-gray-500 border-b border-white/5">
                  <th className="px-4 py-3 text-left font-medium">Masa</th>
                  <th className="px-4 py-3 text-right font-medium">Ürün Adedi</th>
                  <th className="px-4 py-3 text-right font-medium">Ciro</th>
                </tr></thead>
                <tbody>
                  {detay.masaBazli.map((m, i) => (
                    <tr key={m.masaNo} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                      <td className="px-4 py-2.5 text-white font-bold">Masa {m.masaNo}</td>
                      <td className="px-4 py-2.5 text-right text-gray-400">{m.adet}</td>
                      <td className="px-4 py-2.5 text-right text-amber-400 font-bold">{m.toplam.toFixed(0)} ₺</td>
                    </tr>
                  ))}
                  {detay.masaBazli.length === 0 && <tr><td colSpan={3} className="px-4 py-12 text-center text-gray-600">Veri yok</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {/* ÖDEMELER */}
          {sekme === "odemeler" && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              {odemeler.length === 0 ? <p className="px-4 py-12 text-center text-gray-600">Ödeme kaydı yok</p> : (
                <div className="max-h-[60vh] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-[#0f0f1a]"><tr className="text-xs text-gray-500 border-b border-white/5">
                      <th className="px-4 py-2 text-left font-medium">Tarih</th>
                      <th className="px-4 py-2 text-left font-medium">Masa</th>
                      <th className="px-4 py-2 text-left font-medium">Tip</th>
                      <th className="px-4 py-2 text-left font-medium">Detay</th>
                      <th className="px-4 py-2 text-right font-medium">Tutar</th>
                    </tr></thead>
                    <tbody>
                      {odemeler.map((o, i) => (
                        <tr key={o.id} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                          <td className="px-4 py-2.5 text-gray-400">{tarihF(o.createdAt)} {saatF(o.createdAt)}</td>
                          <td className="px-4 py-2.5 font-bold text-white">M{o.masa?.no}</td>
                          <td className={`px-4 py-2.5 font-bold ${o.tip === "NAKIT" ? "text-emerald-400" : o.tip === "KART" ? "text-blue-400" : "text-amber-400"}`}>{o.tip}</td>
                          <td className="px-4 py-2.5 text-gray-500 text-xs max-w-[250px] truncate">{o.detay || "—"}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-white">{Number(o.tutar).toFixed(0)} ₺</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
