"use client";

import { useState, useEffect, useCallback } from "react";

interface UrunSatis { ad: string; kategori: string; adet: number; toplam: number; }
interface KategoriSatis { ad: string; adet: number; toplam: number; }
interface GarsonSatis { ad: string; siparisSayisi: number; toplam: number; }
interface SaatSatis { saat: number; adet: number; toplam: number; }
interface MasaSatis { masaNo: number; adet: number; toplam: number; }
interface OdemeKayitItem { id: number; masaNo: number; tip: string; tutar: number; kasaAd: string; detay: string | null; createdAt: string; }

interface DetayRapor {
  genelToplam: number;
  genelAdet: number;
  odemeSayisi: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number; DUZLEME: number };
  urunBazli: UrunSatis[];
  kategoriBazli: KategoriSatis[];
  garsonBazli: GarsonSatis[];
  saatBazli: SaatSatis[];
  masaBazli: MasaSatis[];
  sonOdemeler: OdemeKayitItem[];
}

type Periyot = "bugun" | "hafta" | "ay";

function tarihAraligi(p: Periyot, tarih: string): { bas: string; bit: string } {
  if (p === "bugun") return { bas: tarih, bit: tarih };
  const d = new Date();
  const bit = d.toISOString().split("T")[0];
  d.setDate(d.getDate() - (p === "hafta" ? 6 : 29));
  return { bas: d.toISOString().split("T")[0], bit };
}

function saatF(iso: string) { return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); }
function tarihF(iso: string) { return new Date(iso).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }); }

