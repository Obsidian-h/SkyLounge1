export interface Kalem {
  id: number;
  adet: number;
  birimFiyat: string;
  not: string | null;
  urunId: number;
  urun: { id: number; ad: string };
}

export interface Siparis {
  id: number;
  durum: string;
  kalemler: Kalem[];
  kullanici: { ad: string };
}

export interface Odeme {
  id: number;
  tip: string;
  tutar: string;
  detay: string | null;
  createdAt: string;
}

export interface MasaDetay {
  id: number;
  no: number;
  durum: string;
  siparislar: Siparis[];
  odemeler: Odeme[];
  iptalSiparislar?: Siparis[];
}

export interface GrupluKalem {
  urunId: number;
  ad: string;
  toplamAdet: number;
  birim: number;
  toplam: number;
  key: string;
  notlar: string[];
}
