-- Migration 010: Book Series & Visual Series Map
begin;

create table if not exists public.book_series (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  theme text not null default 'noir' check (theme in ('noir', 'parchment', 'jade', 'rose', 'aurora')),
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.book_series_items (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.book_series (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  volume_number integer not null default 1,
  volume_label text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (series_id, book_id)
);

create index if not exists book_series_sort_idx on public.book_series (sort_order asc, created_at desc);
create index if not exists book_series_items_order_idx on public.book_series_items (series_id, volume_number asc);

-- Enable RLS
alter table public.book_series enable row level security;
alter table public.book_series_items enable row level security;

-- Explicit grants
revoke all on public.book_series, public.book_series_items from public, anon, authenticated;
grant select on public.book_series, public.book_series_items to anon, authenticated;
grant insert, update, delete on public.book_series, public.book_series_items to authenticated;

-- Public read policies
drop policy if exists book_series_read on public.book_series;
create policy book_series_read on public.book_series for select to anon, authenticated
using (
  is_published = true
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor'))
);

drop policy if exists book_series_items_read on public.book_series_items;
create policy book_series_items_read on public.book_series_items for select to anon, authenticated
using (
  exists (select 1 from public.book_series s where s.id = series_id and s.is_published = true)
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor'))
);

-- Admin & Editor write policies
drop policy if exists book_series_write on public.book_series;
create policy book_series_write on public.book_series for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')));

drop policy if exists book_series_items_write on public.book_series_items;
create policy book_series_items_write on public.book_series_items for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')));

commit;

notify pgrst, 'reload schema';
