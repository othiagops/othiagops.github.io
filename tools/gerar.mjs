// Gera tudo o que deriva do index.html, sem mudar a aparência do site:
//  - conteúdo pré-montado das listas (para buscadores e IAs que não rodam JavaScript);
//  - uma página por projeto (projeto-slug.html), com título, descrição e dados estruturados próprios;
//  - sitemap.xml e llms.txt;
//  - os hashes sha256 dos scripts na Content-Security-Policy.
//
// Uso, na raiz do repositório:
//   cd tools && npm install && cd ..   (só na primeira vez)
//   python3 tools/imagens.py           (se entrou imagem nova)
//   node tools/gerar.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(RAIZ);
const SITE = "https://othiagops.github.io";
const HOJE = new Date().toISOString().slice(0, 10);

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const semTags = s => String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const ldJSON = o => JSON.stringify(o).replace(/</g, "\\u003c");

// ---------- 1. roda o site num navegador simulado ----------
let fonte = fs.readFileSync("index.html", "utf8");
const erros = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
const dom = new JSDOM(fonte, {
  url: SITE + "/", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    w.scrollTo = () => {};
    w.HTMLMediaElement.prototype.play = () => Promise.resolve();
    w.HTMLMediaElement.prototype.pause = () => {};
    w.performance.getEntriesByType = () => [];
  }
});
const w = dom.window, d = w.document;
if (erros.length) { console.error("Erros ao rodar o site:\n" + erros.join("\n")); process.exit(1); }

const dados = JSON.parse(w.eval(`JSON.stringify({
  projetos: PROJETOS.map(p=>({slug:p.slug,titulo:p.titulo,resumo:p.resumo,ano:p.ano,data:p.data,tipo:p.tipo,cliente:p.cliente,
    tags:p.tags||[],capa:p.capa,papel:p.papel,producao:p.producao,grupo:p.grupo,texto:textoHTML(p)})),
  navega: NAVEGA.map(p=>p.slug), apelidos: APELIDOS, dim: DIM, redes: REDES, areas: AREAS
})`));

const pre = {};
for (const id of ["atalhos", "obras", "grade", "lista-arquivo", "btn-email", "redes"]) pre[id] = d.getElementById(id).innerHTML;
const paineis = {}, imagens = {};
for (const p of dados.projetos) {
  w.eval(`abrir(${JSON.stringify(p.slug)})`);
  const painel = d.getElementById("projeto");
  paineis[p.slug] = painel.innerHTML;
  imagens[p.slug] = [...new Set([...painel.querySelectorAll("img")].map(i => i.getAttribute("src")).filter(s => s && s.startsWith("img/p/")))];
}
w.close();

