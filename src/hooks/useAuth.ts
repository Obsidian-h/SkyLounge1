"use client";

import { useState, useEffect, useCallback } from "react";
import type { KullaniciBilgi } from "@/types";

export function useAuth() {
  const [kullanici, setKullanici] = useState<KullaniciBilgi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  const kontrol = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setKullanici(data.kullanici);
      } else {
        setKullanici(null);
      }
    } catch {
      setKullanici(null);
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    kontrol();
  }, [kontrol]);

  const cikisYap = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setKullanici(null);
  }, []);

  return { kullanici, yukleniyor, kontrol, cikisYap };
}
