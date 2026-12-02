-- Migration 009: Reading Calendar Logs + Auto-Backfill from Bookshelf Import ("Ended Reading On")
begin;

create table if not exists public.reading_logs (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  read_date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reading_logs_date_idx on public.reading_logs (read_date desc);
create index if not exists reading_logs_book_idx on public.reading_logs (book_id);
create unique index if not exists reading_logs_book_date_uidx on public.reading_logs (book_id, read_date);

-- Enable RLS
alter table public.reading_logs enable row level security;

-- Explicit grants
revoke all on public.reading_logs from public, anon, authenticated;
grant select on public.reading_logs to anon, authenticated;
grant insert, update, delete on public.reading_logs to authenticated;

-- Public can read reading logs for the public Reading Calendar page
drop policy if exists reading_logs_read on public.reading_logs;
create policy reading_logs_read on public.reading_logs for select to anon, authenticated
using (true);

-- Admin and Editor can insert, update, delete reading logs
drop policy if exists reading_logs_write on public.reading_logs;
create policy reading_logs_write on public.reading_logs for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')));

-- Auto-backfill finished books from bookshelf_imports ("Ended Reading On")
do $$ begin
  if to_regclass('public.bookshelf_imports') is not null then
    insert into public.reading_logs (book_id, read_date, note)
    select
      bi.book_id,
      left(bi.raw_data->>'Ended Reading On', 10)::date as read_date,
      coalesce(nullif(trim(bi.raw_data->>'Short note'), ''), '') as note
    from public.bookshelf_imports bi
    join public.books b on b.id = bi.book_id
    where bi.book_id is not null
      and coalesce(bi.raw_data->>'Ended Reading On', '') ~ '^\d{4}-\d{2}-\d{2}'
    on conflict (book_id, read_date) do nothing;
  end if;
end $$;

commit;

-- Force PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
select count(*) as total_reading_logs from public.reading_logs;
