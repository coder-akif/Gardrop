# ADIM 2 — Yapay Zekâ Analiz Servisi (Gemini, ücretsiz)

**Süre:** ~15 dk · **Bu adımda `index.html` değişmedi.** Site eskisi gibi çalışır; fotoğraftan otomatik ekleme **Adım 3**'te siteye bağlanacak. Burada sadece "fotoğraf gönder → kıyafet bilgisi dön" servisini kuruyoruz.

> **Dürüst not:** Servisin kodunu yazdım ve bilgisayarımda sahte Gemini ile test ettim (6 test geçti: doğru çıktı, yabancı site engeli, kota dolunca ikinci modele geçiş, günlük limit, kıyafet olmayan fotoğraf). Ama **senin Supabase hesabına ben bağlanamam** ve gerçek Gemini'yi senin anahtarınla denemedim. Yayınlama + gerçek test aşağıdaki 2 komutla senin tarafında olacak.

---

## Ne yapıyor?

```
Fotoğraf (base64) ──► Edge Function "analyze-clothing" ──► Gemini
                         • sadece gardroppakif.netlify.app'ten istek kabul eder
                         • günlük 150 analiz sınırı
                         • Gemini'nin cevabını doğrular/düzeltir (geçersiz renk/kategori olmaz)
◄── { ok:true, item:{ name, category, subtype, color, color_hex, pattern, style, description, confidence } }
```
Anahtar **sadece Supabase kasasında** durur; kodda, `index.html`'de, git'te yoktur.

## Yeni dosyalar

| Dosya | Görev |
|---|---|
| `supabase/functions/analyze-clothing/index.ts` | Ana servis |
| `supabase/functions/_shared/gemini.ts` | Gemini bağlantısı (model yedekli: biri kota doluysa sıradakini dener) |
| `supabase/functions/_shared/clothing.ts` | Kategori/renk kuralları + çıktı doğrulama + AI talimatı |
| `supabase/functions/_shared/http.ts`, `usage.ts` | CORS/origin kontrolü, günlük limit |
| `supabase/config.toml` | Supabase CLI ayarı |
| `migrations/migration_02.sql` | Günlük limit tablosu/fonksiyonu |
| `scripts/kur.ps1` / `scripts/kur.sh` | Anahtarı kasaya koyar + servisi yayınlar (tek komut) |
| `scripts/test-analyze.mjs` | Gerçek fotoğrafla deneme |
| `supabase/tests/analyze_test.ts` | Otomatik testler |

---

## Kurulum

### 1) Yeni Gemini anahtarı (önerilir)
Önceki anahtarı sohbete yazmıştın. https://aistudio.google.com → **API keys** → eskisini sil → **Create API key**. Yenisini sadece bir not defterinde tut.

### 2) Dosyaları yerleştir
Zip'i proje klasörüne aç (üzerine yaz). Klasörde `supabase/`, `scripts/`, `migrations/` görünmeli.

### 3) Veritabanı: günlük limit
Supabase → **SQL Editor → New query** → `migrations/migration_02.sql` içeriğinin tamamını yapıştır → **RUN**. ("Success" yeterli.)

### 4) Supabase'e giriş (bir kez)
```bash
supabase login
```
(`supabase` komutu yoksa aşağıdaki betikler otomatik `npx supabase` kullanır; `npx` için Node.js gerekir.)

