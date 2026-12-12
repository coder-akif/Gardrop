# 👗 Gardırop — Güncel Plan (v3)

> **Hedef:** Sadece **gardırop + kombin** üzerine kurulu bir uygulama. Ürünler **beyaz zeminde** (katalog görünümü), kombinler **ürün kolajı**, **haftalık plan**, çamaşır takibi **yok**. Fotoğraf çek → yapay zekâ tanısın → arka plan temizlensin → dolaba eklensin → kombin önerilsin.

**Son güncelleme:** Adım 3B tamamlandı. Sıradaki: Adım 4.

---

## 🤝 Çalışma düzenimiz (her adımda)

Her adımın sonunda sana şunları vereceğim:
1. **`ADIM_X.md`**: o adımda ne yapıldı, kurulum, test listesi, sorun giderme
2. **Bu plan dosyasının güncel hâli** (`GARDROP_PLAN.md`)
3. **Projenin tüm dosyaları tek zip'te** (`Gardrop_adimX.zip`)
4. Test sonuçlarım ve **göremediğim/test edemediğim şeylerin dürüst listesi**

Sen test edip sonucu yazarsın, sonra sonraki adıma geçeriz.

---

## 📍 Durum Tablosu

| Adım | İçerik | Durum |
|---|---|---|
| 1 | Veritabanı genişletme (renk tonu, desen, stil, açıklama, AI bilgisi) | ✅ |
| 2 | Yapay zekâ servisi (Supabase + Gemini, ücretsiz) | ✅ |
| 3 | Fotoğraftan otomatik ekleme (sen onaylarsın) | ✅ |
| 3B | Beyaz zeminli ürün fotoğrafı, durum sisteminin kaldırılması, kategori sekmeleri | ✅ (test bekliyor) |
| **4** | **Toplu ekleme + "Dolabı yeniden işle"** | ⏳ sıradaki |
| 5 | Aksesuar kategorisi + AI Stilist (cümleyle kombin) | ⏳ |
| 6 | Kombin kolajı + kombin kaydetme + Favoriler | ⏳ |
| 7 | Haftam: 4 haftalık plan | ⏳ |
| 8 | Yeni arayüz (sol menü, genel tasarım) | ⏳ |
| 9 | Test, hata yönetimi, maliyet | ⏳ |
| 10 | Giriş sistemi | ⏳ |

---

## ✅ Şu an sistemde olanlar

- **Altyapı:** Netlify (site) + Supabase (veritabanı, fotoğraf deposu, AI servisi) + Gemini ücretsiz katman.
- **Kategoriler:** Üst (tişört, gömlek…) · Kışlık (sweat, kazak, hırka, polar) · Alt · Dış giyim · Ayakkabı.
- **Ekleme:** Fotoğraf çek/seç → AI isim, kategori, tür, renk, desen, stil, açıklama doldurur → sen onaylarsın.
- **Arka plan:** Telefonda temizlenir, 1000×1000 beyaz kareye ortalanır; Temiz/Orijinal seçilir.
- **Kombin:** "Bugün Ne Giysem?": tüm kıyafetlerden renk uyumuna göre seçer (kışlık da üst olarak girer).
- **Düzenleme:** Alanları düzenle, "✨ AI ile doldur", "🧼 Arka planı temizle".
- **AI adresi:** Supabase fonksiyonu `rapid-api` (panelin verdiği ad; `index.html` içinde `AI_FUNCTION`).

---

## ⏳ Yapılacak Adımlar

### ADIM 4 — Toplu Ekleme + "Dolabı Yeniden İşle"
**Amaç:** Dolabının tamamı aynı katalog görünümünde olsun, tek tek uğraşma.

- [ ] **Toplu ekleme:** Birden çok fotoğraf seç (10-20), sırayla işlensin (AI + arka plan), **liste hâlinde onayla**. Her kıyafet için küçük kart: önizleme, isim, kategori, ✓/✗.
- [ ] **"Dolabı yeniden işle":** Eski kıyafetlerin fotoğraflarını AI'dan geçir + beyaz zemine çevir.
  - Hangilerini işleyeceğini seçersin (tümü / sadece henüz temizlenmemişler).
  - İlerleme çubuğu, **duraklat/durdur**, hata olanları atla ve sonda listele.
  - **İsim/kategoriyi ezmez**; sadece boş alanları doldurur (istersen "üzerine yaz" seçeneği).
  - Eski fotoğrafı depodan silme seçeneği (Supabase ücretsiz depolaması dolmasın).
- [ ] Ücretsiz AI limitine saygı: istekler yavaşlatılarak gider, kota dolarsa kalan işler bekler.
- [ ] **Veritabanı:** `migration_03.sql` → `photo_clean boolean` (hangi kıyafetin fotoğrafı zaten beyaz zeminli, bilinsin).

**Bitti sayılır:** 10 fotoğrafı tek seferde ekleyebiliyorsun; eski kıyafetlerin hepsi beyaz zeminli.

