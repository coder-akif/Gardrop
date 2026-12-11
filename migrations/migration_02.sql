-- ============================================================
--  MIGRATION 02 — Yapay zekâ günlük kullanım sınırı
--  Ücretsiz kotanı başkalarının (veya hatalı bir döngünün) tüketmesini önler.
--  Tekrar çalıştırılabilir. Supabase > SQL Editor'e yapıştırıp RUN.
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
