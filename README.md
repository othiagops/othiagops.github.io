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
- monta a versão em inglês em `en/` (`/en/` e `/en/projeto-slug`), traduzida pelo `tools/en.json`;
- refaz `sitemap.xml` e `llms.txt`, com os dois idiomas;
- recalcula os hashes sha256 dos scripts na Content-Security-Policy.

Não edite à mão os arquivos `projeto-*.html`, a pasta `en/`, o `sitemap.xml` nem o `llms.txt`: eles são refeitos a cada execução.

## Inglês

Todo texto em português do site (HTML, projetos, legendas, textos alternativos) precisa de tradução no `tools/en.json`, com o texto em português exatamente como está no `index.html` como chave. Textos fixos do código entram com `tr("...")`. Se faltar alguma tradução, o `gerar.mjs` para, lista o que falta e grava a lista em `tools/en-faltando.json`, pronta para preencher e copiar para o `en.json`.

O botão PT/EN fica no topo, no menu e na página de cada projeto. A escolha fica guardada no navegador (`othiagops-idioma`) e vale nas próximas visitas. Os demos em `demo/` são peças reais da Nova8 e continuam em português.
