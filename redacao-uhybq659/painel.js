(() => {
  'use strict';
  if (top !== self) { document.documentElement.textContent = ''; return; }
  const REPO = 'sergiomateus36/revistaselo', API = `https://api.github.com/repos/${REPO}/`, GUARDA = 'selo-redacao';
  const TEMAS = ['Política', 'Economia', 'Negócios', 'Empreendedorismo', 'Sociedade', 'Cultura', 'Opinião'];
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let chave = '', noticias = [], atual = null, novaFoto = null, relogio, urlFoto = '', sessao = '';

  const url = new URL('https://github.com/settings/personal-access-tokens/new');
  Object.entries({ name: 'Painel Revista Selo', description: 'Publicar notícias em revistaselo.com', target_name: 'sergiomateus36', expires_in: '90', contents: 'write' }).forEach(([k, v]) => url.searchParams.set(k, v));
  $('#criar').href = url;
  $('#tema').append(...TEMAS.map(t => new Option(t, t)));

  const avisa = (t, erro) => { const a = $('#aviso'); a.textContent = t; a.classList.toggle('erro', !!erro); a.hidden = !t; };
  const mostra = v => { ['ligar', 'entrar', 'lista', 'editar', 'com'].forEach(x => $('#v-' + x).hidden = x !== v); $('#sair').hidden = !chave; scrollTo(0, 0); };
  const ler = () => { try { return JSON.parse(localStorage.getItem(GUARDA)); } catch { return null; } };

  // cifra: a chave só fica guardada depois de cifrada com a palavra-passe
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const d64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
  const texto = s => new TextEncoder().encode(s);
  const derivar = async (p, sal) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 600000 }, await crypto.subtle.importKey('raw', texto(p), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

  const gh = async (cam, op = {}) => {
    const r = await fetch((API + cam).replace(/\/$/, ''), { cache: 'no-store', ...op, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + chave, 'X-GitHub-Api-Version': '2022-11-28' } });
    if (r.ok) return r.status === 204 ? null : r.json();
    const e = new Error(({ 401: 'A chave do GitHub expirou ou foi anulada. Crie uma nova e ligue o painel outra vez.', 403: 'A chave não tem permissão para alterar o site. Confirme "Contents: Read and write" no repositório revistaselo.', 404: 'O repositório não foi encontrado com esta chave. Confirme que escolheu revistaselo.', 409: 'A notícia foi alterada noutro lado. Volte à lista e abra-a de novo.', 422: 'O GitHub recusou os dados. Volte à lista e tente de novo.' })[r.status] || `O GitHub não respondeu como esperado (${r.status}). Tente de novo.`);
    e.estado = r.status; throw e;
  };
  const erro = e => avisa(e instanceof TypeError ? 'Sem ligação à internet. Tente de novo.' : e.message, true);
  const ocupa = async (bts, fn) => { bts.forEach(b => b.disabled = true); try { await fn(); } catch (e) { erro(e); } finally { bts.forEach(b => b.disabled = false); } };

  const bloquear = () => { chave = ''; sessao = ''; noticias = []; atual = novaFoto = null; clearTimeout(relogio); $('#lista').textContent = ''; $('#f-not').reset(); $('#passe').value = ''; avisa(''); mostra(ler() ? 'entrar' : 'ligar'); };
  const adia = () => { if (!chave) return; clearTimeout(relogio); relogio = setTimeout(bloquear, 60 * 60e3); };
  ['pointerdown', 'keydown'].forEach(x => addEventListener(x, adia));
  $('#sair').onclick = bloquear;

  $('#f-ligar').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-ligar button'), async () => {
    if ($('#nova').value !== $('#nova2').value) throw new Error('As duas palavras-passe não são iguais.');
    chave = $('#chave').value.replace(/[^\w]/g, ''); if (!/^github_pat_\w{60,}$/.test(chave)) { chave = ''; throw new Error('A chave não está completa. Começa por github_pat_. Copie-a outra vez no GitHub, com o botão de copiar.'); }
    avisa('A verificar a chave…');
    try {
      const r = await gh(''); if (!r.permissions || !r.permissions.push) throw new Error('Esta chave só permite ler. Mude "Contents" para "Read and write".');
      const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivar($('#nova').value, sal), texto(chave));
      localStorage.setItem(GUARDA, JSON.stringify({ sal: b64(sal), iv: b64(iv), c: b64(new Uint8Array(c)) }));
    } catch (e) { chave = ''; throw e; }
    $('#f-ligar').reset(); adia(); await listar();
  }); };
  $('#f-entrar').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-entrar button'), async () => {
    const g = ler(); avisa('A entrar…');
    try { chave = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d64(g.iv) }, await derivar($('#passe').value, d64(g.sal)), d64(g.c))); }
    catch { throw new Error('Palavra-passe errada.'); }
    $('#passe').value = ''; adia(); await listar();
  }); };
  $('#esquecer').onclick = () => $('#conf-esquecer').hidden = false;
  $('#esquecer-sim').onclick = () => { localStorage.removeItem(GUARDA); $('#conf-esquecer').hidden = true; bloquear(); };

  // lista
  const listar = async () => {
    avisa('A carregar as notícias…');
    const ramo = await gh('git/ref/heads/main'), arv = await gh('git/trees/' + ramo.object.sha + '?recursive=1');
    const fs = arv.tree.filter(f => /^conteudo\/[a-z0-9-]+\.json$/.test(f.path)), res = [];
    for (let i = 0; i < fs.length; i += 10) res.push(...await Promise.all(fs.slice(i, i + 10).map(async f => {
      let v; const k = 'n:' + f.sha; try { v = sessionStorage.getItem(k); } catch {}
      if (!v) { v = new TextDecoder().decode(d64((await gh('git/blobs/' + f.sha)).content)); try { sessionStorage.setItem(k, v); } catch {} }
      try { return { ...JSON.parse(v), sha: f.sha }; } catch { return null; }
    })));
    noticias = res.filter(Boolean).sort((a, b) => (b.publicado || '').localeCompare(a.publicado || ''));
    avisa(''); desenhar(); mostra('lista');
  };
  const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const el = (t, p = {}, ...f) => { const x = Object.assign(document.createElement(t), p); x.append(...f); return x; };
  const desenhar = () => {
    const p = limpo($('#proc').value), v = noticias.filter(n => limpo(n.titulo + ' ' + n.tema).includes(p));
    $('#lista').replaceChildren(...v.map(n => el('li', {}, el('button', { type: 'button', onclick: () => abrir(n) },
      el('img', { src: '../img/' + n.foto + '.jpg', alt: '', loading: 'lazy' }),
      el('span', {}, el('b', { textContent: n.titulo }), n.estado === 'publicada' ? '' : el('span', { className: 'ras', textContent: 'Rascunho, ' }), `${n.tema}, ${n.data.split('-').reverse().join('/')}`)))));
    $('#vazio').hidden = v.length > 0;
  };
  $('#proc').oninput = desenhar;
  $('#criar-nova').onclick = () => abrir(null);
  $('#voltar').onclick = () => { avisa(''); mostra('lista'); };

  // editor
  const contar = () => $$('[data-conta]').forEach(s => { const c = $('#' + s.dataset.conta); s.textContent = `${c.value.length} de ${c.maxLength} caracteres`; });
  $('#f-not').addEventListener('input', contar);
  const abrir = n => {
    atual = n; novaFoto = null; $('#f-not').reset(); avisa(''); $('#conf-apagar').hidden = true;
    $('#ed-tit').textContent = n ? 'Editar notícia' : 'Nova notícia'; $('#apagar').hidden = !n;
    const h = new Date(); $('#data').value = n ? n.data : new Date(h - h.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    if (n) { ['titulo', 'tema', 'resumo', 'alt', 'curto', 'fonte', 'fontes', 'credito'].forEach(k => $('#' + k).value = n[k] || ''); $('#foco').value = n.foco || 'pc'; $('#corpo').value = (n.corpo || []).join('\n\n'); $('#numeros').value = (n.numeros || []).map(x => x.join(' | ')).join('\n'); }
    $('#ver').hidden = !n; if (n) $('#ver').src = '../img/' + n.foto + '.jpg'; else $('#ver').removeAttribute('src');
    $('#rascunho').textContent = n && n.estado === 'publicada' ? 'Tirar do site e guardar' : 'Guardar rascunho'; contar(); mostra('editar');
  };
  // redesenhar a fotografia reduz o peso e retira a localização e outros dados da câmara
  $('#foto').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const im = await createImageBitmap(f), k = Math.min(1, 1400 / im.width, 1400 / im.height), c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) });
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .84)); novaFoto = new Uint8Array(await b.arrayBuffer());
      URL.revokeObjectURL(urlFoto); $('#ver').src = urlFoto = URL.createObjectURL(b); $('#ver').hidden = false;
      avisa(im.width < 900 ? 'A fotografia é pequena e pode ficar desfocada na capa.' : '');
    } catch { novaFoto = null; avisa('Não foi possível abrir esta fotografia. Use JPG ou PNG.', true); }
  };
  const gravar = async (msg, mudancas) => { // um só commit com todos os ficheiros
    const ref = await gh('git/ref/heads/main'), base = await gh('git/commits/' + ref.object.sha), tree = [];
    for (const m of mudancas) tree.push({ path: m.path, mode: '100644', type: 'blob', sha: m.apagar ? null : (await gh('git/blobs', { method: 'POST', body: JSON.stringify({ content: b64(m.dados), encoding: 'base64' }) })).sha });
    const t = await gh('git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
    const c = await gh('git/commits', { method: 'POST', body: JSON.stringify({ message: msg, tree: t.sha, parents: [ref.object.sha] }) });
    await gh('git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) }); return c.sha;
  };
  const esperar = async (sha, fim) => {
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 6000)); if (!chave) return;
      try { if ((await (await fetch('../versao.txt?' + Date.now(), { cache: 'no-store' })).text()).trim().startsWith(sha)) { avisa(fim); return; } } catch {}
    }
    avisa('Ficou guardado, mas o site está a demorar a atualizar. Veja o site daqui a uns minutos.');
  };
  const mexer = async n => {
    // confirma que ninguém mudou a notícia entretanto
    if (n) { const f = await gh('contents/conteudo/' + n.slug + '.json?ref=main'); if (f.sha !== n.sha) { const e = new Error('Esta notícia foi alterada noutro aparelho. Volte à lista e abra-a de novo.'); e.estado = 409; throw e; } }
  };
  $('#f-not').onsubmit = ev => {
    ev.preventDefault(); const estado = (ev.submitter && ev.submitter.value) || 'rascunho';
    ocupa($$('#f-not button'), async () => {
      if (!novaFoto && !atual) throw new Error('Falta a fotografia.');
      const v = k => $('#' + k).value.trim();
      const numeros = v('numeros').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]);
      if (numeros.length > 3 || numeros.some(x => x.length !== 2 || !x[1])) throw new Error('Nos números em destaque, escreva até 3 linhas no formato: 30% | taxa máxima do imposto');
      avisa(estado === 'publicada' ? 'A publicar…' : 'A guardar…');
      let slug = atual && atual.slug;
      if (!slug) { const s = limpo(v('titulo')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '').padEnd(3, '0'); slug = s; for (let i = 2; noticias.some(n => n.slug === slug); i++) slug = s + '-' + i; }
      await mexer(atual);
      if (!atual) { try { await gh('contents/conteudo/' + slug + '.json?ref=main'); slug += '-' + Date.now().toString(36); } catch (e) { if (e.estado !== 404) throw e; } }
      const foto = novaFoto ? slug + '-' + Date.now().toString(36) : atual.foto;
      const { sha: _, ...antes } = atual || {};
      const n = { ...antes, slug, tema: v('tema'), titulo: v('titulo'), data: v('data'), foto, alt: v('alt'), resumo: v('resumo'), corpo: v('corpo').replace(/^(##\s.*)$/gm, '\n$1\n').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean), fonte: v('fonte'), fontes: v('fontes'), credito: v('credito'), curto: v('curto'), foco: v('foco'), numeros, estado, publicado: atual && atual.estado === 'publicada' ? atual.publicado : new Date().toISOString().slice(0, 19) + 'Z' };
      const m = [{ path: `conteudo/${slug}.json`, dados: texto(JSON.stringify(n, null, 1) + '\n') }];
      if (novaFoto) m.push({ path: `img/${foto}.jpg`, dados: novaFoto });
      const estava = atual && atual.estado === 'publicada';
      const sha = await gravar((estado === 'publicada' ? 'Publicar: ' : 'Rascunho: ') + slug, m); novaFoto = null;
      await listar();
      if (estado === 'publicada' || estava) { avisa('Guardado. O site está a atualizar, costuma demorar um a dois minutos…'); esperar(sha, estado === 'publicada' ? 'Já está no site: ' + n.titulo : 'A notícia saiu do site e ficou em rascunho.'); } else avisa('Rascunho guardado.');
    });
  };
  $('#apagar').onclick = () => { $('#conf-apagar').hidden = false; $('#apagar-nao').focus(); };
  $('#apagar-nao').onclick = () => $('#conf-apagar').hidden = true;
  $('#apagar-sim').onclick = () => ocupa($$('#f-not button'), async () => {
    avisa('A apagar…'); const n = atual; await mexer(n);
    const sha = await gravar('Apagar: ' + n.slug, [{ path: `conteudo/${n.slug}.json`, apagar: true }]);
    await listar(); avisa('Notícia apagada. O site está a atualizar…'); esperar(sha, 'A notícia já não está no site.');
  });
  // comentários: a sessão de moderação só existe enquanto a página está aberta
  let cfg = null, filtro = 'todos', saltoCom = 0;
  fetch('../comentarios.json', { cache: 'no-store' }).then(r => r.json()).then(c => { if (c.url && c.chave) { cfg = c; $('#ir-com').hidden = false; } }).catch(() => {});
  const sb = async (cam, corpo) => {
    const r = await fetch(cfg.url + cam, { method: 'POST', headers: { apikey: cfg.chave, 'Content-Type': 'application/json', ...(sessao ? { Authorization: 'Bearer ' + sessao } : {}) }, body: JSON.stringify(corpo) });
    if (r.ok) return r.status === 204 ? null : r.json(); const e = await r.json().catch(() => ({}));
    if (cam.startsWith('/auth')) throw new Error('E-mail ou palavra-passe errados.');
    if (r.status === 401) { sessao = ''; abrirCom(); throw new Error('A sessão terminou. Entre de novo.'); }
    throw new Error(e.code === '42501' ? 'Este utilizador não tem permissão para moderar.' : e.message || 'Os comentários não responderam. Tente de novo.');
  };
  const abrirCom = () => { $('#f-com').hidden = !!sessao; $('#com-painel').hidden = !sessao; mostra('com'); };
  const verCom = async novo => {
    if (novo) { saltoCom = 0; $('#com-lista').textContent = ''; }
    const l = await sb('/rest/v1/rpc/mod_listar', { p_filtro: filtro, p_salto: saltoCom }); saltoCom += 30;
    $('#com-lista').append(...l.map(linha)); $('#com-mais').hidden = l.length < 30; $('#com-vazio').hidden = $('#com-lista').children.length > 0;
  };
  const verSub = async () => {
    const l = await sb('/rest/v1/rpc/mod_subscritores', {}), at = l.filter(s => s.estado === 'ativo');
    $('#com-lista').textContent = ''; $('#com-vazio').hidden = $('#com-mais').hidden = true; $('#sub').hidden = false;
    $('#sub-total').textContent = at.length === 1 ? '1 subscritor ativo.' : `${at.length} subscritores ativos.`; $('#sub-csv').hidden = !at.length;
    $('#sub-csv').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeffemail;data;cancelar\n' + at.map(s => `${s.email};${s.criado.slice(0, 10)};https://revistaselo.com/cancelar.html#${s.codigo}`).join('\n')], { type: 'text/csv' })), download: 'subscritores-selo.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
    $('#sub-lista').replaceChildren(...l.map(s => { const li = el('li', { className: 'com' }), ap = el('button', { type: 'button', className: 'per', textContent: 'Apagar' }); let certo = false; ap.onclick = () => { if (!certo) { certo = true; ap.textContent = 'Confirmar: apagar de vez'; return; } ocupa([ap], async () => { await sb('/rest/v1/rpc/mod_apagar_subscritor', { p_id: s.id }); avisa('Subscritor apagado.'); await verSub(); }); }; li.append(el('p', {}, el('b', { textContent: s.email }), el('span', { textContent: new Date(s.criado).toLocaleDateString('pt') + (s.estado === 'saiu' ? ', cancelou' : '') })), ap); return li; }));
  };
  const linha = c => {
    const li = el('li', { className: 'com' }), n = noticias.find(x => x.slug === c.slug), faz = (t, fn, cl) => { const b = el('button', { type: 'button', textContent: t, className: cl || '' }); b.onclick = () => ocupa([b], fn); return b; };
    const estado = (e, msg) => async () => { await sb('/rest/v1/rpc/mod_estado', { p_id: c.id, p_estado: e }); avisa(msg); if (e === 'apagar') li.remove(); else { c.estado = e; li.replaceWith(linha(c)); } };
    const resp = el('form', { hidden: true }, el('label', {}, 'Resposta da redação', el('textarea', { rows: 3, maxLength: 1000, required: true })), el('button', { className: 'pri', textContent: 'Publicar resposta' }));
    resp.onsubmit = ev => { ev.preventDefault(); ocupa([resp.querySelector('button')], async () => { await sb('/rest/v1/rpc/mod_responder', { p_id: c.id, p_texto: resp.querySelector('textarea').value }); resp.reset(); resp.hidden = true; avisa('Resposta publicada como Revista Selo.'); }); };
    const ap = faz('Apagar', async () => { ap.replaceWith(faz('Confirmar: apagar de vez', estado('apagar', 'Comentário apagado, com as respostas que tinha.'), 'per')); }, 'per');
    li.append(el('p', {}, el('b', { textContent: c.nome }), el('span', { textContent: `${new Date(c.criado).toLocaleString('pt')}, em ${n ? n.titulo : c.slug}` })), el('p', { className: 'txt', textContent: c.texto }),
      c.estado === 'oculto' || c.denuncias ? el('p', { className: 'ras', textContent: [c.estado === 'oculto' ? 'Escondido do site' : '', c.denuncias ? `Denúncias: ${c.denuncias}` : ''].filter(Boolean).join('. ') }) : '',
      el('div', { className: 'acoes' }, c.oficial ? '' : faz('Responder', async () => { resp.hidden = !resp.hidden; if (!resp.hidden) resp.querySelector('textarea').focus(); }), c.estado === 'oculto' ? faz('Voltar a mostrar', estado('aprovado', 'O comentário voltou ao site.')) : faz('Esconder', estado('oculto', 'O comentário já não aparece no site.')), c.denuncias && c.estado === 'visivel' ? faz('Manter e fechar denúncias', estado('aprovado', 'Comentário mantido.')) : '', ap), resp);
    return li;
  };
  $('#ir-com').onclick = () => { avisa(''); abrirCom(); if (sessao) ocupa([$('#ir-com')], () => verCom(true)); };
  $('#com-voltar').onclick = () => { avisa(''); mostra('lista'); };
  $('#com-mais').onclick = () => ocupa([$('#com-mais')], () => verCom());
  $$('[data-cf]').forEach(b => b.onclick = () => { filtro = b.dataset.cf; $('#sub').hidden = true; $('#ir-sub').setAttribute('aria-pressed', 'false'); $$('[data-cf]').forEach(x => x.setAttribute('aria-pressed', x === b)); ocupa($$('[data-cf]'), () => verCom(true)); });
  $('#ir-sub').onclick = () => { $$('[data-cf]').forEach(x => x.setAttribute('aria-pressed', 'false')); $('#ir-sub').setAttribute('aria-pressed', 'true'); ocupa([$('#ir-sub')], verSub); };
  $('#f-com').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-com button'), async () => {
    avisa(''); const r = await sb('/auth/v1/token?grant_type=password', { email: $('#com-mail').value.trim(), password: $('#com-passe').value }); $('#com-passe').value = ''; sessao = r.access_token; abrirCom();
    try { await verCom(true); } catch (e) { sessao = ''; abrirCom(); throw e; }
  }); };
  $('#sair').addEventListener('click', () => { sessao = ''; $('#com-lista').textContent = ''; $('#sub-lista').textContent = ''; $('#sub').hidden = true; });

  bloquear();
})();
