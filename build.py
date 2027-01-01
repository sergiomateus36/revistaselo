#!/usr/bin/env python3
"""Gera o site da Revista Selo em _site/ a partir de conteudo/*.json (ver README.md)."""
import json, html, hashlib, os, re, shutil, glob, unicodedata
from email.utils import format_datetime
from datetime import datetime, timezone, timedelta
from urllib.parse import quote
U='https://revistaselo.com/'
IG='https://www.instagram.com/revistaselo/'; FB='https://www.facebook.com/profile.php?id=61552142076866'; LK='https://www.linkedin.com/company/100844267/'; WA='https://wa.me/351935913073'; EM='info@revistaselo.com'
M='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
C={'Política':'pol','Economia':'eco','Negócios':'neg','Empreendedorismo':'emp','Sociedade':'soc','Cultura':'cul','Opinião':'opi'}
TS={t:s for t,s in zip(C,'politica economia negocios empreendedorismo sociedade cultura opiniao'.split())}
DT={'Política':'Governo, Parlamento, partidos e decisões públicas em Angola, explicados de forma simples.','Economia':'Impostos, preços, bancos, kwanza, petróleo e indústria: a economia de Angola em linguagem clara.','Negócios':'Empresas, investimento, comércio e oportunidades de negócio em Angola.','Empreendedorismo':'Histórias, conselhos e apoios para quem empreende em Angola.','Sociedade':'Justiça, saúde, educação, migração e vida quotidiana dos angolanos, no país e na diáspora.','Cultura':'Música, arte, desporto e figuras que marcam a cultura angolana.','Opinião':'Análises e crónicas sobre Angola e o mundo.'}
GSC='googlee76649d2561d25ee.html'  # ficheiro de validação do Search Console: não apagar
VER={'google':'','bing':''}  # códigos públicos de verificação (Search Console e Bing)
INDEXNOW='7c1f0e5d9b3a4826a1d5c0f49e6b2378'  # chave pública do IndexNow, serve só para confirmar o domínio
CSP="default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'"
e=html.escape
AGORA=(datetime.now(timezone.utc)+timedelta(seconds=150)).strftime('%Y-%m-%dT%H:%M:%SZ')  # o site demora cerca de 2 minutos a ficar no ar: começa antes, para sair à mesma hora das redes
#  # uma notícia com 'publicado' no futuro só sai a essa hora (UTC)
K=json.load(open('comentarios.json',encoding='utf-8'))
if not re.fullmatch(r'https://[a-z0-9]+\.supabase\.co',K.get('url','')) or not K.get('chave'): K=None
# publicidade: anuncios.json é escrito pelo painel da redação
POS=('inicio','artigo','fim')
def anuncios():
    try: a=json.load(open('anuncios.json',encoding='utf-8'))
    except Exception as x: print(f'::warning::anuncios.json ignorado: {x}'); a={}
    g=a.get('google') or {}; ed=g.get('editor') or ''
    if not re.fullmatch(r'ca-pub-\d{16}',ed): ed=''
    bl={k:v for k,v in (g.get('blocos') or {}).items() if k in POS and re.fullmatch(r'\d{6,14}',str(v))}
    hoje=(datetime.now(timezone.utc)+timedelta(hours=1)).strftime('%Y-%m-%d'); cs=[]
    for c in a.get('campanhas') or []:
        ok=isinstance(c,dict) and re.fullmatch(r'[a-z0-9-]{3,60}',c.get('id','')) and re.fullmatch(r'[a-z0-9-]+',c.get('imagem','')) and os.path.exists(f"img/{c['imagem']}.jpg") and re.fullmatch(r'https://[^\s"<>\\]+',c.get('link','')) and all(re.fullmatch(r'\d{4}-\d\d-\d\d',c.get(k,'')) for k in ('inicio','fim'))
        if not ok: print('::warning::Campanha ignorada, dados incompletos'); continue
        if c.get('estado')=='ativa' and c['fim']>=hoje: cs.append(c)
    return ed,bool(g.get('ativo') and ed and bl),bl,cs
