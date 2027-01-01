-- Revista Selo: publicidade e travões gerais. Correr uma vez no SQL Editor, depois de newsletter.sql. Pode repetir-se sem perder dados.
create table if not exists privado.pedidos_anuncio (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(nome) between 2 and 80),
  empresa text not null check (char_length(empresa) between 2 and 80),
  email text not null check (char_length(email) between 6 and 254),
  telefone text not null default '' check (char_length(telefone) <= 30),
  mensagem text not null check (char_length(mensagem) between 5 and 1500),
  estado text not null default 'novo' check (estado in ('novo','tratado')),
  criado timestamptz not null default now()
);
create table if not exists privado.anuncio_dias (campanha text not null check (campanha ~ '^[a-z0-9-]{3,60}$'), dia date not null, vistas int not null default 0, cliques int not null default 0, primary key (campanha, dia));
-- só para não contar duas vezes a mesma pessoa no mesmo dia; guarda um resumo cifrado e apaga-se no dia seguinte
create table if not exists privado.anuncio_origens (origem text not null, campanha text not null, tipo text not null, dia date not null, primary key (origem, campanha, tipo, dia));
alter table privado.pedidos_anuncio enable row level security;
alter table privado.anuncio_dias enable row level security;
alter table privado.anuncio_origens enable row level security;
revoke all on privado.pedidos_anuncio, privado.anuncio_dias, privado.anuncio_origens from public, anon, authenticated;

create or replace function public.pedir_anuncio(p_nome text, p_empresa text, p_email text, p_telefone text, p_mensagem text) returns void language plpgsql security definer set search_path = '' as $$
declare o text := 'a:' || privado.origem(); m text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(btrim(coalesce(p_nome, ''))) not between 2 and 80 then raise exception 'Escreva o seu nome.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_empresa, ''))) not between 2 and 80 then raise exception 'Escreva o nome da empresa ou marca.' using errcode = 'P0001'; end if;
  if char_length(m) > 254 or m !~ '^[a-z0-9._%+-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' then raise exception 'Este e-mail não parece certo. Confirme e tente de novo.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_telefone, ''))) > 30 then raise exception 'O telefone tem caracteres a mais.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_mensagem, ''))) not between 5 and 1500 then raise exception 'Conte em poucas linhas o que quer anunciar.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(o));
  delete from privado.envios where quando < now() - interval '1 day';
  if (select count(*) from privado.envios where origem = o and quando > now() - interval '1 hour') >= 5 then raise exception 'Já fez vários pedidos seguidos. Espere um pouco e tente de novo.' using errcode = 'P0001'; end if;
  insert into privado.envios (origem) values (o);
  insert into privado.pedidos_anuncio (nome, empresa, email, telefone, mensagem) values (btrim(p_nome), btrim(p_empresa), m, btrim(coalesce(p_telefone, '')), btrim(p_mensagem));
end $$;

create or replace function public.contar_anuncio(p_campanha text, p_clique boolean) returns void language plpgsql security definer set search_path = '' as $$
declare o text := privado.origem(); k int; h date := (now() at time zone 'Africa/Luanda')::date;
begin
  if coalesce(p_campanha, '') !~ '^[a-z0-9-]{3,60}$' then return; end if;
  delete from privado.anuncio_origens where dia < h;
  if (select count(*) from privado.anuncio_origens where origem = o) >= 100 then return; end if;
  if not exists (select 1 from privado.anuncio_dias where dia = h and campanha = p_campanha) and (select count(*) from privado.anuncio_dias where dia = h) >= 100 then return; end if;
  insert into privado.anuncio_origens values (o, p_campanha, case when p_clique is true then 'c' else 'v' end, h) on conflict do nothing;
  get diagnostics k = row_count;
  if k > 0 then
    insert into privado.anuncio_dias as d (campanha, dia, vistas, cliques) values (p_campanha, h, case when p_clique is true then 0 else 1 end, case when p_clique is true then 1 else 0 end)
      on conflict (campanha, dia) do update set vistas = d.vistas + excluded.vistas, cliques = d.cliques + excluded.cliques;
  end if;
end $$;

create or replace function public.mod_pedidos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  return coalesce((select jsonb_agg(to_jsonb(p) order by p.estado, p.id desc) from privado.pedidos_anuncio p), '[]'::jsonb); end $$;
create or replace function public.mod_pedido(p_id bigint, p_acao text) returns void language plpgsql security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  if p_acao = 'apagar' then delete from privado.pedidos_anuncio where id = p_id; else update privado.pedidos_anuncio set estado = p_acao where id = p_id; end if; end $$;
create or replace function public.mod_anuncio_numeros() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  return coalesce((select jsonb_object_agg(x.campanha, jsonb_build_object('vistas', x.v, 'cliques', x.c)) from (select campanha, sum(vistas) v, sum(cliques) c from privado.anuncio_dias group by campanha) x), '{}'::jsonb); end $$;

-- travão geral: mesmo com muitos endereços diferentes, ninguém enche a base de dados
create or replace function privado.trava() returns trigger language plpgsql set search_path = '' as $$
declare k int;
begin
  execute format('select count(*) from privado.%I where criado > now() - interval ''1 hour''', tg_table_name) into k;
  if k >= tg_argv[0]::int then raise exception 'Estamos a receber pedidos a mais. Tente daqui a uma hora.' using errcode = 'P0001'; end if;
  return new;
end $$;
create index if not exists com_criado on privado.comentarios (criado);
create index if not exists sub_criado on privado.subscritores (criado);
drop trigger if exists trava on privado.comentarios; create trigger trava before insert on privado.comentarios for each row when (not new.oficial) execute function privado.trava('600');
drop trigger if exists trava on privado.subscritores; create trigger trava before insert on privado.subscritores for each row execute function privado.trava('600');
drop trigger if exists trava on privado.pedidos_anuncio; create trigger trava before insert on privado.pedidos_anuncio for each row execute function privado.trava('40');

revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on function public.pedir_anuncio(text,text,text,text,text), public.contar_anuncio(text,boolean), public.mod_pedidos(), public.mod_pedido(bigint,text), public.mod_anuncio_numeros() from public, anon, authenticated;
grant execute on function public.pedir_anuncio(text,text,text,text,text), public.contar_anuncio(text,boolean) to anon, authenticated;
grant execute on function public.mod_pedidos(), public.mod_pedido(bigint,text), public.mod_anuncio_numeros() to authenticated;
