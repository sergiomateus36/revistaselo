import json,math,sys,os,asyncio,subprocess
from PIL import Image
from playwright.async_api import async_playwright
D,G,Y,P,W='#062820','#0B3D33','#F5B82E','#E4EEE9','#FFFFFF'
S={'Política':(G,W,Y),'Sociedade':('#17677A',W,'#BFE6EA'),'Negócios':(Y,D,D),'Empreendedorismo':('#EC7A45',D,D),'Cultura':('#7B2D5B',W,'#F3B9D3'),'Economia':('#24479B',W,'#BCD0FF'),'Opinião':(P,D,G)}
if not os.path.isdir('node_modules/@fontsource/gloock'): subprocess.run('npm init -y;npm i @fontsource/gloock @fontsource/archivo',shell=True,check=True,capture_output=True)
R=os.path.abspath('node_modules/@fontsource')
def art(k,w=1080,h=500):
    p='';o=''
    if k=='Política':
        x0,L,t,b=86,908,200,480
        for i in range(9): p+=f'M{x0+i*14},{185-i*2.5}L540,{35+i*11}L{x0+L-i*14},{185-i*2.5}Z'
        for i in range(7):
            for j in range(6): p+=f'M{x0+L*(i+.5)/7-36+j*14.5},220V445'
        for j in range(4): p+=f'M{x0},{t+j*6}H{x0+L}M{x0-j*13},{455+j*10}H{x0+L+j*13}'
    if k=='Sociedade':
        for a,b in((.3,.34),(.7,.34),(.5,.62),(.12,.72),(.88,.72)):
            for j in range(1,11): o+=f'<circle cx="{w*a}" cy="{h*b}" r="{17*j}"/>'
    if k=='Negócios':
        for j in range(34):
            q=[(w*i/100,h*j/33+37*math.sin(i*.052+j*.09)+22*math.sin(i*.11-j*.13)) for i in range(101)];p+='M'+'L'.join(f'{a:.1f},{b:.1f}' for a,b in q)
    if k=='Empreendedorismo':
        for j in range(1,8): r=27.5*j;p+=f'M{540-r},490A{r},{r} 0 0 1 {540+r},490'
        for j in range(45): a=math.pi*j/44;e=1200 if j%2 else 400;p+=f'M{540+220*math.cos(a)},{490-220*math.sin(a)}L{540+e*math.cos(a)},{490-e*math.sin(a)}'
    if k=='Cultura':
        for i in range(-1,8):
            for r in range(8):
                for j in range(1,6): x,y,a,b=(i+.5+r%2*.5)*154,r*83,77*j/5,83*j/5;p+=f'M{x-a},{y}L{x},{y-b}L{x+a},{y}L{x},{y+b}Z'
    if k in('Economia','desce'):
        for i in range(11):
            n=i if k=='Economia' else 10-i;y=480
            while y>480-h*(.16+.7*((n+1)/11)**1.15): p+=f'M{65+i*88},{y}h67';y-=12
    if k=='Opinião':
        l=''.join(f'M0,{y}H1080' for y in range(0,500,10));return f'<clipPath id="q"><text x="540" y="775" text-anchor="middle" font-family="Gloock" font-size="875">“</text></clipPath><path clip-path="url(#q)" d="{l}" stroke-width="3.6"/>'
    return o+f'<path d="{p}"/>'
def stamp(bg,fg):
    p='M0,0'
    for i in range(9): c=200/9*(i+.5);p+=f'L{c-8},0A8,8 0 0 0 {c+8},0'
    p+='L200,0'
    for i in range(11): c=240/11*(i+.5);p+=f'L200,{c-8}A8,8 0 0 0 200,{c+8}'
    p+='L200,240'
    for i in range(9): c=200-200/9*(i+.5);p+=f'L{c+8},240A8,8 0 0 0 {c-8},240'
    p+='L0,240'
    for i in range(11): c=240-240/11*(i+.5);p+=f'L0,{c+8}A8,8 0 0 0 0,{c-8}'
    return f'<svg width="94" height="112" viewBox="0 0 200 240"><path d="{p}Z" fill="#fff"/><rect x="21" y="21" width="158" height="198" fill="{bg}"/><text x="100" y="185" text-anchor="middle" font-family="Gloock" font-size="196" fill="{fg}">S</text></svg>'