ED,GA,BL,CAMP=anuncios()
# com os anúncios do Google ligados, estas páginas têm de aceitar código e imagens dos servidores de publicidade; as outras continuam fechadas
CSPG="default-src 'none'; img-src https: data:; style-src 'self' 'unsafe-inline'; font-src 'self' https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; frame-src https:; connect-src https:; base-uri 'none'; form-action 'none'"
def AN(r,pos):
    cs=[c for c in CAMP if pos in (c.get('posicoes') or [])]; g=GA and BL.get(pos); casa=True
    if not (cs or g or casa): return ''
    return f'''<aside class="an" hidden aria-label="Publicidade"{f' data-url="{e(K["url"])}" data-chave="{e(K["chave"])}"' if K else ''}><p class="an-t">Publicidade</p>'''+''.join(f'''<a hidden data-id="{c['id']}" data-de="{c['inicio']}" data-ate="{c['fim']}" href="{e(c['link'])}" target="_blank" rel="sponsored noopener noreferrer"><img src="{r}img/{c['imagem']}.jpg" alt="{e(c.get('texto') or c.get('anunciante') or 'Anúncio')}" loading="lazy" width="{DIM(c['imagem'])[0]}" height="{DIM(c['imagem'])[1]}"></a>''' for c in cs)+(f'<ins hidden class="adsbygoogle" data-ad-client="{ED}" data-ad-slot="{BL[pos]}" data-ad-format="auto" data-full-width-responsive="true"></ins>' if g else '')+(f'<div class="an-casa" hidden><span><b>A sua marca pode estar aqui</b><span>Mostre o seu negócio a quem acompanha Angola.</span></span><a class="bt" href="{r}anuncie.html">Anunciar na Selo</a></div>' if casa else '')+'</aside>'
def ler(p):
    n=json.load(open(p,encoding='utf-8')); s=os.path.basename(p)[:-5]
    ok=n.get('slug')==s and re.fullmatch(r'[a-z0-9-]{3,90}',s) and n.get('tema') in C and re.fullmatch(r'\d{4}-\d\d-\d\d',n.get('data','')) and re.fullmatch(r'[a-z0-9-]+',n.get('foto','')) and os.path.exists(f"img/{n['foto']}.jpg") and n.get('titulo') and n.get('resumo') and n.get('corpo')
    if not ok: print(f'::warning::Notícia ignorada, dados incompletos: {p}'); return None
    n['foco']=n.get('foco') if n.get('foco') in ('pl','pc','pr') else 'pc'; n['curto']=n.get('curto') or n['tema']; n['alt']=n.get('alt') or ''; n['numeros']=n.get('numeros') or []
    return n
T=[n for n in map(ler,sorted(glob.glob('conteudo/*.json'))) if n and n.get('estado')=='publicada' and n.get('publicado','')<=AGORA]
T.sort(key=lambda n:(n['publicado'],n['slug']),reverse=True)
assert T, 'Sem notícias publicadas'
def sl(t): return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',t).encode('ascii','ignore').decode().lower()).strip('-')
AS={}
for n in T:
    for a in n.get('assuntos') or []: AS.setdefault(a,[]).append(n)
