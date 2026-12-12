# 👗 Dijital Gardırop — Yapay Zekâ Güncelleme Planı (v2)

> **Revizyon:** "Sıcak tutar / sıcaklık puanı" mantığı kaldırıldı. Kombin kararını kural motoru değil **yapay zekâ**, senin yazdığın cümleye göre verecek:
> *"Bugün hava soğuk, arkadaşımla buluşacağım"* → bir kombin. *"Bugün hava sıcak, arkadaşımın evine gideceğim"* → başka bir kombin.

## Hedef

1. **Fotoğrafı at → AI kategorize edip dolaba eklesin** (mevcut kıyafetlerle aynı yapıda; sen onaylayınca kaydedilir).
2. **Kombini cümleyle iste → AI dolabındaki temiz kıyafetlerden seçsin** ve nedenini kısaca söylesin.

## Kategoriler (netleşti)

| Kategori | İçine girenler |
|---|---|
| `ust_giyim` | İnce/orta üstler: tişört, gömlek, polo, bluz |
| `kislik` | **Kalın üstler:** sweatshirt, hoodie, kazak, hırka, polar |
| `alt_giyim` | Pantolon, jean, şort, etek |
| `ayakkabi` | Ayakkabı, sneaker, bot, terlik |
| `dis_giyim` | Ceket, mont, kaban, palto, yağmurluk |

Kombin = **bir üst** (`ust_giyim` *veya* `kislik`) + **bir alt** + ayakkabı (varsa) + gerekirse dış giyim. Hangisinin seçileceğine AI karar verir.

## Mimari

```
📱 Fotoğraf ──► küçült ──► Storage (image_url)
                  └──► [Edge Function: analyze-clothing] ──► Google Gemini (görsel, ÜCRETSİZ katman)
                         → kategori, tür, renk, desen, stil, kısa açıklama
                  └──► Onay formu (sen düzeltip onaylarsın) ──► clothes tablosu

"Bugün hava soğuk, arkadaşımla buluşacağım"
   └──► [Edge Function: suggest-outfit] ──► Google Gemini (metin, ÜCRETSİZ katman)
          girdi: cümlen + temiz kıyafetlerin metin özeti
          çıktı: seçilen kıyafet ID'leri + kısa gerekçe
   └──► Kombin ekranı (mevcut tasarım)
```
Gemini API anahtarı yalnızca Supabase Secrets'ta durur; tarayıcıya hiç gelmez.

## Veritabanına eklenen alanlar (Adım 1)

`color`, `color_hex`, `pattern`, `style`, `description` (kısa serbest açıklama: *"kalın örgü boğazlı kazak"*), `ai_meta`, `ai_status`.
`description` sayesinde AI, "bu kıyafet kalın mı ince mi" bilgisini puan/kural olmadan, düz metin olarak bilir ve cümlene göre kendisi yorumlar.

---

## Adımlar

> Her adımın sonunda sana **o adımın `.md` dosyası + projenin tüm güncel dosyaları** verilir. Çalışmadan sonrakine geçilmez.

### ADIM 1 — Hazırlık ve Veritabanı ✅ (v2, bu pakette)
Proje temizliği, `schema.sql` düzeltmesi, `migration_01.sql`.

### ADIM 2 — AI Analiz Servisi (`analyze-clothing`) ✅ (hazırlandı)
- Supabase Edge Function + gizli API anahtarı (Secrets), CORS sadece `https://gardroppakif.netlify.app`.
- Sağlayıcı: **Google Gemini ücretsiz katman**. Model adı ayardan değişir; kota dolarsa otomatik sıradaki modele geçer.
- Gemini'ye fotoğraf + talimat → zorunlu JSON: `name, category, subtype, color, color_hex, pattern, style, description, confidence`.
- Sunucuda doğrulama (geçersiz kategori/renk düzeltilir), boyut ve günlük çağrı limiti.

### ADIM 3 — Fotoğraftan Otomatik Ekleme ✅ (hazırlandı)
- "＋ Ekle" → kamera/galeri → fotoğraf küçültülür → "✨ Analiz ediliyor…".
- Form **otomatik dolar**; sen düzeltirsin; **"Onayla ve Kaydet"e basana kadar kaydedilmez**.
- Hata/internet yoksa mevcut elle ekleme formu aynen çalışır.

