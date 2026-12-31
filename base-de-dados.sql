-- Revista Selo: comentários. Correr uma vez no SQL Editor do Supabase. Pode repetir-se sem perder dados.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table if not exists privado.comentarios (
  id bigint generated always as identity primary key,
  slug text not null check (slug ~ '^[a-z0-9-]{3,90}$'),
  pai bigint references privado.comentarios(id) on delete cascade,
  em_resposta_a text,
  nome text not null check (char_length(nome) between 2 and 40),
  texto text not null check (char_length(texto) between 2 and 1000),
  oficial boolean not null default false,
  estado text not null default 'visivel' check (estado in ('visivel','oculto','aprovado')),
  n_respostas int not null default 0,
  n_denuncias int not null default 0,
  criado timestamptz not null default now()
);
create index if not exists com_recentes on privado.comentarios (slug, id desc) where pai is null and estado <> 'oculto';
create index if not exists com_debatidos on privado.comentarios (slug, n_respostas desc, id desc) where pai is null and estado <> 'oculto';
create index if not exists com_respostas on privado.comentarios (pai, id) where pai is not null;
create index if not exists com_denuncias on privado.comentarios (n_denuncias desc, id desc);

-- limites: guarda só um resumo cifrado do endereço, apagado ao fim de um dia
create table if not exists privado.envios (origem text not null, quando timestamptz not null default now());
create index if not exists env_origem on privado.envios (origem, quando);
create table if not exists privado.denuncias (comentario bigint not null references privado.comentarios(id) on delete cascade, origem text not null, primary key (comentario, origem));
create table if not exists privado.sal (um boolean primary key default true check (um), valor text not null default gen_random_uuid()::text || gen_random_uuid()::text);
insert into privado.sal default values on conflict do nothing;
create table if not exists privado.moderadores (id uuid primary key);
alter table privado.comentarios enable row level security;
alter table privado.envios enable row level security;
alter table privado.denuncias enable row level security;
alter table privado.sal enable row level security;
alter table privado.moderadores enable row level security;

create or replace function privado.origem() returns text language sql stable set search_path = '' as $$
  select encode(sha256(convert_to((select valor from privado.sal) || coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1), 'sem'), 'UTF8')), 'hex') $$;
create or replace function privado.sai(c privado.comentarios) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'pai', c.pai, 'a', c.em_resposta_a, 'nome', c.nome, 'texto', c.texto, 'oficial', c.oficial, 'criado', c.criado, 'nr', c.n_respostas)) $$;
create or replace function privado.exige_moderador() returns void language plpgsql stable set search_path = '' as $$
begin if not exists (select 1 from privado.moderadores where id = auth.uid()) then raise exception 'Sem permissão.' using errcode = '42501'; end if; end $$;
-- mantém certo o número de respostas visíveis
create or replace function privado.conta() returns trigger language plpgsql set search_path = '' as $$
declare p bigint := coalesce(new.pai, old.pai);
begin
  if p is not null then update privado.comentarios set n_respostas = (select count(*) from privado.comentarios r where r.pai = p and r.estado <> 'oculto') where id = p; end if;
  return null;
end $$;
drop trigger if exists conta on privado.comentarios;
create trigger conta after insert or delete or update of estado on privado.comentarios for each row execute function privado.conta();

