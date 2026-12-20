-- ActiveLife · notificações e widgets
-- Cola isto no SQL Editor do Supabase e carrega em "Run".
-- Deixa as notificações e o widget lerem (só ler) a proteína do dia, a semana das compras
-- e o endereço de notificações, usando o mesmo código do widget.
create or replace function public.widget_kv(t uuid, ks text[])
returns table (k text, v jsonb)
language sql stable security definer set search_path = public
as $$
  select kv.k, kv.v from public.kv
  join public.widget_tokens w on w.user_id = kv.user_id
  where w.token = t and kv.k = any(ks)
$$;
revoke all on function public.widget_kv(uuid, text[]) from public;
grant execute on function public.widget_kv(uuid, text[]) to anon, authenticated;
