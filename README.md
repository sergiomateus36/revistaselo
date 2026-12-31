# Revista Selo

Site de [revistaselo.com](https://revistaselo.com). HTML, CSS e JavaScript, sem dependências externas.

## Como funciona

- Cada notícia é um ficheiro em `conteudo/`, com a fotografia em `img/`. O nome do ficheiro é igual ao `slug`.
- Só aparecem no site as que têm `"estado": "publicada"`. A ordem é a do campo `publicado`.
- A cada alteração no ramo `main`, `.github/workflows/publicar.yml` corre `build.py` e publica a pasta `_site`.
- Uma notícia com dados incompletos é ignorada e fica assinalada no registo da publicação.

## Segurança

O repositório é público: nunca guardar aqui palavras-passe, chaves ou dados pessoais. As páginas têm uma política de segurança (CSP) que só aceita ficheiros do próprio site.

Textos e marca © Revista Selo.

## Pesquisa no Google e no Bing

- `titulo_pesquisa` (opcional, até cerca de 60 letras) é o título que aparece no Google. Sem ele, usa-se o `titulo`.
- `atualizado` (opcional, data em UTC) indica que a notícia foi revista.
- `build.py` cria as páginas de tema, `sitemap.xml`, `sitemap-noticias.xml` (últimas 48 horas) e os dados estruturados.
- Depois de cada publicação, o Bing e outros motores são avisados pelo IndexNow. A chave é pública por desenho.
