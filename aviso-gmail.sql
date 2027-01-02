-- Revista Selo: avisa o e-mail pessoal do editor a cada pedido de publicidade, através de um Google Apps Script da conta dele.
-- O endereço do script fica só na base de dados (privado.ajustes) e nunca neste ficheiro, porque o repositório é público.
create extension if not exists pg_net with schema extensions;
create table if not exists privado.ajustes (nome text primary key, valor text not null);
alter table privado.ajustes enable row level security;
revoke all on privado.ajustes from public, anon, authenticated;
create or replace function privado.avisar_pedido() returns trigger language plpgsql security definer set search_path = '' as $$
declare u text;
begin
  select valor into u from privado.ajustes where nome = 'aviso_gmail';
  if u ~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$' then
    perform net.http_post(url := u, body := jsonb_build_object('id', new.id, 'empresa', new.empresa, 'nome', new.nome, 'email', new.email, 'telefone', new.telefone, 'mensagem', new.mensagem), timeout_milliseconds := 20000);
  end if;
  return new;
exception when others then return new; -- o pedido fica sempre guardado, mesmo que o aviso falhe
end $$;
revoke all on function privado.avisar_pedido() from public, anon, authenticated;
drop trigger if exists avisar on privado.pedidos_anuncio;
create trigger avisar after insert on privado.pedidos_anuncio for each row execute function privado.avisar_pedido();
