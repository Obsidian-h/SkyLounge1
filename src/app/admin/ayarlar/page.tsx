"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";
import KullaniciForm from "@/components/admin/KullaniciForm";

interface Kullanici { id: number; ad: string; rol: string; aktif: boolean; }
interface Masa { id: number; no: number; ad: string | null; alan: string; durum: string; }
interface StokKural { type: string; name: string; threshold: number; }
interface KatItem { id: number; ad: string; }
interface UrunItem { id: number; ad: string; }

const rolBadge: Record<string, "info" | "warning" | "danger"> = { GARSON: "info", KASA: "warning", ADMIN: "danger" };

export default function AyarlarPage() {
  const [ayarlar, setAyarlar] = useState<Record<string, string>>({});
  const [kullanicilar, setKullanicilar] = useState<Kullanici[]>([]);
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  // Sections
  const [profilAcik, setProfilAcik] = useState(false);
  const [kullaniciAcik, setKullaniciAcik] = useState(false);
  const [masaAcik, setMasaAcik] = useState(false);

  // Modals
  const [kullaniciModal, setKullaniciModal] = useState(false);
  const [duzenlenecekKullanici, setDuzenlenecekKullanici] = useState<Kullanici | undefined>();
  const [masaEkleModal, setMasaEkleModal] = useState(false);

  // Profile form
  const [kafeName, setKafeName] = useState("");
  const [logoLetter, setLogoLetter] = useState("K");
  const [logoColor, setLogoColor] = useState("#d4a373");
  const [logoBg, setLogoBg] = useState("#1b4332");

  // Stok kuralları
  const [stokKurallar, setStokKurallar] = useState<StokKural[]>([]);
  const [stokKuralModal, setStokKuralModal] = useState<"item" | "category" | null>(null);
  const [kuralSec, setKuralSec] = useState("");
  const [kuralEsik, setKuralEsik] = useState("5");
  const [katList, setKatList] = useState<KatItem[]>([]);
  const [urunList, setUrunList] = useState<UrunItem[]>([]);

  // Masa form
  const [yeniMasaNo, setYeniMasaNo] = useState("");
  const [yeniMasaAd, setYeniMasaAd] = useState("");
  const [yeniMasaAlan, setYeniMasaAlan] = useState("Genel");

  const yukle = useCallback(async () => {
    try {
      const [ayarRes, kulRes, masaRes, katRes, urunRes] = await Promise.all([
        fetch("/api/ayarlar"), fetch("/api/kullanicilar"), fetch("/api/masalar"),
        fetch("/api/kategoriler"), fetch("/api/urunler"),
      ]);
      const ayarData = await ayarRes.json();
      setAyarlar(ayarData);
      setKafeName(ayarData.kafeName || "");
      setLogoLetter(ayarData.logoLetter || "K");
      setLogoColor(ayarData.logoColor || "#d4a373");
      setLogoBg(ayarData.logoBg || "#1b4332");
      setKullanicilar(await kulRes.json());
      setMasalar(await masaRes.json());
      if (katRes.ok) setKatList(await katRes.json());
      if (urunRes.ok) setUrunList(await urunRes.json());
      try { setStokKurallar(JSON.parse(ayarData.stokKurallar || "[]")); } catch { setStokKurallar([]); }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Hata", "error");
    } finally { setYukleniyor(false); }
  }, []);

  useEffect(() => { yukle(); }, [yukle]);

  const profilKaydet = async () => {
    try {
      const res = await fetch("/api/ayarlar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kafeName, logoLetter, logoColor, logoBg }),
      });
      if (!res.ok) throw new Error();
      toast("Profil kaydedildi", "success");
      setProfilAcik(false);
    } catch { toast("Kaydedilemedi", "error"); }
  };

  const kullaniciSil = async (k: Kullanici) => {
    if (!confirm(`${k.ad} kalıcı olarak silinecek. Emin misiniz?`)) return;
    try {
      const res = await fetch(`/api/kullanicilar/${k.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.hata || "Silinemedi");
      toast("Silindi", "success");
      yukle();
    } catch (err) { toast(err instanceof Error ? err.message : "Hata", "error"); }
  };

  const masaSil = async (id: number) => {
    const masa = masalar.find(m => m.id === id);
    if (masa && masa.durum !== "BOS") { toast("Dolu masa silinemez", "error"); return; }
    if (!confirm("Masa silinecek?")) return;
    try {
      const res = await fetch(`/api/masalar/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast("Masa silindi", "success");
      yukle();
    } catch { toast("Silinemedi", "error"); }
  };

  const masaEkle = async () => {
    if (!yeniMasaNo) { toast("Masa no girin", "error"); return; }
    try {
      const res = await fetch("/api/masalar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ no: Number(yeniMasaNo), ad: yeniMasaAd || null, alan: yeniMasaAlan }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.hata || "Eklenemedi"); }
      toast("Masa eklendi", "success");
      setMasaEkleModal(false);
      setYeniMasaNo(""); setYeniMasaAd(""); setYeniMasaAlan("Genel");
      yukle();
    } catch (err) { toast(err instanceof Error ? err.message : "Hata", "error"); }
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><Spinner boyut="lg" /></div>;

  const colors = ["#d4a373","#e63946","#1565c0","#ff9800","#9c27b0","#00bcd4","#4caf50","#ffd700"];
  const bgColors = ["#1b4332","#2d6a4f","#0f0f0f","#1a1a2e","#16213e","#e63946","#1565c0","#ffffff"];

  return (
    <div className="max-w-2xl space-y-4">
      <h2 className="text-2xl font-bold text-gray-900">Ayarlar</h2>

      {/* Profil */}
      <div className="rounded-xl border bg-white">
        <button onClick={() => setProfilAcik(!profilAcik)} className="flex w-full items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg text-lg font-bold" style={{ background: logoBg, color: logoColor }}>{logoLetter}</div>
            <div className="text-left"><div className="font-semibold text-gray-900">{kafeName || "Kafe Adı"}</div><div className="text-xs text-gray-500">Profil ve logo ayarları</div></div>
          </div>
          <span className="text-gray-400">{profilAcik ? "▾" : "▸"}</span>
        </button>
        {profilAcik && (
          <div className="border-t p-4 space-y-3">
            <div><label className="text-xs font-medium text-gray-500">Kafe Adı</label><input value={kafeName} onChange={e => setKafeName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-medium text-gray-500">Logo Harfi</label><input value={logoLetter} onChange={e => setLogoLetter(e.target.value)} maxLength={2} className="mt-1 w-20 rounded-lg border px-3 py-2 text-sm text-center font-bold text-lg" /></div>
            <div>
              <label className="text-xs font-medium text-gray-500">Harf Rengi</label>
              <div className="mt-1 flex flex-wrap gap-2">{colors.map(c => <button key={c} onClick={() => setLogoColor(c)} className="h-8 w-8 rounded-full border-2" style={{ background: c, borderColor: c === logoColor ? "#000" : "transparent" }} />)}<input type="color" value={logoColor} onChange={e => setLogoColor(e.target.value)} className="h-8 w-8 cursor-pointer" /></div>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500">Arka Plan Rengi</label>
              <div className="mt-1 flex flex-wrap gap-2">{bgColors.map(c => <button key={c} onClick={() => setLogoBg(c)} className="h-8 w-8 rounded-full border-2" style={{ background: c, borderColor: c === logoBg ? "#000" : "transparent" }} />)}<input type="color" value={logoBg} onChange={e => setLogoBg(e.target.value)} className="h-8 w-8 cursor-pointer" /></div>
            </div>
            <div className="flex justify-center pt-2"><div className="flex h-16 w-16 items-center justify-center rounded-xl text-2xl font-black" style={{ background: logoBg, color: logoColor }}>{logoLetter}</div></div>
            <Button onClick={profilKaydet} className="w-full">Kaydet</Button>
          </div>
        )}
      </div>

      {/* Kullanıcılar */}
      <div className="rounded-xl border bg-white">
        <button onClick={() => setKullaniciAcik(!kullaniciAcik)} className="flex w-full items-center justify-between p-4">
          <div><div className="font-semibold text-gray-900">Kullanıcılar</div><div className="text-xs text-gray-500">{kullanicilar.length} kullanıcı</div></div>
          <span className="text-gray-400">{kullaniciAcik ? "▾" : "▸"}</span>
        </button>
        {kullaniciAcik && (
          <div className="border-t p-4 space-y-2">
            {kullanicilar.map(k => (
              <div key={k.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3">
                <div><span className="font-medium text-gray-900">{k.ad}</span> <Badge variant={rolBadge[k.rol] || "default"}>{k.rol}</Badge></div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => { setDuzenlenecekKullanici(k); setKullaniciModal(true); }}>Duzenle</Button>
                  <Button variant="danger" size="sm" onClick={() => kullaniciSil(k)}>Sil</Button>
                </div>
              </div>
            ))}
            <Button onClick={() => { setDuzenlenecekKullanici(undefined); setKullaniciModal(true); }} className="w-full mt-2" variant="ghost">+ Yeni Kullanıcı</Button>
          </div>
        )}
      </div>

      {/* Masalar */}
      <div className="rounded-xl border bg-white">
        <button onClick={() => setMasaAcik(!masaAcik)} className="flex w-full items-center justify-between p-4">
          <div><div className="font-semibold text-gray-900">Masaları Düzenle</div><div className="text-xs text-gray-500">{masalar.length} masa</div></div>
          <span className="text-gray-400">{masaAcik ? "▾" : "▸"}</span>
        </button>
        {masaAcik && (
          <div className="border-t p-4 space-y-2">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {masalar.map(m => (
                <div key={m.id} className="relative rounded-lg bg-gray-50 p-3 text-center text-sm">
                  <div className="font-semibold">{m.ad || `Masa ${m.no}`}</div>
                  <div className="text-xs text-gray-400">{m.alan}</div>
                  {m.durum === "BOS" && (
                    <button onClick={() => masaSil(m.id)} className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">×</button>
                  )}
                </div>
              ))}
            </div>
            <Button onClick={() => setMasaEkleModal(true)} className="w-full mt-2" variant="ghost">+ Masa Ekle</Button>
          </div>
        )}
      </div>

      {/* Görünüm & Sistem */}
      <div className="rounded-xl border bg-white p-4 space-y-1">
        <h3 className="font-semibold text-gray-900 mb-2">Görünüm & Sistem</h3>
        <div className="flex items-center justify-between py-2 border-b">
          <div><div className="text-sm font-medium text-gray-700">Karanlık Tema</div><div className="text-xs text-gray-400">Koyu renk arayüz</div></div>
          <button onClick={() => { const el = document.documentElement; el.classList.toggle("dark"); const isDark = el.classList.contains("dark"); localStorage.setItem("darkMode", isDark ? "true" : "false"); fetch("/api/ayarlar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ darkMode: isDark ? "true" : "false" }) }); window.location.reload(); }} className={`relative h-6 w-11 rounded-full transition-colors ${typeof window !== "undefined" && localStorage.getItem("darkMode") === "true" ? "bg-amber-500" : "bg-gray-300"}`}>
            <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${typeof window !== "undefined" && localStorage.getItem("darkMode") === "true" ? "translate-x-5" : ""}`} />
          </button>
        </div>
      </div>

      {/* Stok Takip Ayarları */}
      <div className="rounded-xl border bg-white p-4 space-y-3">
        <h3 className="font-semibold text-gray-900">Stok Uyarı Ayarları</h3>
        <div className="flex items-center justify-between py-2 border-b">
          <div><div className="text-sm font-medium text-gray-700">Genel Eşik</div><div className="text-xs text-gray-400">Tüm ürünler için varsayılan</div></div>
          <input type="number" defaultValue={ayarlar.stokEsik || "5"} min={0} className="w-16 rounded-lg border px-2 py-1.5 text-center text-sm font-bold" onBlur={e => fetch("/api/ayarlar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stokEsik: e.target.value }) })} />
        </div>
        <div className="text-xs font-semibold text-gray-500 pt-1">Özel Kurallar:</div>
        {stokKurallar.length > 0 ? stokKurallar.map((r, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm">
            <span className="font-medium">{r.type === "item" ? "Ürün" : "Kategori"}: {r.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-amber-600">{r.threshold} altı</span>
              <button onClick={() => { const yeni = stokKurallar.filter((_, j) => j !== i); setStokKurallar(yeni); fetch("/api/ayarlar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stokKurallar: JSON.stringify(yeni) }) }); }} className="rounded p-1 text-red-400 hover:bg-red-100">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
          </div>
        )) : <p className="text-xs text-gray-400">Henüz özel kural yok</p>}
        <div className="flex gap-2 pt-1">
          <button onClick={() => { setStokKuralModal("item"); setKuralSec(urunList[0]?.ad || ""); setKuralEsik("5"); }} className="flex-1 rounded-lg border-2 border-dashed border-amber-300 py-2 text-xs font-medium text-amber-500 hover:bg-amber-50">+ Ürün Kuralı</button>
          <button onClick={() => { setStokKuralModal("category"); setKuralSec(katList[0]?.ad || ""); setKuralEsik("10"); }} className="flex-1 rounded-lg border-2 border-dashed border-blue-300 py-2 text-xs font-medium text-blue-500 hover:bg-blue-50">+ Kategori Kuralı</button>
        </div>
      </div>

      {/* Kullanıcı Modal */}
      <Modal acik={kullaniciModal} kapat={() => { setKullaniciModal(false); setDuzenlenecekKullanici(undefined); }} baslik={duzenlenecekKullanici ? "Kullanıcı Düzenle" : "Yeni Kullanıcı"}>
        <KullaniciForm kullanici={duzenlenecekKullanici} onKaydet={() => { setKullaniciModal(false); setDuzenlenecekKullanici(undefined); yukle(); }} />
      </Modal>

      {/* Masa Ekle Modal */}
      <Modal acik={masaEkleModal} kapat={() => setMasaEkleModal(false)} baslik="Masa Ekle">
        <div className="space-y-3">
          <div><label className="text-xs font-medium text-gray-500">Masa No</label><input type="number" value={yeniMasaNo} onChange={e => setYeniMasaNo(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" placeholder="25" /></div>
          <div><label className="text-xs font-medium text-gray-500">Masa Adı (opsiyonel)</label><input value={yeniMasaAd} onChange={e => setYeniMasaAd(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" placeholder="VIP 1" /></div>
          <div><label className="text-xs font-medium text-gray-500">Alan</label>
            <select value={yeniMasaAlan} onChange={e => setYeniMasaAlan(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
              <option>Genel</option><option>İç Mekan</option><option>Bahçe</option><option>Teras</option><option>VIP</option>
            </select>
          </div>
          <Button onClick={masaEkle} className="w-full">Ekle</Button>
        </div>
      </Modal>

      {/* Stok Kural Modal */}
      <Modal acik={!!stokKuralModal} kapat={() => setStokKuralModal(null)} baslik={stokKuralModal === "item" ? "Ürün Kuralı Ekle" : "Kategori Kuralı Ekle"}>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-500">{stokKuralModal === "item" ? "Ürün" : "Kategori"}</label>
            <select value={kuralSec} onChange={e => setKuralSec(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm">
              {stokKuralModal === "item"
                ? urunList.map(u => <option key={u.id} value={u.ad}>{u.ad}</option>)
                : katList.map(k => <option key={k.id} value={k.ad}>{k.ad}</option>)
              }
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500">Eşik (altında uyarı)</label>
            <input type="number" value={kuralEsik} onChange={e => setKuralEsik(e.target.value)} min={0} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <Button onClick={() => {
            if (!kuralSec) return;
            const yeni = [...stokKurallar.filter(r => !(r.type === stokKuralModal && r.name === kuralSec)), { type: stokKuralModal!, name: kuralSec, threshold: Number(kuralEsik) || 5 }];
            setStokKurallar(yeni);
            fetch("/api/ayarlar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stokKurallar: JSON.stringify(yeni) }) });
            setStokKuralModal(null);
            toast("Kural eklendi", "success");
          }} className="w-full">Ekle</Button>
        </div>
      </Modal>
    </div>
  );
}
