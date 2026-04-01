"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import KategoriSidebar from "@/components/garson/KategoriSidebar";
import UrunGrid from "@/components/garson/UrunGrid";
import SiparisOzet from "@/components/garson/SiparisOzet";
import NotModal from "@/components/garson/NotModal";
import OdemeModal from "@/components/kasa/OdemeModal";
import MasaTransferModal from "@/components/kasa/MasaTransferModal";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import type { SepetItem, Masa } from "@/types";

interface Kategori { id: number; ad: string; _count: { urunler: number }; }
interface Urun { id: number; ad: string; fiyat: number; kategoriId: number; }

export default function KasaMasaPage() {
  const params = useParams();
  const router = useRouter();
  const masaId = Number(params.id);
  const backUrl = "/kasa";

  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [urunler, setUrunler] = useState<Urun[]>([]);
  const [seciliKategori, setSeciliKategori] = useState<number | null>(null);
  const [sepet, setSepet] = useState<SepetItem[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [gonderiyor, setGonderiyor] = useState(false);
  const [masaNo, setMasaNo] = useState<number>(0);
  const [mevcutSiparisler, setMevcutSiparisler] = useState<{id:number;durum:string;kalemler:{adet:number;birimFiyat:number;urun:{ad:string}}[]}[]>([]);
  const [mevcutOdemeler, setMevcutOdemeler] = useState<{id:number;tip:string;tutar:number}[]>([]);
  const [odemeModalAcik, setOdemeModalAcik] = useState(false);
  const [transferModalAcik, setTransferModalAcik] = useState(false);
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [notModal, setNotModal] = useState<{ acik: boolean; urunId: number | null }>({ acik: false, urunId: null });

  useEffect(() => {
    Promise.all([
      fetch("/api/kategoriler").then((r) => r.json()),
      fetch("/api/urunler").then((r) => r.json()),
      fetch(`/api/masalar/${masaId}`).then((r) => r.json()),
    ]).then(([katData, urunData, masaData]) => {
      setKategoriler(katData); setUrunler(urunData); setMasaNo(masaData.no);
      if (masaData.siparislar) setMevcutSiparisler(masaData.siparislar);
      if (masaData.odemeler) setMevcutOdemeler(masaData.odemeler);
      if (katData.length > 0) setSeciliKategori(katData[0].id);
      setYukleniyor(false);
    });
    fetch("/api/masalar").then(r => r.json()).then(setMasalar).catch(() => {});
  }, [masaId]);

  const filtrelenmisUrunler = seciliKategori ? urunler.filter((u) => u.kategoriId === seciliKategori) : urunler;

  const urunEkle = useCallback((urunId: number) => {
    setSepet((prev) => {
      const mevcut = prev.find((s) => s.urunId === urunId);
      if (mevcut) return prev.map((s) => s.urunId === urunId ? { ...s, adet: s.adet + 1 } : s);
      const urun = urunler.find((u) => u.id === urunId);
      if (!urun) return prev;
      return [...prev, { urunId: urun.id, ad: urun.ad, fiyat: Number(urun.fiyat), adet: 1 }];
    });
  }, [urunler]);

  const adetDegistir = useCallback((urunId: number, adet: number) => {
    if (adet <= 0) setSepet((prev) => prev.filter((s) => s.urunId !== urunId));
    else setSepet((prev) => prev.map((s) => (s.urunId === urunId ? { ...s, adet } : s)));
  }, []);

  const notKaydet = useCallback((not: string) => {
    if (notModal.urunId === null) return;
    setSepet((prev) => prev.map((s) => s.urunId === notModal.urunId ? { ...s, not: not || undefined } : s));
  }, [notModal.urunId]);

  const siparisGonder = async () => {
    if (sepet.length === 0) return;
    setGonderiyor(true);
    try {
      const res = await fetch("/api/siparisler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, kalemler: sepet.map((s) => ({ urunId: s.urunId, adet: s.adet, not: s.not })) }),
      });
      if (res.ok) { toast("Sipariş gönderildi!", "success"); setSepet([]); router.push(backUrl); }
      else { const data = await res.json(); toast(data.hata || "Sipariş gönderilemedi", "error"); }
    } catch { toast("Bağlantı hatası", "error"); }
    finally { setGonderiyor(false); }
  };

  if (yukleniyor) return <Spinner className="py-20" boyut="lg" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push(backUrl)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-lg font-semibold text-gray-900">Masa {masaNo}</h2>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex-1 space-y-3">
          <KategoriSidebar kategoriler={kategoriler} seciliId={seciliKategori} onSec={setSeciliKategori} />
          <UrunGrid urunler={filtrelenmisUrunler} sepet={sepet} onEkle={urunEkle} />
        </div>

        <div className="w-full sm:w-80 flex flex-col rounded-xl bg-white shadow-sm ring-1 ring-gray-100 overflow-hidden">
          <div className="flex items-center justify-between bg-gray-900 px-4 py-3">
            <h3 className="text-sm font-semibold text-white">Sipariş</h3>
            <span className="rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-white">Masa {masaNo}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {mevcutSiparisler.length > 0 && (
              <>
                <p className="text-[10px] font-semibold uppercase text-gray-400 mb-1">Mevcut</p>
                {mevcutSiparisler.flatMap(s => s.kalemler.map(k => (
                  <div key={`m-${s.id}-${k.urun.ad}`} className="flex items-center justify-between py-1.5 border-b border-gray-50 text-sm">
                    <div className="flex items-center gap-2"><span className="text-xs font-bold text-gray-400 w-6 text-center">{k.adet}x</span><span className="text-gray-600">{k.urun.ad}</span></div>
                    <span className="text-gray-400 text-xs">{(Number(k.birimFiyat || 0) * k.adet).toFixed(0)} ₺</span>
                  </div>
                )))}
                {sepet.length > 0 && <div className="border-t border-dashed border-gray-200 my-2" />}
              </>
            )}
            {sepet.length > 0 && (
              <>
                {mevcutSiparisler.length > 0 && <p className="text-[10px] font-semibold uppercase text-amber-500 mb-1">Yeni</p>}
                <SiparisOzet sepet={sepet} onAdetDegistir={adetDegistir} onNotEkle={(urunId) => setNotModal({ acik: true, urunId })} onGonder={siparisGonder} loading={gonderiyor} />
              </>
            )}
            {mevcutSiparisler.length === 0 && sepet.length === 0 && (
              <div className="flex items-center justify-center py-8 text-sm text-gray-400">Menüden ürün seçin</div>
            )}
          </div>
          {(mevcutSiparisler.length > 0 || sepet.length > 0) && (() => {
            const mevcutToplam = mevcutSiparisler.reduce((t, s) => t + s.kalemler.reduce((a, k) => a + (Number(k.birimFiyat || 0) * k.adet), 0), 0);
            const yeniToplam = sepet.reduce((t, s) => t + s.fiyat * s.adet, 0);
            const odenen = mevcutOdemeler.reduce((t, o) => t + Number(o.tutar), 0);
            const kalan = Math.max(0, mevcutToplam - odenen);
            const genelToplam = kalan + yeniToplam;
            return (
            <div className="border-t px-4 py-3 space-y-1">
              {mevcutSiparisler.length > 0 && <div className="flex justify-between text-xs text-gray-400"><span>Hesap</span><span>{mevcutToplam.toFixed(0)} ₺</span></div>}
              {odenen > 0 && <div className="flex justify-between text-xs text-emerald-600"><span>Ödenen</span><span>-{odenen.toFixed(0)} ₺</span></div>}
              {sepet.length > 0 && <div className="flex justify-between text-xs text-amber-600"><span>Yeni</span><span>+{yeniToplam.toFixed(0)} ₺</span></div>}
              <div className="flex justify-between text-base font-bold pt-1 border-t"><span>KALAN</span><span className="text-amber-600">{genelToplam.toFixed(0)} ₺</span></div>
              {mevcutSiparisler.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button onClick={() => setTransferModalAcik(true)} className="rounded-lg border border-gray-200 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50">Aktar</button>
                  <button onClick={() => setOdemeModalAcik(true)} className="rounded-lg bg-amber-500 py-2 text-xs font-bold text-white hover:bg-amber-600">Ödeme ₺{kalan.toFixed(0)}</button>
                </div>
              )}
            </div>);
          })()}
        </div>
      </div>

      <NotModal acik={notModal.acik} kapat={() => setNotModal({ acik: false, urunId: null })} mevcutNot={notModal.urunId ? sepet.find((s) => s.urunId === notModal.urunId)?.not : undefined} onKaydet={notKaydet} />
      <OdemeModal acik={odemeModalAcik} kapat={() => setOdemeModalAcik(false)} masaId={masaId} kalanTutar={Math.max(0, mevcutSiparisler.reduce((t, s) => t + s.kalemler.reduce((a, k) => a + Number(k.birimFiyat) * k.adet, 0), 0) - mevcutOdemeler.reduce((t, o) => t + Number(o.tutar), 0))} onOdemeYapildi={() => { router.push(backUrl); }} />
      <MasaTransferModal acik={transferModalAcik} kapat={() => setTransferModalAcik(false)} kaynakMasaId={masaId} kaynakMasaNo={masaNo} masalar={masalar.filter(m => m.id !== masaId)} onTransfer={() => { toast("Masa taşındı!", "success"); router.push(backUrl); }} />
    </div>
  );
}
