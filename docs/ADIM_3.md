# ADIM 3 — Fotoğraf Çek, Yapay Zekâ Doldursun

**Süre:** ~10 dk · **Değişen tek dosya: `index.html`** (veritabanı ve servis aynı kalıyor).

## Ne değişti?

**"＋" butonuna basınca açılan ekran artık fotoğraf-öncelikli:**

1. **📷 Fotoğraf çek** (telefonda kamerayı açar) veya **🖼️ Galeriden seç**.
2. Fotoğraf telefonda küçültülür (en uzun kenar 1280 px) ve yapay zekâya gider. Aynı küçük sürüm depoya yüklenir, yani siten de hızlanır, Supabase'in ücretsiz depolaması da daha uzun yeter.
3. "✨ Yapay zekâ kıyafeti inceliyor…" yazısı çıkar (3-6 sn).
4. Form kendiliğinden dolar: **isim, kategori, tür, renk, desen, stil, kısa açıklama.** AI'ın doldurduğu alanların solunda ince bir pirinç çizgi görünür.
5. **Sen kontrol edip düzeltirsin, "Kaydet"e basınca** kayıt olur. Basmadan hiçbir şey kaydedilmez.

**Güvenlik ağları**
- AI'ın emin olmadığı durumda (%60'ın altı) "emin değilim, kontrol et" uyarısı çıkar.
- AI cevap vermezse (kota dolu, internet yok…) hata kutusu + **Tekrar dene** düğmesi çıkar; formu elle doldurup kaydetmeye devam edebilirsin. Eski elle ekleme yöntemin bozulmadı.
- Sen elle yazdığın isme/alana AI dokunmaz.
- `migration_01.sql` çalıştırılmamışsa site çökmez; eski alanlarla kaydeder ve "migration çalıştır" uyarısı verir.

**Düzenleme ekranı (bonus):** Artık desen/stil/açıklama alanları var ve **"✨ Fotoğraftan AI ile doldur"** düğmesi mevcut kıyafetin fotoğrafını analiz edip alanları günceller. Eski kıyafetlerini tek tek buradan zenginleştirebilirsin (hepsini otomatik yapmak Adım 4).

**Ek düzeltme:** Kıyafet adları artık güvenli şekilde gösteriliyor (isme `<` gibi karakterler girilirse sayfa bozulmaz).

---

## Kurulum

1. Zip'teki **`index.html`** dosyasını proje klasöründeki eskisinin üstüne yaz. (Başka dosya değişmedi, ama zip'in tamamını açıp üstüne yazmak da sorun değil.)
2. Yayına al:
   - Netlify git'e bağlıysa: `git add -A`, `git commit -m "Adım 3"`, `git push`.
   - Elle yüklüyorsan: Netlify → siten → **Deploys** → klasörü sürükle bırak.
3. **Siteyi telefonunda ve bilgisayarında aç** (`https://gardroppakif.netlify.app`). Eski sürüm görünürse sayfayı sert yenile (`Ctrl+Shift+R`; telefonda sekmeyi kapatıp aç).

> ⚠️ Yapay zekâ servisi sadece `https://gardroppakif.netlify.app` adresinden gelen isteği kabul eder. Siteyi dosyadan (`file://`) açarsan AI çalışmaz; canlı adresten dene.

## Test listesi ✅

Telefonundan dene (en doğrusu):

- [ ] "＋" → **📷 Fotoğraf çek** kamerayı açıyor
- [ ] Fotoğraf çekince "✨ inceliyor…" çıkıyor, birkaç saniye sonra form doluyor
- [ ] Kategori, renk, isim doğru (3-4 farklı kıyafet dene: tişört, pantolon, ayakkabı, sweat/kazak)
- [ ] Bir alanı elle değiştirince sorun çıkmıyor
- [ ] Kaydet → kıyafet listede, fotoğrafıyla görünüyor
- [ ] Başka cihazda/sekmede kıyafet anında görünüyor
- [ ] Bir kıyafetin ⋮ → **Düzenle** → **✨ Fotoğraftan AI ile doldur** çalışıyor
- [ ] Uçak modunda dene: hata kutusu çıkıyor, elle kaydedebiliyorsun

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Servise ulaşılamadı" | İnternet var mı? Siteyi `https://gardroppakif.netlify.app` adresinden mi açtın? |
| "Bu adresten erişime izin verilmiyor" | Supabase → Secrets'ta `ALLOWED_ORIGIN` değeri `https://gardroppakif.netlify.app` olmalı (sonda `/` yok). Farklı adresten açtıysan o adresi de ekle (virgülle). |
| "ücretsiz kotası şu an dolu" | Birkaç dakika bekle, **Tekrar dene**. |
| Her seferinde 404 / "Requested function was not found" | Supabase'deki fonksiyonun adresi `rapid-api` değilse `index.html` içinde `AI_FUNCTION` değerini düzelt (`const AI_FUNCTION = 'rapid-api';`). |
| "Kaydedildi ama veritabanında yeni sütunlar yok" | `migrations/migration_01.sql` dosyasını SQL Editor'de çalıştır. |
| Kategori yanlış çıkıyor | Normal olabilir; hangi kıyafette ne çıktığını yaz, AI talimatını ayarlarım. |

## Bu adımda nasıl test ettim? (dürüst not)

Sayfayı sanal bir tarayıcıda açıp 8 senaryo çalıştırdım (`tests/ui_test.cjs`): fotoğraf seç → form dolsun → onay olmadan kayıt yok → kaydet; elle yazılan ismin korunması; kota hatası + elle devam; tekrar dene; düşük güven; eksik sütun yedeği; düzenlemede AI; HTML güvenliği. **Hepsi geçti.** Ama gerçek telefon kamerası ve ekran görünümünü (renkler, boşluklar) ben göremiyorum. Görünümde bir şey bozuk/çirkin duruyorsa **ekran görüntüsü at**, düzeltirim.

## Sonraki: Adım 4
Çoklu fotoğraf yükleme ve **"Dolabı yeniden analiz et"**: eski kıyafetlerinin hepsini tek seferde AI'dan geçirme.
