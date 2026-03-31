"use client";

import { useEffect, useState, useCallback } from "react";

type ToastType = "success" | "error" | "info";

interface Toast {
  id: number;
  mesaj: string;
  tip: ToastType;
}

let toastId = 0;
const listeners: Set<(toast: Toast) => void> = new Set();

export function toast(mesaj: string, tip: ToastType = "info") {
  const t: Toast = { id: ++toastId, mesaj, tip };
  listeners.forEach((fn) => fn(t));
}

const tipClasses: Record<ToastType, string> = {
  success: "bg-emerald-600",
  error: "bg-red-600",
  info: "bg-gray-800",
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const ekle = useCallback((t: Toast) => {
    setToasts((prev) => [...prev, t]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== t.id));
    }, 3000);
  }, []);

  useEffect(() => {
    listeners.add(ekle);
    return () => { listeners.delete(ekle); };
  }, [ekle]);

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-lg px-4 py-3 text-sm text-white shadow-lg ${tipClasses[t.tip]} animate-in slide-in-from-right`}
        >
          {t.mesaj}
        </div>
      ))}
    </div>
  );
}