def html(n):
    k=n['tema'];bg,fg,ac=S[k];a='desce' if n.get('tendencia')=='desce' and k=='Economia' else k
    ff=''.join(f"@font-face{{font-family:{f};font-weight:{w};src:url('file://{R}/{f.lower()}/files/{f.lower()}-latin-{w}-normal.woff2')}}" for f,w in(('Gloock',400),('Archivo',400),('Archivo',500),('Archivo',700)))
    if n.get('foto'):
        im=Image.open(n['foto']).convert('RGB');l,t,r,b=n.get('corte',[0,0,1,1]);w,h=im.size
        im.crop((int(l*w),int(t*h),int(r*w),int(b*h))).save('_f.png');v=f'<img src="_f.png" style="width:1080px;height:960px;object-fit:cover;object-position:{n.get("foco","50% 50%")}">'
    else: v=f'<div style="width:1080px;height:960px;background:{bg}"><svg style="position:absolute;top:150px;left:0" width="1080" height="500" fill="none" stroke="{ac}" stroke-width="1.9">{art(a)}</svg></div>'
    d=n.get('destaque','');T=n['titulo'].replace(d,f'<span style="color:{ac}">{d}</span>') if d else n['titulo']
    return f"""<meta charset=utf-8><style>{ff}*{{margin:0;box-sizing:border-box}}body{{width:1080px;height:1350px;background:{D};color:#fff;font-family:Archivo;position:relative;overflow:hidden}}.p{{position:absolute}}</style>
<div class=p style="left:0;top:0">{v}</div><div class=p style="left:0;top:0;width:1080px;height:962px;background:linear-gradient(#06282099,#06282000 24%,#06282000 58%,{D})"></div>
<div class=p style="right:52px;top:48px">{stamp(D if bg==Y else Y,Y if bg==Y else D)}</div><div class=p style="left:52px;top:56px;font-size:32px;font-weight:700;text-shadow:0 1px 8px #0008">revistaselo.com</div>
<div class=p style="left:52px;right:52px;bottom:50px"><div id=k style="position:relative;padding:66px 58px 62px;text-align:center;color:{fg}"><svg id=e style="position:absolute;left:0;top:0;width:100%;height:100%"></svg><div style="position:relative;font-size:33px;font-weight:700;color:{ac};margin-bottom:14px">{k}</div><div id=t style="position:relative;font:400 112px/1.04 Gloock;text-wrap:balance">{T}</div></div>
<p style="font-size:38px;line-height:1.3;margin:32px 4px 22px;font-weight:500">{n['texto']}</p><p style="font-size:25px;line-height:1.4;margin:0 4px;color:#C9DAD3">{n['data']}{" · Fonte: "+n['fonte'] if n.get('fonte') else ''}{"<br>"+n['credito'] if n.get('credito') else ''}</p></div>
<script>document.fonts.ready.then(()=>{{let s=112;const t=document.getElementById('t'),k=document.getElementById('k');while((t.offsetHeight>260||t.scrollWidth>t.clientWidth)&&s>56)t.style.fontSize=(s-=2)+'px';
const w=k.offsetWidth,h=k.offsetHeight,r=9,m=Math.round(w/27),q=Math.round(h/27);let p='M0,0';const f=(n,g)=>{{for(let i=0;i<n;i++)p+=g(i+.5)}};
f(m,i=>`L${{w/m*i-r}},0A9,9 0 0 0 ${{w/m*i+r}},0`);p+=`L${{w}},0`;f(q,i=>`L${{w}},${{h/q*i-r}}A9,9 0 0 0 ${{w}},${{h/q*i+r}}`);p+=`L${{w}},${{h}}`;f(m,i=>`L${{w-w/m*i+r}},${{h}}A9,9 0 0 0 ${{w-w/m*i-r}},${{h}}`);p+=`L0,${{h}}`;f(q,i=>`L0,${{h-h/q*i+r}}A9,9 0 0 0 0,${{h-h/q*i-r}}`);
document.getElementById('e').innerHTML=`<path d="${{p}}Z" fill="#fff"/><rect x="21" y="21" width="${{w-42}}" height="${{h-42}}" fill="{bg}"/>`;Promise.all([...document.images].map(i=>i.decode())).then(()=>document.title='ok')}})</script>"""
async def go(L):
    async with async_playwright() as p:
        x='/usr/bin/google-chrome';b=await p.chromium.launch(**({'executable_path':x} if os.path.exists(x) else {}))
        for n in L:
            open('t.html','w').write(html(n));g=await b.new_page(viewport={'width':1080,'height':1350},device_scale_factor=1.5);await g.goto('file://'+os.path.abspath('t.html'));await g.wait_for_function("document.title=='ok'");await g.screenshot(path=n['ficheiro'],type='jpeg',quality=93);await g.close()
        await b.close()
asyncio.run(go(json.load(open(sys.argv[1]))))
