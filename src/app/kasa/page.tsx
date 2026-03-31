"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useMasalar } from "@/hooks/useMasalar";
import { useSocket } from "@/hooks/useSocket";
import MasaGrid from "@/components/garson/MasaGrid";
import GelenSiparisler from "@/components/kasa/GelenSiparisler";
import { toast } from "@/components/ui/Toast";
import type { SiparisDetay, SiparisDurum } from "@/types";

export default function KasaPage() {
  const { masalar, yukleniyor, yukle, masaGuncelle } = useMasalar();
  const socketRef = useSocket("room:kasa");
  const [siparisler, setSiparisler] = useState<SiparisDetay[]>([]);
  const [siparisYukleniyor, setSiparisYukleniyor] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Create beep audio on mount
  useEffect(() => {
    try {
      const audioCtx = new AudioContext();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.frequency.value = 800;
      oscillator.type = "sine";
      gainNode.gain.value = 0.3;

      // Create a short beep as an audio element via offline context
      const offlineCtx = new OfflineAudioContext(1, 44100 * 0.3, 44100);
      const osc = offlineCtx.createOscillator();
      const gain = offlineCtx.createGain();
      osc.connect(gain);
      gain.connect(offlineCtx.destination);
      osc.frequency.value = 800;
      osc.type = "sine";
      gain.gain.value = 0.3;
      gain.gain.setValueAtTime(0.3, 0);
      gain.gain.exponentialRampToValueAtTime(0.01, 0.3);
      osc.start(0);
      osc.stop(0.3);

      offlineCtx.startRendering().then((buffer) => {
        const wav = audioBufferToWav(buffer);
        const blob = new Blob([wav], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        audioRef.current = new Audio(url);
        audioRef.current.volume = 0.5;
      });
    } catch {
      // Audio not supported, silently ignore
    }
  }, []);

  // Fetch initial bekliyor orders
  useEffect(() => {
    const fetchSiparisler = async () => {
      try {
        const res = await fetch("/api/siparisler?durum=BEKLIYOR");
        if (res.ok) {
          const data = await res.json();
          setSiparisler(data);
        }
      } catch (e) {
        console.error("Siparisler yuklenemedi:", e);
      } finally {
        setSiparisYukleniyor(false);
      }
    };
    fetchSiparisler();
  }, []);

  // Socket event listeners
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const handleYeniSiparis = (siparis: SiparisDetay) => {
      setSiparisler((prev) => [siparis, ...prev]);
      // Play notification sound
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      toast("Yeni siparis geldi!", "info");
    };

    const handleSiparisGuncelle = (data: {
      siparisId: number;
      durum: string;
    }) => {
      const siparisId = data.siparisId;

      setSiparisler((prev) => {
        // If updated to TESLIM or IPTAL, remove from list
        if (data.durum === "TESLIM" || data.durum === "IPTAL") {
          return prev.filter((s) => s.id !== siparisId);
        }
        // Otherwise update durum
        return prev.map((s) =>
          s.id === siparisId
            ? { ...s, durum: data.durum as SiparisDurum }
            : s
        );
      });
    };

    const handleMasaGuncelle = (data: { masaId: number; durum: string }) => {
      masaGuncelle(data.masaId, data.durum);
    };

    socket.on("siparis:yeni", handleYeniSiparis);
    socket.on("siparis:guncelle", handleSiparisGuncelle);
    socket.on("masa:guncelle", handleMasaGuncelle);

    return () => {
      socket.off("siparis:yeni", handleYeniSiparis);
      socket.off("siparis:guncelle", handleSiparisGuncelle);
      socket.off("masa:guncelle", handleMasaGuncelle);
    };
  }, [socketRef, masaGuncelle]);

  // Refresh on focus
  useEffect(() => {
    const handler = () => yukle();
    window.addEventListener("focus", handler);
    return () => window.removeEventListener("focus", handler);
  }, [yukle]);

  // Handle siparis status change
  const durumDegistir = useCallback(
    async (siparisId: number, yeniDurum: SiparisDurum) => {
      try {
        const res = await fetch(`/api/siparisler/${siparisId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ durum: yeniDurum }),
        });

        if (res.ok) {
          setSiparisler((prev) => {
            if (yeniDurum === "TESLIM" || yeniDurum === "IPTAL") {
              return prev.filter((s) => s.id !== siparisId);
            }
            return prev.map((s) =>
              s.id === siparisId ? { ...s, durum: yeniDurum } : s
            );
          });
        } else {
          const data = await res.json();
          toast(data.hata || "Durum guncellenemedi", "error");
        }
      } catch {
        toast("Baglanti hatasi", "error");
      }
    },
    []
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Left: Masa Grid */}
      <div className="flex-1">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Masalar</h2>
        <MasaGrid
          masalar={masalar}
          yukleniyor={yukleniyor}
          hedefPrefix="/kasa"
        />
      </div>

      {/* Right: Gelen Siparisler */}
      <div className="w-full lg:w-96">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Gelen Siparisler
          </h2>
          {siparisler.length > 0 && (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
              {siparisler.length}
            </span>
          )}
        </div>
        {siparisYukleniyor ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
          </div>
        ) : (
          <GelenSiparisler
            siparisler={siparisler}
            onDurumDegistir={durumDegistir}
          />
        )}
      </div>
    </div>
  );
}

// Helper to convert AudioBuffer to WAV format
function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const headerLength = 44;
  const totalLength = headerLength + dataLength;

  const arrayBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(arrayBuffer);

  // WAV header
  writeString(view, 0, "RIFF");
  view.setUint32(4, totalLength - 8, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataLength, true);

  // Write samples
  const channelData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channelData[i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      );
      offset += bytesPerSample;
    }
  }

  return arrayBuffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
