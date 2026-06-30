-- Execute uma vez no Supabase SQL Editor.
-- Permite tipos livres e adiciona os novos tópicos explicativos.

alter table public.snippets
drop constraint if exists snippets_tipo_valido;

alter table public.snippets
drop constraint if exists snippets_codigo_valido;

alter table public.snippets
add column if not exists onde_colocar text;

alter table public.snippets
add column if not exists combina_com text;
