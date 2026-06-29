-- Execute uma vez no Supabase SQL Editor.
-- Cria temas personalizados separados para cada usuário.

create table if not exists public.setores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  created_at timestamptz not null default now(),
  constraint setores_usuario_nome_unico unique (user_id, nome)
);

alter table public.setores enable row level security;
alter table public.setores force row level security;

drop policy if exists "Usuarios visualizam seus setores" on public.setores;
drop policy if exists "Usuarios criam seus setores" on public.setores;
drop policy if exists "Usuarios excluem seus setores" on public.setores;

create policy "Usuarios visualizam seus setores"
on public.setores for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Usuarios criam seus setores"
on public.setores for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Usuarios excluem seus setores"
on public.setores for delete to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.setores from anon;
grant select, insert, delete on table public.setores to authenticated;