### 5) Tek komutla kur + yayınla
Proje klasöründe terminal aç.

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File scripts\kur.ps1
```
**Mac / Linux / Git Bash:**
```bash
bash scripts/kur.sh
```
Betik senden **Gemini anahtarını** ister (yazarken görünmez), kasaya yazar ve servisi yayınlar. Proje kimliği (`rejwihnijceusztpggng`) ve Netlify adresin betiklerin içinde hazır.

Sonunda `Deployed Functions ... analyze-clothing` benzeri bir çıktı ve "Bitti" görmelisin.

### 6) Gerçek test
Bir kıyafet fotoğrafı (jpg/png/webp) seç:
```bash
node scripts/test-analyze.mjs C:\yol\kazak.jpg
```
Beklenen çıktı şuna benzer:
```json
HTTP 200
{
  "ok": true,
  "item": {
    "name": "Gri Örgü Kazak",
    "category": "kislik",
    "subtype": "Kazak",
    "color": "gri",
    "color_hex": "#8a8a8a",
    "pattern": "duz",
    "style": "gunluk",
    "description": "kalın örgü, bol kesim",
    "confidence": 0.93
  },
  "model": "gemini-3.5-flash-lite"
}
```
Bunu 3-4 farklı kıyafetle dene (üst, alt, ayakkabı, ceket) ve **kategorilerin doğru çıkıp çıkmadığını** bana yaz; talimatı gerekirse buna göre ayarlarım.

---

## Ayarlar (gerekirse)

```bash
# Başka bir Gemini modeli denemek için (AI Studio'daki model kodu):
supabase secrets set GEMINI_MODEL=gemini-3.5-flash --project-ref rejwihnijceusztpggng
# Günlük sınırı değiştirmek için:
supabase secrets set DAILY_LIMIT_ANALYZE=300 --project-ref rejwihnijceusztpggng
```
Secret değiştirince yeniden yayınlamak gerekmez.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| `supabase: command not found` | Betikler `npx supabase` dener; o da yoksa Node.js kur veya https://supabase.com/docs/guides/cli |
| `Access token not provided` / login hatası | `supabase login` çalıştır |
| Deploy'da `Docker` hatası | Betik otomatik `--use-api` ile tekrar dener |
| Config/`config.toml` hatası | Klasörde `supabase init` çalıştır (sorulara Enter), sonra `config.toml`'e şunu ekle: `[functions.analyze-clothing]` + `verify_jwt = true`; betiği tekrar çalıştır |
| Test: `HTTP 404 NOT_FOUND` | Servis yüklenmemiş. Güncel `kur.ps1` ile tekrar dene; sonunda `OK  Servis yayinda` görmelisin. Olmazsa Plan B. |
| Test: `HTTP 401` | `index.html` içindeki anon anahtar eski/bozuk olabilir; bana yaz |
| Test: `HTTP 429 quota` | Gemini ücretsiz kotası dolu; birkaç dakika sonra dene veya `GEMINI_MODEL` değiştir |
| Test: `HTTP 500 anahtar ayarlı değil` | Betik secrets adımını tamamlamamış; `supabase secrets list --project-ref rejwihnijceusztpggng` ile `GEMINI_API_KEY` var mı bak, yoksa betiği tekrar çalıştır |
| Test: `HTTP 503` + `detail` içinde "no longer available" | Model adı eskimiş. Secrets'a `GEMINI_MODEL` = `gemini-3.5-flash-lite` ekle (sorun bu hesapta tam olarak buydu). `node scripts\test-gemini.mjs` hangi modellerin çalıştığını gösterir. |
| Test: `HTTP 503` | Gemini geçici yanıt vermedi; tekrar dene. Hata ayrıntısı: Supabase paneli → **Edge Functions → analyze-clothing → Logs** |
| Yanlış kategori/renk | Normal olabilir; örnekleri bana yaz, talimatı iyileştiririm |

## ⚠️ Supabase CLI v3 notu (güncelleme)

Supabase CLI 2 Kasım 2026'da **v3**'e geçti. Değişen şeyler: `--project-ref` yerine `--remote`, ve Supabase'de değişiklik yapan her komut artık **onay istiyor (varsayılan "Hayır")**; onay verilemezse `--yes` gerekiyor. İlk `kur.ps1` bunu bilmediği için servisi yüklemeden "Bitti" demişti (test: `HTTP 404 NOT_FOUND`). **Güncel betik** sürümü kendisi algılar, `--yes`/`--remote` ekler ve sonunda gerçekten yayında mı diye kontrol edip `OK` / `HATA` yazar.

## Plan B — CLI olmadan, Supabase panelinden (en garantisi)

Betik yine olmazsa servisi doğrudan panelden yükle. Terminal gerekmez:

1. supabase.com → projen → sol menü **Edge Functions**.
2. **Deploy a new function → Via Editor** (adı birebir: `analyze-clothing`).
3. Editördeki örnek kodu sil. `dashboard/analyze-clothing.single.ts` dosyasını Not Defteri ile aç, **hepsini** kopyalayıp editöre yapıştır → **Deploy**.
4. Edge Functions sayfasında **Secrets** bölümüne gir → iki gizli bilgi ekle:
   - `GEMINI_API_KEY` = Gemini anahtarın
   - `ALLOWED_ORIGIN` = `https://gardroppakif.netlify.app`
5. Fonksiyon ayarlarında **Verify JWT** açık kalsın.
6. Panel fonksiyonun **adresini** `rapid-api` olarak verir (listede URL sütununa bak: `.../functions/v1/rapid-api`). Bu normal; test betiği ve site bu adresi kullanır.
7. Test: `node scripts\test-analyze.mjs "foto.jpg"`

(Panel ekranları zamanla değişebilir; buton adları farklıysa ekran görüntüsü at.)

## Güvenlik özeti
- Gemini anahtarı yalnızca Supabase Secrets'ta.
- Başka sitelerden gelen tarayıcı istekleri engellenir (`ALLOWED_ORIGIN`).
- Günlük genel sınır ücretsiz kotanı korur.
- Şu an uygulamada giriş sistemi yok; sitenin adresini bilen kota sınırına kadar kullanabilir. Kalıcı çözüm Adım 8.

## ✅ Adım 2 bitti sayılır
`node scripts/test-analyze.mjs foto.jpg` komutu `HTTP 200` ve mantıklı bir `item` döndürüyor.

Sonraki: **Adım 3** — "＋ Ekle"de fotoğraf çekince bu servisi çağırıp formu otomatik doldurma (`index.html` güncellenecek, onay ekranlı).
