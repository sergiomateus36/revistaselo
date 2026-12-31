(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // pesquisa
  const bt = $('.lupa'), cx = $('#pesquisa'), q = $('#q'), itens = [];
  const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const abrir = v => { cx.hidden = !v; bt.setAttribute('aria-expanded', v); if (v) { q.focus(); carregar(); } };
  bt.addEventListener('click', () => abrir(cx.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cx.hidden) { abrir(false); bt.focus(); } });
  const res = $('#res'); let ped;
  const carregar = () => ped ||= fetch(res.dataset.indice).then(r => r.json()).then(l => l.forEach(([slug, tema, titulo, texto]) => {
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span');
    a.href = res.dataset.raiz + 'noticias/' + slug + '.html'; s.textContent = tema; a.append(s, titulo); li.append(a);
    itens.push({ li, t: limpo(tema + ' ' + titulo + ' ' + texto) }); res.append(li);
  })).then(procurar).catch(() => { ped = null; });
  const procurar = () => {
    const p = limpo(q.value).split(/\s+/).filter(Boolean); let n = 0;
    itens.forEach(x => { const ok = p.every(y => x.t.includes(y)); x.li.hidden = !ok; n += ok; });
    $('#nada').hidden = n > 0 || !itens.length;
  };
  q.addEventListener('input', () => { carregar(); procurar(); });
  // temas
  const bs = $$('[data-f]');
  const filtrar = t => {
    bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.f === t));
    $$('#noticias .peca').forEach(p => p.hidden = !!t && p.dataset.tema !== t);
    const g = $('#noticias .grelha'); if (g) g.classList.toggle('filtrada', !!t);
  };
  bs.forEach(b => b.addEventListener('click', () => filtrar(b.dataset.f)));
  const daHash = () => { const t = location.hash.slice(1); if (bs.some(b => b.dataset.f && b.dataset.f === t)) { filtrar(t); $('#noticias').scrollIntoView(); } };
  addEventListener('hashchange', daHash); if (bs.length) daHash();
  // capa: o painel onde está o rato ou o foco fica aberto
  const ps = $$('.painel'); const ativa = p => ps.forEach(x => x.classList.toggle('aberto', x === p));
  if (ps.length) { ativa(ps[0]); ps.forEach(p => { p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ativa(p); }); p.addEventListener('focus', () => ativa(p)); }); }
  // copiar link
  $$('[data-copiar]').forEach(b => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = 'Link copiado'; } catch { b.textContent = b.dataset.copiar; } }));
})();
