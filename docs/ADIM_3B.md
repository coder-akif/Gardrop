# ADIM 3B — Katalog Görünümü (beyaz zemin) + Sadece Gardırop & Kombin

**Süre:** ~10 dk · **Değişen tek dosya: `index.html`** (veritabanı, Supabase servisi, Netlify ayarı: hepsi aynı).

Gönderdiğin ekran görüntüsünden çıkardığım hedef: ürünler beyaz zeminde kesilmiş, kombinler ürün kolajı, çamaşır takibi yok, her şey gardırop + kombin etrafında. Bu adım ilk iki maddeyi yapıyor; kombin kolajı, haftalık plan ve yeni arayüz yol haritasında (aşağıda).

---

## 1) Ürün fotoğrafları beyaz zeminde

Fotoğraf seçince artık iki şey **aynı anda** olur:

| İş | Hangi fotoğrafla? | Nerede çalışır? |
|---|---|---|
| ✨ Yapay zekâ kıyafeti tanır (isim, kategori, renk…) | **Orijinal** fotoğraf (arka plan karışıklığı tanımayı bozmasın) | Gemini (ücretsiz katman) |
| 🧼 Arka plan silinir, ürün **1000×1000 beyaz kareye ortalanır** | Orijinal fotoğraf | **Senin telefonunda/tarayıcında**, ücretsiz, fotoğraf dışarı gönderilmez |

- Formda **"🧼 Arka planı temizle (beyaz zemin)"** kutusu var, **varsayılan açık** (tercihin hatırlanır).
- Bitince büyük önizleme çıkar ve **Temiz | Orijinal** anahtarı gelir. Beğenmezsen "Orijinal"e basarsın, orijinal kaydedilir.
- Temizleme bitene kadar **Kaydet** bekler (kıyafet kataloğunda yarım işlenmiş fotoğraf kalmasın diye). Bekleme istemezsen kutunun işaretini kaldır, vazgeçer.
- Hata olursa (internet, model yüklenmedi, telefon yetmedi) orijinalle devam eder, **Tekrar dene** çıkar.
- Küçük akıllılıklar: modelin bıraktığı silik lekeleri eler, **ayakkabı çifti gibi iki büyük parçayı korur**, ürünü kareye ortalayıp büyütür.
- **Düzenleme ekranında** da **"🧼 Arka planı temizle"** düğmesi var: eski kıyafetlerinin fotoğrafını tek tek katalog görünümüne çevirebilirsin (hepsini otomatik yapmak Adım 4).

**İlk kullanımda dikkat:** Model (~80 MB) ilk seferde indirilir. **Wi-Fi'de dene.** Sonra tarayıcı saklar, bir daha indirmez. İlk seferde 1-2 dakika sürebilir, sonrası birkaç saniye (telefona göre değişir).

## 2) Sitenin odağı: sadece Gardırop ve Kombin

- **Dolapta / Kirlide / Makinede** durumları, kart üzerindeki durum düğmeleri ve çamaşır mesajları **tamamen kalktı**.
- Üstteki sekmeler artık **kategori**: Tümü · Üst · Kışlık · Alt · Dış giyim · Ayakkabı (sayaçlarıyla).
- **Kombin** artık dolabındaki **tüm** kıyafetlerden seçer. **Kışlık** (sweat/kazak) da üst parça olarak kombine girer.
- Veritabanındaki eski `status` sütunu duruyor (zararsız); yeni kayıtlarda kullanılmıyor.

---

## Kurulum

