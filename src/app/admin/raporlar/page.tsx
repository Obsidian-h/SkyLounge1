"use client";

import { useEffect, useState, useCallback } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import { toast } from "@/components/ui/Toast";

interface Rapor {
  tarih: string;
  toplamSiparis: number;
  toplamTutar: number;
  odemeTipleri: { NAKIT: number; KART: number; IKRAM: number };
  ikramSayisi?: number;
  masaBazli: { masaNo: number; siparisAdedi: number; toplam: number }[];
}

interface Gider { id: number; aciklama: string; tutar: number; kategori: string; tarih: string; }
interface SiparisKalem { adet: number; birimFiyat: number; urun: { ad: string } }
interface Siparis { id: number; kullaniciId: number; durum: string; createdAt: string; kalemler: SiparisKalem[]; kullanici: { ad: string }; masa: { no: number }; }
interface OdemeGecmis { id: number; masaId: number; tip: string; tutar: number; detay: string | null; createdAt: string; masa: { no: number }; kullanici: { ad: string }; }

export default function RaporlarPage() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "custom">("daily");
  const [tarih, setTarih] = useState(new Date().toISOString().split("T")[0]);
  const [tarihBas, setTarihBas] = useState(tarih);
  const [tarihBit, setTarihBit] = useState(tarih);
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [giderler, setGiderler] = useState<Gider[]>([]);
  const [siparisler, setSiparisler] = useState<Siparis[]>([]);
  const [odemeler, setOdemeler] = useState<OdemeGecmis[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [giderModal, setGiderModal] = useState(false);
  const [gAciklama, setGAciklama] = useState("");
  const [gTutar, setGTutar] = useState("");
  const [gKategori, setGKategori] = useState("Malzeme");
  const [gTarih, setGTarih] = useState(tarih);

  const getRange = useCallback(() => {
    const today = new Date();
    if (period === "daily") return { bas: tarih, bit: tarih };
    if (period === "weekly") { const d = new Date(today); d.setDate(d.getDate() - 6); return { bas: d.toISOString().split("T")[0], bit: today.toISOString().split("T")[0] }; }
    if (period === "monthly") { const d = new Date(today); d.setDate(d.getDate() - 29); return { bas: d.toISOString().split("T")[0], bit: today.toISOString().split("T")[0] }; }
    return { bas: tarihBas, bit: tarihBit };
  }, [period, tarih, tarihBas, tarihBit]);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    try {
      const { bas, bit } = getRange();
      const [rRes, gRes, sRes, oRes] = await Promise.all([
        fetch(`/api/raporlar/gunluk?tarih=${bas}`),
        fetch(`/api/giderler?baslangic=${bas}&bitis=${bit}`),
        fetch(`/api/siparisler?baslangic=${bas}&bitis=${bit}`),
        fetch(`/api/odeme/gecmis?tarih=${bas}`),
      ]);
      if (rRes.ok) setRapor(await rRes.json());
      if (gRes.ok) setGiderler(await gRes.json());
      if (sRes.ok) { const data = await sRes.json(); if (Array.isArray(data)) setSiparisler(data); }
      if (oRes.ok) { const data = await oRes.json(); if (Array.isArray(data)) setOdemeler(data); }
    } catch (err) { toast(err instanceof Error ? err.message : "Hata", "error"); }
    finally { setYukleniyor(false); }
  }, [getRange]);

  useEffect(() => { yukle(); }, [yukle]);

  const giderEkle = async () => {
    if (!gAciklama || !gTutar) { toast("Doldurun", "error"); return; }
    try {
      const res = await fetch("/api/giderler", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aciklama: gAciklama, tutar: Number(gTutar), kategori: gKategori, tarih: gTarih }) });
      if (!res.ok) throw new Error();
      toast("Eklendi", "success"); setGiderModal(false); setGAciklama(""); setGTutar(""); yukle();
    } catch { toast("Eklenemedi", "error"); }
  };

  const giderSil = async (id: number) => {
    if (!confirm("Silinecek?")) return;
    try { await fetch(`/api/giderler/${id}`, { method: "DELETE" }); toast("Silindi", "success"); yukle(); } catch { toast("Silinemedi", "error"); }
  };

  const fmtDate = (d: string) => { const p = d.split("T")[0].split("-"); return `${p[2]}.${p[1]}.${p[0]}`; };

  const genPDF = (title: string) => {
    const r2 = rapor;
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${title}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;padding:30px;font-size:12px;color:#333}h1{font-size:20px;color:#1b4332;margin-bottom:4px}h2{font-size:14px;color:#1b4332;margin:16px 0 6px;border-bottom:2px solid #2d6a4f;padding-bottom:3px}.sub{color:#999;margin-bottom:16px}.cards{display:flex;gap:10px;margin-bottom:16px}.c{flex:1;padding:12px;border-radius:8px;text-align:center}.c .l{font-size:9px;color:#999;text-transform:uppercase}.c .v{font-size:18px;font-weight:800;margin-top:2px}table{width:100%;border-collapse:collapse;margin-bottom:8px}th{background:#2d6a4f;color:#fff;padding:5px 8px;text-align:left;font-size:10px}td{padding:4px 8px;border-bottom:1px solid #eee;font-size:10px}tr:nth-child(even){background:#f9f9f9}.ir{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #eee}.ft{margin-top:20px;text-align:center;color:#ccc;font-size:9px}@media print{body{padding:16px}}</style></head><body>
    <h1>${title}</h1><div class="sub">${fmtDate(getRange().bas)}${getRange().bas !== getRange().bit ? " → " + fmtDate(getRange().bit) : ""}</div>
    <div class="cards"><div class="c" style="background:#e8f5e9"><div class="l">Gelir</div><div class="v" style="color:#2d6a4f">${Number(r2?.toplamTutar || 0).toFixed(2)} TL</div></div><div class="c" style="background:#fce4ec"><div class="l">Gider</div><div class="v" style="color:#e63946">${toplamGider.toFixed(2)} TL</div></div><div class="c" style="background:#f3e5f5"><div class="l">Kar</div><div class="v" style="color:#7b1fa2">${netKar.toFixed(2)} TL</div></div></div>
    <div class="ir"><span>Nakit</span><strong>${Number(r2?.odemeTipleri?.NAKIT || 0).toFixed(2)} TL</strong></div>
    <div class="ir"><span>Kart</span><strong>${Number(r2?.odemeTipleri?.KART || 0).toFixed(2)} TL</strong></div>
    <div class="ir"><span>İkram</span><strong>${Number(r2?.odemeTipleri?.IKRAM || 0).toFixed(2)} TL (${r2?.ikramSayisi || 0} adet)</strong></div>
    <div class="ir"><span>Nargile</span><strong>${nargileTutar.toFixed(2)} TL (${nargileAdet} adet)</strong></div>
    ${giderler.length > 0 ? `<h2>Giderler</h2><table><tr><th>Kategori</th><th>Açıklama</th><th style="text-align:right">Tutar</th></tr>${giderler.map(g => `<tr><td>${g.kategori}</td><td>${g.aciklama}</td><td style="text-align:right;font-weight:bold;color:#e63946">-${Number(g.tutar).toFixed(2)} TL</td></tr>`).join("")}</table>` : ""}
    <div class="ft">Adisyon Sistemi</div></body></html>`;
    const w = window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank");
    if (w) w.onload = () => setTimeout(() => w.print(), 500);
  };

  if (yukleniyor) return <div className="flex items-center justify-center py-20"><Spinner boyut="lg" /></div>;

  const r = rapor;
  const toplamGider = giderler.reduce((a, g) => a + Number(g.tutar), 0);
  const netKar = (r ? Number(r.toplamTutar) : 0) - toplamGider;

  // Saatlik doluluk
  const saatlik: Record<number, number> = {};
  for (let h = 9; h <= 23; h++) saatlik[h] = 0;
  siparisler.forEach(s => { const h = new Date(s.createdAt).getHours(); if (saatlik[h] !== undefined) saatlik[h]++; });
  const maxSaat = Math.max(...Object.values(saatlik), 1);

  // Nargile takibi
  let nargileAdet = 0;
  let nargileTutar = 0;
  siparisler.forEach(s => {
    s.kalemler?.forEach(k => {
      if (k.urun?.ad?.toLowerCase().includes("nargile")) {
        nargileAdet += k.adet;
        nargileTutar += Number(k.birimFiyat) * k.adet;
      }
    });
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["daily", "weekly", "monthly", "custom"] as const).map(p => (
          <button key={p} onClick={() => { setPeriod(p); if (p === "daily") setTarih(new Date().toISOString().split("T")[0]); }} className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${period === p ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {{ daily: "Günlük", weekly: "Haftalık", monthly: "Aylık", custom: "Tarih Seç" }[p]}
          </button>
        ))}
        {period === "daily" && <input type="date" value={tarih} onChange={e => { setTarih(e.target.value); }} className="rounded-lg border px-3 py-1.5 text-sm" />}
        {period === "custom" && <><input type="date" value={tarihBas} onChange={e => setTarihBas(e.target.value)} className="rounded-lg border px-3 py-1.5 text-sm" /><span className="text-gray-400">→</span><input type="date" value={tarihBit} onChange={e => setTarihBit(e.target.value)} className="rounded-lg border px-3 py-1.5 text-sm" /></>}
        <div className="ml-auto flex gap-2">
          <button onClick={() => genPDF("Gün Sonu Raporu")} className="rounded-full bg-red-500 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-600">Gün Sonu</button>
          <button onClick={() => genPDF("Ay Sonu Raporu")} className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700">Ay Sonu</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-medium text-emerald-600">Gelir</p><p className="mt-1 text-xl font-bold text-emerald-700">{Number(r?.toplamTutar || 0).toFixed(0)} ₺</p><p className="text-xs text-emerald-500">{r?.toplamSiparis || 0} sipariş</p></div>
        <div className="rounded-xl bg-red-50 p-4"><p className="text-xs font-medium text-red-600">Gider</p><p className="mt-1 text-xl font-bold text-red-700">{toplamGider.toFixed(0)} ₺</p><p className="text-xs text-red-500">{giderler.length} kalem</p></div>
        <div className="rounded-xl bg-purple-50 p-4"><p className="text-xs font-medium text-purple-600">Net Kar</p><p className={`mt-1 text-xl font-bold ${netKar >= 0 ? "text-emerald-700" : "text-red-700"}`}>{netKar.toFixed(0)} ₺</p></div>
        <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-medium text-amber-600">Nakit</p><p className="mt-1 text-xl font-bold text-amber-700">{Number(r?.odemeTipleri?.NAKIT || 0).toFixed(0)} ₺</p></div>
        <div className="rounded-xl bg-blue-50 p-4"><p className="text-xs font-medium text-blue-600">Kart</p><p className="mt-1 text-xl font-bold text-blue-700">{Number(r?.odemeTipleri?.KART || 0).toFixed(0)} ₺</p></div>
        <div className="rounded-xl bg-rose-50 p-4"><p className="text-xs font-medium text-rose-600">İkram</p><p className="mt-1 text-xl font-bold text-rose-700">{Number(r?.odemeTipleri?.IKRAM || 0).toFixed(0)} ₺</p><p className="text-xs text-rose-500">{r?.ikramSayisi || 0} adet</p></div>
        <div className="rounded-xl bg-orange-50 p-4"><p className="text-xs font-medium text-orange-600">Nargile</p><p className="mt-1 text-xl font-bold text-orange-700">{nargileTutar.toFixed(0)} ₺</p><p className="text-xs text-orange-500">{nargileAdet} adet</p></div>
      </div>

      {/* Saatlik Doluluk */}
      <div className="rounded-xl border bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-gray-900">Saatlik Doluluk</h3>
        <div className="flex items-end gap-1" style={{ height: 140 }}>
          {Object.entries(saatlik).map(([h, v]) => (
            <div key={h} className="flex flex-1 flex-col items-center justify-end" style={{ height: "100%" }}>
              <span className="mb-1 text-[10px] font-semibold text-amber-600">{v > 0 ? v : ""}</span>
              <div className="w-full max-w-[32px] rounded-t bg-gradient-to-t from-amber-500 to-amber-300" style={{ height: `${(v / maxSaat) * 100}%`, minHeight: v > 0 ? 4 : 0 }} />
              <span className="mt-1 text-[9px] text-gray-400">{h}:00</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">

        <div className="rounded-xl border bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-900">Giderler</h3>
          {giderler.length > 0 ? giderler.map(g => (
            <div key={g.id} className="flex items-center justify-between border-b py-2 text-sm last:border-0">
              <div><span className="font-medium">{g.aciklama}</span><span className="ml-2 text-xs text-gray-400">{g.kategori}</span></div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-red-600">-{Number(g.tutar).toFixed(0)} ₺</span>
                <button onClick={() => giderSil(g.id)} className="rounded p-1 text-red-400 hover:bg-red-50"><svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button>
              </div>
            </div>
          )) : <p className="py-4 text-center text-sm text-gray-400">Gider yok</p>}
          <button onClick={() => { setGTarih(tarih); setGiderModal(true); }} className="mt-2 w-full rounded-lg border-2 border-dashed border-red-300 py-2 text-sm font-medium text-red-500 hover:bg-red-50">+ Gider Ekle</button>
        </div>

        {/* Son Satışlar */}
        <div className="rounded-xl border bg-white p-4 md:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-gray-900">Son Satışlar</h3>
          {odemeler.length > 0 ? odemeler.map(o => {
            const tipLabel: Record<string, string> = { NAKIT: "Nakit", KART: "Kart", IKRAM: "İkram" };
            const tipCls: Record<string, string> = { NAKIT: "text-emerald-600", KART: "text-blue-600", IKRAM: "text-rose-600" };
            const saat = new Date(o.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
            return (
              <div key={o.id} className="border-b py-2.5 text-sm last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-[10px] font-bold text-gray-500">{saat}</span>
                    <div>
                      <span className="font-medium">Masa {o.masa.no}</span>
                      <span className={`ml-2 text-xs font-semibold ${tipCls[o.tip] || "text-gray-500"}`}>{tipLabel[o.tip] || o.tip}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold">{Number(o.tutar).toFixed(0)} ₺</span>
                    <span className="ml-2 text-xs text-gray-400">{o.kullanici.ad}</span>
                  </div>
                </div>
                {o.detay && <p className="mt-1 ml-10 text-xs text-gray-400">{o.detay}</p>}
              </div>
            );
          }) : <p className="py-4 text-center text-sm text-gray-400">Satış yok</p>}
        </div>

        {r && r.masaBazli.length > 0 && (
          <div className="rounded-xl border bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">Masa Bazlı</h3>
            {r.masaBazli.map(m => (
              <div key={m.masaNo} className="flex items-center justify-between border-b py-2 text-sm last:border-0">
                <span className="font-medium">Masa {m.masaNo}</span>
                <div><span className="text-gray-500">{m.siparisAdedi} sipariş</span><span className="ml-2 font-semibold">{Number(m.toplam).toFixed(0)} ₺</span></div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal acik={giderModal} kapat={() => setGiderModal(false)} baslik="Gider Ekle">
        <div className="space-y-3">
          <div><label className="text-xs font-medium text-gray-500">Açıklama</label><input value={gAciklama} onChange={e => setGAciklama(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" placeholder="Kahve çekirdeği" /></div>
          <div><label className="text-xs font-medium text-gray-500">Tutar (₺)</label><input type="number" value={gTutar} onChange={e => setGTutar(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" /></div>
          <div><label className="text-xs font-medium text-gray-500">Kategori</label><select value={gKategori} onChange={e => setGKategori(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"><option>Malzeme</option><option>Fatura</option><option>Personel</option><option>Kira</option><option>Sarf</option><option>Diger</option></select></div>
          <div><label className="text-xs font-medium text-gray-500">Tarih</label><input type="date" value={gTarih} onChange={e => setGTarih(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" /></div>
          <Button onClick={giderEkle} className="w-full">Ekle</Button>
        </div>
      </Modal>
    </div>
  );
}