-- leitura: 20 debates por página, cada um com as 2 primeiras respostas
create or replace function public.listar_comentarios(p_slug text, p_ordem text default 'recentes', p_salto int default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  with base as (
    select c.* from privado.comentarios c where c.slug = p_slug and c.pai is null and c.estado <> 'oculto'
    order by case when p_ordem = 'debatidos' then c.n_respostas else 0 end desc, c.id desc limit 21 offset greatest(0, least(p_salto, 5000))),
  pag as (select *, row_number() over (order by case when p_ordem = 'debatidos' then n_respostas else 0 end desc, id desc) as pos from base)
  select jsonb_build_object(
    'total', (select count(*) from privado.comentarios c left join privado.comentarios p on p.id = c.pai where c.slug = p_slug and c.estado <> 'oculto' and coalesce(p.estado, '') <> 'oculto'),
    'mais', (select count(*) > 20 from pag),
    'lista', coalesce((select jsonb_agg(privado.sai((select x from privado.comentarios x where x.id = pag.id)) || jsonb_build_object('respostas',
      coalesce((select jsonb_agg(privado.sai(r) order by r.id) from (select * from privado.comentarios r0 where r0.pai = pag.id and r0.estado <> 'oculto' order by r0.id limit 2) r), '[]'::jsonb)) order by pos)
      from pag where pos <= 20), '[]'::jsonb)) $$;

create or replace function public.listar_respostas(p_pai bigint, p_depois bigint default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(privado.sai(r) order by r.id), '[]'::jsonb) from (
    select r0.* from privado.comentarios r0 join privado.comentarios p on p.id = r0.pai
    where r0.pai = p_pai and r0.id > p_depois and r0.estado <> 'oculto' and p.estado <> 'oculto' order by r0.id limit 20) r $$;

create or replace function public.comentar(p_slug text, p_nome text, p_texto text, p_responde bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o text := privado.origem(); n text; t text; alvo privado.comentarios; c privado.comentarios;
begin
  n := btrim(regexp_replace(translate(coalesce(p_nome, ''), U&'\200B\200C\200D\200E\200F\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF', ''), '\s+', ' ', 'g'));
  t := btrim(regexp_replace(regexp_replace(translate(coalesce(p_texto, ''), U&'\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF' || chr(13), ''), '[ \t]+', ' ', 'g'), '\n\s*\n\s*', E'\n\n', 'g'), E' \n\t');
  if char_length(n) not between 2 and 40 then raise exception 'Escreva um nome com 2 a 40 letras.' using errcode = 'P0001'; end if;
  if char_length(t) not between 2 and 1000 then raise exception 'O comentário deve ter entre 2 e 1000 caracteres.' using errcode = 'P0001'; end if;
  if (n || ' ' || t) ~* '(https?:|www\.|t\.me/|wa\.me/|[a-z0-9-]{2,}\.(com|net|org|info|pt|br|xyz|top|ru|link|site|online)([^a-z]|$))' then raise exception 'Os comentários não aceitam links.' using errcode = 'P0001'; end if;
  if regexp_replace(lower(n), '[^a-z]', '', 'g') ~ '(revistaselo|^redac)' or lower(n) ~ '^reda[cç][aã]o' then raise exception 'Esse nome está reservado à redação.' using errcode = 'P0001'; end if;
  if p_responde is not null then
    select * into alvo from privado.comentarios where id = p_responde and slug = p_slug and estado <> 'oculto';
    if not found then raise exception 'O comentário a que responde já não existe.' using errcode = 'P0001'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext(o));
  delete from privado.envios where quando < now() - interval '1 day';
  if (select count(*) from privado.envios where origem = o and quando > now() - interval '1 minute') >= 5
     or (select count(*) from privado.envios where origem = o and quando > now() - interval '1 hour') >= 60 then
    raise exception 'Já enviou vários comentários seguidos. Espere um pouco e tente de novo.' using errcode = 'P0001'; end if;
  if exists (select 1 from privado.comentarios x where x.slug = p_slug and x.texto = t and x.nome = n and x.criado > now() - interval '10 minutes') then raise exception 'Este comentário já foi publicado.' using errcode = 'P0001'; end if;
  insert into privado.envios (origem) values (o);
  insert into privado.comentarios (slug, pai, em_resposta_a, nome, texto) values (p_slug, coalesce(alvo.pai, alvo.id), case when alvo.pai is not null then alvo.nome end, n, t) returning * into c;
  return privado.sai(c);
end $$;

-- 5 pessoas diferentes a denunciar escondem o comentário até a redação decidir
create or replace function public.denunciar(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare k int;
begin
  insert into privado.denuncias select p_id, privado.origem() where exists (select 1 from privado.comentarios where id = p_id and not oficial) on conflict do nothing;
  get diagnostics k = row_count;
  if k > 0 then update privado.comentarios set n_denuncias = n_denuncias + 1, estado = case when estado = 'visivel' and n_denuncias >= 4 then 'oculto' else estado end where id = p_id; end if;
end $$;

-- moderação: só para quem está em privado.moderadores
create or replace function public.mod_listar(p_filtro text default 'todos', p_salto int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exige_moderador();
  return coalesce((select jsonb_agg(privado.sai((select x from privado.comentarios x where x.id = m.id)) || jsonb_build_object('slug', m.slug, 'estado', m.estado, 'denuncias', m.n_denuncias) order by m.pos) from (
    select c.id, c.slug, c.estado, c.n_denuncias, row_number() over (order by case when p_filtro = 'denunciados' then c.n_denuncias else 0 end desc, c.id desc) as pos from privado.comentarios c
    where p_filtro = 'todos' or (p_filtro = 'denunciados' and c.n_denuncias > 0 and c.estado <> 'aprovado') or (p_filtro = 'ocultos' and c.estado = 'oculto')
    order by pos limit 30 offset greatest(0, p_salto)) m), '[]'::jsonb);
end $$;
create or replace function public.mod_estado(p_id bigint, p_estado text) returns void language plpgsql security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  if p_estado = 'apagar' then delete from privado.comentarios where id = p_id; else update privado.comentarios set estado = p_estado where id = p_id; end if; end $$;
create or replace function public.mod_responder(p_id bigint, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a privado.comentarios; c privado.comentarios;
begin perform privado.exige_moderador();
  select * into a from privado.comentarios where id = p_id; if not found then raise exception 'O comentário já não existe.'; end if;
  insert into privado.comentarios (slug, pai, em_resposta_a, nome, texto, oficial) values (a.slug, coalesce(a.pai, a.id), case when a.pai is not null then a.nome end, 'Revista Selo', btrim(p_texto), true) returning * into c;
  return privado.sai(c); end $$;

revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on all tables in schema privado from public, anon, authenticated;
revoke all on function public.listar_comentarios(text,text,int), public.listar_respostas(bigint,bigint), public.comentar(text,text,text,bigint), public.denunciar(bigint), public.mod_listar(text,int), public.mod_estado(bigint,text), public.mod_responder(bigint,text) from public, anon, authenticated;
grant execute on function public.listar_comentarios(text,text,int), public.listar_respostas(bigint,bigint), public.comentar(text,text,text,bigint), public.denunciar(bigint) to anon, authenticated;
grant execute on function public.mod_listar(text,int), public.mod_estado(bigint,text), public.mod_responder(bigint,text) to authenticated;
