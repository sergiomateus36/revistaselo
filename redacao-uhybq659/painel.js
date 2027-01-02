(() => {
  'use strict';
  if (top !== self) { document.documentElement.textContent = ''; return; }
  const REPO = 'sergiomateus36/revistaselo', API = `https://api.github.com/repos/${REPO}/`, GUARDA = 'selo-redacao';
  const TEMAS = ['Política', 'Economia', 'Negócios', 'Empreendedorismo', 'Sociedade', 'Cultura', 'Opinião'];
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let chave = '', noticias = [], atual = null, novaFoto = null, relogio, urlFoto = '', sessao = '', renova = '', segredo = '', fator = null, conta = '';

  const url = new URL('https://github.com/settings/personal-access-tokens/new');
  Object.entries({ name: 'Painel Revista Selo', description: 'Publicar notícias em revistaselo.com', target_name: 'sergiomateus36', expires_in: '90', contents: 'write' }).forEach(([k, v]) => url.searchParams.set(k, v));
  $('#criar').href = $('.criar').href = url;
  $('#tema').append(...TEMAS.map(t => new Option(t, t)));

  const avisa = (t, erro) => { const a = $('#aviso'); a.textContent = t; a.classList.toggle('erro', !!erro); a.hidden = !t; };
  const mostra = v => { ['ligar', 'entrar', 'codigo', 'antiga', 'lista', 'editar', 'com', 'an', 'ped'].forEach(x => $('#v-' + x).hidden = x !== v); $('#sair').hidden = $('#menu').hidden = !chave; [['not', ['lista', 'editar']], ['an', ['an']], ['com', ['com']], ['ped', ['ped']]].forEach(([b, vs]) => { const x = $('#ir-' + b); if (vs.includes(v)) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }); scrollTo(0, 0); };
  const ler = () => { try { return JSON.parse(localStorage.getItem(GUARDA)); } catch { return null; } };

  // cifra: a chave do GitHub fica guardada neste aparelho, cifrada com um segredo que a base de dados só entrega a quem entrou com palavra-passe e código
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
  const erro = e => { if (e.estado === 403 && chave) { avisa('Não ficou guardado: a chave do GitHub só permite ler. Troque-a aqui em baixo e guarde outra vez.', true); $('#f-troca').hidden = false; scrollTo(0, 0); return; } avisa(e instanceof TypeError ? 'Sem ligação à internet. Tente de novo.' : e.message, true); };
  const ocupa = async (bts, fn) => { bts.forEach(b => b.disabled = true); try { await fn(); } catch (e) { erro(e); } finally { bts.forEach(b => b.disabled = false); } };

  const bloquear = () => {
    if (sessao && cfg) fetch(cfg.url + '/auth/v1/logout?scope=local', { method: 'POST', keepalive: true, headers: { apikey: cfg.chave, Authorization: 'Bearer ' + sessao } }).catch(() => {});
    chave = sessao = renova = segredo = conta = ''; fator = null; noticias = []; atual = novaFoto = null; clearTimeout(relogio); $('#lista').textContent = ''; $('#qr').removeAttribute('src'); $('#qr-chave').textContent = ''; $('#qr-abrir').removeAttribute('href');
    ['#f-not', '#f-entrar', '#f-codigo', '#f-ligar', '#f-antiga', '#f-troca'].forEach(f => $(f).reset()); avisa(''); $('#f-troca').hidden = true; mostra('entrar');
  };
  const adia = () => { if (!sessao) return; clearTimeout(relogio); relogio = setTimeout(bloquear, 60 * 60e3); };
  ['pointerdown', 'keydown'].forEach(x => addEventListener(x, adia));
  $('#sair').onclick = bloquear;

  // o GitHub diz o que a conta pode fazer, não o que a chave pode: a única prova é tentar gravar um texto solto, que não muda o site
  const provaChave = async () => { const r = await gh(''); if (!r || !r.permissions) throw new Error('O repositório não foi encontrado com esta chave.'); try { await gh('git/blobs', { method: 'POST', body: JSON.stringify({ content: 'prova', encoding: 'utf-8' }) }); } catch (e) { if (e.estado === 403 || e.estado === 404) throw new Error('Esta chave só permite ler. No GitHub, mude "Contents" para "Read and write".'); throw e; } };
  const guardaChave = async () => { const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivar(segredo, sal), texto(chave)); localStorage.setItem(GUARDA, JSON.stringify({ v: 2, sal: b64(sal), iv: b64(iv), c: b64(new Uint8Array(c)) })); };
  const abreChave = async (g, com) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d64(g.iv) }, await derivar(com, d64(g.sal)), d64(g.c)));
  const limpaChave = v => { const k = v.replace(/[^\w]/g, ''); if (!/^github_pat_\w{60,}$/.test(k)) throw new Error('A chave não está completa. Começa por github_pat_. Copie-a outra vez no GitHub, com o botão de copiar.'); return k; };
  $('#t-nao').onclick = () => { $('#f-troca').reset(); $('#f-troca').hidden = true; avisa(''); };
  $('#f-troca').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-troca button'), async () => {
    const nova = limpaChave($('#t-chave').value), antes = chave; avisa('A verificar…');
    chave = nova; try { await provaChave(); await guardaChave(); } catch (e) { chave = antes; throw e; }
    $('#f-troca').reset(); $('#f-troca').hidden = true; avisa('Chave trocada. Já pode guardar.');
  }); };
  $('#f-ligar').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-ligar button'), async () => {
    chave = limpaChave($('#chave').value); avisa('A verificar a chave…');
    try { await provaChave(); await guardaChave(); } catch (e) { chave = ''; throw e; }
    $('#f-ligar').reset(); await listar();
  }); };

  // entrada: e-mail, palavra-passe e código do telemóvel. Sem o código, a base de dados não entrega nada
  $('#f-entrar').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-entrar button'), async () => {
    avisa('A entrar…'); await lerCfg(); conta = $('#mail').value.trim(); sessao = '';
    const r = await sb('/auth/v1/token?grant_type=password', { email: conta, password: $('#passe').value }); $('#passe').value = ''; sessao = r.access_token; renova = r.refresh_token; adia();
    const fs = ((r.user && r.user.factors) || []).filter(f => f.factor_type === 'totp'), pronto = fs.find(f => f.status === 'verified'); $('#qr-caixa').hidden = !!pronto; $('#cod-tit').textContent = pronto ? 'Código do autenticador' : 'Ligar o Google Authenticator';
    if (pronto) fator = pronto.id; else {
      for (const f of fs) await sb('/auth/v1/factors/' + f.id, undefined, 'DELETE');
      const n = await sb('/auth/v1/factors', { factor_type: 'totp', friendly_name: 'Redação ' + Date.now().toString(36), issuer: 'Revista Selo' }); fator = n.id;
      $('#qr').src = n.totp.qr_code.startsWith('data:image/svg+xml') ? n.totp.qr_code : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(n.totp.qr_code);
      $('#qr-chave').textContent = n.totp.secret.replace(/(.{4})(?=.)/g, '$1 '); if (/^otpauth:\/\/totp\//.test(n.totp.uri)) $('#qr-abrir').href = n.totp.uri;
    }
    avisa(''); mostra('codigo'); $('#codigo').focus();
  }); };
  $('#f-codigo').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-codigo button'), async () => {
    const code = $('#codigo').value.replace(/\D/g, ''); if (code.length !== 6) throw new Error('O código tem 6 algarismos.'); avisa('A verificar…');
    const d = await sb('/auth/v1/factors/' + fator + '/challenge', {}), r = await sb('/auth/v1/factors/' + fator + '/verify', { challenge_id: d.id, code });
    sessao = r.access_token; renova = r.refresh_token; $('#f-codigo').reset(); $('#qr').removeAttribute('src'); $('#qr-chave').textContent = ''; $('#qr-abrir').removeAttribute('href');
    segredo = await sb('/rest/v1/rpc/mod_segredo', {}); const g = ler(); avisa('');
    if (!g) return mostra('ligar'); if (g.v !== 2) return mostra('antiga');
    try { chave = await abreChave(g, segredo); } catch { localStorage.removeItem(GUARDA); avisa('A chave guardada neste aparelho já não serve. Ligue o painel outra vez.', true); return mostra('ligar'); }
    await listar();
  }); };
  $$('.recua').forEach(b => b.onclick = bloquear);
  // quem já usava o painel escreve a palavra-passe antiga uma última vez, para não ter de criar outra chave
  $('#f-antiga').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-antiga button'), async () => {
    avisa('A verificar…'); try { chave = await abreChave(ler(), $('#antiga').value); } catch { throw new Error('Essa não é a palavra-passe antiga do painel.'); }
    await guardaChave(); $('#f-antiga').reset(); await listar();
  }); };
  $('#antiga-nao').onclick = () => { localStorage.removeItem(GUARDA); avisa(''); mostra('ligar'); };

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
  const LUA = { timeZone: 'Africa/Luanda', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' };
  const agora = () => new Date().toISOString().slice(0, 19) + 'Z', qual = n => n.estado !== 'publicada' ? 'rascunho' : n.publicado > agora() ? 'marcada' : 'fora';
  const luanda = iso => new Date(Date.parse(iso) + 36e5).toISOString().slice(0, 16); // Luanda está sempre uma hora à frente de UTC
  let aba = 'fora';
  // muda só o estado ou a hora, sem abrir o editor
  const mudar = async (n, novo, msg, fim) => { avisa('A guardar…'); await mexer(n); const { sha: _, ...x } = n; const sha = await gravar(msg + n.slug, [{ path: `conteudo/${n.slug}.json`, dados: texto(JSON.stringify({ ...x, ...novo }, null, 1) + '\n') }]); await listar(); avisa('Guardado. O site está a atualizar…'); esperar(sha, fim); };
  const marcada = n => {
    const li = el('li', { className: 'ag' }), faz = (t, fn, c) => { const b = el('button', { type: 'button', textContent: t, className: c || '' }); b.onclick = () => ocupa([...li.querySelectorAll('button')], fn); return b; };
    const pede = (t, sim, fn) => { const b = faz(t, async () => b.replaceWith(faz(sim, fn, 'per')), 'per'); return b; };
    li.append(el('div', {}, el('img', { src: '../img/' + n.foto + '.jpg', alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: n.titulo }), `${n.tema}, sai ${new Date(n.publicado).toLocaleString('pt', LUA)}`)),
      el('div', { className: 'acoes' }, faz('Editar ou mudar a hora', async () => abrir(n)), faz('Publicar agora', () => mudar(n, { publicado: agora(), data: luanda(agora()).slice(0, 10) }, 'Publicar já: ', 'Já está no site: ' + n.titulo)),
        pede('Cancelar', 'Confirmar: passar a rascunho', () => mudar(n, { estado: 'rascunho' }, 'Cancelar agendamento: ', 'Agendamento cancelado. A matéria está em Rascunhos.')),
        pede('Apagar', 'Confirmar: apagar de vez', async () => { avisa('A apagar…'); await mexer(n); await gravar('Apagar: ' + n.slug, [{ path: `conteudo/${n.slug}.json`, apagar: true }]); await listar(); avisa('Matéria apagada. Não vai sair no site.'); })));
    return li;
  };
  const desenhar = () => {
    const p = limpo($('#proc').value), v = noticias.filter(n => qual(n) === aba && limpo(n.titulo + ' ' + n.tema).includes(p));
    if (aba === 'marcada') v.reverse();
    const nomes = { fora: 'No site', marcada: 'Agendadas', rascunho: 'Rascunhos' };
    $$('[data-e]').forEach(b => { b.textContent = `${nomes[b.dataset.e]} (${noticias.filter(n => qual(n) === b.dataset.e).length})`; b.setAttribute('aria-pressed', b.dataset.e === aba); });
    $('#nota-ag').hidden = aba !== 'marcada';
    $('#lista').replaceChildren(...v.map(n => aba === 'marcada' ? marcada(n) : el('li', {}, el('button', { type: 'button', onclick: () => abrir(n) },
      el('img', { src: '../img/' + n.foto + '.jpg', alt: '', loading: 'lazy' }),
      el('span', {}, el('b', { textContent: n.titulo }), `${n.tema}, ${n.data.split('-').reverse().join('/')}`)))));
    $('#vazio').hidden = v.length > 0;
  };
  $('#proc').oninput = desenhar;
  $$('[data-e]').forEach(b => b.onclick = () => { aba = b.dataset.e; desenhar(); });
  $('#criar-nova').onclick = () => abrir(null);
  $('#ir-not').onclick = () => { avisa(''); mostra('lista'); };
  $('#voltar').onclick = () => { avisa(''); mostra('lista'); };

  // editor
  const contar = () => $$('[data-conta]').forEach(s => { const c = $('#' + s.dataset.conta); s.textContent = `${c.value.length} de ${c.maxLength} caracteres`; });
  $('#f-not').addEventListener('input', contar);
  const saida = () => Date.parse($('#hora').value + ':00Z') - 36e5; // a hora escrita é a de Luanda
  const verHora = () => { const f = saida() > Date.now() + 12e4; $('#publicar').textContent = f ? 'Agendar' : 'Publicar'; $('#n-hora').textContent = f ? 'Sai sozinha no site a esta hora de Luanda. Nas redes, marque a mesma hora.' : 'Hora de Luanda. Para agendar, escolha uma hora mais à frente.'; };
  $('#hora').oninput = verHora;
  const abrir = n => {
    atual = n; novaFoto = null; $('#f-not').reset(); avisa(''); $('#conf-apagar').hidden = true;
    $('#ed-tit').textContent = n ? 'Editar notícia' : 'Nova notícia'; $('#apagar').hidden = !n;
    $('#hora').value = luanda(n && n.estado === 'publicada' ? n.publicado : agora());
    if (n) { ['titulo', 'tema', 'resumo', 'alt', 'curto', 'fonte', 'fontes', 'credito'].forEach(k => $('#' + k).value = n[k] || ''); $('#foco').value = n.foco || 'pc'; $('#corpo').value = (n.corpo || []).join('\n\n'); $('#numeros').value = (n.numeros || []).map(x => x.join(' | ')).join('\n'); }
    $('#ver').hidden = !n; if (n) $('#ver').src = '../img/' + n.foto + '.jpg'; else $('#ver').removeAttribute('src');
    const m = n && qual(n) === 'marcada'; verHora();
    $('#rascunho').textContent = m ? 'Cancelar agendamento e guardar' : n && n.estado === 'publicada' ? 'Tirar do site e guardar' : 'Guardar rascunho'; contar(); mostra('editar');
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
      const quando = saida(), marca = estado === 'publicada' && quando > Date.now() + 12e4, igual = atual && luanda(atual.publicado) === v('hora'); if (!quando) throw new Error('Escolha o dia e a hora em que a matéria sai.');
      avisa(marca ? 'A agendar…' : estado === 'publicada' ? 'A publicar…' : 'A guardar…');
      let slug = atual && atual.slug;
      if (!slug) { const s = limpo(v('titulo')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '').padEnd(3, '0'); slug = s; for (let i = 2; noticias.some(n => n.slug === slug); i++) slug = s + '-' + i; }
      await mexer(atual);
      if (!atual) { try { await gh('contents/conteudo/' + slug + '.json?ref=main'); slug += '-' + Date.now().toString(36); } catch (e) { if (e.estado !== 404) throw e; } }
      const foto = novaFoto ? slug + '-' + Date.now().toString(36) : atual.foto;
      const { sha: _, ...antes } = atual || {};
      const n = { ...antes, slug, tema: v('tema'), titulo: v('titulo'), data: v('hora').slice(0, 10), foto, alt: v('alt'), resumo: v('resumo'), corpo: v('corpo').replace(/^(##\s.*)$/gm, '\n$1\n').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean), fonte: v('fonte'), fontes: v('fontes'), credito: v('credito'), curto: v('curto'), foco: v('foco'), numeros, estado, publicado: igual && qual(atual) !== 'rascunho' ? atual.publicado : marca || (atual && qual(atual) === 'fora') ? new Date(quando).toISOString().slice(0, 19) + 'Z' : agora() };
      const m = [{ path: `conteudo/${slug}.json`, dados: texto(JSON.stringify(n, null, 1) + '\n') }];
      if (novaFoto) m.push({ path: `img/${foto}.jpg`, dados: novaFoto });
      const estava = atual && qual(atual) === 'fora';
      const sha = await gravar((marca ? 'Agendar: ' : estado === 'publicada' ? 'Publicar: ' : 'Rascunho: ') + slug, m); novaFoto = null;
      aba = qual(n); await listar();
      if (marca) return avisa('Agendado. Sai ' + new Date(quando).toLocaleString('pt', LUA) + ', hora de Luanda.');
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
  // base de dados: a sessão só existe na memória, enquanto a página está aberta
  let cfg = null, filtro = 'todos', saltoCom = 0;
  const lerCfg = async () => { if (cfg) return; const c = await (await fetch('../comentarios.json', { cache: 'no-store' })).json(); if (!c.url || !c.chave) throw new Error('Falta a ligação à base de dados.'); cfg = c; $('#ir-com').hidden = false; };
  const sb = async (cam, corpo, metodo = 'POST', outra) => {
    const r = await fetch(cfg.url + cam, { method: metodo, headers: { apikey: cfg.chave, 'Content-Type': 'application/json', ...(sessao ? { Authorization: 'Bearer ' + sessao } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    if (r.ok) return r.status === 204 ? null : r.json().catch(() => null); const e = await r.json().catch(() => ({})), cod = e.error_code || e.code;
    if (r.status === 429) throw new Error('Tentativas a mais. Espere 5 minutos e tente de novo.');
    if (cam.startsWith('/auth/v1/token?grant_type=password')) throw new Error('E-mail ou palavra-passe errados.');
    if (cam.endsWith('/verify') && r.status < 500 && r.status !== 401) throw new Error('Código errado ou fora de prazo. Escreva o que aparece agora no Google Authenticator.');
    if (r.status === 401 && cod !== '42501' && !outra && renova) { // a sessão dura uma hora e renova-se sozinha enquanto trabalha
      const n = await fetch(cfg.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: cfg.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: renova }) });
      if (n.ok) { const x = await n.json(); sessao = x.access_token; renova = x.refresh_token; return sb(cam, corpo, metodo, true); }
    }
    if (r.status === 401 && cod !== '42501') { avisa('A sessão terminou.'); const x = new Error('A sessão terminou. Copie o que estava a escrever, carregue em Bloquear e entre de novo.'); throw x; }
    throw new Error(cod === '42501' ? 'Esta conta não tem permissão para entrar na redação.' : cam.startsWith('/auth') ? 'A entrada não respondeu como esperado. Tente de novo.' : e.message || 'A base de dados não respondeu. Tente de novo.');
  };
  const abrirCom = () => mostra('com');
  const verCom = async novo => {
    if (novo) { saltoCom = 0; $('#com-lista').textContent = ''; }
    const l = await sb('/rest/v1/rpc/mod_listar', { p_filtro: filtro, p_salto: saltoCom }); saltoCom += 30;
    $('#com-lista').append(...l.map(linha)); $('#com-mais').hidden = l.length < 30; $('#com-vazio').hidden = $('#com-lista').children.length > 0;
  };
  const verSub = async () => {
    const l = await sb('/rest/v1/rpc/mod_subscritores', {}), at = l.filter(s => s.estado === 'ativo');
    $('#com-lista').textContent = ''; $('#com-vazio').hidden = $('#com-mais').hidden = true; $('#sub').hidden = false;
    $('#sub-total').textContent = at.length === 1 ? '1 subscritor ativo.' : `${at.length} subscritores ativos.`; $('#sub-csv').hidden = !at.length;
    $('#sub-csv').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeffemail;data;cancelar\n' + at.map(s => `${/^[=+\-@]/.test(s.email) ? "'" : ''}${s.email};${s.criado.slice(0, 10)};https://revistaselo.com/cancelar.html#${s.codigo}`).join('\n')], { type: 'text/csv' })), download: 'subscritores-selo.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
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
  $('#ir-com').onclick = () => { avisa(''); abrirCom(); ocupa([$('#ir-com')], () => verCom(true)); };
  $('#com-voltar').onclick = () => { avisa(''); mostra('lista'); };
  $('#com-mais').onclick = () => ocupa([$('#com-mais')], () => verCom());
  $$('[data-cf]').forEach(b => b.onclick = () => { filtro = b.dataset.cf; $('#sub').hidden = true; $('#ir-sub').setAttribute('aria-pressed', 'false'); $$('[data-cf]').forEach(x => x.setAttribute('aria-pressed', x === b)); ocupa($$('[data-cf]'), () => verCom(true)); });
  $('#ir-sub').onclick = () => { $$('[data-cf]').forEach(x => x.setAttribute('aria-pressed', 'false')); $('#ir-sub').setAttribute('aria-pressed', 'true'); ocupa([$('#ir-sub')], verSub); };
  // publicidade: campanhas e Google ficam em anuncios.json; pedidos e números ficam na base de dados
  let pub = null, pubSha = '', camp = null, fotoAn = null, urlAn = '';
  const lerPub = async () => { const r = await gh('contents/anuncios.json?ref=main'); pubSha = r.sha; pub = JSON.parse(new TextDecoder().decode(d64(r.content))); pub.campanhas = pub.campanhas || []; pub.google = pub.google || { ativo: false, editor: '', blocos: {} }; };
  const gravarPub = async (msg, fim, mais = []) => {
    if ((await gh('contents/anuncios.json?ref=main')).sha !== pubSha) throw new Error('A publicidade foi alterada noutro aparelho. Volte às notícias e entre de novo.');
    const sha = await gravar(msg, [{ path: 'anuncios.json', dados: texto(JSON.stringify(pub, null, 1) + '\n') }, ...mais]); await lerPub(); avisa('Guardado. O site está a atualizar…'); esperar(sha, fim);
  };
  const SITIOS = { inicio: 'página inicial', artigo: 'meio das matérias', fim: 'fim das matérias' }, dia = d => d.split('-').reverse().join('/');
  const parte = a => { ['campanhas', 'google'].forEach(x => $('#a-' + x).hidden = x !== a); $('#f-an').hidden = true; $$('[data-a]').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === a)); };
  const verCamp = async () => {
    parte('campanhas'); const h = luanda(agora()).slice(0, 10); let num = null;
    $('#an-num').textContent = '';
    try { num = await sb('/rest/v1/rpc/mod_anuncio_numeros', {}); } catch {} if (!num && pub.campanhas.length) $('#an-num').textContent = 'Não foi possível carregar os números dos anúncios.';
    $('#an-vazio').hidden = pub.campanhas.length > 0;
    $('#an-lista').replaceChildren(...pub.campanhas.slice().reverse().map(c => {
      const li = el('li', { className: 'ag' }), faz = (t, fn, k) => { const b = el('button', { type: 'button', textContent: t, className: k || '' }); b.onclick = () => ocupa([...li.querySelectorAll('button')], fn); return b; };
      const est = c.estado !== 'ativa' ? 'Parada' : c.fim < h ? 'Terminada' : c.inicio > h ? 'Por começar' : 'No ar', n = num && (num[c.id] || { vistas: 0, cliques: 0 });
      const ap = faz('Apagar', async () => ap.replaceWith(faz('Confirmar: apagar de vez', async () => { pub.campanhas = pub.campanhas.filter(x => x.id !== c.id); await gravarPub('Publicidade: apagar ' + c.id, 'A campanha já não está no site.', [{ path: `img/${c.imagem}.jpg`, apagar: true }]); await verCamp(); }, 'per')), 'per');
      li.append(el('div', {}, el('img', { src: '../img/' + c.imagem + '.jpg', alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: c.anunciante }), ` ${est}, de ${dia(c.inicio)} a ${dia(c.fim)}, ${c.posicoes.map(p => SITIOS[p]).join(' e ')}`, n ? el('p', { textContent: `${n.vistas} pessoas viram, ${n.cliques} abriram` }) : '')),
        el('div', { className: 'acoes' }, faz('Editar', async () => abrirCamp(c)), faz(c.estado === 'ativa' ? 'Parar' : 'Voltar a mostrar', async () => { c.estado = c.estado === 'ativa' ? 'parada' : 'ativa'; await gravarPub('Publicidade: ' + c.estado + ' ' + c.id, c.estado === 'ativa' ? 'A campanha voltou ao site.' : 'A campanha parou.'); await verCamp(); }), ap));
      return li;
    }));
  };
  const abrirCamp = c => {
    camp = c; fotoAn = null; $('#f-an').reset(); parte('campanhas'); $('#a-campanhas').hidden = true; $('#f-an').hidden = false; $('#an-tit').textContent = c ? 'Editar campanha' : 'Nova campanha';
    $('#an-ver').hidden = !c; if (c) $('#an-ver').src = '../img/' + c.imagem + '.jpg'; else $('#an-ver').removeAttribute('src');
    $('#an-de').value = c ? c.inicio : luanda(agora()).slice(0, 10); if (c) { $('#an-nome').value = c.anunciante; $('#an-texto').value = c.texto; $('#an-link').value = c.link; $('#an-ate').value = c.fim; }
    $$('[name=pos]').forEach(x => x.checked = c ? c.posicoes.includes(x.value) : true); scrollTo(0, 0);
  };
  $('#an-foto').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const im = await createImageBitmap(f), k = Math.min(1, 1600 / im.width, 1600 / im.height), c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); fotoAn = new Uint8Array(await b.arrayBuffer()); URL.revokeObjectURL(urlAn); $('#an-ver').src = urlAn = URL.createObjectURL(b); $('#an-ver').hidden = false; avisa(im.width < 700 ? 'A imagem é pequena e pode ficar desfocada.' : '');
    } catch { fotoAn = null; avisa('Não foi possível abrir esta imagem. Use JPG ou PNG.', true); }
  };
  $('#f-an').onsubmit = ev => { ev.preventDefault(); ocupa($$('#f-an button'), async () => {
    const v = k => $('#an-' + k).value.trim(), posicoes = $$('[name=pos]:checked').map(x => x.value); let link;
    if (!fotoAn && !camp) throw new Error('Falta a imagem do anúncio.'); if (!posicoes.length) throw new Error('Escolha pelo menos um sítio onde o anúncio aparece.'); if (v('ate') < v('de')) throw new Error('O último dia não pode ser antes do primeiro.');
    try { link = new URL(v('link')); } catch {} if (!link || link.protocol !== 'https:') throw new Error('A ligação tem de ser completa e começar por https://');
    avisa('A guardar…'); const t = Date.now().toString(36), id = camp ? camp.id : (limpo(v('nome')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'anuncio') + '-' + t, imagem = fotoAn ? 'an-' + id + '-' + t : camp.imagem;
    const c = { id, anunciante: v('nome'), texto: v('texto'), imagem, link: link.href, posicoes, inicio: v('de'), fim: v('ate'), estado: camp ? camp.estado : 'ativa' }, mais = fotoAn ? [{ path: `img/${imagem}.jpg`, dados: fotoAn }] : [];
    if (camp && fotoAn) mais.push({ path: `img/${camp.imagem}.jpg`, apagar: true });
    pub.campanhas = camp ? pub.campanhas.map(x => x.id === id ? c : x) : [...pub.campanhas, c];
    try { await gravarPub('Publicidade: ' + id, 'A campanha já está guardada no site.', mais); } catch (e) { await lerPub().catch(() => {}); throw e; } await verCamp();
  }); };
  // pedidos: dados pessoais, só na base de dados
  let peds = [], pEst = 'novo'; const PE = { novo: 'Novos', analise: 'Em análise', contactado: 'Contactados', fechado: 'Fechados' };
  const abrirPed = async () => { mostra('ped'); await verPed(); };
  const verPed = async () => { peds = await sb('/rest/v1/rpc/mod_pedidos', {}); pintaPed(); };
  const pintaPed = () => {
    $$('[data-p]').forEach(b => { b.textContent = `${PE[b.dataset.p]} (${peds.filter(p => p.estado === b.dataset.p).length})`; b.setAttribute('aria-pressed', b.dataset.p === pEst); });
    const l = peds.filter(p => p.estado === pEst); $('#ped-vazio').hidden = l.length > 0;
    $('#ped-lista').replaceChildren(...l.map(p => {
      const li = el('li', { className: 'com' }), faz = (t, acao, k) => { const b = el('button', { type: 'button', textContent: t, className: k || '' }); b.onclick = () => ocupa([...li.querySelectorAll('button')], async () => { await sb('/rest/v1/rpc/mod_pedido', { p_id: p.id, p_acao: acao }); avisa(acao === 'apagar' ? 'Pedido apagado.' : 'Pedido passou para ' + PE[acao] + '.'); await verPed(); }); return b; };
      const ap = el('button', { type: 'button', textContent: 'Apagar', className: 'per' }); ap.onclick = () => ap.replaceWith(faz('Confirmar: apagar de vez', 'apagar', 'per'));
      const tel = (p.telefone || '').replace(/[^\d+]/g, ''), wa = tel.replace(/^\+|^00/, ''), lig = (t, href) => el('a', { href, textContent: t, target: '_blank', rel: 'noopener noreferrer' });
      li.append(el('p', {}, el('b', { textContent: p.empresa }), el('span', { textContent: `Pedido n.º ${p.id}, ${new Date(p.criado).toLocaleString('pt', LUA)}` })), el('p', { textContent: p.nome }), el('p', { className: 'txt', textContent: p.mensagem }),
        el('p', {}, lig(p.email, 'mailto:' + p.email + '?subject=' + encodeURIComponent('Revista Selo: o seu pedido de publicidade n.º ' + p.id)), ...(tel ? [', ', lig(p.telefone, 'tel:' + tel)] : []), ...(wa.length > 10 ? [', ', lig('abrir no WhatsApp', 'https://wa.me/' + wa)] : [])),
        el('div', { className: 'acoes' }, ...Object.keys(PE).filter(k => k !== p.estado).map(k => faz({ novo: 'Voltar a novo', analise: 'Em análise', contactado: 'Já contactei', fechado: 'Fechar' }[k], k)), (() => { const b = el('button', { type: 'button', textContent: 'Criar campanha' }); b.onclick = () => ocupa([b], async () => { await lerPub(); avisa(''); mostra('an'); abrirCamp(null); $('#an-nome').value = p.empresa.slice(0, 60); }); return b; })(), ap)); return li;
    }));
  };
  $('#ir-ped').onclick = () => ocupa([$('#ir-ped')], async () => { avisa(''); await abrirPed(); }); $('#ped-ver').onclick = () => ocupa([$('#ped-ver')], async () => { await verPed(); avisa('Lista atualizada.'); });
  $$('[data-p]').forEach(b => b.onclick = () => { pEst = b.dataset.p; pintaPed(); });
  const verGoogle = () => { parte('google'); const g = pub.google, b = g.blocos || {}; $('#g-ed').value = g.editor || ''; ['inicio', 'artigo', 'fim'].forEach(k => $('#g-' + k).value = b[k] || ''); $('#g-ativo').checked = !!g.ativo; };
  $('#a-google').onsubmit = ev => { ev.preventDefault(); ocupa($$('#a-google button'), async () => {
    const v = k => $('#g-' + k).value.trim(), blocos = { inicio: v('inicio'), artigo: v('artigo'), fim: v('fim') }, ativo = $('#g-ativo').checked; let editor = v('ed'); if (/^pub-\d{16}$/.test(editor)) editor = 'ca-' + editor;
    if (editor && !/^ca-pub-\d{16}$/.test(editor)) throw new Error('O código de editor tem o formato ca-pub- e 16 algarismos.'); if (Object.values(blocos).some(x => x && !/^\d{6,14}$/.test(x))) throw new Error('O número de um bloco só tem algarismos.');
    if (ativo && (!editor || !Object.values(blocos).some(Boolean))) throw new Error('Para ligar os anúncios, falta o código de editor ou o número de um bloco.');
    avisa('A guardar…'); pub.google = { ativo, editor, blocos }; await gravarPub('Publicidade: Google', ativo ? 'Os anúncios do Google estão ligados.' : 'Guardado. O site está pronto para a revisão do Google.'); verGoogle();
  }); };
  $('#ir-an').onclick = () => ocupa([$('#ir-an')], async () => { avisa('A carregar…'); await lerPub(); avisa(''); mostra('an'); await verCamp(); });
  $('#an-voltar').onclick = () => { avisa(''); mostra('lista'); }; $('#an-nova').onclick = () => { avisa(''); abrirCamp(null); }; $('#an-sair').onclick = () => { avisa(''); ocupa([], verCamp); };
  $$('[data-a]').forEach(b => b.onclick = () => { avisa(''); ocupa($$('[data-a]'), async () => ({ campanhas: verCamp, google: verGoogle })[b.dataset.a]()); });
  $('#sair').addEventListener('click', () => { pub = null; peds = []; $('#ped-lista').textContent = ''; $('#an-lista').textContent = ''; $('#com-lista').textContent = ''; $('#sub-lista').textContent = ''; $('#sub').hidden = true; });

  bloquear();
})();