// ---------- 2. conferências ----------
const problemas = [];
const slugs = new Set(dados.projetos.map(p => p.slug));
const todasImgs = new Set([...Object.values(imagens).flat(), ...[...Object.values(pre).join("").matchAll(/src="(img\/p\/[^"]+)"/g)].map(m => m[1])]);
for (const s of todasImgs) if (!fs.existsSync(s)) problemas.push(`imagem não encontrada: ${s} (rode python3 tools/imagens.py)`);
for (const m of fonte.matchAll(/href="projeto-([a-z0-9-]+)"/g)) if (!slugs.has(m[1])) problemas.push(`link para projeto inexistente: projeto-${m[1]}`);
if (problemas.length) { console.error(problemas.join("\n")); process.exit(1); }

// ---------- 3. cabeçalho de SEO ----------
const thiago = {
  "@type": "Person", "@id": SITE + "/#thiago", name: "Thiago Silva", alternateName: "othiagops", url: SITE + "/",
  image: SITE + "/img/thiago.jpg", jobTitle: "Analista de Marketing Jr.",
  description: "Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo. Atua no marketing como um todo, com foco em branding, eventos, IA e design.",
  worksFor: { "@type": "Organization", name: "Nova8 Cybersecurity", url: "https://nova8.com.br" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Centro Universitário Belas Artes de São Paulo" },
  hasCredential: { "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: "Graduação em Publicidade e Propaganda", recognizedBy: { "@type": "CollegeOrUniversity", name: "Centro Universitário Belas Artes de São Paulo" } },
  address: { "@type": "PostalAddress", addressLocality: "São Paulo", addressRegion: "SP", addressCountry: "BR" },
  email: "mailto:othiagops@gmail.com",
  knowsAbout: [...dados.areas, "SEO", "Motion design com IA"],
  knowsLanguage: ["pt-BR", "en"],
  sameAs: dados.redes.filter(r => r.url.startsWith("http")).map(r => r.url)
};
const site = { "@type": "WebSite", "@id": SITE + "/#site", url: SITE + "/", name: "othiagops", alternateName: ["Thiago Silva", "othiagops.github.io"], inLanguage: "pt-BR", publisher: { "@id": SITE + "/#thiago" } };
const urlProjeto = s => `${SITE}/projeto-${s}`;

function cabecalho({ titulo, descricao, ogTitulo = titulo, ogDescricao = descricao, url, img, imgW, imgH, imgTipo, imgAlt, tipo, ld }) {
  return `<!--seo-->
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<meta name="author" content="Thiago Silva (othiagops)">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${url}">
${dados.redes.filter(r => r.url.startsWith("http")).map(r => `<link rel="me" href="${r.url}">`).join("\n")}
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<meta property="og:type" content="${tipo}">
<meta property="og:site_name" content="othiagops">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(ogTitulo)}">
<meta property="og:description" content="${esc(ogDescricao)}">
<meta property="og:image" content="${img}">
<meta property="og:image:secure_url" content="${img}">
<meta property="og:image:type" content="${imgTipo}">
${imgW ? `<meta property="og:image:width" content="${imgW}">\n<meta property="og:image:height" content="${imgH}">\n` : ""}<meta property="og:image:alt" content="${esc(imgAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitulo)}">
<meta name="twitter:description" content="${esc(ogDescricao)}">
<meta name="twitter:image" content="${img}">
<script type="application/ld+json">${ldJSON(ld)}</script>
<!--/seo-->
`;
}
const trocaCabecalho = (html, novo) => html.replace(/<!--seo-->[\s\S]*?<!--\/seo-->\n/, () => novo);

const TITULO_HOME = "Thiago Silva · othiagops · Branding, eventos, IA e design";
const DESC_HOME = "Portfólio de Thiago Silva (othiagops), Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo: branding, eventos, IA aplicada ao marketing e design.";
const ordem = dados.navega;
const porSlug = s => dados.projetos.find(p => p.slug === s);

const ldHome = { "@context": "https://schema.org", "@graph": [
  site,
  { "@type": "ProfilePage", "@id": SITE + "/#pagina", url: SITE + "/", name: TITULO_HOME, description: DESC_HOME, inLanguage: "pt-BR",
    isPartOf: { "@id": SITE + "/#site" }, mainEntity: { "@id": SITE + "/#thiago" }, dateModified: HOJE,
    primaryImageOfPage: { "@type": "ImageObject", url: SITE + "/img/og.jpg", width: 1200, height: 630 },
    hasPart: { "@id": SITE + "/#projetos" } },
  thiago,
  { "@type": "ItemList", "@id": SITE + "/#projetos", name: "Projetos de Thiago Silva (othiagops)",
    itemListElement: ordem.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: urlProjeto(s), name: porSlug(s).titulo })) }
] };

// ---------- 4. monta o index.html ----------
function injeta(html, id, conteudo) {
  const re = new RegExp(`(<(\\w+)\\b[^>]*\\bid="${id}"[^>]*>)(?:<!--pre-->[\\s\\S]*?<!--\\/pre-->)?(</\\2>)`);
  if (!re.test(html)) throw new Error("não achei o elemento #" + id);
  return html.replace(re, (m, a, t, b) => a + "<!--pre-->" + conteudo + "<!--/pre-->" + b);
}
function atualizaCSP(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${crypto.createHash("sha256").update(m[1], "utf8").digest("base64")}'`);
  return html.replace(/script-src [^;]*;/, () => `script-src ${hashes.join(" ")};`);
}
let index = fonte;
for (const [id, html] of Object.entries(pre)) index = injeta(index, id, html);
index = trocaCabecalho(index, cabecalho({ titulo: TITULO_HOME, descricao: DESC_HOME,
  ogTitulo: "Thiago Silva · othiagops", ogDescricao: "Branding, eventos, IA e design. Veja meus projetos e fale comigo.", url: SITE + "/", img: SITE + "/img/og.jpg",
  imgW: 1200, imgH: 630, imgTipo: "image/jpeg", imgAlt: "Thiago Silva, othiagops: branding, eventos, IA e design", tipo: "website", ld: ldHome }));
index = atualizaCSP(index);
fs.writeFileSync("index.html", index);

// ---------- 5. uma página por projeto ----------
for (const f of fs.readdirSync(".")) if (/^projeto-[a-z0-9-]+\.html$/.test(f)) fs.unlinkSync(f);
const anoISO = p => (/^\d{4}$/.test(p.ano || "") ? p.ano : undefined);
for (const p of dados.projetos) {
  const url = urlProjeto(p.slug);
  const resumo = semTags(p.resumo);
  const titulo = `${semTags(p.titulo)} · othiagops`;
  const descricao = `${resumo} Portfólio de Thiago Silva (othiagops).`;
  const capaJpg = p.capa && fs.existsSync(`img/p/${p.capa}.jpg`) ? `img/p/${p.capa}.jpg` : null;
  const img = capaJpg ? `${SITE}/${capaJpg}` : `${SITE}/img/og.jpg`;
  const dim = capaJpg ? dados.dim[p.capa] : [1200, 630];
  const fotos = imagens[p.slug].slice(0, 12).map(s => `${SITE}/${s}`);
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": url, url, name: titulo, description: descricao, inLanguage: "pt-BR",
      isPartOf: { "@id": SITE + "/#site" }, author: { "@id": SITE + "/#thiago" }, mainEntity: { "@id": url + "#projeto" },
      breadcrumb: { "@id": url + "#trilha" }, primaryImageOfPage: img, dateModified: HOJE },
    { "@type": "CreativeWork", "@id": url + "#projeto", name: semTags(p.titulo), description: resumo, url,
      genre: semTags(p.tipo) || undefined, keywords: p.tags.map(semTags).join(", ") || undefined,
      dateCreated: anoISO(p), inLanguage: "pt-BR", image: fotos.length ? fotos : [img],
      contributor: p.producao ? [{ "@id": SITE + "/#thiago" }, { "@type": "Organization", name: "Palma Content", description: "Produtora terceirizada contratada para os vídeos e as fotos" }] : { "@id": SITE + "/#thiago" },
      text: semTags(p.texto) || undefined, isPartOf: { "@id": SITE + "/#projetos" } },
    { "@type": "BreadcrumbList", "@id": url + "#trilha", itemListElement: [
      { "@type": "ListItem", position: 1, name: "othiagops", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: semTags(p.titulo), item: url }] },
    { "@type": "Person", "@id": SITE + "/#thiago", name: "Thiago Silva", alternateName: "othiagops", url: SITE + "/", sameAs: thiago.sameAs },
    { ...site }
  ] };
  let pg = trocaCabecalho(index, cabecalho({ titulo, descricao, url, img, imgW: dim && dim[0], imgH: dim && dim[1],
    imgTipo: "image/jpeg", imgAlt: `${semTags(p.titulo)}, projeto de Thiago Silva (othiagops)`, tipo: "article", ld }));
  pg = pg.replace('<html lang="pt-BR">', `<html lang="pt-BR" class="sem-entrada" data-projeto="${p.slug}">`);
  pg = injeta(pg, "projeto", paineis[p.slug]);
  fs.writeFileSync(`projeto-${p.slug}.html`, pg);
}

