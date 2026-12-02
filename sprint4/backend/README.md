# Kampüs Etkinlikleri - Backend API

Node.js, Express ve MongoDB (Mongoose) ile geliştirilmiş REST API servisi.

## Çalıştırma Komutları

Gereksinimlerin yüklenmesi:
```bash
npm install
```

Geliştirme sunucusunun başlatılması (otomatik yeniden başlatma ile):
```bash
npm run dev
```

Üretim sunucusunun başlatılması:
```bash
npm start
```

Örnek verilerin veritabanına yüklenmesi (önce mevcut kayıtları siler):
```bash
npm run seed
```

## Ortam Değişkenleri (.env)

Sunucu portu ve veritabanı adresi `.env` dosyasından okunur:
```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/kampus
JWT_SECRET=degistir-beni-uzun-rastgele-bir-deger
JWT_EXPIRES_IN=1h
```
`PORT` tanımlanmadığı takdirde varsayılan olarak `3000` portu kullanılır.
`MONGODB_URI` zorunludur; gerçek Atlas adresi yalnızca yereldeki `.env`
dosyasında tutulur ve repoya eklenmez. `.env.example` dosyası yer tutucu
değerler içeren şablonu barındırır.

`JWT_SECRET` zorunludur; tanımlı değilse sunucu açılmaz. Gerçek değeri
`.env` içinde tutun, repoya commit etmeyin. Yeni bir secret üretmek için:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`JWT_EXPIRES_IN` token ömrüdür (örn. `1h`).

`npm run seed` bir seed kullanıcısı (`seed@kampus.dev`) oluşturur ve tüm
örnek etkinlikleri ona atar. Parola rastgele üretilir; `SEED_PASSWORD`
ortam değişkeni ile belirlenebilir.

## Testler

```bash
npm test
```

Testler yalnızca yerel MongoDB'de çalışır
(`mongodb://127.0.0.1:27017/kampus_sprint10_test`); Atlas verisine dokunmaz.

## REST Sözleşmesi

| Method | Endpoint | Amaç | Başarılı | Hata | Durum |
|---|---|---|---|---|---|
| POST | /auth/register | Kayıt (parola hash'lenir) | 201 | 400, 409 | Çalışıyor |
| POST | /auth/login | Giriş, JWT döner | 200 | 401 | Çalışıyor |
| GET | /auth/me | Token sahibini döner | 200 | 401 | Çalışıyor |
| GET | /health | Servis durumu | 200 | - | Çalışıyor |
| GET | /events (?search= & ?category=) | Listeyi getir, ara ve filtrele | 200 | - | Çalışıyor |
| GET | /events/upcoming | Yaklaşan etkinlikler (tarihe göre sıralı) | 200 | - | Çalışıyor |
| GET | /events/:id | Tek etkinlik | 200 | 404 | Çalışıyor |
| POST | /events | Yeni etkinlik (token gerekir) | 201 | 400, 401 | Çalışıyor |
| PATCH | /events/:id | Güncelle (token + sahiplik) | 200 | 400, 401, 403, 404 | Çalışıyor |
| DELETE | /events/:id | Sil (token + sahiplik) | 204 | 401, 403, 404 | Çalışıyor |

Korumalı rotalar `Authorization: Bearer <token>` başlığı ister. Etkinliği
yalnızca sahibi (`owner`) güncelleyebilir veya silebilir. Okuma (`GET`)
rotaları token istemez.

`?search=` başlıkta büyük/küçük harf duyarsız arama yapar, `?category=`
tam eşleşme uygular; ikisi birlikte kullanılabilir.

### Tarih Biçimi

API'de tarihler her yerde **GG-AA-YYYY** biçimindedir (örn. `15-10-2026`).
Veritabanında gerçek `Date` olarak saklanır. `"2026-12-20"` gibi ISO
biçimleri kabul edilmez ve **400** döner.

### Status Kodları

- **200 OK**: Başarılı istek
- **201 Created**: Yeni kayıt oluşturuldu
- **204 No Content**: İçerik yok (silme başarılı)
- **400 Bad Request**: Eksik veya hatalı veri
- **401 Unauthorized**: Token yok, bozuk veya geçersiz
- **403 Forbidden**: Kaynak başkasına ait
- **404 Not Found**: Kaynak bulunamadı
- **409 Conflict**: E-posta zaten kayıtlı

### Hata Yanıt Formatı

Tüm hata yanıtları standart JSON formatında döner:
```json
{
  "error": {
    "message": "Event not found"
  }
}
```
