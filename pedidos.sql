-- Revista Selo: estados dos pedidos de publicidade e avisos por e-mail. Correr depois de publicidade.sql. Pode repetir-se sem perder dados.
alter table privado.pedidos_anuncio drop constraint if exists pedidos_anuncio_estado_check;
update privado.pedidos_anuncio set estado = 'contactado' where estado = 'tratado';
alter table privado.pedidos_anuncio add constraint pedidos_anuncio_estado_check check (estado in ('novo','analise','contactado','fechado'));
alter table privado.pedidos_anuncio add column if not exists aviso_casa timestamptz, add column if not exists aviso_cliente timestamptz, add column if not exists tentativas int not null default 0, add column if not exists tentou timestamptz;

-- só a função de e-mail (chave de serviço) lê a fila. Cada endereço recebe no máximo uma confirmação por dia, para ninguém usar o formulário para incomodar terceiros.
create or replace function public.fila_pedidos() returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  with f as (select id from privado.pedidos_anuncio where (aviso_casa is null or aviso_cliente is null) and tentativas < 8 and (tentou is null or tentou < now() - interval '2 minutes') order by id limit 10 for update skip locked),
  u as (update privado.pedidos_anuncio p set tentativas = p.tentativas + 1, tentou = now() from f where p.id = f.id returning p.*)
  select coalesce(jsonb_agg(to_jsonb(u) || jsonb_build_object('casa', u.aviso_casa is null, 'cliente', u.aviso_cliente is null and not exists (select 1 from privado.pedidos_anuncio x where x.email = u.email and x.id <> u.id and (x.aviso_cliente > now() - interval '1 day' or (x.id < u.id and x.aviso_cliente is null and x.criado > now() - interval '1 day')))) order by u.id), '[]'::jsonb) into r from u;
  return r;
end $$;
create or replace function public.pedido_avisado(p_id bigint, p_casa boolean, p_cliente boolean) returns void language sql security definer set search_path = '' as $$
  update privado.pedidos_anuncio set aviso_casa = case when p_casa then coalesce(aviso_casa, now()) else aviso_casa end, aviso_cliente = case when p_cliente then coalesce(aviso_cliente, now()) else aviso_cliente end where id = p_id $$;
create or replace function public.mod_pedidos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform privado.exige_moderador();
  return coalesce((select jsonb_agg(to_jsonb(p) order by p.id desc) from privado.pedidos_anuncio p), '[]'::jsonb); end $$;
revoke all on function public.fila_pedidos(), public.pedido_avisado(bigint,boolean,boolean) from public, anon, authenticated;
grant execute on function public.fila_pedidos(), public.pedido_avisado(bigint,boolean,boolean) to service_role;
