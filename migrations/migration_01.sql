-- ============================================================
--  MIGRATION 01 (v2) — Yapay zekâ için yeni sütunlar
--  Mevcut (zaten çalışan) veritabanına güvenle uygulanır.
--  Tekrar tekrar çalıştırılabilir (idempotent): kıyafet verilerini silmez.
--  Supabase paneli > SQL Editor'e yapıştırıp RUN'a bas.
--
--  NOT: İlk sürümü (seasons / warmth sütunlu) çalıştırdıysan sorun yok;
--  bu sürüm o iki fazlalık sütunu da temizler.
-- ============================================================

-- 0) Artık kullanmayacağımız sütunları temizle (ilk sürümü çalıştırdıysan)
alter table public.clothes drop column if exists seasons;
alter table public.clothes drop column if exists warmth;

-- 1) Yeni sütunlar (zaten varsa atlanır)
alter table public.clothes
  add column if not exists color        text,                         -- renk anahtarı: siyah, lacivert, bej ...
  add column if not exists color_hex    text,                         -- gerçek ton: #1f2a44
  add column if not exists pattern      text,                         -- duz | cizgili | kareli | desenli | baskili
  add column if not exists style        text,                         -- gunluk | sik | spor | ofis
  add column if not exists description  text,                         -- kısa serbest açıklama: "kalın örgü boğazlı kazak"
  add column if not exists ai_meta      jsonb,                        -- yapay zekânın ham çıktısı + güven skoru
  add column if not exists ai_status    text not null default 'none'; -- none | pending | done | failed

-- 2) Doğrulama kuralları (boş/null değerlere izin verilir)
alter table public.clothes drop constraint if exists clothes_color_check;
alter table public.clothes add constraint clothes_color_check
  check (color is null or color in (
    'siyah','beyaz','gri','bej','krem','lacivert','mavi','kirmizi','yesil',
    'sari','mor','pembe','turuncu','bordo','kahverengi','haki'
  )) not valid;  -- "not valid": eski satırları kontrol etmez, sadece yeni/güncellenen satırları denetler

alter table public.clothes drop constraint if exists clothes_color_hex_check;
alter table public.clothes add constraint clothes_color_hex_check
  check (color_hex is null or color_hex ~ '^#[0-9a-fA-F]{6}$');

alter table public.clothes drop constraint if exists clothes_pattern_check;
alter table public.clothes add constraint clothes_pattern_check
  check (pattern is null or pattern in ('duz','cizgili','kareli','desenli','baskili'));

alter table public.clothes drop constraint if exists clothes_style_check;
alter table public.clothes add constraint clothes_style_check
  check (style is null or style in ('gunluk','sik','spor','ofis'));

alter table public.clothes drop constraint if exists clothes_ai_status_check;
alter table public.clothes add constraint clothes_ai_status_check
  check (ai_status in ('none','pending','done','failed'));

-- 3) Kategori kuralını garanti altına al (Kışlık dahil)
alter table public.clothes drop constraint if exists clothes_category_check;
alter table public.clothes add constraint clothes_category_check
  check (category in ('ust_giyim','alt_giyim','ayakkabi','dis_giyim','kislik'));

-- 4) KONTROL: tüm sütunları listele (sonuçta yeni sütunları görmelisin)
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'clothes'
order by ordinal_position;
