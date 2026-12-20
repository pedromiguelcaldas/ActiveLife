-- Half Marathon Barcelona · base de dados
-- Cola tudo isto no SQL Editor do Supabase e carrega em "Run".

-- Treinos marcados como feitos (um registo por treino)
create table if not exists public.marcas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  done boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.marcas enable row level security;
drop policy if exists "ver as minhas" on public.marcas;
drop policy if exists "criar as minhas" on public.marcas;
drop policy if exists "mudar as minhas" on public.marcas;
drop policy if exists "apagar as minhas" on public.marcas;
create policy "ver as minhas" on public.marcas for select to authenticated using (auth.uid() = user_id);
create policy "criar as minhas" on public.marcas for insert to authenticated with check (auth.uid() = user_id);
create policy "mudar as minhas" on public.marcas for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar as minhas" on public.marcas for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.marcas to authenticated;

-- Código secreto que o widget usa para ler (só ler) as tuas marcações
create table if not exists public.widget_tokens (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
alter table public.widget_tokens enable row level security;
drop policy if exists "ver o meu codigo" on public.widget_tokens;
drop policy if exists "criar o meu codigo" on public.widget_tokens;
create policy "ver o meu codigo" on public.widget_tokens for select to authenticated using (auth.uid() = user_id);
create policy "criar o meu codigo" on public.widget_tokens for insert to authenticated with check (auth.uid() = user_id);
grant select, insert on public.widget_tokens to authenticated;

-- O widget chama esta função com o código e recebe só a lista de treinos feitos
create or replace function public.widget_marcas(t uuid)
returns table (id text)
language sql stable security definer set search_path = public
as $$
  select m.id from public.marcas m
  join public.widget_tokens w on w.user_id = m.user_id
  where w.token = t and m.done
$$;
revoke all on function public.widget_marcas(uuid) from public;
grant execute on function public.widget_marcas(uuid) to anon, authenticated;

-- ActiveLife · comida: refeições de cada dia e lista de compras (uma linha por chave)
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