---

### ADIM 5 — Aksesuar + AI Stilist
- [ ] **Yeni kategori: Aksesuar** (çanta, gözlük, şapka, kemer, takı, atkı/bere/eldiven…). Ekran görüntüsündeki kombinlerde çanta ve gözlük var. `migration_04.sql` ile kategori listesi güncellenir; AI talimatı aksesuarları tanır.
- [ ] **AI Stilist:** Yazı kutusu → *"Bugün hava soğuk, arkadaşımla buluşacağım"* / *"Hava sıcak, arkadaşımın evine gidiyorum"* → AI dolabından kombin seçer ve kısa gerekçe yazar.
  - İkinci Supabase servisi `suggest-outfit` (aynı gizli anahtar, panelden yükleme).
  - Sadece **metin özeti** gönderilir (fotoğraf yok → ucuz/hızlı); AI'ın seçtiği kıyafet kimlikleri **sunucuda doğrulanır** (uydurma kıyafet olmaz).
  - "Başka öner" tekrar etmez. AI yanıt vermezse yerel renk-uyum motoru devreye girer.

---

### ADIM 6 — Kombin Kolajı, Kaydetme, Favoriler
- [ ] Kombin **ürün kolajı** olarak gösterilir: beyaz kartta ürünler yan yana (dış giyim, üst, alt, ayakkabı, çanta, gözlük) — ekran görüntüsündeki gibi.
- [ ] **Kombini kaydet**, adlandır, **favorile**.
- [ ] **Kombinler** ve **Favoriler** sayfaları.
- [ ] Veritabanı: `outfits` tablosu (kombin adı, kıyafet kimlikleri, favori, tarih).
- [ ] Kombinde bir parçayı "Değiştir" (aynı kategoriden başkası), "Çıkar".

---

### ADIM 7 — Haftam (4 haftalık plan)
- [ ] 4 haftalık takvim; her güne bir kombin.
- [ ] **"Haftayı benim için doldur"** / **"4 haftayı doldur"**: tekrar eden parçaları azaltarak otomatik doldurur.
- [ ] Günleri **sürükle-bırak** ile yer değiştir, "Yerini değiştir", "Değiştir", "Çıkar", "Bu haftayı boşalt", **"Geri al"**.
- [ ] Veritabanı: `outfit_plan` tablosu (tarih → kombin).

---

### ADIM 8 — Yeni Arayüz
- [ ] Sol menü (telefonda alt çubuk): **Bugün · Kombinler · Favoriler · Haftam · Dolabım**.
- [ ] Ekran görüntüsündeki sade, beyaz/kırmızı-bordo tonlarına yakın yeni tasarım (renk tercihini birlikte seçeriz).
- [ ] Mobil öncelikli, hızlı, düzgün boşluklar.

### ADIM 9 — Test, Hata Yönetimi, Maliyet
Bulanık/karanlık fotoğraf, çok kıyafetli fotoğraf, çevrimdışı, kota dolması, günlük limit, yavaş telefon, performans.

### ADIM 10 — Giriş Sistemi (önerilir)
Supabase Auth, her kullanıcıya kendi dolabı, sıkı güvenlik kuralları; AI servisinin sadece giriş yapmış kullanıcıya çalışması. (Şu an siteyi bilen biri dolabını görebilir/değiştirebilir.)

---

## ❓ Senin kararını bekleyenler

1. **Adım 4'e başlayalım mı?** (Önerim: evet.)
2. **Aksesuar kategorileri** hangileri olsun? (çanta, gözlük, şapka, kemer, takı, atkı-bere-eldiven… eklemek/çıkarmak istediğin var mı?)
3. **Adım 8 tasarım:** ekran görüntüsündeki gibi **açık tema (beyaz + bordo)** mu, şimdiki gibi koyu/açık seçilebilir mi?

---

## 🧰 Teknik notlar

- **Ücretsiz çalışıyor:** Netlify + Supabase ücretsiz plan + Gemini ücretsiz katman + telefonda arka plan temizleme. Ücretsiz AI'nın dakikalık/günlük limiti var; fazla yüklemede yavaşlatırız.
- **Gemini model adları sık değişir:** servis model adını ayardan okur (`GEMINI_MODEL` gizli bilgisi) ve kota/404'te sıradaki modele geçer.
- **Gemini ücretsiz katmanında** gönderdiğin içerik Google tarafından ürün geliştirmede kullanılabilir.
- **Öğrenci paketi** (Google AI Pro) uygulamanın API'sini kapsamıyor; kullanmıyoruz.
- **Arka plan kütüphanesi** AGPL-3.0 lisanslı (kişisel kullanımda sorun yok; ticarileştirirsen lisans gerekir).
- **Anahtarlar:** Gemini anahtarı sadece Supabase Secrets'ta. Sohbete yazdığın anahtarı yenilemeni öneririm.
