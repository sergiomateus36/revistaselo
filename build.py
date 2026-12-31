#!/usr/bin/env python3
"""Gera o site da Revista Selo em _site/ a partir de conteudo/*.json (ver README.md)."""
import json, html, os, re, shutil, glob
from email.utils import format_datetime
from datetime import datetime, timezone
from urllib.parse import quote
U='https://revistaselo.com/'
IG='https://www.instagram.com/revistaselo/'; FB='https://www.facebook.com/profile.php?id=61552142076866'; WA='https://wa.me/351935913073'; EM='info@revistaselo.com'
M='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
C={'Política':'pol','Economia':'eco','Negócios':'neg','Empreendedorismo':'emp','Sociedade':'soc','Cultura':'cul','Opinião':'opi'}
CSP="default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'"
e=html.escape
AGORA=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')  # uma notícia com 'publicado' no futuro só sai a essa hora (UTC)
K=json.load(open('comentarios.json',encoding='utf-8'))
if not re.fullmatch(r'https://[a-z0-9]+\.supabase\.co',K.get('url','')) or not K.get('chave'): K=None
def ler(p):
    n=json.load(open(p,encoding='utf-8')); s=os.path.basename(p)[:-5]
    ok=n.get('slug')==s and re.fullmatch(r'[a-z0-9-]{3,90}',s) and n.get('tema') in C and re.fullmatch(r'\d{4}-\d\d-\d\d',n.get('data','')) and re.fullmatch(r'[a-z0-9-]+',n.get('foto','')) and os.path.exists(f"img/{n['foto']}.jpg") and n.get('titulo') and n.get('resumo') and n.get('corpo')
    if not ok: print(f'::warning::Notícia ignorada, dados incompletos: {p}'); return None
    n['foco']=n.get('foco') if n.get('foco') in ('pl','pc','pr') else 'pc'; n['curto']=n.get('curto') or n['tema']; n['alt']=n.get('alt') or ''; n['numeros']=n.get('numeros') or []
    return n