### ADIM 4 — Toplu Ekleme + Eski Dolabı Zenginleştirme
- Birden çok fotoğrafı tek seferde at, liste hâlinde onayla.
- "Dolabı yeniden analiz et": fotoğrafı olan eski kıyafetlerin yeni alanlarını (renk tonu, desen, stil, açıklama) doldurur. Mevcut isim/kategori/durumunu **ezmez** (önce sorar).

### ADIM 5 — AI Stilist (cümleyle kombin) ⭐ ana özellik
- Kombin ekranına bir yazı kutusu: *"Bugün nereye, hava nasıl?"* (+ hızlı örnek butonları).
- İkinci Edge Function `suggest-outfit`: sadece **`dolapta` durumundaki** kıyafetlerin metin özeti gönderilir (kirli/makinedeki kıyafetler asla önerilmez).
- AI seçtiği kıyafetlerin **ID'lerini** + 1-2 cümle gerekçe döner; sunucu ID'leri doğrular (dolapta olmayan/uydurma kıyafet kabul edilmez).
- "Başka öner" butonu: önceki öneriler hatırlanır, tekrar etmez.
- Cümle yazmadan basılan eski **"Rastgele kombin"** butonu yedek olarak kalır.

### ADIM 6 — Yerel Yedek Motoru Güncelleme
- AI'a ulaşılamazsa devreye giren mevcut renk-uyum motorunu yeni alanlara uyarlama: `kislik` artık üst parça olarak seçilebilir, iki desenli parça çakışması, `color_hex` ile daha iyi renk uyumu.

### ADIM 7 — Test, Hata Yönetimi, Maliyet
- Bulanık/karanlık fotoğraf, çok kıyafetli fotoğraf, kıyafet olmayan görsel, çevrimdışı, aynı fotoğrafı iki kez analiz etmeme, günlük limit.

### ADIM 8 — (Önerilir) Giriş Sistemi
- Supabase Auth + `user_id` + sıkı RLS; AI servisinin yalnızca senin hesabınla çalışması.

---

## Ücretsiz çalışma notları

- Gemini ücretsiz katmanının dakikalık/günlük limitleri vardır (AI Studio'da görünür). Günlük kullanım için yeter; toplu eklemede (Adım 4) istekler yavaş yavaş gönderilecek.
- Ek koruma: sunucuda günlük genel sınır (varsayılan 150 analiz/gün).
- Ücretsiz katmanda gönderilen içerik Google tarafından ürün geliştirmede kullanılabilir; şartları AI Studio'dan kontrol et. Fotoğraflarda yüz görünmesin.
- Supabase ve Netlify ücretsiz planları yeterli.


---

## GÜNCEL YOL HARİTASI (v3) — site artık sadece "Gardırop + Kombin"

Hedef uygulama: ürünler **beyaz zeminde**, kombinler **ürün kolajı**, **haftalık plan**, çamaşır takibi **yok**.

| Adım | İçerik | Durum |
|---|---|---|
| 1 | Veritabanı genişletme | ✅ |
| 2 | AI analiz servisi (Gemini, ücretsiz) | ✅ |
| 3 | Fotoğraftan otomatik ekleme (onaylı) | ✅ |
| 3B | Beyaz zeminli ürün fotoğrafı + durum sisteminin kaldırılması + kategori sekmeleri | ✅ (hazırlandı) |
| 4 | Toplu ekleme + "Dolabı yeniden işle" (eskileri AI + beyaz zemin) | ⏳ |
| 5 | Aksesuar kategorisi + AI Stilist (cümleyle kombin) | ⏳ |
| 6 | Kombin kolajı + kombin kaydet + Favoriler | ⏳ |
| 7 | Haftam: 4 haftalık plan, otomatik doldur, sürükle-bırak | ⏳ |
| 8 | Yeni arayüz (sol menü: Bugün, Kombinler, Favoriler, Haftam, Dolabım) | ⏳ |
| 9 | Test / hata yönetimi / maliyet | ⏳ |
| 10 | Giriş sistemi | ⏳ |

Not: "AI Stilist" artık dolaptaki **tüm** kıyafetlerden seçer (Dolapta/Kirli ayrımı yok).
