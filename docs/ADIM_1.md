# ADIM 1 (v2) — Hazırlık ve Veritabanı Genişletme

**Tahmini süre:** 10–15 dk · **Bu adımda siteyi değiştirmiyoruz:** `index.html` birebir aynı, site eskisi gibi çalışmalı. Sadece veritabanını yapay zekâ için hazırlıyoruz.

> **v2 farkı:** İstediğin gibi *bere/eldiven/içlik* tanımı **kaldırıldı**, `kislik` = kalın üstler (sweat, kazak vb.). *Sıcaklık puanı* ve *mevsim* sütunları **kaldırıldı**; yerine AI'a serbest metin olarak bilgi veren `description` sütunu geldi.

---

## 1. Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `migrations/migration_01.sql` | **Mevcut veritabanında çalıştıracağın dosya.** Kıyafet verini silmez, tekrar çalıştırılabilir |
| `schema.sql` | Sıfırdan kurulum şeması (güncel) |
| `migrations/rollback_01.sql` | Gerekirse geri alma |
| `index.html` | Değişmedi |
| `docs/` | Plan (v2) ve bu dosya |

### Eklenen sütunlar (`clothes`)

| Sütun | Anlamı | Örnek |
|---|---|---|
| `color` | Renk anahtarı (sitedeki 16 renk) | `lacivert` |
| `color_hex` | Gerçek renk tonu | `#1f2a44` |
| `pattern` | Desen | `duz`, `cizgili`, `kareli`, `desenli`, `baskili` |
| `style` | Stil | `gunluk`, `sik`, `spor`, `ofis` |
| `description` | Kısa serbest açıklama | `kalın örgü boğazlı kazak` |
| `ai_meta` | AI ham çıktısı + güven skoru | `{"confidence":0.91}` |
| `ai_status` | Analiz durumu | `none` (mevcutlar), `done`, `failed` |

Mevcut kıyafetlerin yeni sütunları boş kalır (`ai_status = none`); Adım 4'te doldurulacak.

### Kategori tanımı (senin düzeltmenle)

| Kategori | İçine girenler |
|---|---|
| `ust_giyim` | Tişört, gömlek, polo, bluz |
| `kislik` | Sweatshirt, hoodie, kazak, hırka, polar |
| `alt_giyim` | Pantolon, jean, şort, etek |
| `ayakkabi` | Ayakkabı, sneaker, bot, terlik |
| `dis_giyim` | Ceket, mont, kaban, palto, yağmurluk |

Hırka ve poları `kislik`'e koydum; farklı istiyorsan söyle, Adım 2'deki AI talimatında değiştiririm.

---

## 2. Kurulum

### A) Yedek (atlama)
1. Proje klasörünü kopyala; `git add -A && git commit -m "Adım 1 öncesi yedek"`.
2. Supabase → **Table Editor → clothes → ⋯ → Export to CSV**.

### B) Dosyaları yerleştir
Dosyaları proje klasörüne kopyala, sonra gereksiz kopyaları sil:
```bash
git rm "index (1).html" "index - Kopya.html"
```
(`index (1).html` birebir aynıydı, `index - Kopya.html` eski sürümdü.)

### C) Veritabanını güncelle
1. Supabase → **SQL Editor → New query**.
2. `migrations/migration_01.sql` dosyasının **tamamını** yapıştır → **RUN**.
3. En altta sütun listesi çıkar: `color`, `color_hex`, `pattern`, `style`, `description`, `ai_meta`, `ai_status` görünmeli.

> İlk paketteki migration'ı zaten çalıştırdıysan sorun yok; bu sürüm gereksiz `seasons` ve `warmth` sütunlarını temizler.
> Komut satırı alışkanlığın varsa dosyayı `supabase/migrations/` altına koyup `supabase db push` da kullanabilirsin; en garantisi panel.

### D) Yayına al
```bash
git add -A && git commit -m "Adım 1: veritabanı genişletme, temizlik" && git push
```

---

## 3. Test listesi ✅

- [ ] Rozet **"supabase bağlı"** diyor
- [ ] Mevcut kıyafetler fotoğraflarıyla listeleniyor
- [ ] Yeni kıyafet eklenebiliyor, düzenlenip silinebiliyor
- [ ] Durum değiştirme (Dolapta / Kirli / Makinede) çalışıyor
- [ ] Kombin butonu çalışıyor
- [ ] Table Editor'de yeni sütunlar görünüyor, yeni kıyafetin `ai_status` değeri `none`

## 4. Sorun giderme

| Belirti | Çözüm |
|---|---|
| `violates check constraint "clothes_color_check"` | Eski bir satırda listede olmayan renk var: `select id,name,color from clothes where color not in ('siyah','beyaz','gri','bej','krem','lacivert','mavi','kirmizi','yesil','sari','mor','pembe','turuncu','bordo','kahverengi','haki');` Düzelt, migration'ı tekrar çalıştır. |
| Her şeyi geri almak | `migrations/rollback_01.sql` + CSV yedeğin |

---

## 5. Adım 2 için hazırlık

1. **Anthropic API anahtarı:** Claude aboneliğinden ayrı faturalanır. console.anthropic.com → **Billing** (bakiye yükle, birkaç dolar yeter) → **API Keys → Create Key** → `sk-ant-...` anahtarını bir yere kaydet. ⚠️ Sohbete yapıştırma, koda yazma; Supabase Secrets'a koyacağız.
2. **Terminalde:** `supabase --version` ve `supabase projects list` çıktılarını bana yaz.
3. **Netlify site adresin** (AI servisi sadece bu adresten istek kabul edecek).
