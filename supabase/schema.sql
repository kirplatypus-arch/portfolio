-- Portfolio schema for Supabase.
-- Run in Dashboard -> SQL Editor. Safe to run more than once.

-- 1. Who may add, edit and delete projects
create table if not exists public.portfolio_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
-- No policies on purpose: this table is managed only from the dashboard.
alter table public.portfolio_admins enable row level security;

create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.portfolio_admins where user_id = (select auth.uid())
  );
$$;

-- 2. Projects (fields match the form in src/App.jsx)
create table if not exists public.publications (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 1 and 80),
  category    text not null default 'Photography' check (category in
                ('Photography', 'Art direction', 'Film', 'Editorial', 'Design', 'Illustration', 'Other')),
  year        text not null check (year ~ '^[0-9]{4}$'),
  description text not null default '' check (char_length(description) <= 240),
  type        text not null default 'image' check (type in ('image', 'video')),
  size        text not null default 'portrait' check (size in ('portrait', 'landscape')),
  media_path  text not null,  -- path of the file inside the "portfolio" bucket
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists publications_year_idx
  on public.publications (year desc, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists publications_set_updated_at on public.publications;
create trigger publications_set_updated_at
  before update on public.publications
  for each row execute function public.set_updated_at();

-- 3. Access: everyone reads, only admins write
alter table public.publications enable row level security;

grant select on public.publications to anon, authenticated;
grant insert, update, delete on public.publications to authenticated;

drop policy if exists "publications public read" on public.publications;
create policy "publications public read" on public.publications
  for select to anon, authenticated using (true);

drop policy if exists "publications admin write" on public.publications;
create policy "publications admin write" on public.publications
  for all to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

-- 4. Storage for images and videos (public bucket: files open by direct URL)
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('portfolio', 'portfolio', true, array['image/*', 'video/*'])
on conflict (id) do nothing;

drop policy if exists "portfolio admin files" on storage.objects;
create policy "portfolio admin files" on storage.objects
  for all to authenticated
  using (bucket_id = 'portfolio' and public.is_portfolio_admin())
  with check (bucket_id = 'portfolio' and public.is_portfolio_admin());

-- 5. After creating your user (Authentication -> Users), make it an admin:
-- insert into public.portfolio_admins (user_id)
-- select id from auth.users where email = 'YOUR_EMAIL';
