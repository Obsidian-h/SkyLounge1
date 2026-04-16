"use client";

import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";

export default function QRPage() {
  const [menuUrl, setMenuUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [bildirim, setBildirim] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Otomatik olarak mevcut URL'den menu URL'sini olustur
    const base = window.location.origin;
    setMenuUrl(`${base}/menu`);
  }, []);

  useEffect(() => {
    if (!menuUrl) return;
    generateQR();
  }, [menuUrl]);

  const generateQR = async () => {
    if (!menuUrl) return;
    try {
      const dataUrl = await QRCode.toDataURL(menuUrl, {
        width: 800,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
        errorCorrectionLevel: "H",
      });
      setQrDataUrl(dataUrl);
    } catch {
      setBildirim("QR kod oluşturulamadı");
    }
  };

  const yazdir = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow || !qrDataUrl) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Sky Lounge - QR Menü</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: system-ui, sans-serif; }
            .card { text-align: center; padding: 40px; }
            .logo { font-size: 28px; font-weight: 900; letter-spacing: 2px; margin-bottom: 8px; }
            .subtitle { font-size: 14px; color: #666; margin-bottom: 24px; }
            img { width: 300px; height: 300px; }
            .footer { margin-top: 16px; font-size: 12px; color: #999; }
            @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="logo">SKY LOUNGE</div>
            <div class="subtitle">Dijital Menü</div>
            <img src="${qrDataUrl}" alt="QR Menu" />
            <div class="footer">Menüyü görüntülemek için QR kodu okutun</div>
          </div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const indir = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.download = "skylounge-qr-menu.png";
    link.href = qrDataUrl;
    link.click();
  };

  return (
    <div>
      {bildirim && <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#1a1a2e] border border-amber-500/30 px-5 py-3 text-sm font-medium text-amber-400 shadow-xl">{bildirim}</div>}

      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-xl font-black text-white">QR Menü</h2>
          <p className="text-xs text-gray-500">Masalara koyulacak QR kodu oluşturun</p>
        </div>
      </div>

      <div className="mx-auto max-w-md space-y-6">
        {/* URL Ayarı */}
        <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-5 space-y-3">
          <label className="text-xs font-medium text-gray-400">Menü URL&apos;si</label>
          <div className="flex gap-2">
            <input
              value={menuUrl}
              onChange={(e) => setMenuUrl(e.target.value)}
              placeholder="https://sunucu-ip:3001/menu"
              className="flex-1 rounded-xl bg-white/5 px-4 py-3 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-amber-500/50"
            />
            <button
              onClick={generateQR}
              className="rounded-xl bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-400 hover:bg-amber-500/25 transition-colors"
            >
              Oluştur
            </button>
          </div>
          <p className="text-[10px] text-gray-600">
            Sunucunuzun dışarıdan erişilebilir adresini girin. Masalardaki QR kodlar bu URL&apos;ye yönlendirecek.
          </p>
        </div>

        {/* QR Kod Önizleme */}
        {qrDataUrl && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/5 p-6 flex flex-col items-center space-y-5">
            <div className="rounded-2xl bg-white p-4">
              <img src={qrDataUrl} alt="QR Menü" className="h-64 w-64" />
            </div>
            <div className="text-center">
              <p className="text-sm font-bold text-white">SKY LOUNGE</p>
              <p className="text-xs text-gray-500 mt-0.5">Dijital Menü</p>
            </div>

            <div className="flex gap-3 w-full">
              <button
                onClick={indir}
                className="flex-1 rounded-xl bg-white/5 py-3 text-sm font-medium text-gray-300 hover:bg-white/10 transition-colors"
              >
                PNG İndir
              </button>
              <button
                onClick={yazdir}
                className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-black hover:bg-amber-400 transition-colors"
              >
                Yazdır
              </button>
            </div>
          </div>
        )}

        {/* Bilgi */}
        <div className="rounded-2xl bg-amber-500/5 border border-amber-500/10 p-4 space-y-2">
          <p className="text-xs font-bold text-amber-400">Nasıl Çalışır?</p>
          <ul className="text-xs text-gray-400 space-y-1 list-disc list-inside">
            <li>QR kodu yazdırıp masalara koyun</li>
            <li>Müşteriler telefonla okutunca menüyü görür</li>
            <li>Menüde ürün/fiyat/görsel değiştirdiğinizde QR aynı kalır, menü otomatik güncellenir</li>
          </ul>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
