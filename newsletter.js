(() => {
  'use strict';
  const rpc = async (cx, nome, corpo) => {
    let r; try { r = await fetch(`${cx.dataset.url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: cx.dataset.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); } catch { throw new Error('Sem ligação à internet. Tente de novo.'); }
    if (r.ok) return; const e = await r.json().catch(() => ({})); throw new Error(e.code === 'P0001' ? e.message : 'Não foi possível guardar o pedido. Tente daqui a uns minutos.');
  };
  const cx = document.querySelector('#newsletter');
  if (cx) {
    const f = cx.querySelector('form'), av = cx.querySelector('.nl-aviso'), bt = f.querySelector('button');
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); av.textContent = ''; bt.disabled = true;
      try { await rpc(cx, 'subscrever', { p_email: f.email.value, p_aceita: f.aceita.checked }); const p = document.createElement('p'); p.className = 'nl-ok'; p.tabIndex = -1; p.textContent = 'Inscrição guardada. Obrigado por acompanhar a Selo.'; f.replaceWith(p); p.focus(); }
      catch (e) { av.textContent = e.message; } finally { bt.disabled = false; }
    });
    cx.hidden = false;
  }
  const s = document.querySelector('#cancelar');
  if (s) {
    const c = location.hash.slice(1), b = s.querySelector('button'), av = s.querySelector('.nl-aviso');
    if (/^[0-9a-f-]{36}$/.test(c)) { b.hidden = false; s.querySelector('.nl-sem').hidden = true; }
    b.addEventListener('click', async () => { b.disabled = true; try { await rpc(s, 'cancelar_subscricao', { p_codigo: c }); b.hidden = true; av.textContent = 'Subscrição cancelada. Não vai receber mais e-mails.'; } catch (e) { av.textContent = e.message; b.disabled = false; } });
  }
})();
