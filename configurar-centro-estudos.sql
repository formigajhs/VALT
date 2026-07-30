-- Amplia a tabela existente sem apagar os materiais já salvos.
-- Execute uma vez no projeto Supabase usado pelo VALT.

alter table public.snippets
  add column if not exists objetivo text,
  add column if not exists anotacoes text,
  add column if not exists fonte_url text,
  add column if not exists status text not null default 'Estudando',
  add column if not exists prioridade text not null default 'Normal',
  add column if not exists progresso integer not null default 0,
  add column if not exists tempo_minutos integer,
  add column if not exists revisar_em date,
  add column if not exists arquivado boolean not null default false;

alter table public.snippets
  drop constraint if exists snippets_status_valido,
  drop constraint if exists snippets_prioridade_valida,
  drop constraint if exists snippets_progresso_valido,
  drop constraint if exists snippets_tempo_valido;

alter table public.snippets
  add constraint snippets_status_valido
    check (status in ('Não iniciado', 'Estudando', 'Revisando', 'Dominado')),
  add constraint snippets_prioridade_valida
    check (prioridade in ('Baixa', 'Normal', 'Alta')),
  add constraint snippets_progresso_valido
    check (progresso between 0 and 100),
  add constraint snippets_tempo_valido
    check (tempo_minutos is null or tempo_minutos between 0 and 9999);

create index if not exists snippets_usuario_revisao_idx
  on public.snippets (user_id, revisar_em)
  where arquivado = false;

create index if not exists snippets_usuario_status_idx
  on public.snippets (user_id, status)
  where arquivado = false;

grant select, insert, update, delete on table public.snippets to authenticated;
