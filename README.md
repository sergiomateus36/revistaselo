# Revista Selo

Site de [revistaselo.com](https://revistaselo.com). HTML, CSS e um ficheiro de JavaScript, sem dependências externas, publicado com o GitHub Pages.

## Juntar uma notícia

1. Pôr a fotografia em `img/` (JPG, cerca de 1200 px de largura).
2. Acrescentar a notícia no topo de `noticias.json`. As primeiras aparecem na capa.
3. Correr `python3 build.py`.
4. Enviar as alterações para o ramo `main`.

O `build.py` volta a gerar a página inicial, as páginas das notícias, o `sitemap.xml` e o `feed.xml`.

## Segurança

O repositório é público: nunca guardar aqui palavras-passe, chaves ou dados pessoais. As páginas têm uma política de segurança (CSP) que só aceita ficheiros do próprio site.

Textos e marca © Revista Selo. As fotografias pertencem aos autores indicados em cada notícia.
