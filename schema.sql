-- ============================================================
--  DİJİTAL GARDIROP — SUPABASE ŞEMA KURULUMU
--  Bu dosyanın tamamını kopyalayıp Supabase panelindeki
--  SQL Editor'e yapıştır ve RUN'a bas. Tek seferlik kurulumdur.
-- ============================================================

-- 1) TABLO: clothes
create table if not exists public.clothes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  category    text not null check (category in ('ust_giyim','alt_giyim','ayakkabi','dis_giyim','kislik')),
  subtype     text,
  color       text check (color is null or color in (
                'siyah','beyaz','gri','bej','krem','lacivert','mavi','kirmizi','yesil',
                'sari','mor','pembe','turuncu','bordo','kahverengi','haki')),
  color_hex   text check (color_hex is null or color_hex ~ '^#[0-9a-fA-F]{6}$'),
  pattern     text check (pattern is null or pattern in ('duz','cizgili','kareli','desenli','baskili')),
  style       text check (style is null or style in ('gunluk','sik','spor','ofis')),
  description text,
  image_url   text,
  status      text not null default 'dolapta' check (status in ('dolapta','kirlide','makinede')),  -- ARTIK KULLANILMIYOR (Adım 3B): site çamaşır durumunu takip etmiyor; zararsız, kalabilir
  ai_meta     jsonb,
  ai_status   text not null default 'none' check (ai_status in ('none','pending','done','failed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2) updated_at OTOMATİK GÜNCELLEME TRIGGER'I
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_clothes_updated_at on public.clothes;
create trigger trg_clothes_updated_at
before update on public.clothes
for each row
execute function public.set_updated_at();

-- 3) RLS (Row Level Security)
alter table public.clothes enable row level security;

drop policy if exists "clothes_select_all" on public.clothes;
create policy "clothes_select_all"
  on public.clothes for select
  using (true);

drop policy if exists "clothes_insert_all" on public.clothes;
create policy "clothes_insert_all"
  on public.clothes for insert
  with check (true);

drop policy if exists "clothes_update_all" on public.clothes;
create policy "clothes_update_all"
  on public.clothes for update
  using (true)
  with check (true);

drop policy if exists "clothes_delete_all" on public.clothes;
create policy "clothes_delete_all"
  on public.clothes for delete
  using (true);

-- 4) REALTIME YAYINI
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'clothes'
  ) then
    alter publication supabase_realtime add table public.clothes;
  end if;
end $$;

-- 5) STORAGE: clothes-images bucket'ı (public)
insert into storage.buckets (id, name, public)
values ('clothes-images', 'clothes-images', true)
on conflict (id) do nothing;

drop policy if exists "clothes_images_read" on storage.objects;
create policy "clothes_images_read"
  on storage.objects for select
  using (bucket_id = 'clothes-images');

drop policy if exists "clothes_images_insert" on storage.objects;
create policy "clothes_images_insert"
  on storage.objects for insert
  with check (bucket_id = 'clothes-images');

drop policy if exists "clothes_images_update" on storage.objects;
create policy "clothes_images_update"
  on storage.objects for update
  using (bucket_id = 'clothes-images');

drop policy if exists "clothes_images_delete" on storage.objects;
create policy "clothes_images_delete"
  on storage.objects for delete
  using (bucket_id = 'clothes-images');

-- ============================================================
-- 6) ZATEN KURULU BİR VERİTABANIN VARSA:
-- Bu dosyayı baştan çalıştırma. Onun yerine sadece
--   migrations/migration_01.sql
-- dosyasını çalıştır (mevcut verini silmeden yeni sütunları ekler).
--
-- Kategori anlamları:
--   ust_giyim : ince/orta üstler — tişört, gömlek, polo, bluz
--   kislik    : kalın üstler — sweatshirt, hoodie, kazak, hırka, polar
--   alt_giyim : pantolon, jean, şort, etek
--   ayakkabi  : ayakkabı, sneaker, bot, terlik
--   dis_giyim : ceket, mont, kaban, palto, yağmurluk
-- ============================================================

-- ============================================================
-- 7) YAPAY ZEKÂ GÜNLÜK LİMİT (migration_02.sql ile aynı)
-- ============================================================
create table if not exists public.ai_usage (
  day         date    not null default ((now() at time zone 'utc')::date),
  kind        text    not null,
  used_count  integer not null default 0,
  primary key (day, kind)
);

-- Sadece sunucu (service_role) erişir; politika yok = site/anon erişemez
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create or replace function public.bump_ai_usage(p_kind text, p_limit integer)
returns table(allowed boolean, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v integer;
begin
  insert into public.ai_usage as u (day, kind, used_count)
  values ((now() at time zone 'utc')::date, p_kind, 1)
  on conflict (day, kind) do update set used_count = u.used_count + 1
  returning u.used_count into v;

  return query select (v <= p_limit), v;
end;
$$;

revoke all on function public.bump_ai_usage(text, integer) from public, anon, authenticated;
grant execute on function public.bump_ai_usage(text, integer) to service_role;
