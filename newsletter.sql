-- Revista Selo: subscritores da newsletter. Correr uma vez no SQL Editor, depois de base-de-dados.sql. Pode repetir-se sem perder dados.
create table if not exists privado.subscritores (
  id bigint generated always as identity primary key,
  email text not null unique check (char_length(email) between 6 and 254 and email = lower(email)),
  estado text not null default 'ativo' check (estado in ('ativo','saiu')),
  consentimento text not null,
  confirmado timestamptz,
  codigo uuid not null unique default gen_random_uuid(),
  criado timestamptz not null default now(),
  mudou timestamptz not null default now()
);
alter table privado.subscritores enable row level security;
revoke all on privado.subscritores from public, anon, authenticated;

-- a resposta é sempre igual, para ninguém descobrir quem já está inscrito
create or replace function public.subscrever(p_email text, p_aceita boolean) returns void language plpgsql security definer set search_path = '' as $$
declare o text := 'n:' || privado.origem(); m text := lower(btrim(coalesce(p_email, '')));
begin
  if p_aceita is not true then raise exception 'Para receber a newsletter, marque a caixa de autorização.' using errcode = 'P0001'; end if;
  if char_length(m) > 254 or m !~ '^[a-z0-9._%+-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' then raise exception 'Este e-mail não parece certo. Confirme e tente de novo.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(o));
  delete from privado.envios where quando < now() - interval '1 day';
  if (select count(*) from privado.envios where origem = o and quando > now() - interval '1 hour') >= 10 then raise exception 'Já fez vários pedidos seguidos. Espere um pouco e tente de novo.' using errcode = 'P0001'; end if;
  insert into privado.envios (origem) values (o);
  insert into privado.subscritores (email, consentimento) values (m, 'Aceito receber por e-mail as novas matérias da Revista Selo.')
    on conflict (email) do update set estado = 'ativo', confirmado = null, mudou = now() where privado.subscritores.estado = 'saiu';
end $$;
create or replace function public.cancelar_subscricao(p_codigo uuid) returns void language sql security definer set search_path = '' as $$
  update privado.subscritores set estado = 'saiu', mudou = now() where codigo = p_codigo and estado = 'ativo' $$;

create or replace function public.mod_subscritores() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'email', s.email, 'estado', s.estado, 'confirmado', s.confirmado is not null, 'criado', s.criado, 'codigo', s.codigo) order by s.id desc) from privado.subscritores s), '[]'::jsonb); end $$;
create or replace function public.mod_apagar_subscritor(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
begin perform privado.exige_moderador(); delete from privado.subscritores where id = p_id; end $$;

revoke all on function public.subscrever(text,boolean), public.cancelar_subscricao(uuid), public.mod_subscritores(), public.mod_apagar_subscritor(bigint) from public, anon, authenticated;
grant execute on function public.subscrever(text,boolean), public.cancelar_subscricao(uuid) to anon, authenticated;
grant execute on function public.mod_subscritores(), public.mod_apagar_subscritor(bigint) to authenticated;
