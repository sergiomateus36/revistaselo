-- Revista Selo: reforço de segurança. Correr depois de todos os outros ficheiros. Pode repetir-se sem perder dados.
-- 1. Em IPv6 uma só pessoa tem milhões de endereços. Conta-se a rede (/64), para ninguém fugir aos limites nem esconder comentários com denúncias falsas.
create or replace function privado.origem() returns text language plpgsql stable set search_path = '' as $$
declare c json := nullif(current_setting('request.headers', true), '')::json; ip text; r text;
begin
  ip := btrim(coalesce(c ->> 'cf-connecting-ip', split_part(c ->> 'x-forwarded-for', ',', 1), 'sem')); r := ip;
  begin if ip like '%:%' and ip !~* '^::ffff:' then r := host(network(set_masklen(ip::inet, 64))); end if; exception when others then r := left(ip, 60); end;
  return encode(sha256(convert_to((select valor from privado.sal) || r, 'UTF8')), 'hex');
end $$;
-- 2. Nomes que se fazem passar pela redação, mesmo com acentos, pontos ou números no lugar das letras
create or replace function privado.nome_reservado(p text) returns boolean language sql immutable set search_path = '' as $$
  select x ~ '(revistaselo|selorevista|^redac|^selo$|^admin|^moderador|equipaselo|selooficial)' from (select regexp_replace(translate(lower(normalize(p, NFKD)), '013457$@!|', 'oieastsaii'), '[^a-z]', '', 'g') x) y $$;
-- 3. Textos enormes são recusados antes de gastar processamento
create or replace function public.comentar(p_slug text, p_nome text, p_texto text, p_responde bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o text := privado.origem(); n text; t text; alvo privado.comentarios; c privado.comentarios;
begin
  if char_length(coalesce(p_nome, '')) > 200 or char_length(coalesce(p_texto, '')) > 4000 or coalesce(p_slug, '') !~ '^[a-z0-9-]{3,90}$' then raise exception 'O comentário deve ter entre 2 e 1000 caracteres.' using errcode = 'P0001'; end if;
  n := btrim(regexp_replace(translate(coalesce(p_nome, ''), U&'\200B\200C\200D\200E\200F\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF', ''), '\s+', ' ', 'g'));
  t := btrim(regexp_replace(regexp_replace(translate(coalesce(p_texto, ''), U&'\202A\202B\202C\202D\202E\2066\2067\2068\2069\FEFF' || chr(13), ''), '[ \t]+', ' ', 'g'), '\n\s*\n\s*', E'\n\n', 'g'), E' \n\t');
  if char_length(n) not between 2 and 40 then raise exception 'Escreva um nome com 2 a 40 letras.' using errcode = 'P0001'; end if;
  if char_length(t) not between 2 and 1000 then raise exception 'O comentário deve ter entre 2 e 1000 caracteres.' using errcode = 'P0001'; end if;
  if (n || ' ' || t) ~* '(https?:|www\.|t\.me/|wa\.me/|[a-z0-9-]{2,}\.(com|net|org|info|pt|br|xyz|top|ru|link|site|online)([^a-z]|$))' then raise exception 'Os comentários não aceitam links.' using errcode = 'P0001'; end if;
  if n ~ U&'[^\0020-\007E\00A0-\024F\1E00-\1EFF\2018\2019]' then raise exception 'O nome só aceita letras, números e sinais simples.' using errcode = 'P0001'; end if;
  if privado.nome_reservado(n) then raise exception 'Esse nome está reservado à redação.' using errcode = 'P0001'; end if;
  t := regexp_replace(t, U&'([\0300-\036F]{2})[\0300-\036F]+', '\1', 'g');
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
-- 4. Limite de denúncias por pessoa
create or replace function public.denunciar(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare k int; o text := privado.origem();
begin
  perform pg_advisory_xact_lock(hashtext('d:' || o));
  if (select count(*) from privado.envios where origem = 'd:' || o and quando > now() - interval '1 hour') >= 15 then raise exception 'Já fez várias denúncias seguidas. Espere um pouco e tente de novo.' using errcode = 'P0001'; end if;
  insert into privado.denuncias select p_id, o where exists (select 1 from privado.comentarios where id = p_id and not oficial) on conflict do nothing;
  get diagnostics k = row_count;
  if k > 0 then
    insert into privado.envios (origem) values ('d:' || o);
    update privado.comentarios set n_denuncias = n_denuncias + 1, estado = case when estado = 'visivel' and n_denuncias >= 4 then 'oculto' else estado end where id = p_id;
  end if;
end $$;
-- 5. Limites de tamanho também nos outros formulários
create or replace function privado.curto() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.nome ~ '[[:cntrl:]]' or new.empresa ~ '[[:cntrl:]]' or new.telefone !~ '^[0-9+() ./-]*$' then raise exception 'Confirme o nome, a empresa e o telefone. Há caracteres que não são aceites.' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists curto on privado.pedidos_anuncio; create trigger curto before insert on privado.pedidos_anuncio for each row execute function privado.curto();
-- 6. Funções novas nascem fechadas: só ficam públicas quando alguém o decide
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
revoke create on schema public from public, anon, authenticated;
revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on all tables in schema privado from public, anon, authenticated;
