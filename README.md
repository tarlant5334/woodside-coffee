# Woodside Coffee Web Projesi — BİLP2135 Web II

Express + EJS + SQLite ile geliştirilmiş kafe web sitesi ve yönetim paneli.

## Çalıştırma
Gereksinim: Node.js 22.13 veya üstü (yerleşik `node:sqlite` kullanılır, ek derleme aracı gerekmez).
```bash
npm install
cp .env.example .env   # değerleri doldur (Windows: copy .env.example .env)
npm run dev            # http://localhost:3000
```

## Sayfalar
- `/` Ana sayfa (fotoğraf slider, öne çıkanlar), `/menu` (arama), `/etkinlikler` (kontenjanlı kayıt),
  `/rezervasyon`, `/hakkimizda`, `/iletisim`
- `/admin` Yönetim paneli: menü CRUD, etkinlik CRUD + kayıtlar, rezervasyon durumu, mesajlar

## Düzenlenecek yerler
- **Kafe bilgileri** (adres, telefon, saatler, hakkımızda metni): `config.js` veya `.env`
- **Ana sayfa fotoğrafları:** `public/img/hero/` klasörüne jpg/png/webp at, kendiliğinden slider'a girer
- **Logo:** `public/img/logo.png`

## Güvenlik
- Şifreler `.env` içinde, repoda yok. Yönetici şifresi bcrypt ile karşılaştırılır.
- Tüm SQL sorguları parametreli (SQL injection koruması), EJS çıktıyı otomatik escape eder (XSS).
- Tüm POST formlarında CSRF token kontrolü var.
- Girişte 15 dakikada 5 hatalı denemeden sonra geçici engel, girişte oturum yenilenir.
- Sunucu ve istemci tarafında doğrulama (`express-validator`).

## Canlıya alma (Render)
1. Repo'yu GitHub'a yükle.
2. Render → New → Web Service → repo'yu seç. Build: `npm install`, Start: `npm start`.
3. Environment: `NODE_ENV=production`, `SESSION_SECRET`, `ADMIN_USER`, `ADMIN_PASSWORD` (ve istersen `CAFE_*` değişkenleri).
4. **Veritabanı notu:** Ücretsiz planda disk kalıcı değil; yeniden başlatma veya deploy sonrası SQLite dosyası sıfırlanır
   (örnek menü ve etkinlikler otomatik yeniden yüklenir). Kalıcılık için Render Disk bağlayıp `DB_PATH=/var/data/cafe.db` ver.