AS={a:v for a,v in AS.items() if len(v)>1}  # só há página de assunto com duas ou mais notícias
DA={'IRPS':'O que é o IRPS, quem paga e o que muda com o novo imposto sobre o rendimento em Angola.','Impostos':'Impostos em Angola: IRPS, IVA, fatura eletrónica, prazos e obrigações, explicados de forma simples.','AGT':'Notícias sobre a Administração Geral Tributária (AGT): regras, prazos e mudanças para pessoas e empresas.','Bancos':'Bancos em Angola: BNA, contas, dinheiro vivo e regras que afetam os clientes.','Indústria':'Fábricas, produção e emprego na indústria em Angola.','Medicamentos':'Produção de medicamentos e soros em Angola: fábricas, preços e importações.','Exploração mineira':'Diamantes, ouro e minérios de Angola: regras, preços e investimento.','Diáspora':'Notícias para angolanos que vivem fora do país: documentos, nacionalidade, vistos e comunidade.'}
N=T[:300]; CAPA=T[:6]; GRELHA=T[:30]
O='_site'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
for x in ('img','fonts'): shutil.copytree(x,f'{O}/{x}')
for x in ['estilo.css','selo.js','comentarios.js','newsletter.js','anuncios.js','favicon.svg','icone-96.png','icone-180.png']: shutil.copy(x,O)
for x in glob.glob('redacao-*'):
    shutil.copytree(x,f'{O}/{x}'); p=f'{O}/{x}/index.html'; h=open(p,encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(re.sub(r'(painel\.(?:js|css))"',lambda m:f'{m[1]}?v={hashlib.sha256(open(x+"/"+m[1],"rb").read()).hexdigest()[:8]}"',h.replace('/*COM*/',' '+K['url'] if K else '')))
shutil.copy('comentarios.json',O)
def dt(s): a,m,d=s.split('-'); return f'{int(d)} de {M[int(m)-1]} de {a}'
def hora(n): return f'<time datetime="{n["data"]}">{dt(n["data"])}</time>'
def DIM(f):
    d=open(f'img/{f}.jpg','rb').read(); i=2
    while i<len(d)-9:
        if d[i]!=255: i+=1; continue
        m=d[i+1]
        if m in range(0xC0,0xD0) and m not in (0xC4,0xC8,0xCC): return int.from_bytes(d[i+7:i+9],'big'),int.from_bytes(d[i+5:i+7],'big')
        if m==255: i+=1; continue
        i+=2+int.from_bytes(d[i+2:i+4],'big')
    return 1200,800
SELO='<svg class="marca" viewBox="0 0 100 120" aria-hidden="true"><path fill="#fff" d="M0 0H100V120H0Z"/><path fill="none" stroke="#0B3D33" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 11" d="M0 0H100V120H0Z"/><path fill="#F5B82E" d="M12 12H88V108H12Z"/><text x="50" y="91" text-anchor="middle" font-family="Gloock,Georgia,serif" font-size="92" fill="#062820">S</text></svg>'
LUPA='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>'
usados=[t for t in C if any(n['tema']==t for n in N)]
import hashlib
VS={x:hashlib.sha256(open(x,'rb').read()).hexdigest()[:8] for x in ('estilo.css','selo.js','comentarios.js','newsletter.js','anuncios.js')}  # obriga o browser a ir buscar a versão nova
def pag(r,tit,desc,url,img,corpo,ld,tipo,cls='',com=False,og=None,alt='',extra='',nl=False,an=False,pub=False):
    nl=nl and bool(K)
    return f'''<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSPG if an and GA else CSP+"; connect-src 'self'"+(" "+K["url"] if K and (com or nl or an or pub) else "")}"><meta name="referrer" content="strict-origin-when-cross-origin">
<title>{e(tit)}</title>
<meta name="description" content="{e(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">{"".join(f'<meta name="{k}" content="{VER[v]}">' for k,v in (("google-site-verification","google"),("msvalidate.01","bing")) if VER[v])}
{f'<meta name="google-adsense-account" content="{ED}">' if ED else ""}<link rel="canonical" href="{url}">
<meta property="og:type" content="{tipo}"><meta property="og:site_name" content="Revista Selo"><meta property="og:locale" content="pt_PT">
<meta property="og:title" content="{e(og or tit)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{U}img/{img}.jpg"><meta property="og:image:width" content="{DIM(img)[0]}"><meta property="og:image:height" content="{DIM(img)[1]}">{f'<meta property="og:image:alt" content="{e(alt)}">' if alt else ""}{extra}
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#062820">
<link rel="icon" href="{r}favicon.svg" type="image/svg+xml"><link rel="icon" href="{r}icone-96.png" type="image/png" sizes="96x96"><link rel="apple-touch-icon" href="{r}icone-180.png"><link rel="alternate" type="application/rss+xml" title="Revista Selo" href="{U}feed.xml">
<link rel="preload" href="{r}fonts/gloock-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}estilo.css?v={VS['estilo.css']}">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace('</','<\\/')}</script>
<script src="{r}selo.js?v={VS['selo.js']}" defer></script>{f"""<script src="{r}comentarios.js?v={VS['comentarios.js']}" defer></script>""" if com else ""}{f"""<script src="{r}newsletter.js?v={VS['newsletter.js']}" defer></script>""" if nl else ""}{f"""<script src="{r}anuncios.js?v={VS['anuncios.js']}" defer></script>""" if an or pub else ""}{f"""<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ED}" crossorigin="anonymous"></script>""" if an and GA else ""}
</head>
<body class="{cls}">
<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>
<header class="topo"><a class="logo" href="{r or './'}" aria-label="Revista Selo, página inicial">{SELO}<span>Revista Selo</span></a>
<nav aria-label="Temas">{''.join(f'<a href="{r}tema/{TS[t]}.html">{t}</a>' for t in usados)}</nav>
<a class="anunciar" href="{r}anuncie.html">Anunciar</a><button class="lupa" type="button" aria-label="Pesquisar" aria-expanded="false" aria-controls="pesquisa">{LUPA}</button></header>
<div id="pesquisa" class="pesquisa" hidden><label for="q">Pesquisar na Selo</label><input id="q" type="search" autocomplete="off" placeholder="Imposto, vistos, indústria…"><ul id="res" data-indice="{r}pesquisa.json" data-raiz="{r}"></ul><p id="nada" hidden>Não há notícias com essas palavras. Experimente outra.</p></div>
<main id="conteudo">{corpo}</main>
<footer class="rodape"><div><p class="lema">O Mundo, assunto a assunto.</p><p>Revista digital para angolanos, em Angola e na diáspora.</p></div>
<div><h2>A revista</h2><p><a href="{r}sobre.html">Sobre a Selo</a><a href="{r}arquivo.html">Todas as notícias</a><a href="{r}anuncie.html">Anunciar na Selo</a><a href="{r}conte-a-sua-historia.html">Conte a sua história</a><a href="{r}privacidade.html">Privacidade</a></p></div>
<div><h2>Siga a Selo</h2><p><a href="{IG}">Instagram</a><a href="{FB}">Facebook</a><a href="{LK}">LinkedIn</a></p></div>
<div><h2>Fale connosco</h2><p><a href="mailto:{EM}">{EM}</a><a href="{WA}">WhatsApp +351 935 913 073</a></p></div><p class="mini">© {AGORA[:4]} Revista Selo</p></footer>
</body>
</html>
'''
def img(r,n,alt='',lazy=True,pri=False): return f'<img{" fetchpriority=high" if pri else ""} class="{n["foco"]}" src="{r}img/{n["foto"]}.jpg" alt="{e(alt)}"{" loading=lazy" if lazy else ""} width="1200" height="800">'
def fontes(n):
    x=(f"<b>Fontes:</b> {e(n['fontes'].rstrip('.'))}." if n.get('fontes') else '')+(f" {e(n['credito'].rstrip('.'))}." if n.get('credito') else '')
    return f'<p class="fontes">{x.strip()}</p>' if x else ''
def painel(n): return f'''<a class="painel {C[n['tema']]}" href="noticias/{n['slug']}.html">{img('',n,lazy=False,pri=n is CAPA[0])}<span class="curto" aria-hidden="true">{e(n['curto'])}</span><span class="txt"><span class="tema">{n['tema']}</span><span class="tit">{e(n['titulo'])}</span><span class="res">{e(n['resumo'])}</span></span></a>'''
def peca(r,n,h='h3'): return f'''<article class="peca" data-tema="{C[n['tema']]}"><a href="{r}noticias/{n['slug']}.html"><span class="foto">{img(r,n)}</span><span class="tema {C[n['tema']]}">{n['tema']}</span><{h}>{e(n['titulo'])}</{h}></a><p>{e(n['resumo'])}</p>{hora(n)}</article>'''
def NL(r): return f'''<section class="nl" id="newsletter" aria-labelledby="h-nl" data-url="{e(K['url'])}" data-chave="{e(K['chave'])}" hidden><div><h2 id="h-nl">Receba as novas matérias por e-mail</h2><p>A newsletter começa em breve. Inscreva-se já e avisamos quando sair uma matéria nova.</p></div><form novalidate><label for="nl-mail">O seu e-mail</label><div class="nl-linha"><input id="nl-mail" name="email" type="email" autocomplete="email" maxlength="254" required><button class="bt">Subscrever</button></div><label class="nl-aceita"><input name="aceita" type="checkbox"><span>Aceito receber por e-mail as novas matérias da Revista Selo. Posso cancelar quando quiser. <a href="{r}privacidade.html">Privacidade</a></span></label><p class="nl-aviso" role="status"></p></form></section>''' if K else ''
org={'@type':'NewsMediaOrganization','name':'Revista Selo','url':U,'@id':U+'#revista','logo':{'@type':'ImageObject','url':U+'img/logo.png'},'description':'Revista digital de notícias de Angola e do mundo, para angolanos no país e na diáspora.','telephone':'+351935913073','areaServed':'Angola','sameAs':[IG,FB,LK],'email':EM,'alternateName':['Selo','Selo Angola','Revista Selo Angola'],'slogan':'O Mundo, assunto a assunto.','knowsAbout':['Angola','Economia de Angola','Política de Angola','Negócios em Angola','Diáspora angolana'],'contactPoint':{'@type':'ContactPoint','contactType':'redação e publicidade','email':EM,'telephone':'+351935913073','availableLanguage':'pt'}}
F=[(n,*n['numeros'][0]) for n in N if n['numeros']][:4]
corpo=f'''<h1 class="so-leitor">Revista Selo: notícias de Angola e do mundo</h1>
<section class="capa" aria-label="Em destaque">{''.join(map(painel,CAPA))}</section>
<section class="numeros" aria-labelledby="hn"><h2 id="hn">A atualidade em números</h2><ul>{''.join(f'<li><a href="noticias/{n["slug"]}.html"><b>{e(a)}</b><span>{e(b)}</span></a></li>' for n,a,b in F)}</ul></section>
{AN('','inicio')}
<section class="todas" id="noticias"><header><h2>Últimas notícias</h2><div class="filtros" role="group" aria-label="Filtrar por tema"><button type="button" data-f="" aria-pressed="true">Todas</button>{''.join(f'<button type="button" data-f="{C[t]}" aria-pressed="false">{t}</button>' for t in usados)}</div></header><div class="grelha">{''.join(peca('',n) for n in GRELHA)}</div><p class="arquivo"><a href="arquivo.html">Ver todas as notícias</a></p></section>
{'<section class="procurados" aria-labelledby="h-as"><h2 id="h-as">Assuntos que acompanhamos</h2><p>'+''.join(f'<a href="assunto/{sl(a)}.html">{e(a)}</a>' for a in AS)+'</p></section>' if AS else ''}
{NL('')}
{AN('','fim')}
<section class="sobre" id="sobre"><h2>O que está a acontecer, em poucas linhas.</h2><div><p>A Selo acompanha política, economia, negócios, sociedade e cultura. Explica cada assunto de forma simples, para quem vive em Angola e na diáspora.</p><p>Tem uma notícia, uma correção ou quer anunciar a sua marca?</p><p class="botoes"><a class="bt" href="conte-a-sua-historia.html">Conte a sua história</a><a class="bt claro" href="anuncie.html">Anunciar na Selo</a></p></div></section>'''
def w(p,s): p=f'{O}/{p}'; os.makedirs(os.path.dirname(p) or '.',exist_ok=True); open(p,'w',encoding='utf-8').write(s)
w('index.html',pag('','Notícias de Angola hoje: economia, política e negócios | Revista Selo','Notícias de Angola explicadas de forma simples: economia, política, negócios, sociedade e cultura. Para quem vive no país e na diáspora.',U,N[0]['foto'],corpo,{'@context':'https://schema.org','@graph':[org,{'@type':'WebSite','name':'Revista Selo','alternateName':['Selo','revistaselo.com'],'url':U,'inLanguage':'pt','publisher':{'@id':U+'#revista'}},{'@type':'ItemList','name':'Últimas notícias','itemListElement':[{'@type':'ListItem','position':i+1,'url':f"{U}noticias/{n['slug']}.html"} for i,n in enumerate(T[:10])]}]},'website','inicio',nl=True,an=True))
def corpo_art(n):
    b=[f'<h2>{e(p[3:])}</h2>' if p.startswith('## ') else f'<p>{e(p)}</p>' for p in n['corpo']]; a=AN('../','artigo')
    if a and len(b)>5:
        m=len(b)//2; i=next((i for i in sorted(range(3,len(b)-1),key=lambda i:abs(i-m)) if b[i].startswith('<h2')),m); b.insert(i,a)
    return ''.join(b)
for i,n in enumerate(T):
    u=f"{U}noticias/{n['slug']}.html"; mesmos=set(n.get('assuntos') or []); o=sorted((x for x in T[:80] if x is not n),key=lambda x:(-len(mesmos&set(x.get('assuntos') or [])),x['tema']!=n['tema']))[:3]; q=quote(u,safe=''); t=quote(n['titulo'])
    nums=f'''<aside class="resumo" aria-label="Em números"><ul>{''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a,b in n['numeros'])}</ul></aside>''' if n['numeros'] else ''
    c=f'''<article class="art"><header class="{C[n['tema']]}"><div><p class="tema"><a href="../tema/{TS[n['tema']]}.html">{n['tema']}</a></p><h1>{e(n['titulo'])}</h1><p class="entrada">{e(n['resumo'])}</p><p class="meta">{e(n.get('autor') or 'Revista Selo')}, {hora(n)}, leitura de {max(1,round(sum(len(p.split()) for p in n['corpo'])/200))} min</p></div><figure>{img('../',n,n['alt'],False,True)}</figure></header>
<div class="leitura{'' if n['numeros'] else ' so'}">{nums}<div class="corpo">{corpo_art(n)}{fontes(n)}
{f'<p class="assuntos"><span>Assuntos</span>'+''.join(f'<a href="../assunto/{sl(a)}.html">{e(a)}</a>' for a in n.get('assuntos') or [] if a in AS)+'</p>' if any(a in AS for a in n.get('assuntos') or []) else ''}<div class="partilha"><span>Partilhar</span><a href="https://wa.me/?text={t}%20{q}">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u={q}">Facebook</a><a href="https://www.linkedin.com/sharing/share-offsite/?url={q}">LinkedIn</a><button type="button" data-copiar="{u}">Copiar link</button></div></div></div></article>
{f'''<section class="comentarios" id="comentarios" aria-labelledby="h-com" data-url="{e(K['url'])}" data-chave="{e(K['chave'])}" data-slug="{n['slug']}" hidden></section>''' if K else ''}
{AN('../','fim')}
{NL('../')}
<section class="todas mais"><header><h2>Leia também</h2><p class="arquivo"><a href="../tema/{TS[n['tema']]}.html">Mais notícias de {n['tema']}</a></p></header><div class="grelha tres">{''.join(peca('../',x) for x in o)}</div></section>'''
    tu=f"{U}tema/{TS[n['tema']]}.html"; mod=n.get('atualizado') or n['publicado']
    ld={'@context':'https://schema.org','@graph':[{'@type':'NewsArticle','isAccessibleForFree':True,'keywords':[n['tema'],'Angola']+(n.get('assuntos') or []),'about':[{'@type':'Thing','name':a} for a in n.get('assuntos') or [n['tema']]],'dateModified':mod,'wordCount':sum(len(p.split()) for p in n['corpo']),'headline':n['titulo'],'description':n['resumo'],'datePublished':n['publicado'],'image':[f"{U}img/{n['foto']}.jpg"],'articleSection':n['tema'],'inLanguage':'pt','mainEntityOfPage':u,'author':{'@type':'Organization','name':'Revista Selo','url':U+'sobre.html'},'publisher':org},{'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i+1,'name':a,'item':z} for i,(a,z) in enumerate([('Início',U),(n['tema'],tu),(n['titulo'],u)])]}]}
    ex=f'<meta property="article:published_time" content="{n["publicado"]}"><meta property="article:modified_time" content="{mod}"><meta property="article:section" content="{n["tema"]}">'
    w(f"noticias/{n['slug']}.html",pag('../',(n.get('titulo_pesquisa') or n['titulo'])+' | Revista Selo',n['resumo'],u,n['foto'],c,ld,'article',com=bool(K),og=n['titulo'],alt=n['alt'],extra=ex,nl=True,an=True))
w('404.html',pag('/','Página não encontrada | Revista Selo','Esta página não existe.',U+'404.html',N[0]['foto'],'<section class="sobre"><h1>Esta página não existe.</h1><div><p>O endereço pode ter mudado.</p><p class="botoes"><a class="bt" href="/">Ver as últimas notícias</a></p></div></section>',{'@context':'https://schema.org',**org},'website').replace('content="index,follow,max-image-preview:large,max-snippet:-1"','content="noindex"'))
w('robots.txt',f'User-agent: *\nAllow: /\n\nSitemap: {U}sitemap.xml\nSitemap: {U}sitemap-noticias.xml\n')
def lista(r,ns): return '<ul class="lista">'+''.join(f'<li><a href="{r}noticias/{n["slug"]}.html"><span class="tema {C[n["tema"]]}">{n["tema"]}</span>{e(n["titulo"])}</a>{hora(n)}</li>' for n in ns)+'</ul>'
for t in usados:
    ns=[n for n in T if n['tema']==t]; tu=f'{U}tema/{TS[t]}.html'
    c=f'''<section class="todas tematica"><header><h1>{t}</h1><p>{DT[t]}</p></header><div class="grelha tres">{''.join(peca('../',n,'h2') for n in ns[:12])}</div>{'<h2 class="antes">Mais notícias</h2>'+lista('../',ns[12:]) if ns[12:] else ''}</section>'''
    w(f'tema/{TS[t]}.html',pag('../',f'{t} em Angola: notícias | Revista Selo',DT[t],tu,ns[0]['foto'],c,{'@context':'https://schema.org','@graph':[{'@type':'CollectionPage','name':f'{t} em Angola','url':tu,'inLanguage':'pt','publisher':org},{'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'Início','item':U},{'@type':'ListItem','position':2,'name':t,'item':tu}]}]},'website'))
for a,ns in AS.items():
    tu=f'{U}assunto/{sl(a)}.html'; ds=DA.get(a) or f'{a}: todas as notícias da Revista Selo sobre este assunto, em Angola e na diáspora.'
    c=f'''<section class="todas tematica"><header><h1>{e(a)}</h1><p>{e(ds)}</p></header><div class="grelha tres">{''.join(peca('../',n,'h2') for n in ns[:12])}</div>{'<h2 class="antes">Mais notícias</h2>'+lista('../',ns[12:]) if ns[12:] else ''}</section>'''
    w(f'assunto/{sl(a)}.html',pag('../',f'{a} em Angola: notícias e explicações | Revista Selo' if a!='Diáspora' else 'Diáspora angolana: notícias | Revista Selo',ds,tu,ns[0]['foto'],c,{'@context':'https://schema.org','@graph':[{'@type':'CollectionPage','name':a,'url':tu,'inLanguage':'pt','about':{'@type':'Thing','name':a},'publisher':org},{'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':1,'name':'Início','item':U},{'@type':'ListItem','position':2,'name':a,'item':tu}]}]},'website'))
w('privacidade.html',pag('','Privacidade | Revista Selo','Que dados a Revista Selo guarda, para que servem e como pedir que sejam apagados.',U+'privacidade.html',N[0]['foto'],f'''<section class="sobre"><h1>Privacidade</h1><div><p>Pode ler a Revista Selo sem criar conta. O site não usa ferramentas de estatística.</p><p>Alguns espaços mostram publicidade, sempre assinalada com a palavra "Publicidade". Contamos quantas pessoas veem e abrem cada anúncio. Para não contar a mesma pessoa duas vezes, guardamos até ao dia seguinte um código cifrado feito a partir do endereço de internet. O anunciante recebe só os totais.</p>{"<p>Também mostramos anúncios do Google. O Google e os seus parceiros podem usar cookies e dados do seu aparelho para escolher e medir os anúncios. Pode gerir essas escolhas no aviso de privacidade que aparece no site ou em <a href='https://adssettings.google.com'>adssettings.google.com</a>.</p>" if GA else ""}<p>Quando nos pede publicidade, guardamos o nome, a empresa, o e-mail, o telefone e a mensagem, só para lhe responder.</p><p>Quando comenta uma notícia, guardamos o nome que escreveu, o texto e a data. O nome e o comentário ficam visíveis para todos. Para travar abusos, usamos também o endereço de internet (IP) de quem comenta. Não escreva dados que não queira tornar públicos.</p><p>Quando subscreve a newsletter, guardamos o seu e-mail, a autorização que deu e a data, só para lhe enviar as novas matérias. Não partilhamos o endereço com anunciantes. Pode cancelar a qualquer momento: escreva para a redação ou use a ligação que vai em cada e-mail.</p><p>O site está alojado no GitHub; os comentários e a lista da newsletter estão no Supabase. Estes serviços podem registar dados técnicos, como o endereço IP, para funcionarem em segurança.</p><p>Quer apagar um comentário, sair da newsletter ou fazer uma pergunta? Escreva para a redação.</p><p class="botoes"><a class="bt" href="mailto:{EM}">Enviar e-mail</a></p></div></section>''',{'@context':'https://schema.org',**org},'website'))
if K: w('cancelar.html',pag('','Cancelar a newsletter | Revista Selo','Deixe de receber os e-mails da Revista Selo.',U+'cancelar.html',N[0]['foto'],f'''<section class="sobre" id="cancelar" data-url="{e(K['url'])}" data-chave="{e(K['chave'])}"><h1>Cancelar a newsletter</h1><div><p class="nl-sem">Abra esta página pela ligação que vai no fim de cada e-mail. Se não a tiver, escreva para <a href="mailto:{EM}">{EM}</a> e retiramos o seu endereço.</p><p class="nl-aviso" role="status"></p><button class="bt" type="button" hidden>Cancelar a subscrição</button></div></section>''',{'@context':'https://schema.org',**org},'website',nl=True).replace('content="index,follow,max-image-preview:large,max-snippet:-1"','content="noindex"'))
w('sobre.html',pag('','Sobre a Revista Selo | Notícias de Angola','A Revista Selo é uma revista digital de notícias de Angola e do mundo. Saiba o que publicamos e como falar connosco.',U+'sobre.html',N[0]['foto'],f'''<section class="sobre"><h1>Sobre a Revista Selo</h1><div><p>A Revista Selo é uma revista digital de notícias para angolanos, em Angola e na diáspora. Acompanha política, economia, negócios, sociedade e cultura, e explica cada assunto de forma simples.</p><p>Os textos contam o que aconteceu, o que muda na vida das pessoas e o que ainda falta saber.</p><p>Encontrou um erro numa notícia? Escreva-nos com o título da matéria e o que está errado.</p><p>Também pode enviar uma notícia, uma crónica ou um pedido de publicidade.</p><p class="botoes"><a class="bt" href="mailto:{EM}">Enviar e-mail</a><a class="bt claro" href="{WA}">Escrever no WhatsApp</a></p></div></section>''',{'@context':'https://schema.org','@graph':[{'@type':'AboutPage','name':'Sobre a Revista Selo','url':U+'sobre.html','inLanguage':'pt','about':{'@id':U+'#revista'}},org]},'website'))
anuncie=f'''<section class="sobre"><h1>Anunciar na Selo</h1><div><p>A Revista Selo escreve para angolanos, em Angola e na diáspora. O seu anúncio aparece no meio das notícias, com ligação para o seu site, WhatsApp ou rede social.</p>
<h2 style="font-size:26px">Onde pode aparecer</h2><ul><li>Na página inicial, logo a seguir aos destaques.</li><li>No meio de cada matéria.</li><li>No fim de cada matéria.</li></ul><p style="margin-top:20px">A imagem ideal tem 1200 x 400 píxeis. Todos os anúncios ficam assinalados como publicidade. No fim da campanha, dizemos-lhe quantas pessoas viram e abriram o seu.</p><p>Para preços e datas livres, envie o pedido ou fale connosco.</p><p class="botoes"><a class="bt claro" href="{WA}">Escrever no WhatsApp</a><a class="bt claro" href="mailto:{EM}">Enviar e-mail</a></p>
{f'''<h2 style="font-size:26px;margin:36px 0 18px">Pedir uma proposta</h2><form id="f-anuncie" novalidate data-url="{e(K['url'])}" data-chave="{e(K['chave'])}"><label for="a-n">O seu nome</label><input id="a-n" name="nome" autocomplete="name" maxlength="80" required><label for="a-e">Empresa ou marca</label><input id="a-e" name="empresa" autocomplete="organization" maxlength="80" required><label for="a-m">E-mail</label><input id="a-m" name="email" type="email" autocomplete="email" maxlength="254" required><label for="a-t">Telefone (opcional)</label><input id="a-t" name="telefone" type="tel" autocomplete="tel" maxlength="30"><label for="a-x">O que quer anunciar</label><textarea id="a-x" name="mensagem" rows="5" maxlength="1500" required></textarea><p class="nl-aviso" role="status"></p><button class="bt">Enviar pedido</button></form>''' if K else ''}</div></section>'''.replace('h2 style="font-size:26px"','h3').replace('h2 style="font-size:26px;margin:36px 0 18px"','h3').replace('</h2><ul>','</h3><ul>').replace('proposta</h2>','proposta</h3>').replace('<p style="margin-top:20px">','<p>')
w('anuncie.html',pag('','Anunciar em Angola: publicidade na Revista Selo','Mostre a sua marca a angolanos no país e na diáspora. Espaços na página inicial e nas matérias da Revista Selo.',U+'anuncie.html',N[0]['foto'],anuncie,{'@context':'https://schema.org',**org},'website',pub=True))
w('conte-a-sua-historia.html',pag('','Conte a sua história | Revista Selo','É empreendedor, estudante, artista ou tem um projeto que merece ser conhecido? Conte a sua história à Revista Selo.',U+'conte-a-sua-historia.html',N[0]['foto'],f'''<section class="sobre"><h1>Conte a sua história</h1><div><p>Procuramos pessoas que estão a fazer coisas boas: jovens empresários, zungueiras, professores, estudantes, artistas, médicos, associações.</p><p>Escreva-nos com estes dados:</p><ul><li>O seu nome, a idade e a cidade onde vive.</li><li>O que faz e como começou.</li><li>O momento mais difícil e o que mudou depois.</li><li>Duas ou três fotografias suas, que possamos publicar.</li></ul><p>A redação lê todas as mensagens. Antes de publicar, confirmamos os factos consigo.</p><p class="botoes"><a class="bt" href="{WA}?text={quote('Olá, Revista Selo. Quero contar a minha história.')}">Enviar pelo WhatsApp</a><a class="bt claro" href="mailto:{EM}?subject={quote('A minha história')}">Enviar e-mail</a></p></div></section>''',{'@context':'https://schema.org',**org},'website'))
if ED: w('ads.txt',f'google.com, {ED[3:]}, DIRECT, f08c47fec0942fa0\n')
w('pesquisa.json',json.dumps([[n['slug'],n['tema'],n['titulo'],n['resumo']+' '+' '.join(p for p in n['corpo'] if p[:3]!='## ')] for n in N],ensure_ascii=False))
novo=T[0]['publicado'][:10]
def url(l,m): return f'<url><loc>{l}</loc><lastmod>{m}</lastmod></url>\n'
w('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+url(U,novo)+url(U+'arquivo.html',novo)+''.join(f'<url><loc>{U}{x}.html</loc></url>\n' for x in ('sobre','anuncie','conte-a-sua-historia'))+''.join(url(f'{U}assunto/{sl(a)}.html',ns[0]['publicado'][:10]) for a,ns in AS.items())+''.join(url(f'{U}tema/{TS[t]}.html',next(n for n in T if n['tema']==t)['publicado'][:10]) for t in usados)+''.join(url(f"{U}noticias/{n['slug']}.html",n.get('atualizado') or n['publicado']) for n in T)+'</urlset>\n')
lim=(datetime.now(timezone.utc)-timedelta(days=2)).strftime('%Y-%m-%dT%H:%M:%SZ'); R=[n for n in T if n['publicado']>=lim][:1000]
w('sitemap-noticias.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'+''.join(f"<url><loc>{U}noticias/{n['slug']}.html</loc><news:news><news:publication><news:name>Revista Selo</news:name><news:language>pt</news:language></news:publication><news:publication_date>{n['publicado']}</news:publication_date><news:title>{e(n['titulo'])}</news:title></news:news></url>\n" for n in R)+'</urlset>\n')
w(INDEXNOW+'.txt',INDEXNOW)
w(GSC,f'google-site-verification: {GSC}')
json.dump({'host':'revistaselo.com','key':INDEXNOW,'keyLocation':f'{U}{INDEXNOW}.txt','urlList':[U]+[f'{U}assunto/{sl(a)}.html' for a in AS]+[f'{U}tema/{TS[t]}.html' for t in usados]+[f"{U}noticias/{n['slug']}.html" for n in R]},open('indexnow.json','w'))
w('feed.xml',f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Revista Selo</title><link>{U}</link><atom:link href="{U}feed.xml" rel="self" type="application/rss+xml"/><description>Notícias de Angola e do mundo</description><language>pt</language>'+''.join(f"<item><title>{e(n['titulo'])}</title><link>{U}noticias/{n['slug']}.html</link><guid>{U}noticias/{n['slug']}.html</guid><description>{e(n['resumo'])}</description><pubDate>{format_datetime(datetime.fromisoformat(n['publicado'].replace('Z','+00:00')))}</pubDate></item>" for n in T[:40])+'</channel></rss>\n')
w('arquivo.html',pag('','Todas as notícias de Angola | Revista Selo','Arquivo da Revista Selo: todas as notícias de Angola sobre economia, política, negócios, sociedade e cultura.',U+'arquivo.html',T[0]['foto'],'<section class="todas"><header><h1>Todas as notícias</h1></header>'+lista('',T)+'</section>',{'@context':'https://schema.org','@type':'CollectionPage','name':'Todas as notícias','url':U+'arquivo.html','inLanguage':'pt','publisher':org},'website'))
w('versao.txt',f"{os.environ.get('GITHUB_SHA','local')} {len(T)}\n")
w('CNAME','revistaselo.com\n')
print(len(T),'notícias publicadas')