T=[n for n in map(ler,sorted(glob.glob('conteudo/*.json'))) if n and n.get('estado')=='publicada' and n.get('publicado','')<=AGORA]
T.sort(key=lambda n:(n['publicado'],n['slug']),reverse=True)
assert T, 'Sem notícias publicadas'
N=T[:300]; CAPA=T[:6]; GRELHA=T[:30]
O='_site'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
for x in ('img','fonts'): shutil.copytree(x,f'{O}/{x}')
for x in ['estilo.css','selo.js','comentarios.js','favicon.svg']: shutil.copy(x,O)
for x in glob.glob('redacao-*'):
    shutil.copytree(x,f'{O}/{x}'); p=f'{O}/{x}/index.html'; h=open(p,encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(h.replace('/*COM*/',' '+K['url'] if K else ''))
shutil.copy('comentarios.json',O)
def dt(s): a,m,d=s.split('-'); return f'{int(d)} de {M[int(m)-1]} de {a}'
def hora(n): return f'<time datetime="{n["data"]}">{dt(n["data"])}</time>'
SELO='<svg class="marca" viewBox="0 0 100 120" aria-hidden="true"><path fill="#fff" d="M0 0H100V120H0Z"/><path fill="none" stroke="#0B3D33" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 11" d="M0 0H100V120H0Z"/><path fill="#F5B82E" d="M12 12H88V108H12Z"/><text x="50" y="91" text-anchor="middle" font-family="Gloock,Georgia,serif" font-size="92" fill="#062820">S</text></svg>'
LUPA='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>'
usados=[t for t in C if any(n['tema']==t for n in N)]
def pag(r,tit,desc,url,img,corpo,ld,tipo,cls='',com=False):
    return f'''<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}{"; connect-src "+K["url"] if com else ""}"><meta name="referrer" content="strict-origin-when-cross-origin">
<title>{e(tit)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{tipo}"><meta property="og:site_name" content="Revista Selo"><meta property="og:locale" content="pt_PT">
<meta property="og:title" content="{e(tit)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{U}img/{img}.jpg">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#062820">
<link rel="icon" href="{r}favicon.svg" type="image/svg+xml"><link rel="alternate" type="application/rss+xml" title="Revista Selo" href="{U}feed.xml">
<link rel="preload" href="{r}fonts/gloock-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}estilo.css">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace('</','<\\/')}</script>
<script src="{r}selo.js" defer></script>{f"""<script src="{r}comentarios.js" defer></script>""" if com else ""}
</head>
<body class="{cls}">
<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>
<header class="topo"><a class="logo" href="{r or './'}" aria-label="Revista Selo, página inicial">{SELO}<span>Revista Selo</span></a>
<nav aria-label="Temas">{''.join(f'<a href="{r}#{C[t]}" data-tema="{C[t]}">{t}</a>' for t in usados)}</nav>
<button class="lupa" type="button" aria-label="Pesquisar" aria-expanded="false" aria-controls="pesquisa">{LUPA}</button></header>
<div id="pesquisa" class="pesquisa" hidden><label for="q">Pesquisar na Selo</label><input id="q" type="search" autocomplete="off" placeholder="Imposto, vistos, indústria…"><ul id="res">{''.join(f'<li><a href="{r}noticias/{n["slug"]}.html"><span>{n["tema"]}</span>{e(n["titulo"])}<i hidden>{e(n["resumo"]+" "+" ".join(p for p in n["corpo"] if p[:3]!="## "))}</i></a></li>' for n in N)}</ul><p id="nada" hidden>Não há notícias com essas palavras. Experimente outra.</p></div>
<main id="conteudo">{corpo}</main>
<footer class="rodape"><div><p class="lema">O Mundo, assunto a assunto.</p><p>Revista digital para angolanos, em Angola e na diáspora.</p></div>
<div><h2>Siga a Selo</h2><p><a href="{IG}">Instagram</a><a href="{FB}">Facebook</a><a href="{r}feed.xml">RSS</a></p></div>
<div><h2>Fale connosco</h2><p><a href="mailto:{EM}">{EM}</a><a href="{WA}">WhatsApp +351 935 913 073</a></p></div><p class="mini">© 2026 Revista Selo</p></footer>
</body>
</html>
'''
def img(r,n,alt='',lazy=True): return f'<img class="{n["foco"]}" src="{r}img/{n["foto"]}.jpg" alt="{e(alt)}"{" loading=lazy" if lazy else ""} width="1200" height="800">'
def painel(n): return f'''<a class="painel {C[n['tema']]}" href="noticias/{n['slug']}.html">{img('',n,lazy=False)}<span class="curto" aria-hidden="true">{e(n['curto'])}</span><span class="txt"><span class="tema">{n['tema']}</span><span class="tit">{e(n['titulo'])}</span><span class="res">{e(n['resumo'])}</span></span></a>'''
def peca(r,n,h='h3'): return f'''<article class="peca" data-tema="{C[n['tema']]}"><a href="{r}noticias/{n['slug']}.html"><span class="foto">{img(r,n)}</span><span class="tema {C[n['tema']]}">{n['tema']}</span><{h}>{e(n['titulo'])}</{h}></a><p>{e(n['resumo'])}</p>{hora(n)}</article>'''
org={'@type':'NewsMediaOrganization','name':'Revista Selo','url':U,'logo':U+'img/logo.png','sameAs':[IG,FB],'email':EM}
F=[(n,*n['numeros'][0]) for n in N if n['numeros']][:4]
corpo=f'''<h1 class="so-leitor">Revista Selo: notícias de Angola e do mundo</h1>
<section class="capa" aria-label="Em destaque">{''.join(map(painel,CAPA))}</section>
<section class="numeros" aria-labelledby="hn"><h2 id="hn">A atualidade em números</h2><ul>{''.join(f'<li><a href="noticias/{n["slug"]}.html"><b>{e(a)}</b><span>{e(b)}</span></a></li>' for n,a,b in F)}</ul></section>
<section class="todas" id="noticias"><header><h2>Últimas notícias</h2><div class="filtros" role="group" aria-label="Filtrar por tema"><button type="button" data-f="" aria-pressed="true">Todas</button>{''.join(f'<button type="button" data-f="{C[t]}" aria-pressed="false">{t}</button>' for t in usados)}</div></header><div class="grelha">{''.join(peca('',n) for n in GRELHA)}</div>{'<p class="arquivo"><a href="arquivo.html">Ver todas as notícias</a></p>' if len(T)>len(GRELHA) else ''}</section>
<section class="sobre" id="sobre"><h2>O que está a acontecer, em poucas linhas.</h2><div><p>A Selo acompanha política, economia, negócios, sociedade e cultura. Explica cada assunto de forma simples, para quem vive em Angola e na diáspora.</p><p>Tem uma notícia, uma correção ou quer anunciar a sua marca?</p><p class="botoes"><a class="bt" href="{WA}">Escrever no WhatsApp</a><a class="bt claro" href="mailto:{EM}">Enviar e-mail</a></p></div></section>'''
def w(p,s): p=f'{O}/{p}'; os.makedirs(os.path.dirname(p) or '.',exist_ok=True); open(p,'w',encoding='utf-8').write(s)
w('index.html',pag('','Revista Selo | Notícias de Angola e do mundo','Revista Selo: notícias de Angola, Portugal e do mundo sobre política, economia, negócios, sociedade e cultura.',U,N[0]['foto'],corpo,{'@context':'https://schema.org','@graph':[org,{'@type':'WebSite','name':'Revista Selo','url':U,'inLanguage':'pt'}]},'website','inicio'))
for i,n in enumerate(T):
    u=f"{U}noticias/{n['slug']}.html"; o=([x for x in T[:40] if x is not n and x['tema']==n['tema']][:1]+[x for x in T[:40] if x is not n and x['tema']!=n['tema']])[:3]; q=quote(u,safe=''); t=quote(n['titulo'])
    nums=f'''<aside class="resumo" aria-label="Em números"><ul>{''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a,b in n['numeros'])}</ul></aside>''' if n['numeros'] else ''
    c=f'''<article class="art"><header class="{C[n['tema']]}"><div><p class="tema">{n['tema']}</p><h1>{e(n['titulo'])}</h1><p class="entrada">{e(n['resumo'])}</p><p class="meta">Revista Selo, {hora(n)}</p></div><figure>{img('../',n,n['alt'],False)}</figure></header>
<div class="leitura{'' if n['numeros'] else ' so'}">{nums}<div class="corpo">{''.join(f'<h2>{e(p[3:])}</h2>' if p.startswith('## ') else f'<p>{e(p)}</p>' for p in n['corpo'])}
<div class="partilha"><span>Partilhar</span><a href="https://wa.me/?text={t}%20{q}">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u={q}">Facebook</a><a href="https://www.linkedin.com/sharing/share-offsite/?url={q}">LinkedIn</a><button type="button" data-copiar="{u}">Copiar link</button></div></div></div></article>
{f'''<section class="comentarios" id="comentarios" aria-labelledby="h-com" data-url="{e(K['url'])}" data-chave="{e(K['chave'])}" data-slug="{n['slug']}" hidden></section>''' if K else ''}
<section class="todas mais"><header><h2>Leia também</h2></header><div class="grelha tres">{''.join(peca('../',x) for x in o)}</div></section>'''
    ld={'@context':'https://schema.org','@type':'NewsArticle','headline':n['titulo'],'description':n['resumo'],'datePublished':n['publicado'],'image':[f"{U}img/{n['foto']}.jpg"],'articleSection':n['tema'],'inLanguage':'pt','mainEntityOfPage':u,'author':{'@type':'Organization','name':'Revista Selo','url':U},'publisher':org}
    w(f"noticias/{n['slug']}.html",pag('../',n['titulo']+' | Revista Selo',n['resumo'],u,n['foto'],c,ld,'article',com=bool(K)))
w('404.html',pag('/','Página não encontrada | Revista Selo','Esta página não existe.',U+'404.html',N[0]['foto'],'<section class="sobre"><h1>Esta página não existe.</h1><div><p>O endereço pode ter mudado.</p><p class="botoes"><a class="bt" href="/">Ver as últimas notícias</a></p></div></section>',{'@context':'https://schema.org',**org},'website').replace('<title>','<meta name="robots" content="noindex"><title>'))
w('robots.txt',f'User-agent: *\nAllow: /\n\nSitemap: {U}sitemap.xml\n')
w('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+f'<url><loc>{U}</loc></url>\n'+''.join(f"<url><loc>{U}noticias/{n['slug']}.html</loc><lastmod>{n['data']}</lastmod></url>\n" for n in T)+'</urlset>\n')
w('feed.xml',f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Revista Selo</title><link>{U}</link><description>Notícias de Angola e do mundo</description><language>pt</language>'+''.join(f"<item><title>{e(n['titulo'])}</title><link>{U}noticias/{n['slug']}.html</link><guid>{U}noticias/{n['slug']}.html</guid><description>{e(n['resumo'])}</description><pubDate>{format_datetime(datetime.fromisoformat(n['data']).replace(tzinfo=timezone.utc))}</pubDate></item>" for n in T[:40])+'</channel></rss>\n')
w('arquivo.html',pag('','Todas as notícias | Revista Selo','Arquivo de notícias da Revista Selo.',U+'arquivo.html',T[0]['foto'],'<section class="todas"><header><h1>Todas as notícias</h1></header><ul class="lista">'+''.join(f'<li><a href="noticias/{n["slug"]}.html"><span class="tema {C[n["tema"]]}">{n["tema"]}</span>{e(n["titulo"])}</a>{hora(n)}</li>' for n in T)+'</ul></section>',{'@context':'https://schema.org',**org},'website'))
w('versao.txt',f"{os.environ.get('GITHUB_SHA','local')} {len(T)}\n")
w('CNAME','revistaselo.com\n')
print(len(T),'notícias publicadas')
