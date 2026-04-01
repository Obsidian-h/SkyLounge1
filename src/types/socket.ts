import type { SiparisDetay, MasaDurum } from ".";

export interface ServerToClientEvents {
  "siparis:yeni": (siparis: SiparisDetay) => void;
  "siparis:guncelle": (data: { siparisId: number; durum: string }) => void;
  "masa:guncelle": (data: { masaId: number; durum: MasaDurum }) => void;
  "odeme:yapildi": (data: { masaId: number; tutar: number; tip: string }) => void;
  "mutfak:yazdir": (data: MutfakYazdirData) => void;
  "kasa:yazdir": (data: KasaYazdirData) => void;
}

export interface ClientToServerEvents {
  join: (room: string) => void;
  leave: (room: string) => void;
  "print-bridge:register": () => void;
  "fis:yazdir": (data: KasaYazdirData) => void;
}

export interface MutfakYazdirData {
  masaNo: number;
  garsonAd: string;
  kalemler: { ad: string; adet: number; not?: string }[];
  tarih: string;
}

export interface KasaYazdirData {
  masaNo: number;
  kalemler: { ad: string; adet: number; birimFiyat: number; toplam: number }[];
  araToplam: number;
  odemeTip: string;
  tarih: string;
}