export default function RaporlarPage() {
  const [periyot, setPeriyot] = useState<Periyot>("bugun");
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [detay, setDetay] = useState<DetayRapor | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const { bas, bit } = tarihAraligi(periyot, tarih);
      const res = await fetch(`/api/raporlar/detay?bas=${bas}&bit=${bit}`);
      if (res.ok) setDetay(await res.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, [periyot, tarih]);

  useEffect(() => { yukle(); }, [yukle]);

  if (yukleniyor) {
    return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;
  }

  const r = detay;
  if (!r) return <p className="text-center text-gray-500 py-20">Veri yok</p>;

  const gercekGelir = r.odemeTipleri.NAKIT + r.odemeTipleri.KART;
  const maxSaat = Math.max(...r.saatBazli.map(s => s.toplam), 1);

  return (
    <div className="space-y-5">
      {/* Baslik + Periyot */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black text-white">Raporlar</h2>
        <div className="flex items-center gap-2">
          {(["bugun", "hafta", "ay"] as Periyot[]).map(p => (
            <button key={p} onClick={() => setPeriyot(p)}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${periyot === p ? "bg-amber-500 text-black" : "bg-white/5 text-gray-400"}`}>
              {p === "bugun" ? "Bugun" : p === "hafta" ? "7 Gun" : "30 Gun"}
            </button>
          ))}
          {periyot === "bugun" && (
            <input type="date" value={tarih} onChange={e => setTarih(e.target.value)}
              className="rounded-xl bg-white/5 px-3 py-2 text-sm text-white border border-white/10 outline-none" />
          )}
        </div>
      </div>

      {/* Ana Kartlar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kart baslik="Gercek Gelir" deger={`${gercekGelir.toFixed(0)} TL`} alt="Nakit + Kart" renk="emerald" buyuk />
        <Kart baslik="Nakit" deger={`${r.odemeTipleri.NAKIT.toFixed(0)} TL`} renk="emerald" />
        <Kart baslik="Kart" deger={`${r.odemeTipleri.KART.toFixed(0)} TL`} renk="blue" />
        <Kart baslik="Toplam Ciro" deger={`${r.genelToplam.toFixed(0)} TL`} alt={`${r.genelAdet} urun`} renk="white" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kart baslik="Ikram" deger={`${r.odemeTipleri.IKRAM.toFixed(0)} TL`} renk="amber" />
        <Kart baslik="Duzleme" deger={`${r.odemeTipleri.DUZLEME.toFixed(0)} TL`} renk="purple" />
        <Kart baslik="Satilan Urun" deger={`${r.genelAdet}`} renk="white" />
        <Kart baslik="Odeme Sayisi" deger={`${r.odemeSayisi}`} renk="white" />
      </div>

      {/* Odeme Dagilimi */}
      {r.genelToplam > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <p className="text-xs text-gray-500 font-bold mb-3">Odeme Dagilimi</p>
          <div className="flex h-5 rounded-full overflow-hidden">
            {r.odemeTipleri.NAKIT > 0 && <div className="bg-emerald-500" style={{ width: `${(r.odemeTipleri.NAKIT / r.genelToplam) * 100}%` }} />}
            {r.odemeTipleri.KART > 0 && <div className="bg-blue-500" style={{ width: `${(r.odemeTipleri.KART / r.genelToplam) * 100}%` }} />}
            {r.odemeTipleri.IKRAM > 0 && <div className="bg-amber-500" style={{ width: `${(r.odemeTipleri.IKRAM / r.genelToplam) * 100}%` }} />}
            {r.odemeTipleri.DUZLEME > 0 && <div className="bg-purple-500" style={{ width: `${(r.odemeTipleri.DUZLEME / r.genelToplam) * 100}%` }} />}
          </div>
          <div className="flex flex-wrap gap-4 mt-2 text-xs">
            <span className="text-emerald-400">Nakit %{((r.odemeTipleri.NAKIT / r.genelToplam) * 100).toFixed(0)}</span>
            <span className="text-blue-400">Kart %{((r.odemeTipleri.KART / r.genelToplam) * 100).toFixed(0)}</span>
            {r.odemeTipleri.IKRAM > 0 && <span className="text-amber-400">Ikram %{((r.odemeTipleri.IKRAM / r.genelToplam) * 100).toFixed(0)}</span>}
            {r.odemeTipleri.DUZLEME > 0 && <span className="text-purple-400">Duzleme %{((r.odemeTipleri.DUZLEME / r.genelToplam) * 100).toFixed(0)}</span>}
          </div>
        </div>
      )}

      {/* Saatlik Grafik */}
      {r.saatBazli.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <p className="text-xs text-gray-500 font-bold mb-4">Saatlik Satis</p>
          <div className="flex items-end gap-1 h-32">
            {Array.from({ length: 24 }, (_, i) => {
              const s = r.saatBazli.find(x => x.saat === i);
              const h = s ? (s.toplam / maxSaat) * 100 : 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  {s && s.toplam > 0 && <span className="text-[8px] text-gray-500">{s.toplam.toFixed(0)}</span>}
                  <div className="w-full rounded-t bg-amber-500/60" style={{ height: `${Math.max(h, 1)}%` }} />
                  <span className="text-[8px] text-gray-600">{String(i).padStart(2, "0")}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Urun Satislari */}
      {r.urunBazli.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/5">
            <p className="text-xs text-gray-500 font-bold">Urun Satislari</p>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#0f0f1a]">
                <tr className="text-xs text-gray-500 border-b border-white/5">
                  <th className="px-4 py-2 text-left">#</th>
                  <th className="px-4 py-2 text-left">Urun</th>
                  <th className="px-4 py-2 text-left">Kategori</th>
                  <th className="px-4 py-2 text-right">Adet</th>
                  <th className="px-4 py-2 text-right">Toplam</th>
                </tr>
              </thead>
              <tbody>
                {r.urunBazli.map((u, i) => (
                  <tr key={u.ad} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                    <td className="px-4 py-2 text-gray-600">{i + 1}</td>
                    <td className="px-4 py-2 text-white font-medium">{u.ad}</td>
                    <td className="px-4 py-2 text-gray-500">{u.kategori}</td>
                    <td className="px-4 py-2 text-right text-gray-300 font-bold">{u.adet}</td>
                    <td className="px-4 py-2 text-right text-amber-400 font-bold">{u.toplam.toFixed(0)} TL</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Kategori + Garson yan yana */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Kategoriler */}
        {r.kategoriBazli.length > 0 && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
            <p className="text-xs text-gray-500 font-bold mb-3">Kategoriler</p>
            <div className="space-y-2">
              {r.kategoriBazli.map(k => (
                <div key={k.ad} className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-sm text-white truncate">{k.ad}</span>
                    <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: `${r.genelToplam > 0 ? (k.toplam / r.genelToplam) * 100 : 0}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-3 shrink-0">
                    <span className="text-xs text-gray-500">{k.adet} adet</span>
                    <span className="text-sm font-bold text-amber-400 w-16 text-right">{k.toplam.toFixed(0)} TL</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Garsonlar */}
        {r.garsonBazli.length > 0 && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
            <p className="text-xs text-gray-500 font-bold mb-3">Garsonlar</p>
            <div className="space-y-2">
              {r.garsonBazli.map((g, i) => (
                <div key={g.ad} className="flex items-center gap-3">
                  <span className="w-6 h-6 flex items-center justify-center rounded bg-white/5 text-xs font-bold text-gray-500">{i + 1}</span>
                  <span className="text-sm text-white flex-1">{g.ad}</span>
                  <span className="text-xs text-gray-500">{g.siparisSayisi} urun</span>
                  <span className="text-sm font-bold text-amber-400 w-16 text-right">{g.toplam.toFixed(0)} TL</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Masa Bazli */}
      {r.masaBazli.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
          <p className="text-xs text-gray-500 font-bold mb-3">Masa Bazli</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {r.masaBazli.map(m => (
              <div key={m.masaNo} className="rounded-xl bg-white/[0.04] p-3 text-center">
                <p className="text-xs text-gray-500">M{m.masaNo}</p>
                <p className="text-sm font-bold text-white">{m.toplam.toFixed(0)} TL</p>
                <p className="text-[10px] text-gray-600">{m.adet} urun</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Son Odemeler */}
      {r.sonOdemeler.length > 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/5">
            <p className="text-xs text-gray-500 font-bold">Son Odemeler</p>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#0f0f1a]">
                <tr className="text-xs text-gray-500 border-b border-white/5">
                  <th className="px-4 py-2 text-left">Saat</th>
                  <th className="px-4 py-2 text-left">Masa</th>
                  <th className="px-4 py-2 text-left">Kasa</th>
                  <th className="px-4 py-2 text-left">Tip</th>
                  <th className="px-4 py-2 text-left">Detay</th>
                  <th className="px-4 py-2 text-right">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {r.sonOdemeler.map((o, i) => {
                  const tipRenk: Record<string, string> = { NAKIT: "text-emerald-400", KART: "text-blue-400", IKRAM: "text-amber-400", DUZLEME: "text-purple-400" };
                  return (
                    <tr key={o.id} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                      <td className="px-4 py-2 text-gray-400">{tarihF(o.createdAt)} {saatF(o.createdAt)}</td>
                      <td className="px-4 py-2 font-bold text-white">M{o.masaNo}</td>
                      <td className="px-4 py-2 text-gray-500">{o.kasaAd}</td>
                      <td className={`px-4 py-2 font-bold ${tipRenk[o.tip] || "text-gray-400"}`}>{o.tip}</td>
                      <td className="px-4 py-2 text-gray-500 text-xs max-w-[200px] truncate">{o.detay || "-"}</td>
                      <td className="px-4 py-2 text-right font-bold text-white">{o.tutar.toFixed(0)} TL</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* Kart component */
function Kart({ baslik, deger, alt, renk, buyuk }: { baslik: string; deger: string; alt?: string; renk: string; buyuk?: boolean }) {
  const renkler: Record<string, string> = {
    emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/20 text-emerald-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/20 text-blue-400",
    amber: "from-amber-500/20 to-amber-500/5 border-amber-500/20 text-amber-400",
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/20 text-purple-400",
    white: "from-white/[0.04] to-white/[0.02] border-white/5 text-white",
  };
  return (
    <div className={`rounded-2xl bg-gradient-to-br border p-4 text-center ${renkler[renk] || renkler.white} ${buyuk ? "col-span-2 lg:col-span-1" : ""}`}>
      <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">{baslik}</p>
      <p className={`font-black ${buyuk ? "text-3xl" : "text-xl"}`}>{deger}</p>
      {alt && <p className="text-[10px] text-gray-500 mt-1">{alt}</p>}
    </div>
  );
}
