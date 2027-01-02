-- Revista Selo: a redação só abre com palavra-passe e código do autenticador (aal2). Correr depois de seguranca.sql. Pode repetir-se.
create or replace function privado.exige_moderador() returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from privado.moderadores where id = auth.uid()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Falta o código do autenticador.' using errcode = '42501'; end if;
end $$;
revoke all on function privado.exige_moderador() from public, anon, authenticated;
-- segredo que abre a chave guardada em cada aparelho: sem o código do telemóvel, o que está no browser não serve para nada
insert into privado.ajustes values ('cofre', gen_random_uuid()::text || gen_random_uuid()::text) on conflict (nome) do nothing;
create or replace function public.mod_segredo() returns text language plpgsql stable security definer set search_path = '' as $$
begin perform privado.exige_moderador(); return (select valor from privado.ajustes where nome = 'cofre'); end $$;
revoke all on function public.mod_segredo() from public, anon, authenticated;
grant execute on function public.mod_segredo() to authenticated;
