-- ActiveLife · comida (só isto, se já correste o schema.sql antes)
create table if not exists public.kv (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  k text not null,
  v jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, k)
);
alter table public.kv enable row level security;
drop policy if exists "ver os meus" on public.kv;
drop policy if exists "criar os meus" on public.kv;
drop policy if exists "mudar os meus" on public.kv;
drop policy if exists "apagar os meus" on public.kv;
create policy "ver os meus" on public.kv for select to authenticated using (auth.uid() = user_id);
create policy "criar os meus" on public.kv for insert to authenticated with check (auth.uid() = user_id);
create policy "mudar os meus" on public.kv for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar os meus" on public.kv for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.kv to authenticated;
