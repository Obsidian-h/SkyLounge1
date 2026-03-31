"use client";

import { useState, useEffect, useCallback } from "react";
import type { Masa } from "@/types";

export function useMasalar() {
  const [masalar, setMasalar] = useState<Masa[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  const yukle = useCallback(async () => {
    try {
      const res = await fetch("/api/masalar");
      if (res.ok) {
        const data = await res.json();
        setMasalar(data);
      }
    } catch (e) {
      console.error("Masalar yüklenemedi:", e);
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    yukle();
  }, [yukle]);

  const masaGuncelle = useCallback(
    (masaId: number, durum: string) => {
      setMasalar((prev) =>
        prev.map((m) =>
          m.id === masaId ? { ...m, durum: durum as Masa["durum"] } : m
        )
      );
    },
    []
  );

  return { masalar, yukleniyor, yukle, masaGuncelle };
}
