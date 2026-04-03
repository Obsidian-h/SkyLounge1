"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

interface Masa { id: number; no: number; durum: "BOS" | "DOLU"; }
interface Siparis { id: number; masaId: number; durum: string; createdAt: string; masa: { no: number }; kalemler: { adet: number; not: string | null; urun: { ad: string } }[]; kullanici: { ad: string }; }

export default function KasaPage() {
  const router = useRouter();
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [bekleyenler, setBekleyenler] = useState<Siparis[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Bildirim sesi
  useEffect(() => {
    try {
      const ctx = new OfflineAudioContext(1, 44100 * 0.3, 44100);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 800; osc.type = "sine";
      gain.gain.setValueAtTime(0.3, 0);
      gain.gain.exponentialRampToValueAtTime(0.01, 0.3);
      osc.start(0); osc.stop(0.3);
      ctx.startRendering().then((buf) => {
        // WAV encode
        const sr = buf.sampleRate; const ch = buf.getChannelData(0);
        const len = 44 + ch.length * 2; const ab = new ArrayBuffer(len); const v = new DataView(ab);
        const ws = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        ws(0,"RIFF"); v.setUint32(4,len-8,true); ws(8,"WAVE"); ws(12,"fmt ");
        v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
        v.setUint32(24,sr,true); v.setUint32(28,sr*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true);
        ws(36,"data"); v.setUint32(40,ch.length*2,true);
        let o = 44; for (let i = 0; i < ch.length; i++) { const s = Math.max(-1, Math.min(1, ch[i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
        audioRef.current = new Audio(URL.createObjectURL(new Blob([ab], { type: "audio/wav" })));
      });
    } catch { /* ses desteklenmiyor */ }
  }, []);

  const yukle = useCallback(async () => {
    try {
      const [mRes, sRes] = await Promise.all([
        fetch("/api/masalar"),
        fetch("/api/siparisler?durum=BEKLIYOR"),
      ]);
      if (mRes.ok) setMasalar(await mRes.json());
      if (sRes.ok) setBekleyenler(await sRes.json());
    } catch (e) { console.error(e); }
    finally { setYukleniyor(false); }
  }, []);

  useEffect(() => { yukle(); }, [yukle]);

  // Focus'ta yenile
  useEffect(() => {
    const h = () => yukle();
    window.addEventListener("focus", h);
    return () => window.removeEventListener("focus", h);
  }, [yukle]);

  // Socket
  useEffect(() => {
    let socket: ReturnType<typeof import("socket.io-client").io> | null = null;
    import("socket.io-client").then(({ io }) => {
      socket = io(window.location.origin, { path: "/api/socketio", transports: ["websocket", "polling"] });
      socket.emit("join", "room:kasa");

      socket.on("masa:guncelle", (data: { masaId: number; durum: string }) => {
        setMasalar((prev) => prev.map((m) => m.id === data.masaId ? { ...m, durum: data.durum as Masa["durum"] } : m));
      });

      socket.on("siparis:yeni", (siparis: Siparis) => {
        setBekleyenler((prev) => [siparis, ...prev]);
        if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play().catch(() => {}); }
      });

      socket.on("siparis:guncelle", (data: { siparisId: number; durum: string }) => {
        if (["HAZIR", "TESLIM", "IPTAL"].includes(data.durum)) {
          setBekleyenler((prev) => prev.filter((s) => s.id !== data.siparisId));
        }
      });
    });
    return () => { socket?.disconnect(); };
  }, []);

  // Sipariş hazır işaretle
  const hazirIsaretle = async (siparisId: number) => {
    await fetch(`/api/siparisler/${siparisId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ durum: "HAZIR" }),
    });
    setBekleyenler((prev) => prev.filter((s) => s.id !== siparisId));
  };

  const iptalEt = async (siparisId: number) => {
    await fetch(`/api/siparisler/${siparisId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ durum: "IPTAL" }),
    });
    setBekleyenler((prev) => prev.filter((s) => s.id !== siparisId));
    yukle();
  };

  if (yukleniyor) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  const doluSayisi = masalar.filter((m) => m.durum === "DOLU").length;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Sol: Masalar */}
      <div className="flex-1">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Masalar</h2>
            <p className="text-xs text-gray-500">{doluSayisi} dolu · {masalar.length - doluSayisi} boş</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-6">
          {masalar.map((masa) => {
            const dolu = masa.durum === "DOLU";
            return (
              <button
                key={masa.id}
                onClick={() => router.push(`/kasa/masa/${masa.id}`)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 transition-all cursor-pointer active:scale-95 ${
                  dolu
                    ? "border-amber-500/50 bg-amber-500/10 shadow-lg shadow-amber-500/5"
                    : "border-white/5 bg-white/[0.02] opacity-60 hover:opacity-80"
                }`}
              >
                <span className={`text-2xl font-black ${dolu ? "text-amber-400" : "text-gray-600"}`}>{masa.no}</span>
                <div className={`mt-1 h-1.5 w-6 rounded-full ${dolu ? "bg-amber-400" : "bg-gray-700"}`} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Sağ: Gelen Siparişler */}
      <div className="w-full lg:w-96">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Gelen Siparişler</h2>
          {bekleyenler.length > 0 && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-black">
              {bekleyenler.length}
            </span>
          )}
        </div>

        {bekleyenler.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-600">
            <svg className="h-12 w-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="text-sm">Bekleyen sipariş yok</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bekleyenler.map((s) => (
              <div key={s.id} className="rounded-2xl bg-white/[0.04] border border-white/5 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-black text-amber-400">M{s.masa?.no || s.masaId}</span>
                    <span className="text-xs text-gray-500">{s.kullanici?.ad}</span>
                  </div>
                  <span className="text-[10px] text-gray-600">
                    {(() => { const dk = Math.floor((Date.now() - new Date(s.createdAt).getTime()) / 60000); return dk < 1 ? "şimdi" : `${dk} dk`; })()}
                  </span>
                </div>

                <div className="space-y-0.5 mb-3">
                  {s.kalemler?.map((k, i) => (
                    <div key={i}>
                      <p className="text-sm text-gray-300">{k.adet}x {k.urun.ad}</p>
                      {k.not && <p className="text-xs text-amber-400/80 ml-4">📝 {k.not}</p>}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => hazirIsaretle(s.id)}
                    className="flex-1 rounded-xl bg-amber-500/15 py-2.5 text-sm font-bold text-amber-400 hover:bg-amber-500/25 transition-colors"
                  >
                    Hazır ✓
                  </button>
                  <button
                    onClick={() => iptalEt(s.id)}
                    className="rounded-xl bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/20 transition-colors"
                  >
                    İptal
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
