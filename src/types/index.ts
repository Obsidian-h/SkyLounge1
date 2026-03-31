import type {
  Kullanici,
  Masa,
  Siparis,
  SiparisKalem,
  Urun,
  Kategori,
  Odeme,
  Rol,
  MasaDurum,
  SiparisDurum,
  OdemeTip,
} from "@prisma/client";

export type {
  Kullanici,
  Masa,
  Siparis,
  SiparisKalem,
  Urun,
  Kategori,
  Odeme,
  Rol,
  MasaDurum,
  SiparisDurum,
  OdemeTip,
};

export type KullaniciBilgi = Pick<Kullanici, "id" | "ad" | "rol">;

export type SiparisDetay = Siparis & {
  kalemler: (SiparisKalem & { urun: Urun })[];
  kullanici: Pick<Kullanici, "id" | "ad">;
  masa?: Pick<Masa, "id" | "no">;
};

export type MasaDetay = Masa & {
  siparislar: SiparisDetay[];
  odemeler: Odeme[];
};

export type UrunWithKategori = Urun & {
  kategori: Kategori;
};

export interface SepetItem {
  urunId: number;
  ad: string;
  fiyat: number;
  adet: number;
  not?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
