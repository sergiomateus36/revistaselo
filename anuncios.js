(() => {
  'use strict';
  const rpc = (d, nome, corpo) => fetch(`${d.url}/rest/v1/rpc/${nome}`, { method: 'POST', keepalive: true, headers: { apikey: d.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  // espaços: mostra uma campanha em cada um, sem repetir enquanto houver outras, e sempre dentro das datas
  const hoje = new Date(Date.now() + 36e5).toISOString().slice(0, 10), usadas = new Set(); // dia de Luanda (UTC+1)
  document.querySelectorAll('.an').forEach(cx => {
    const cs = [...cx.querySelectorAll('[data-id]')].filter(a => a.dataset.de <= hoje && hoje <= a.dataset.ate), livres = cs.filter(a => !usadas.has(a.dataset.id)), lista = livres.length ? livres : cs;
    const a = lista[Math.floor(Math.random() * lista.length)], casa = cx.querySelector('.an-casa'), g = cx.querySelector('.adsbygoogle');
    cx.hidden = false;
    if (!a) { if (g) { g.hidden = false; try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {} } else if (casa) casa.hidden = false; else cx.hidden = true; return; }
    usadas.add(a.dataset.id); a.hidden = false;
    if (!cx.dataset.url) return;
    const conta = c => rpc(cx.dataset, 'contar_anuncio', { p_campanha: a.dataset.id, p_clique: c }).catch(() => {});
    a.addEventListener('click', () => conta(true)); a.addEventListener('auxclick', e => { if (e.button === 1) conta(true); });
    let t; new IntersectionObserver((es, ob) => es.forEach(e => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(() => { ob.disconnect(); conta(false); }, 1000); }), { threshold: .5 }).observe(a);
  });
  // pedido de publicidade
  const f = document.querySelector('#f-anuncie');
  if (f) f.addEventListener('submit', async ev => {
    ev.preventDefault(); const av = f.querySelector('.nl-aviso'), b = f.querySelector('button'); av.textContent = ''; b.disabled = true;
    try {
      let r; try { r = await rpc(f.dataset, 'pedir_anuncio', { p_nome: f.nome.value, p_empresa: f.empresa.value, p_email: f.email.value, p_telefone: f.telefone.value, p_mensagem: f.mensagem.value }); } catch { throw new Error('Sem ligação à internet. Tente de novo.'); }
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.code === 'P0001' ? e.message : 'O pedido não foi enviado. Escreva-nos por e-mail ou WhatsApp.'); }
      const p = document.createElement('p'); p.className = 'nl-ok'; p.tabIndex = -1; p.textContent = 'Pedido recebido. Está em análise e vamos contactá-lo.'; f.replaceWith(p); p.focus();
      fetch(f.dataset.url + '/functions/v1/avisar-pedido', { method: 'POST', keepalive: true, headers: { apikey: f.dataset.chave, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.ok && r.json()).then(r => { if (r && r.enviados) p.textContent += ' Enviámos-lhe a confirmação por e-mail. Se não a vir, procure no spam.'; }).catch(() => {});
    } catch (e) { av.textContent = e.message; } finally { b.disabled = false; }
  });
})();
