(() => {
  'use strict';
  const cx = document.querySelector('#comentarios'); if (!cx) return;
  const { url, chave, slug } = cx.dataset, POR = 20;
  const el = (t, p = {}, ...f) => { const x = document.createElement(t); for (const [k, v] of Object.entries(p)) k in x ? x[k] = v : x.setAttribute(k, v); x.append(...f.filter(v => v !== null && v !== undefined)); return x; };
  const bt = (texto, onclick, p = {}) => el('button', { type: 'button', textContent: texto, onclick, ...p });
  const rpc = async (nome, corpo) => {
    let r; try { r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); } catch { throw new Error('Sem ligação à internet. O seu texto continua aqui, tente de novo.'); }
    if (r.ok) return r.status === 204 ? null : r.json();
    const e = await r.json().catch(() => ({})); throw new Error(e.code === 'P0001' ? e.message : 'Os comentários não estão disponíveis agora. Tente daqui a uns minutos.');
  };
  const rtf = new Intl.RelativeTimeFormat('pt', { numeric: 'auto' });
  const quando = s => { const d = new Date(s), m = Math.max(0, (Date.now() - d) / 6e4); return m < 1 ? 'agora' : m < 60 ? rtf.format(-Math.floor(m), 'minute') : m < 1440 ? rtf.format(-Math.floor(m / 60), 'hour') : m < 10080 ? rtf.format(-Math.floor(m / 1440), 'day') : d.toLocaleDateString('pt', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const guardado = v => { try { if (v === undefined) return localStorage.getItem('selo-nome') || ''; localStorage.setItem('selo-nome', v); } catch { return ''; } };
  let ordem = 'recentes', salto = 0, total = 0, vistos = new Set(), aberto = null, pedido = 0;

  const formulario = (alvo, feito) => {
    const id = 'c' + (alvo ? alvo.id : 0), aviso = el('p', { className: 'c-aviso', role: 'status' });
    const nome = el('input', { id: id + 'n', maxLength: 40, required: true, autocomplete: 'nickname', value: guardado() }), txt = el('textarea', { id: id + 't', maxLength: 1000, required: true, rows: alvo ? 3 : 4 }), conta = el('span', { className: 'c-conta' });
    const enviar = el('button', { className: 'bt', textContent: alvo ? 'Publicar resposta' : 'Publicar comentário' });
    txt.oninput = () => { conta.textContent = txt.value.length > 800 ? `${1000 - txt.value.length} caracteres disponíveis` : ''; };
    const f = el('form', { className: 'c-form' }, el('label', { htmlFor: id + 'n' }, 'Nome'), nome, el('label', { htmlFor: id + 't' }, alvo ? `Resposta a ${alvo.nome}` : 'Comentário'), txt, conta, aviso, el('div', { className: 'c-acoes' }, enviar, alvo ? bt('Cancelar', () => fechar(), { className: 'c-lig' }) : null));
    f.onsubmit = async ev => {
      ev.preventDefault(); enviar.disabled = true; aviso.textContent = '';
      try { const c = await rpc('comentar', { p_slug: slug, p_nome: nome.value, p_texto: txt.value, p_responde: alvo ? alvo.id : null }); guardado(c.nome); const n0 = document.getElementById('c0n'); if (!n0.value) n0.value = c.nome; txt.value = ''; txt.oninput(); mudarTotal(1); feito(c); }
      catch (e) { aviso.textContent = e.message; } finally { enviar.disabled = false; }
    };
    f.foco = () => (nome.value ? txt : nome).focus(); return f;
  };
  const fechar = () => { if (aberto) { const b = aberto.botao; aberto.form.remove(); aberto = null; b.setAttribute('aria-expanded', 'false'); b.focus(); } };

  const corpo = (c, aoResponder) => {
    const resp = bt('Responder', () => {
      if (aberto && aberto.botao === resp) return fechar(); fechar();
      const f = formulario(c, n => { fechar(); aoResponder(n); }); acoes.after(f); aberto = { form: f, botao: resp }; resp.setAttribute('aria-expanded', 'true'); f.foco();
    }, { 'aria-expanded': 'false' });
    const den = c.oficial ? null : bt('Denunciar', () => { den.replaceWith(conf); sim.focus(); }), sim = bt('Confirmar denúncia', async () => { try { await rpc('denunciar', { p_id: c.id }); conf.textContent = 'Denúncia enviada à redação.'; } catch (e) { conf.textContent = e.message; } }), conf = el('span', { role: 'status' }, sim, ' ', bt('Cancelar', () => { conf.replaceWith(den); den.focus(); }));
    const acoes = el('div', { className: 'c-acoes' }, resp, den);
    return el('div', { className: 'c-corpo' + (c.oficial ? ' oficial' : ''), id: 'comentario-' + c.id, tabIndex: -1 }, el('p', { className: 'c-quem' }, el('b', {}, c.nome), c.oficial ? el('span', { className: 'c-red' }, 'Redação') : null, el('time', { dateTime: c.criado, title: new Date(c.criado).toLocaleString('pt') }, quando(c.criado))),
      el('p', { className: 'c-texto' }, c.a ? el('span', { className: 'c-a' }, `Em resposta a ${c.a}: `) : null, c.texto), acoes);
  };
  const chegar = n => { const x = document.getElementById('comentario-' + n.id); if (x) { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } };

  const debate = c => {
    const ul = el('ul', { className: 'c-respostas' }), mais = bt('', async () => {
      mais.disabled = true; try { const l = await rpc('listar_respostas', { p_pai: c.id, p_depois: ultimo }); l.forEach(r => { ultimo = r.id; junta(r); }); if (!l.length) c.nr = ids.size; } catch (e) { mais.textContent = e.message; mais.disabled = false; return; } mais.disabled = false; rotulo();
    }, { className: 'c-lig c-mais' });
    const ids = new Set(); let ultimo = 0;
    const junta = r => { if (ids.has(r.id)) return; ids.add(r.id); ul.append(el('li', {}, corpo(r, nova))); };
    const rotulo = () => { const f = c.nr - ids.size; mais.hidden = f <= 0; mais.textContent = f === 1 ? 'Ver mais 1 resposta' : `Ver mais ${f} respostas`; ul.hidden = !ids.size; };
    const nova = n => { c.nr++; junta(n); rotulo(); chegar(n); };
    c.respostas.forEach(r => { ultimo = r.id; junta(r); }); rotulo();
    return el('li', { className: 'c-debate' }, corpo(c, nova), ul, mais);
  };

  const titulo = el('h2', { id: 'h-com' }, 'Comentários'), lista = el('ul', { className: 'c-lista' }), estado = el('p', { className: 'c-estado', role: 'status' }), ver = bt('Ver mais comentários', () => carregar(), { className: 'bt claro', hidden: true });
  const mudarTotal = d => { total += d; titulo.textContent = total ? `Comentários (${total})` : 'Comentários'; ord.hidden = total < 2; };
  const ord = el('div', { className: 'filtros', role: 'group', 'aria-label': 'Ordenar comentários', hidden: true }, ...[['recentes', 'Mais recentes'], ['debatidos', 'Mais debatidos']].map(([v, t]) => bt(t, ev => { ordem = v; [...ord.children].forEach(b => b.setAttribute('aria-pressed', b === ev.target)); carregar(true); }, { 'aria-pressed': String(v === ordem) })));
  const carregar = async novo => {
    const eu = ++pedido; if (novo) salto = 0; ver.disabled = true; estado.textContent = lista.children.length ? '' : 'A carregar os comentários…';
    try {
      const r = await rpc('listar_comentarios', { p_slug: slug, p_ordem: ordem, p_salto: salto }); if (eu !== pedido) return;
      if (novo) { aberto = null; vistos.clear(); lista.textContent = ''; }
      r.lista.forEach(c => { if (!vistos.has(c.id)) { vistos.add(c.id); lista.append(debate(c)); } });
      salto += POR; total = r.total; mudarTotal(0); ver.hidden = !r.mais; estado.textContent = total ? '' : 'Ainda não há comentários. Comece o debate.';
    } catch (e) { if (eu === pedido) { estado.textContent = e.message; ver.hidden = false; } } ver.disabled = false;
  };
  const novo = formulario(null, c => { c.respostas = []; vistos.add(c.id); lista.prepend(debate(c)); estado.textContent = ''; chegar(c); });
  cx.append(el('header', {}, titulo, ord), el('p', { className: 'c-regras' }, 'Debata as ideias, não ataque as pessoas. O nome e o comentário ficam públicos.'), novo, estado, lista, ver); cx.hidden = false;
  // só pede os comentários quando o leitor se aproxima deles
  const ob = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { ob.disconnect(); carregar(true); } }, { rootMargin: '600px' }); ob.observe(cx);
})();