// ---------- 6. sitemap.xml ----------
const xmlEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const entrada = (loc, imgs, prio) => `  <url>
    <loc>${xmlEsc(loc)}</loc>
    <lastmod>${HOJE}</lastmod>
    <priority>${prio}</priority>
${imgs.map(i => `    <image:image><image:loc>${xmlEsc(i)}</image:loc></image:image>`).join("\n")}
  </url>`.replace(/\n\n/g, "\n");
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[entrada(SITE + "/", [SITE + "/img/thiago.jpg", SITE + "/img/og.jpg"], "1.0"),
   ...ordem.map(s => entrada(urlProjeto(s), imagens[s].slice(0, 20).map(i => `${SITE}/${i}`), porSlug(s).grupo === "arquivo" ? "0.5" : "0.8"))].join("\n")}
</urlset>
`);

// ---------- 7. llms.txt ----------
const grupoNome = { destaque: "Projetos em destaque", mais: "Mais projetos", arquivo: "Arquivo: estudos de UI e primeiros trabalhos" };
const linhas = [];
for (const g of ["destaque", "mais", "arquivo"]) {
  const ps = ordem.map(porSlug).filter(p => p.grupo === g);
  if (!ps.length) continue;
  linhas.push(`\n## ${grupoNome[g]}\n`);
  for (const p of ps) linhas.push(`- [${semTags(p.titulo)}](${urlProjeto(p.slug)}): ${semTags(p.resumo)} (${[semTags(p.tipo), p.data || p.ano].filter(Boolean).join(", ")})`);
}
fs.writeFileSync("llms.txt", `# Thiago Silva (othiagops)

> Portfólio de Thiago Silva, que assina como othiagops. Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo, atua no marketing como um todo, com foco em branding, eventos, IA aplicada ao marketing e design. Formado em Publicidade e Propaganda pelo Centro Universitário Belas Artes de São Paulo.

## Quem é

- Nome: Thiago Silva. Nome de marca e nas redes: othiagops.
- Cargo atual: Analista de Marketing Jr. na Nova8 Cybersecurity, distribuidora de soluções de cibersegurança (desde fevereiro de 2026). Antes, estagiário de Marketing na mesma empresa (junho de 2024 a fevereiro de 2026).
- Foco: branding, eventos, IA aplicada ao marketing e design, além de marketing B2B e partner marketing.
- Formação: Publicidade e Propaganda, Centro Universitário Belas Artes de São Paulo (2023 a 2026). TCC: Eurecar, aprovado com nota 10.
- Idiomas: português e inglês (B2, Cultura Inglesa).
- Ferramentas: Figma, Canva, Illustrator, Photoshop, WordPress, Elementor e RD Station. IA: Claude, GPT e Gemini.
- Cidade: São Paulo, SP, Brasil.

## Contato

- Site: ${SITE}/
- E-mail: othiagops@gmail.com
${dados.redes.filter(r => r.url.startsWith("http")).map(r => `- ${r.nome}: ${r.url}`).join("\n")}
${linhas.join("\n")}
`);

console.log(`Pronto: index.html, ${dados.projetos.length} páginas de projeto, sitemap.xml e llms.txt.`);