1. `index.html` dosyasını proje klasöründeki eskisinin üstüne yaz.
2. `git add -A` → `git commit -m "Adım 3B"` → `git push` (ya da Netlify'a sürükle-bırak).
3. Siteyi **Wi-Fi'deyken** aç, sert yenile (`Ctrl+Shift+R`).

## Test listesi ✅

- [ ] Üstteki sekmeler Tümü/Üst/Kışlık/Alt/Dış giyim/Ayakkabı; "Kirlide/Makinede" yok; kartlarda durum düğmesi yok
- [ ] ＋ → fotoğraf seç → "🧼 Arka plan temizleniyor…" görünüyor (ilk seferde model indirme yüzdesi)
- [ ] Bitince önizleme **beyaz zeminde, ortalanmış** ürün gösteriyor
- [ ] **Orijinal** düğmesi orijinali gösteriyor, **Temiz** geri getiriyor
- [ ] Kaydedince kartta beyaz zeminli fotoğraf görünüyor
- [ ] 3-4 farklı kıyafet dene: düz zeminde, yatak üstünde, askıda, ayakkabı çifti
- [ ] Eski bir kıyafet → ⋮ → Düzenle → **🧼 Arka planı temizle** çalışıyor
- [ ] "Bugün Ne Giysem?" kombini, kışlık parçaları da kullanıyor

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Arka plan aracı yüklenemedi" | İnternet/engelleyici (reklam engelleyici, iş/okul ağı) CDN'i kesiyor olabilir. Farklı ağ/tarayıcı dene. |
| Çok yavaş / telefon ısınıyor / sayfa yenileniyor | `index.html` içinde `const BG_MODEL = 'isnet_fp16';` satırını `'isnet_quint8'` yap (yarı boy, daha hafif, biraz daha kusurlu). |
| Kesim kötü (kenar yeme, parça eksik) | **Orijinal**'e bas. Düz, ışığı iyi bir zeminde çekersen sonuç çok iyileşir. |
| Hiçbir şey temizlenmiyor | Eski tarayıcı olabilir (importmap: Chrome 89+, Safari 16.4+). |

## Bilmen gerekenler (dürüst notlar)

- **Test ettiğim şey:** Gerçek arka plan silme modelini bir örnek üzerinde çalıştırdım (karışık zeminde kazak → temiz kesim; sonuca bakıp ortalama/leke temizleme mantığını düzelttim). Arayüz akışını 13 senaryoyla (sahte modelle) test ettim, hepsi geçti. **Görmediğim şey:** kütüphanenin senin telefon tarayıcında CDN'den yüklenmesi ve gerçek hızı. Bunu senin ilk denemen gösterecek. Takılırsan ekran görüntüsü / hata mesajı at.
- **Lisans:** Kullandığım arka plan silme kütüphanesi (`@imgly/background-removal`) **AGPL-3.0**. Kişisel kullanım için sorun yok. Siteyi ticari bir ürüne çevirirsen lisans/alternatif konuşmamız gerekir.
- **Gizlilik:** Arka plan temizleme tamamen cihazında olur. Sadece AI tanıma için orijinal fotoğraf Gemini'ye gider (ücretsiz katmanda Google bunu ürün geliştirmede kullanabilir).

---

## Yol haritası (ekran görüntüsündeki uygulamaya göre güncellendi)

| Adım | İçerik |
|---|---|
| ✅ 1-3B | Veritabanı, AI servisi, fotoğraftan ekleme, beyaz zemin, sadece gardırop+kombin |
| **4** | **Toplu ekleme** (birden çok fotoğraf) + **"Dolabı yeniden işle"**: eski kıyafetlerin hepsini AI'dan geçir + beyaz zemine çevir |
| 5 | **Aksesuar** kategorisi (çanta, gözlük, şapka…) + **AI Stilist**: "Hava soğuk, arkadaşımla buluşacağım" → kombin |
| 6 | **Kombin kolajı** (ürünler beyaz zeminde yan yana, ekran görüntüsündeki gibi), kombini kaydet, **Favoriler** |
| 7 | **Haftam**: 4 haftalık plan, "Haftayı benim için doldur", sürükle-bırak yer değiştirme |
| 8 | Yeni arayüz: sol menü (Bugün · Kombinler · Favoriler · Haftam · Dolabım) ve genel tasarım |
| 9 | Test, hata yönetimi, maliyet |
| 10 | Giriş sistemi (önerilir) |
