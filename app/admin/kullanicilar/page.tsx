"use client";

import { useState, useEffect, useCallback } from "react";

interface Kullanici { id: number; ad: string; rol: string; aktif: boolean; }

const rolRenk: Record<string, string> = {
  GARSON: "bg-blue-500/15 text-blue-400",
  KASA: "bg-amber-500/15 text-amber-400",
  ADMIN: "bg-red-500/15 text-red-400",
};

export default function KullanicilarPage() {
  const [kullanicilar, setKullanicilar] = useState<Kullanici[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [modal, setModal] = useState<{ acik: boolean; duzenle?: Kullanici }>({ acik: false });
  const [ad, setAd] = useState("");
  const [pin, setPin] = useState("");
  const [rol, setRol] = useState("GARSON");
  const [bildirim, setBildirim] = useState("");

  const yukle = useCallback(async () => {
    const res = await fetch("/api/kullanicilar");
    if (res.ok) setKullanicilar(await res.json());
    setYukleniyor(false);
  }, []);

  useEffect(() => { yukle(); }, [yukle]);
  useEffect(() => { if (bildirim) { const t = setTimeout(() => setBildirim(""), 2500); return () => clearTimeout(t); } }, [bildirim]);

  const ac = (k?: Kullanici) => {
    setModal({ acik: true, duzenle: k });
    setAd(k?.ad || "");
    setPin("");
    setRol(k?.rol || "GARSON");
  };

  const kaydet = async () => {
    if (!ad.trim()) return;
    if (!modal.duzenle && !pin) { setBildirim("PIN gerekli"); return; }

    if (modal.duzenle) {
      const body: Record<string, unknown> = { ad, rol };
      if (pin) body.pin = pin;
      await fetch(`/api/kullanicilar/${modal.duzenle.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      await fetch("/api/kullanicilar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ad, pin, rol }),
      });
    }
    setModal({ acik: false });
    setBildirim(modal.duzenle ? "Güncellendi ✓" : "Eklendi ✓");
    yukle();
  };

  const toggleAktif = async (k: Kullanici) => {
    await fetch(`/api/kullanicilar/${k.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aktif: !k.aktif }),
    });
    setBildirim(k.aktif ? "Pasife alındı" : "Aktif edildi ✓");
    yukle();
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" /></div>;

  return (
    <div>
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-black text-white">Kullanıcılar</h2>
          <p className="text-xs text-gray-500">{kullanicilar.length} kullanıcı</p>
        </div>
        <button onClick={() => ac()} className="rounded-xl bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25 transition-colors">+ Kullanıcı</button>
      </div>

      <div className="space-y-2 max-w-lg">
        {kullanicilar.map(k => (
          <div key={k.id} className={`flex items-center justify-between rounded-2xl bg-white/[0.04] border border-white/5 p-4 ${!k.aktif ? "opacity-40" : ""}`}>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-lg font-black text-gray-400">
                {k.ad[0]}
              </div>
              <div>
                <span className="text-sm font-medium text-white">{k.ad}</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${rolRenk[k.rol] || "bg-white/10 text-gray-400"}`}>{k.rol}</span>
                  {!k.aktif && <span className="text-[10px] text-red-400">Pasif</span>}
                </div>
              </div>
            </div>
            <div className="flex gap-1">
              <button onClick={() => ac(k)} className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-gray-400 hover:text-white transition-colors">Düzenle</button>
              <button onClick={() => toggleAktif(k)}
                className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${k.aktif ? "bg-red-500/10 text-red-400/70 hover:text-red-400" : "bg-emerald-500/10 text-emerald-400/70 hover:text-emerald-400"}`}>
                {k.aktif ? "Pasife Al" : "Aktif Et"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {modal.acik && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setModal({ acik: false })}>
          <div className="w-full max-w-sm rounded-2xl bg-[#1a1a2e] p-5 space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white">{modal.duzenle ? "Kullanıcı Düzenle" : "Yeni Kullanıcı"}</h3>
            <input autoFocus value={ad} onChange={e => setAd(e.target.value)} placeholder="İsim"
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50" />
            <input type="password" value={pin} onChange={e => setPin(e.target.value)} placeholder={modal.duzenle ? "Yeni PIN (değiştirmek için)" : "4 haneli PIN"}
              maxLength={4}
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50" />
            <select value={rol} onChange={e => setRol(e.target.value)}
              className="w-full rounded-xl bg-white/5 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-amber-500/50">
              <option value="GARSON" className="bg-[#1a1a2e]">Garson</option>
              <option value="KASA" className="bg-[#1a1a2e]">Kasa</option>
              <option value="ADMIN" className="bg-[#1a1a2e]">Admin</option>
            </select>
            <div className="flex gap-2">
              <button onClick={() => setModal({ acik: false })} className="flex-1 rounded-xl bg-white/5 py-2.5 text-sm text-gray-400">İptal</button>
              <button onClick={kaydet} className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black">Kaydet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
