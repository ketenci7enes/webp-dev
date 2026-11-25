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
```
`PORT` tanımlanmadığı takdirde varsayılan olarak `3000` portu kullanılır.
`MONGODB_URI` zorunludur; gerçek Atlas adresi yalnızca yereldeki `.env`
dosyasında tutulur ve repoya eklenmez. `.env.example` dosyası yer tutucu
değerler içeren şablonu barındırır.

## REST Sözleşmesi

| Method | Endpoint | Amaç | Başarılı | Hata | Durum |
|---|---|---|---|---|---|
| GET | /health | Servis durumu | 200 | - | Çalışıyor |
| GET | /events (?search= & ?category=) | Listeyi getir, ara ve filtrele | 200 | - | Çalışıyor |
| GET | /events/upcoming | Yaklaşan etkinlikler (tarihe göre sıralı) | 200 | - | Çalışıyor |
| GET | /events/:id | Tek etkinlik | 200 | 404 | Çalışıyor |
| POST | /events | Yeni etkinlik | 201 | 400 | Çalışıyor |
| PATCH | /events/:id | Güncelle (güncel kayıt döner) | 200 | 400, 404 | Çalışıyor |
| DELETE | /events/:id | Sil (gövde yok) | 204 | 404 | Çalışıyor |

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
- **404 Not Found**: Kaynak bulunamadı

### Hata Yanıt Formatı

Tüm hata yanıtları standart JSON formatında döner:
```json
{
  "error": {
    "message": "Event not found"
  }
}
```
