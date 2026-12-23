# othiagops.github.io

Portfólio de Thiago Silva (othiagops): branding, eventos, IA e design.

Site estático. O `index.html` é a fonte: os projetos ficam na lista `PROJETOS`, dentro do próprio arquivo; as imagens, em `img/p/`.

## Depois de qualquer mudança

```
cd tools && npm install && cd ..   # só na primeira vez
python3 tools/imagens.py           # cria as versões .webp das imagens novas
node tools/gerar.mjs               # atualiza o resto
```

O `gerar.mjs` não muda a aparência do site. Ele:

- pré-monta no `index.html` as listas de projetos e os links, para buscadores e IAs que não rodam JavaScript;
- cria uma página por projeto (`projeto-slug.html`, no ar como `/projeto-slug`), com título, descrição, imagem e dados estruturados próprios. Ao abrir, ela mostra o mesmo projeto aberto sobre a home e volta ao endereço `/#projeto-slug`;
- refaz `sitemap.xml` e `llms.txt`;
- recalcula os hashes sha256 dos scripts na Content-Security-Policy.

Não edite à mão os arquivos `projeto-*.html`, o `sitemap.xml` nem o `llms.txt`: eles são refeitos a cada execução.
