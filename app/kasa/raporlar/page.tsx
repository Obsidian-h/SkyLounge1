"use client";

import { useState, useEffect, useCallback } from "react";

interface GunKayit { id: number; tarih: string; durum: "ACIK" | "KAPALI"; kasaAd: string | null; }
interface GunMasa { masaNo: number; urunSayisi: number; toplam: number; ilkSaat: string; sonSaat: string; }
interface MasaDetaySatis { urunAd: string; kategoriAd: string; adet: number; birimFiyat: number; toplam: number; garsonAd: string; createdAt: string; }

function tarihUzunF(s: string) { const [y, m, d] = s.split("-"); return `${d}.${m}.${y}`; }
function saatF(iso: string) { return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); }

export default function KasaRaporlarPage() {
  const [aktifGun, setAktifGun] = useState<GunKayit | null>(null);
  const [gunModal, setGunModal] = useState<"ac" | "kapat" | null>(null);
  const [gunTarih, setGunTarih] = useState(new Date().toISOString().split("T")[0]);
  const [bildirim, setBildirim] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  // Gunun masalari
  const [masalar, setMasalar] = useState<GunMasa[]>([]);
  const [seciliMasa, setSeciliMasa] = useState<number | null>(null);
  const [masaDetay, setMasaDetay] = useState<MasaDetaySatis[]>([]);

  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 2500); return () => clearTimeout(t); } }, [bildirim]);

  // Aktif gun kontrol
  const gunKontrol = useCallback(async () => {
    const res = await fetch("/api/gun");
    if (res.ok) { const d = await res.json(); setAktifGun(d.aktifGun); }
    setYukleniyor(false);
  }, []);
  useEffect(() => { gunKontrol(); }, [gunKontrol]);

  // Gunun masalarini yukle
  const masalariYukle = useCallback(async () => {
    if (!aktifGun) { setMasalar([]); return; }
    try {
      const res = await fetch(`/api/raporlar/gecmis?mod=masalar&tarih=${aktifGun.tarih}`);
      if (res.ok) setMasalar(await res.json());
    } catch { /* hata */ }
  }, [aktifGun]);

  useEffect(() => { masalariYukle(); }, [masalariYukle]);

  // Masa detay
  const masaDetayYukle = async (masaNo: number) => {
    if (!aktifGun) return;
    setSeciliMasa(masaNo);
    try {
      const res = await fetch(`/api/raporlar/gecmis?mod=detay&tarih=${aktifGun.tarih}&masaNo=${masaNo}`);
      if (res.ok) {
        const data = await res.json();
        setMasaDetay(data.satislar || []);
      }
    } catch { /* hata */ }
  };

  const gunAc = async () => {
    const res = await fetch("/api/gun", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tarih: gunTarih }),
    });
    if (res.ok) { setBildirim("Gun acildi"); setGunModal(null); gunKontrol(); }
    else { const d = await res.json(); setBildirim(d.hata || "Hata"); }
  };

  const gunKapat = async () => {
    const res = await fetch("/api/gun", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tarih: gunTarih }),
    });
    if (res.ok) { setBildirim("Gun sonu alindi"); setGunModal(null); gunKontrol(); setMasalar([]); setSeciliMasa(null); }
    else { const d = await res.json(); setBildirim(d.hata || "Hata"); }
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;

  const kapananMasalar = masalar.length;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      {/* Baslik + Gun durumu */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-white">Raporlar</h2>
          {aktifGun && <p className="text-xs text-emerald-400 mt-0.5">Gun acik: {tarihUzunF(aktifGun.tarih)}</p>}
        </div>
        <div className="flex gap-2">
          {!aktifGun ? (
            <button onClick={() => { setGunTarih(new Date().toISOString().split("T")[0]); setGunModal("ac"); }}
              className="rounded-xl bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-400 hover:bg-emerald-500/25 active:scale-95 transition-all">Gun Ac</button>
          ) : (
            <button onClick={() => { setGunTarih(aktifGun.tarih); setGunModal("kapat"); }}
              className="rounded-xl bg-red-500/15 px-4 py-2.5 text-sm font-bold text-red-400 hover:bg-red-500/25 active:scale-95 transition-all">Gun Sonu</button>
          )}
        </div>
      </div>

      {/* Gun acik degilse */}
      {!aktifGun && (
        <div className="flex flex-col items-center justify-center py-16 text-gray-600">
          <svg className="h-12 w-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm">Gun acik degil</p>
          <p className="text-xs text-gray-700 mt-1">Rapor gormek icin gun acin</p>
        </div>
      )}

      {/* Gun aciksa - ozet */}
      {aktifGun && !seciliMasa && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-emerald-500/5 border border-emerald-500/20 p-4 text-center">
              <p className="text-xs text-gray-500 font-bold">GUN ACILIS</p>
              <p className="text-xl font-black text-emerald-400 mt-1">{tarihUzunF(aktifGun.tarih)}</p>
              <p className="text-[10px] text-gray-600 mt-0.5">Acik</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 text-center">
              <p className="text-xs text-gray-500 font-bold">KAPANAN MASA</p>
              <p className="text-3xl font-black text-white mt-1">{kapananMasalar}</p>
            </div>
          </div>

          {/* Masa listesi */}
          {masalar.length > 0 ? (
            <div>
              <p className="text-xs text-gray-500 font-bold mb-3">KAPANAN MASALAR</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {masalar.map(m => {
                  const sure = (() => {
                    const dk = Math.round((new Date(m.sonSaat).getTime() - new Date(m.ilkSaat).getTime()) / 60000);
                    if (dk < 60) return `${dk} dk`;
                    const saat = Math.floor(dk / 60);
                    const kalanDk = dk % 60;
                    return kalanDk > 0 ? `${saat}s ${kalanDk}dk` : `${saat} saat`;
                  })();
                  return (
                    <button key={m.masaNo} onClick={() => masaDetayYukle(m.masaNo)}
                      className="rounded-2xl bg-white/[0.04] border border-white/5 p-4 hover:bg-white/[0.06] active:scale-[0.98] transition-all text-left">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-2xl font-black text-amber-400">M{m.masaNo}</span>
                        <svg className="h-4 w-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                      </div>
                      <p className="text-xs text-gray-500">{m.urunSayisi} urun</p>
                      <div className="flex items-center gap-1.5 mt-2 text-[10px] text-gray-500">
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        {saatF(m.ilkSaat)} - {saatF(m.sonSaat)}
                        <span className="text-gray-600">({sure})</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-center text-gray-600 py-8 text-sm">Henuz kapanan masa yok</p>
          )}
        </>
      )}

      {/* Masa detay */}
      {seciliMasa && (
        <div className="space-y-3">
          <button onClick={() => { setSeciliMasa(null); setMasaDetay([]); }}
            className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            Geri
          </button>

          <div className="flex items-center gap-3">
            <span className="text-3xl font-black text-amber-400">M{seciliMasa}</span>
            {(() => {
              const m = masalar.find(x => x.masaNo === seciliMasa);
              return m ? <span className="text-xs text-gray-500">{saatF(m.ilkSaat)} - {saatF(m.sonSaat)} · {m.urunSayisi} urun</span> : null;
            })()}
          </div>

          {masaDetay.length > 0 ? (
            <div className="rounded-2xl bg-white/[0.04] border border-white/5 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 border-b border-white/5">
                    <th className="px-4 py-2 text-left">Saat</th>
                    <th className="px-4 py-2 text-left">Urun</th>
                    <th className="px-4 py-2 text-left">Garson</th>
                    <th className="px-4 py-2 text-right">Adet</th>
                  </tr>
                </thead>
                <tbody>
                  {masaDetay.map((s, i) => (
                    <tr key={i} className={`border-b border-white/[0.03] ${i % 2 === 1 ? "bg-white/[0.02]" : ""}`}>
                      <td className="px-4 py-2 text-gray-400 text-xs">{saatF(s.createdAt)}</td>
                      <td className="px-4 py-2 text-white font-medium">{s.urunAd}</td>
                      <td className="px-4 py-2 text-gray-500 text-xs">{s.garsonAd}</td>
                      <td className="px-4 py-2 text-right text-gray-300">{s.adet}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center text-gray-600 py-8 text-sm">Bu masada kayit yok</p>
          )}
        </div>
      )}

      {/* Gun Ac Modal */}
      {gunModal === "ac" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setGunModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Gun Ac</h3>
            <div>
              <label className="text-xs text-gray-400">Tarih</label>
              <input type="date" value={gunTarih} onChange={e => setGunTarih(e.target.value)}
                className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50 mt-1" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setGunModal(null)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">Iptal</button>
              <button onClick={gunAc} className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black">Gun Ac</button>
            </div>
          </div>
        </div>
      )}

      {/* Gun Sonu Modal */}
      {gunModal === "kapat" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setGunModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">Gun Sonu Al</h3>
            {aktifGun && (
              <div className="rounded-xl bg-white/5 p-3 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Gun Acilis:</span>
                  <span className="text-emerald-400 font-bold">{tarihUzunF(aktifGun.tarih)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Kapanan Masa:</span>
                  <span className="text-white font-bold">{kapananMasalar}</span>
                </div>
              </div>
            )}
            <div>
              <label className="text-xs text-gray-400">Kapanis Tarihi</label>
              <input type="date" value={gunTarih} onChange={e => setGunTarih(e.target.value)}
                className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50 mt-1" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setGunModal(null)} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">Iptal</button>
              <button onClick={gunKapat} className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-bold text-white">Gun Sonu Al</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
