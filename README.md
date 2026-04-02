# Sky Lounge ☕

Kafe ve restoran yönetim sistemi — garson sipariş alma, kasa ödeme ve admin paneli.

## Özellikler

- **PIN tabanlı giriş** — Garson, Kasa, Admin rolleri
- **Garson paneli** — Masa seçimi + menüden sipariş alma
- **Kasa paneli** — Gelen siparişleri izleme, hesap/ödeme alma
- **Admin paneli** — Menü, masa, kullanıcı yönetimi ve raporlar
- **Realtime** — Socket.IO ile anlık sipariş/masa bildirimleri
- **Alman usulü hesap** — Kısmi ödeme (nakit/kart/ikram karışık)
- **Ürün bazlı ikram** — Tek ürün ikram edilebilir
- **Masa transferi** — Siparişleri başka masaya taşıma
- **Termal yazıcı** — `print-bridge` ile mutfak/kasa fişi
- **Detaylı raporlar** — Kategori, ödeme tipi, zaman aralığına göre

## Tech Stack

| Katman | Teknoloji |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS v4 |
| Backend | Next.js API Routes + Socket.IO |
| Veritabanı | PostgreSQL 16 + Prisma ORM |
| Auth | JWT (12h) + bcrypt PIN hash |
| Deploy | Docker Compose |

## Kurulum

```bash
# 1. Bağımlılıklar
npm install

# 2. Environment
cp .env.example .env
# .env dosyasını düzenle (DATABASE_URL, JWT_SECRET)

# 3. Veritabanı
docker compose up -d db       # PostgreSQL başlat
npx prisma migrate dev         # Migration'ları uygula
npm run db:seed                # Demo veri yükle (Admin:1234, Kasa:5678)

# 4. Çalıştır
npm run dev                    # http://localhost:3000
```

## Docker ile Production

```bash
# .env.production dosyası oluştur
cp .env.example .env.production
# JWT_SECRET ve POSTGRES_PASSWORD değiştir!

docker compose up -d
# → http://localhost:3001
```

## Proje Yapısı

```
app/
├── page.tsx              # PIN giriş ekranı
├── garson/               # Garson paneli (masa seçim + sipariş)
├── kasa/                 # Kasa paneli (grid + ödeme)
├── admin/                # Admin paneli (menü, masa, kullanıcı, rapor)
└── api/                  # 18 REST API endpoint
lib/
├── auth.ts               # JWT + PIN doğrulama
├── db.ts                 # Prisma client singleton
├── socket-server.ts      # Socket.IO event handlers
├── rate-limit.ts         # PIN brute-force koruması
└── utils.ts              # Ortak yardımcı fonksiyonlar
prisma/
├── schema.prisma         # 10 model, 4 enum
└── seed.ts               # Demo menü + kullanıcılar
print-bridge/             # Windows termal yazıcı köprüsü
```

## API Endpoints

| Method | Path | Açıklama |
|---|---|---|
| POST | `/api/auth/login` | PIN ile giriş |
| POST | `/api/auth/logout` | Çıkış |
| GET | `/api/auth/me` | Mevcut kullanıcı |
| GET/POST | `/api/masalar` | Masa listele/oluştur |
| GET/PATCH/DELETE | `/api/masalar/:id` | Masa detay/güncelle/sil |
| POST | `/api/masalar/:id/transfer` | Masa transferi |
| GET/POST | `/api/siparisler` | Sipariş listele/oluştur |
| PATCH | `/api/siparisler/:id` | Sipariş durumu güncelle |
| POST | `/api/odeme` | Ödeme al |
| GET | `/api/odeme/gecmis` | Ödeme geçmişi |
| GET/POST | `/api/kategoriler` | Kategori CRUD |
| GET/POST | `/api/urunler` | Ürün CRUD |
| GET/POST | `/api/kullanicilar` | Kullanıcı CRUD |
| GET | `/api/raporlar/gunluk` | Günlük rapor |
| GET | `/api/raporlar/detay` | Detaylı rapor |

## Deploy

```bash
./deploy.sh   # rsync + docker compose build + up
```

Veya GitHub `main` branch'e push → otomatik deploy (self-hosted runner).
