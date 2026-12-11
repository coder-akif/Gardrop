-- ============================================================
--  ROLLBACK 01 — Adım 1'i geri alır (sadece sorun çıkarsa kullan)
--  DİKKAT: yeni sütunlardaki verileri siler. 'color' sütununa DOKUNMAZ,
--  çünkü sitenin mevcut hâli onu zaten kullanıyor.
-- ============================================================
alter table public.clothes drop constraint if exists clothes_color_hex_check;
alter table public.clothes drop constraint if exists clothes_pattern_check;
alter table public.clothes drop constraint if exists clothes_style_check;
alter table public.clothes drop constraint if exists clothes_ai_status_check;
alter table public.clothes drop constraint if exists clothes_color_check;

alter table public.clothes
  drop column if exists color_hex,
  drop column if exists pattern,
  drop column if exists style,
  drop column if exists description,
  drop column if exists ai_meta,
  drop column if exists ai_status;
