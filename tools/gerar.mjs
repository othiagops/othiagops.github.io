// Gera tudo o que deriva do index.html, sem mudar a aparência do site:
//  - conteúdo pré-montado das listas (para buscadores e IAs que não rodam JavaScript);
//  - uma página por projeto (projeto-slug.html), com título, descrição e dados estruturados próprios;
//  - a versão em inglês em /en/ (en/index.html e en/projeto-slug.html), traduzida pelo tools/en.json;
//  - sitemap.xml e llms.txt, com os dois idiomas;
//  - os hashes sha256 dos scripts na Content-Security-Policy.
//
// Uso, na raiz do repositório:
//   cd tools && npm install && cd ..   (só na primeira vez)
//   python3 tools/imagens.py           (se entrou imagem nova)
//   node tools/gerar.mjs
//
// Todo texto em português precisa de tradução no tools/en.json (chave = texto em português, exatamente
// como está no index.html). Se faltar alguma, o script para, lista o que falta e grava a lista em
// tools/en-faltando.json, pronta para preencher e copiar para o en.json.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(RAIZ);
const SITE = "https://othiagops.github.io";
// dateModified do JSON-LD: data, hora e fuso de São Paulo (ISO 8601 completo, como o Google pede).
// São Paulo não tem horário de verão desde 2019, então o fuso é sempre -03:00.
const AGORA = new Date(Date.now() - 3 * 3600e3).toISOString().replace(/\.\d+Z$/, "-03:00");

// ---------- dateModified de cada página: só muda quando o conteúdo da página muda ----------
// O Google pede para não trocar a data sem mudança real no conteúdo. Cada página (home e projetos, PT e EN)
// tem uma "digital" do conteúdo: título, descrição, texto visível, textos alternativos, nomes das imagens e
// vídeos e links externos. Scripts, estilos, CSP e o próprio JSON-LD ficam de fora, então ajuste de código,
// visual ou desempenho não mexe na data. Digital e data ficam em tools/paginas-datas.json (commitar junto).
// Página sem entrada no arquivo: herda a data que já estava publicada nela (ou AGORA, se for nova).
const PAG_ARQ = "tools/paginas-datas.json";
const PAG_ANT = fs.existsSync(PAG_ARQ) ? JSON.parse(fs.readFileSync(PAG_ARQ, "utf8")) : {};
const PAG = {};
const baseMidia = u => String(u).split(/[?#]/)[0].split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/-(poster|\d{2,4}|\d+x\d+)$/i, "");
function digital(...partes) {
  const pedacos = [];
  for (const parte of partes) {
    const h = String(parte ?? "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ");
    pedacos.push(norm(h.replace(/<[^>]*>/g, " ")));
    for (const m of h.matchAll(/\balt="([^"]*)"/g)) pedacos.push("alt:" + norm(m[1]));
    for (const m of h.matchAll(/\b(?:data-)?src="([^"]+)"/g)) pedacos.push("m:" + baseMidia(m[1]));
    for (const m of h.matchAll(/\bhref="(https?:[^"]+)"/g)) pedacos.push("l:" + m[1]);
  }
  return crypto.createHash("sha256").update(pedacos.join("\n"), "utf8").digest("hex").slice(0, 16);
}
function dataDaPagina(chave, fp, arquivo) {
  const ant = PAG_ANT[chave];
  let data;
  if (ant && ant.digital === fp) data = ant.data;
  else if (ant) data = AGORA;
  else {
    const velho = fs.existsSync(arquivo) ? (fs.readFileSync(arquivo, "utf8").match(/"dateModified":"(\d{4}-\d\d-\d\dT[^"]+)"/) || [])[1] : null;
    data = velho || AGORA;
  }
  PAG[chave] = { data, digital: fp };
  return data;
}

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const semTags = s => String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const ldJSON = o => JSON.stringify(o).replace(/</g, "\\u003c");
const norm = s => String(s).replace(/\s+/g, " ").trim();
const temLetra = s => /\p{L}/u.test(String(s).replace(/<[^>]*>/g, ""));

// ---------- dicionário português -> inglês ----------
// O en.json pode ter seções (objetos) só para organizar; aqui vira um mapa simples.
const DIC = {};
(function achata(o) {
  for (const [k, v] of Object.entries(o)) { if (v && typeof v === "object") achata(v); else DIC[k] = v; }
})(JSON.parse(fs.readFileSync("tools/en.json", "utf8")));

// ---------- roda o site num navegador simulado ----------
function rodar(html, url) {
  const erros = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
  const dom = new JSDOM(html, {
    url, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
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
  if (erros.length) { console.error(`Erros ao rodar ${url}:\n` + erros.join("\n")); process.exit(1); }
  const dados = JSON.parse(w.eval(`JSON.stringify({
    projetos: PROJETOS.map(p=>({slug:p.slug,titulo:p.titulo,resumo:p.resumo,ano:p.ano,data:p.data,tipo:p.tipo,cliente:p.cliente,
      tags:p.tags||[],capa:p.capa,papel:p.papel,producao:p.producao,grupo:p.grupo,texto:textoHTML(p),
      topo:(v=>v&&v.video?{video:v.video,poster:v.poster||"",legenda:v.legenda||""}:null)(videoDoTopo(p))})),
    navega: NAVEGA.map(p=>p.slug), apelidos: APELIDOS, dim: DIM, redes: REDES, areas: AREAS
  })`));
  const pre = {};
  for (const id of ["atalhos", "obras", "grade", "lista-arquivo", "btn-email", "redes", "faixa"]) pre[id] = d.getElementById(id).innerHTML;
  const paineis = {}, imagens = {};
  for (const p of dados.projetos) {
    w.abrir(p.slug);
    const painel = d.getElementById("projeto");
    paineis[p.slug] = painel.innerHTML;
    imagens[p.slug] = [...new Set([...painel.querySelectorAll("img")].map(i => (i.getAttribute("src") || "").replace(/^(\.\.\/)+/, "")).filter(s => s.startsWith("img/p/")))];
  }
  return { w, dados, pre, paineis, imagens };
}

const fonte = fs.readFileSync("index.html", "utf8").replace(/<!--pre-->[\s\S]*?<!--\/pre-->/g, "<!--pre--><!--/pre-->");
const pt = rodar(fonte, SITE + "/");

// ---------- textos que precisam de tradução ----------
// 1. dados do script (projetos, textos, legendas, ALT...), com a mesma regra do tradutor do site
const textosDados = JSON.parse(pt.w.eval(`(()=>{const NAO=new Set(["slug","grupo","capa","img","video","poster","yt","demo","rolagem","larg","ar","esteira","fotos","url","icone","enquadra","user"]);
  const out=[];const vai=o=>{for(const k of Object.keys(o)){const v=o[k];if(NAO.has(k)||(k==="descricao"&&typeof v==="string"))continue;
  if(typeof v==="string")out.push(v);else if(v&&typeof v==="object")vai(v)}};[PROJETOS,TEXTOS,ALT,AREAS,REDES].forEach(vai);return JSON.stringify(out)})()`));
pt.w.close();
// 2. textos fixos do código, marcados com tr("...")
const scriptPrincipal = [...fonte.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).pop();
const textosJS = ["Foto", "Imagem"];
for (const m of scriptPrincipal.matchAll(/\btr\(([^()]*)\)/g))
  for (const l of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) textosJS.push(JSON.parse(`"${l[1]}"`));
// 3. HTML fixo: um bloco com texto direto e só marcação simples (b, br, span, a...) é traduzido inteiro;
//    o resto, texto a texto. Também alt, aria-label e title.
const INLINE = new Set(["B", "BR", "SPAN", "I", "EM", "STRONG", "SMALL", "A", "SUP"]);
const ATRIBUTOS = ["alt", "aria-label", "title"];
function percorreHTML(corpo, faz) {
  (function anda(el) {
    if (["SCRIPT", "STYLE", "TEMPLATE"].includes(el.tagName) || el.namespaceURI === "http://www.w3.org/2000/svg" || el.hasAttribute("data-idioma")) return;
    for (const a of ATRIBUTOS) { const v = el.getAttribute(a); if (v && temLetra(v)) faz({ tipo: "attr", el, a, chave: norm(v) }); }
    const direto = [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (direto && [...el.querySelectorAll("*")].every(c => INLINE.has(c.tagName) && !ATRIBUTOS.some(a => c.hasAttribute(a)))) {
      if (temLetra(el.innerHTML)) faz({ tipo: "bloco", el, chave: norm(el.innerHTML) });
      return;
    }
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3 && temLetra(n.data)) faz({ tipo: "texto", no: n, chave: norm(n.data) });
      else if (n.nodeType === 1) anda(n);
    }
  })(corpo);
}
const textosHTML = [];
percorreHTML(new JSDOM(fonte).window.document.body, u => textosHTML.push(u.chave));

const precisa = [...new Set([...textosHTML, ...textosJS, ...textosDados])].filter(temLetra);
const faltando = precisa.filter(s => typeof DIC[s] !== "string" || !DIC[s].trim());
if (faltando.length) {
  fs.writeFileSync("tools/en-faltando.json", JSON.stringify(Object.fromEntries(faltando.map(s => [s, ""])), null, 2) + "\n");
  console.error(`Faltam ${faltando.length} traduções no tools/en.json (lista em tools/en-faltando.json):\n- ` +
    faltando.slice(0, 30).join("\n- ") + (faltando.length > 30 ? "\n..." : ""));
  process.exit(1);
}
if (fs.existsSync("tools/en-faltando.json")) fs.unlinkSync("tools/en-faltando.json");

// ---------- monta a fonte em inglês ----------
const I18N = {};
for (const s of [...textosJS, ...textosDados]) if (temLetra(s)) I18N[s] = DIC[s];
function fonteIngles() {
  const dom = new JSDOM(fonte);
  const d = dom.window.document, html = d.documentElement;
  html.setAttribute("lang", "en");
  html.setAttribute("data-raiz", "../");
  percorreHTML(d.body, u => {
    const en = DIC[u.chave];
    if (u.tipo === "attr") u.el.setAttribute(u.a, en);
    else if (u.tipo === "bloco") u.el.innerHTML = en;
    else { const m = u.no.data.match(/^(\s*)[\s\S]*?(\s*)$/); u.no.data = m[1] + en + m[2]; }
  });
  // botões de idioma: no inglês, levam ao português
  for (const a of d.querySelectorAll("[data-idioma]")) {
    a.setAttribute("href", "/"); a.setAttribute("hreflang", "pt-BR"); a.setAttribute("lang", "pt-BR");
    if (a.id === "idioma") { a.textContent = "PT"; a.setAttribute("title", "Ver em português"); a.setAttribute("aria-label", "PT, Ver o site em português"); }
    else { const s = a.querySelector("span"); if (s) s.textContent = "Português"; }
  }
  // caminhos: as páginas em inglês ficam em /en/, um nível abaixo
  const relativo = v => v && !/^(#|\/|[a-z]+:|\.\.\/|projeto-)/i.test(v);
  for (const el of d.querySelectorAll("[src],[href],[poster]"))
    for (const a of ["src", "href", "poster"]) { const v = el.getAttribute(a); if (relativo(v)) el.setAttribute(a, "../" + v); }
  for (const el of d.querySelectorAll("[srcset]"))
    el.setAttribute("srcset", el.getAttribute("srcset").split(",").map(c => { const t = c.trim(); return relativo(t) ? "../" + t : t; }).join(", "));
  // links com versão própria em inglês (ex.: o currículo em PDF)
  for (const el of d.querySelectorAll("[data-en-href]")) { el.setAttribute("href", el.getAttribute("data-en-href")); el.removeAttribute("data-en-href"); }
  for (const st of d.querySelectorAll("style"))
    st.textContent = st.textContent.replace(/url\((?!["']?(?:data:|https?:|#|\/|\.\.\/))(["']?)/g, "url($1../");
  // dicionário usado pelo script principal
  const sc = d.createElement("script");
  sc.textContent = "window.I18N=" + JSON.stringify(I18N).replace(/</g, "\\u003c") + ";";
  const scripts = d.body.querySelectorAll("script:not([type])");
  scripts[scripts.length - 1].before(sc, d.createTextNode("\n"));
  return "<!DOCTYPE html>\n" + html.outerHTML + "\n";
}
const fonteEN = fonteIngles();
const en = rodar(fonteEN, SITE + "/en/");
en.w.close();

// ---------- conferências ----------
const problemas = [];
const slugs = new Set(pt.dados.projetos.map(p => p.slug));
const todasImgs = new Set([...Object.values(pt.imagens).flat(), ...[...Object.values(pt.pre).join("").matchAll(/src="(img\/p\/[^"]+)"/g)].map(m => m[1])]);
for (const s of todasImgs) if (!fs.existsSync(s)) problemas.push(`imagem não encontrada: ${s} (rode python3 tools/imagens.py)`);
for (const m of fonte.matchAll(/href="projeto-([a-z0-9-]+)"/g)) if (!slugs.has(m[1])) problemas.push(`link para projeto inexistente: projeto-${m[1]}`);
if (problemas.length) { console.error(problemas.join("\n")); process.exit(1); }

// ---------- cabeçalho de SEO ----------
const IDIOMA = {
  pt: { html: "pt-BR", og: "pt_BR", base: SITE + "/", dir: "", raiz: "" },
  en: { html: "en", og: "en_US", base: SITE + "/en/", dir: "en/", raiz: "../" }
};
const urlDe = (lang, slug) => IDIOMA[lang].base + (slug ? "projeto-" + slug : "");
const redesURL = pt.dados.redes.filter(r => r.url.startsWith("http")).map(r => r.url);
// perfil dele no Medium, onde publica artigos (só no JSON-LD e no llms.txt, não no contato)
const MEDIUM = "https://medium.com/@othiagops";
// perfis da mesma pessoa nos dados estruturados (sameAs): as redes do contato + o GitHub, que hospeda o site
const perfisURL = [...redesURL, "https://github.com/othiagops", MEDIUM];

// ---------- formação e cursos da Trajetória, para os dados estruturados ----------
// Lidos do próprio HTML (já traduzido no inglês), então o JSON-LD nunca diz algo que a página não diz.
const BA = "Centro Universitário Belas Artes de São Paulo";
function formacaoLD(base, lang) {
  const d = new JSDOM(base).window.document;
  const tit = t => lang === "pt" ? t : DIC[t];
  const itens = titulo => {
    const h3 = [...d.querySelectorAll("#trajetoria h3")].find(h => norm(h.textContent) === tit(titulo));
    const ul = h3 && h3.nextElementSibling;
    if (!ul || ul.tagName !== "UL") { console.error(`Trajetória: não achei a lista "${titulo}"`); process.exit(1); }
    return [...ul.querySelectorAll(":scope > li summary")].map(s => ({
      quando: norm(s.querySelector(".quando")?.firstChild?.textContent || ""),
      nome: norm(s.querySelector("b")?.textContent || ""),
      sub: norm(s.querySelector("small")?.textContent || "") }));
  };
  const org = nome => nome === BA ? { "@type": "CollegeOrUniversity", name: BA } : { "@type": "EducationalOrganization", name: nome };
  const alumniOf = [], hasCredential = [];
  for (const f of itens("Formação")) {
    const [escola, nivel] = f.sub.split(" · ");
    alumniOf.push(org(escola));
    if (escola !== BA) hasCredential.push({ "@type": "EducationalOccupationalCredential", name: nivel ? `${f.nome} · ${nivel}` : f.nome, recognizedBy: org(escola) });
  }
  const instrutor = /^(Com|With) /;
  for (const c of itens("Cursos e certificações")) {
    const partes = c.quando.split(" · ");
    const ano = partes.find(x => /^\d{4}$/.test(x));
    const quem = partes.find(x => !/^\d{4}$/.test(x));
    const ehInstrutor = quem && instrutor.test(c.sub) && c.sub.replace(instrutor, "") === quem;
    const nomeOrg = c.sub && !instrutor.test(c.sub) && quem && c.sub.includes(quem) ? c.sub : quem;
    const descricao = c.sub && c.sub !== nomeOrg ? c.sub : undefined;
    hasCredential.push({ "@type": "EducationalOccupationalCredential", name: c.nome, description: descricao,
      recognizedBy: nomeOrg && !ehInstrutor ? { "@type": "Organization", name: nomeOrg } : undefined, dateCreated: ano });
  }
  return { alumniOf, hasCredential };
}
const site = { "@type": "WebSite", "@id": SITE + "/#site", url: SITE + "/", name: "othiagops", alternateName: ["Thiago Silva", "othiagops.github.io"],
  inLanguage: ["pt-BR", "en"], publisher: { "@id": SITE + "/#thiago" } };

const TXT = {
  pt: { tituloHome: "Thiago Silva · othiagops · Branding, eventos, IA e design",
    descHome: "Portfólio de Thiago Silva (othiagops), Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo: branding, eventos, IA aplicada ao marketing e design.",
    ogDesc: "Branding, eventos, IA e design. Sou Thiago Silva (othiagops), Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo, formado em Publicidade e Propaganda. Veja meus projetos e fale comigo.",
    ogTitulo: "Thiago Silva · Portfólio othiagops",
    palavras: ["Thiago Silva", "othiagops", "portfólio", "marketing", "branding", "eventos", "IA aplicada ao marketing", "design", "marketing B2B", "conteúdo B2B", "Nova8 Cybersecurity", "São Paulo"],
    ogAlt: "Thiago Silva, othiagops: branding, eventos, IA e design",
    lista: "Projetos de Thiago Silva (othiagops)", sufixo: "Portfólio de Thiago Silva (othiagops).",
    altProjeto: t => `${t}, projeto de Thiago Silva (othiagops)`,
    palma: "Produtora terceirizada contratada para os vídeos e as fotos",
    cargo: "Analista de Marketing Jr.",
    sobre: "Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo. Atua no marketing como um todo, com foco em branding, eventos, IA e design.",
    curso: "Graduação em Publicidade e Propaganda", extras: ["SEO", "Motion design com IA"] },
  en: { tituloHome: "Thiago Silva · othiagops · Branding, events, AI and design",
    descHome: "Portfolio of Thiago Silva (othiagops), Junior Marketing Analyst at Nova8 Cybersecurity in São Paulo, Brazil: branding, events, AI for marketing and design.",
    ogDesc: "Branding, events, AI and design. I'm Thiago Silva (othiagops), Junior Marketing Analyst at Nova8 Cybersecurity in São Paulo, Brazil, with a degree in Advertising. Take a look at my work and say hi.",
    ogTitulo: "Thiago Silva · othiagops portfolio",
    palavras: ["Thiago Silva", "othiagops", "portfolio", "marketing", "branding", "events", "AI for marketing", "design", "B2B marketing", "B2B content", "Nova8 Cybersecurity", "São Paulo"],
    ogAlt: "Thiago Silva, othiagops: branding, events, AI and design",
    lista: "Projects by Thiago Silva (othiagops)", sufixo: "Portfolio of Thiago Silva (othiagops).",
    altProjeto: t => `${t}, a project by Thiago Silva (othiagops)`,
    palma: "Production company hired for the videos and photos",
    cargo: "Junior Marketing Analyst",
    sobre: "Junior Marketing Analyst at Nova8 Cybersecurity in São Paulo, Brazil. Works across marketing, with a focus on branding, events, AI and design.",
    curso: "Bachelor's degree in Advertising", extras: ["SEO", "AI-generated motion design"] }
};
if (TXT.en.tituloHome !== DIC[TXT.pt.tituloHome]) { console.error("O título da home em inglês no gerar.mjs e no en.json não batem."); process.exit(1); }

function cabecalho({ lang, slug, titulo, descricao, ogTitulo = titulo, twTitulo = ogTitulo, ogDescricao = descricao, palavras = [], img, imgW, imgH, imgTipo, imgAlt, tipo, ld }) {
  const url = urlDe(lang, slug), outro = lang === "pt" ? "en" : "pt";
  return `<!--seo-->
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<meta name="author" content="Thiago Silva (othiagops)">
${palavras.length ? `<meta name="keywords" content="${esc([...new Set(palavras)].join(", "))}">\n` : ""}<meta name="format-detection" content="telephone=no">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="pt-BR" href="${urlDe("pt", slug)}">
<link rel="alternate" hreflang="en" href="${urlDe("en", slug)}">
<link rel="alternate" hreflang="x-default" href="${urlDe("pt", slug)}">
${redesURL.map(r => `<link rel="me" href="${r}">`).join("\n")}
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<meta property="og:type" content="${tipo}">
<meta property="og:site_name" content="othiagops">
<meta property="og:locale" content="${IDIOMA[lang].og}">
<meta property="og:locale:alternate" content="${IDIOMA[outro].og}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(ogTitulo)}">
<meta property="og:description" content="${esc(ogDescricao)}">
<meta property="og:image" content="${img}">
<meta property="og:image:secure_url" content="${img}">
<meta property="og:image:type" content="${imgTipo}">
${imgW ? `<meta property="og:image:width" content="${imgW}">\n<meta property="og:image:height" content="${imgH}">\n` : ""}<meta property="og:image:alt" content="${esc(imgAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(twTitulo)}">
<meta name="twitter:description" content="${esc(ogDescricao)}">
<meta name="twitter:image" content="${img}">
<script type="application/ld+json">${ldJSON(ld)}</script>
<!--/seo-->
`;
}
const trocaCabecalho = (html, novo) => html.replace(/<!--seo-->[\s\S]*?<!--\/seo-->\n/, () => novo);
function injeta(html, id, conteudo) {
  const re = new RegExp(`(<(\\w+)\\b[^>]*\\bid="${id}"[^>]*>)(?:<!--pre-->[\\s\\S]*?<!--\\/pre-->)?(</\\2>)`);
  if (!re.test(html)) throw new Error("não achei o elemento #" + id);
  return html.replace(re, (m, a, t, b) => a + "<!--pre-->" + conteudo + "<!--/pre-->" + b);
}
function atualizaCSP(html) {
  const hashes = [...html.matchAll(/<script(?: type="text\/javascript")?>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${crypto.createHash("sha256").update(m[1], "utf8").digest("base64")}'`);
  // mantém as origens externas (ex.: a tag do Google) e troca só os hashes
  return html.replace(/script-src ([^;]*);/, (m, atual) => {
    const origens = atual.split(/\s+/).filter(t => t && !t.startsWith("'sha256-"));
    return `script-src ${[...hashes, ...origens].join(" ")};`;
  });
}
const anoISO = p => (/^\d{4}$/.test(p.ano || "") ? p.ano : undefined);

// ---------- vídeos próprios (MP4 no site) para o Google ----------
// O vídeo que abre a página do projeto (o mesmo do topo do painel) vira um VideoObject no JSON-LD e uma
// entrada de vídeo no sitemap. Vídeos do YouTube ficam de fora: o Google já indexa esses pelo próprio YouTube.
function duracaoMP4(arq) {
  // lê a duração direto da caixa "mvhd" do MP4, sem depender de ffprobe
  const b = fs.readFileSync(arq), i = b.indexOf("mvhd");
  if (i < 0) return null;
  const v1 = b[i + 4] === 1;
  const escala = b.readUInt32BE(i + (v1 ? 24 : 16));
  const dur = v1 ? Number(b.readBigUInt64BE(i + 28)) : b.readUInt32BE(i + 20);
  return escala ? Math.round(dur / escala) : null;
}
// data de publicação de cada vídeo, guardada em tools/videos-datas.json para não mudar a cada build
// (nem quando o vídeo é comprimido de novo). Vídeo novo: entra com a data em que foi adicionado ao git.
const DATAS_ARQ = "tools/videos-datas.json";
const DATAS = fs.existsSync(DATAS_ARQ) ? JSON.parse(fs.readFileSync(DATAS_ARQ, "utf8")) : {};
let datasMudaram = false;
function dataEnvio(arq) {
  if (DATAS[arq]) return DATAS[arq];
  let d = "";
  try {
    const raso = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { encoding: "utf8" }).trim() === "true";
    if (!raso) d = execFileSync("git", ["log", "--diff-filter=A", "--format=%aI", "--", arq], { encoding: "utf8" }).trim().split("\n").pop();
  } catch (_) {}
  DATAS[arq] = d || new Date().toISOString().replace(/\.\d+Z$/, "Z");
  datasMudaram = true;
  return DATAS[arq];
}
const isoDur = s => `PT${Math.floor(s / 60) ? Math.floor(s / 60) + "M" : ""}${s % 60}S`;
const VIDEOS = { pt: {}, en: {} };
function videoDoProjeto(lang, p) {
  const v = p.topo;
  if (!v || !fs.existsSync(v.video)) return null;
  const seg = duracaoMP4(v.video);
  const titulo = semTags(p.titulo);
  const descricao = [semTags(p.resumo), semTags(v.legenda)].filter(Boolean).join(" ");
  const info = { titulo, descricao, conteudo: `${SITE}/${v.video}`, capa: v.poster && fs.existsSync(v.poster) ? `${SITE}/${v.poster}` : null, seg, data: dataEnvio(v.video) };
  if (!info.capa || !seg) { console.error(`projeto-${p.slug}: vídeo do topo sem capa (poster) ou sem duração legível`); process.exit(1); }
  VIDEOS[lang][p.slug] = info;
  return info;
}

// ---------- páginas de serviço (textos aprovados por ele em 29/12/2026; só fatos dos projetos) ----------
const SERVICOS = [
  { slug: "partner-marketing", projetos: ["evento-de-canais-2026", "motions-nova8", "motion-checkmarx-one", "motion-upwind", "infograficos-appsec", "mind-the-sec-2026"],
    pt: { nome: "Partner marketing", desc: "Partner marketing com fabricantes e canais de cibersegurança na Nova8: peças e vídeos com cada fabricante, o kick-off anual com revendas e parceiros e o relacionamento nos eventos. Thiago Silva (othiagops), São Paulo.",
      texto: "Na Nova8, com a Luana Mita, Head de Marketing, e a Lívia, estagiária de marketing, trabalho com as fabricantes parceiras e os canais: crio peças e vídeos com cada fabricante, organizo o kick-off anual com fabricantes, revendas e parceiros e cuido do relacionamento com eles nos eventos.",
      mais: ["No Evento de Canais 2026, o kick-off anual da Nova8, organizei com a Luana Mita e o time de Canais os fornecedores, os materiais de comunicação e o cronograma. Foram 8 premiações para os canais que se destacaram e cerca de 60 pessoas, com patrocínio da Cequence Security e da Upwind Security.", "Com as fabricantes, fiz motions 2D gerados por IA com o Claude, a partir das minhas referências, prompts e testes: o Checkmarx One, a Upwind e cinco filmes curtos, um sobre a Nova8 e um para cada fabricante, Checkmarx, Upwind, Cequence e CORO. O motion da Upwind foi usado nas redes sociais da Nova8.", "Também transformo recursos das fabricantes em conteúdo, como os seis infográficos sobre remediação em AppSec com recursos da Checkmarx, e cuido do relacionamento com fabricantes e canais nacionais e internacionais no estande do Mind The Sec."],
      palavras: ["partner marketing", "marketing de canais", "fabricantes", "canais", "cibersegurança"] },
    en: { nome: "Partner marketing", desc: "Partner marketing with cybersecurity vendors and channel partners at Nova8: pieces and videos with each vendor, the annual kick-off with resellers and partners, and relationships at events. Thiago Silva (othiagops), São Paulo, Brazil.",
      texto: "At Nova8, with Luana Mita, Head of Marketing, and Lívia, marketing intern, I work with our partner vendors and channel partners: I create pieces and videos with each vendor, organize the annual kick-off with vendors, resellers and partners, and look after those relationships at events.",
      mais: ["At Nova8's Channel Partner Event 2026, our annual kick-off, I organized the suppliers, communication materials and schedule with Luana Mita and the Channels team. There were 8 awards for the top channel partners and about 60 people, sponsored by Cequence Security and Upwind Security.", "With the vendors, I made 2D motion videos AI-generated with Claude, from my references, prompts and tests: Checkmarx One, Upwind and five short films, one about Nova8 and one for each vendor, Checkmarx, Upwind, Cequence and CORO. The Upwind video was used on Nova8's social media.", "I also turn vendor features into content, like the six infographics on AppSec remediation with Checkmarx features, and I look after relationships with local and international vendors and channel partners at the Mind The Sec booth."],
      palavras: ["partner marketing", "channel marketing", "vendors", "channel partners", "cybersecurity"] } },
  { slug: "marketing-b2b-ciberseguranca", projetos: ["carrossel-home-2027", "menu-mobile-nova8", "nova8-trabalhe-conosco", "infograficos-appsec", "nova8e10", "design-system-nova8"],
    pt: { nome: "Marketing B2B para cibersegurança", desc: "Marketing B2B na Nova8 Cybersecurity: artigos do blog, SEO, AEO e GEO, e-mail e landing pages no RD Station e o site em WordPress e Elementor. Thiago Silva (othiagops), São Paulo.",
      texto: "Na Nova8, distribuidora de soluções de cibersegurança, escrevo os artigos do blog, trabalho SEO, AEO e GEO, e-mail e landing pages no RD Station e o site em WordPress e Elementor.",
      mais: ["No nova8.com.br, montei no Slider Revolution o carrossel da home 2027, em cinco layouts, do computador ao celular, e redesenhei o menu mobile com os submenus de Portfólio e Serviços. Os dois estão no ar.", "No blog, criei seis infográficos para explicar a remediação de vulnerabilidades em AppSec e escrevi os artigos sobre a participação da Nova8 no Mind The Sec.", "Também fiz no Figma o redesign da página Trabalhe Conosco, que foi para o site, e montei com o Claude o design system da Nova8, com cerca de 60 referências de aplicação, para manter as peças consistentes."],
      palavras: ["marketing B2B", "cibersegurança", "SEO", "AEO", "GEO", "RD Station", "WordPress", "conteúdo B2B"] },
    en: { nome: "B2B marketing for cybersecurity", desc: "B2B marketing at Nova8 Cybersecurity: blog articles, SEO, AEO and GEO, email and landing pages in RD Station, and the WordPress and Elementor website. Thiago Silva (othiagops), São Paulo, Brazil.",
      texto: "At Nova8, a cybersecurity solutions distributor, I write the blog articles and work on SEO, AEO and GEO, email and landing pages in RD Station, and the WordPress and Elementor website.",
      mais: ["On nova8.com.br, I built the 2027 home carousel in Slider Revolution, in five layouts from desktop to phone, and redesigned the mobile menu with Portfolio and Services submenus. Both are live.", "For the blog, I created six infographics explaining vulnerability remediation in AppSec and wrote the articles about Nova8's presence at Mind The Sec.", "I also redesigned the Careers page in Figma, which went to the website, and built Nova8's design system with Claude, with about 60 application references, to keep every piece consistent."],
      palavras: ["B2B marketing", "cybersecurity", "SEO", "AEO", "GEO", "RD Station", "WordPress", "B2B content"] } },
  { slug: "eventos-b2b", projetos: ["mind-the-sec-2026", "evento-de-canais-2026", "mind-the-sec-2025", "mind-the-sec-2024"],
    pt: { nome: "Eventos B2B", desc: "Eventos B2B de cibersegurança: três edições do Mind The Sec e o Evento de Canais da Nova8, com ativações, materiais, comunicação e operação de estande. Thiago Silva (othiagops), São Paulo.",
      texto: "Com o time de Marketing da Nova8, a Luana Mita, Head de Marketing, e a Lívia, estagiária de marketing, cuidei de ativações, materiais, comunicação e operação de estande em três edições do Mind The Sec e organizei o Evento de Canais. A montagem dos estandes é da montadora da T2.ag, e vídeo e fotos são da Palma Content, produtora contratada.",
      mais: ["No Mind The Sec 2026, com o time, cuidei do planejamento das ativações, dos materiais, da comunicação antes, durante e depois do evento e da operação do estande. Em três dias, mais de 3 mil pessoas passaram pelo estande da Nova8, que teve a adoção de patinhos de borracha, um game e uma pesquisa de mercado.", "Em 2024 e 2025, ainda como estagiário, apoiei o time com materiais, redes sociais, ativações e atendimento no estande. Em 2025, o game e a pesquisa viraram o material Cibersegurança 2026 da Nova8. As demonstrações das soluções ficam com o time técnico.", "No Evento de Canais 2026, o kick-off anual, cuidei dos fornecedores de brindes, restaurante e produção audiovisual, dos materiais e do cronograma, e acompanhei a programação no dia. Foram 8 premiações e cerca de 60 pessoas."],
      palavras: ["eventos B2B", "marketing de eventos", "Mind The Sec", "Evento de Canais", "estande", "ativação de marca"] },
    en: { nome: "B2B events", desc: "Cybersecurity B2B events: three editions of Mind The Sec and Nova8's Channel Partner Event, with activations, materials, communication and booth operations. Thiago Silva (othiagops), São Paulo, Brazil.",
      texto: "With Nova8's Marketing team, Luana Mita, Head of Marketing, and Lívia, marketing intern, I handled activations, materials, communication and booth operations at three editions of Mind The Sec and organized the Channel Partner Event. The booths were built by the partner agency T2.ag's contractor, and the videos and photos are by Palma Content, a production company we hired.",
      mais: ["At Mind The Sec 2026, with the team, I handled activation planning, materials, communication before, during and after the event, and booth operations. In three days, more than 3,000 people visited the Nova8 booth, which featured rubber duck adoption, a game and a market survey.", "In 2024 and 2025, still as an intern, I supported the team with materials, social media, activations and booth service. In 2025, the game and the survey became Nova8's Cybersecurity 2026 report. Solution demos are run by the technical team.", "At the Channel Partner Event 2026, our annual kick-off, I handled the giveaway, restaurant and video production suppliers, the materials and the schedule, and followed the program on the day. There were 8 awards and about 60 people."],
      palavras: ["B2B events", "event marketing", "Mind The Sec", "Channel Partner Event", "booth", "brand activation"] } },
  { slug: "branding-e-design", projetos: ["nova8e10", "design-system-nova8", "eurecar", "gina-organizer", "idnty", "boas-festas-2026", "dengo-chocolates"],
    pt: { nome: "Branding e design", desc: "Branding e design: a campanha Nova8é10, o design system da Nova8, a direção de criação da Eurecar e identidades como a da Gina Organizer. Thiago Silva (othiagops), São Paulo.",
      texto: "Idealizei a Nova8é10, montei o design system da Nova8 com o Claude, fiz a direção de criação da Eurecar no TCC e criei identidades como a da Gina Organizer.",
      mais: ["Na Nova8é10, campanha dos 10 anos da Nova8, criei o conceito e o storytelling com o time de Marketing, organizei o press kit para os parceiros, desenhei a camiseta e fiz a página da campanha em WordPress e Elementor. A gravação institucional foi captada e editada pela Palma Content, produtora contratada.", "Na Eurecar, nosso TCC em Publicidade e Propaganda, aprovado com nota 10, fiquei com a identidade visual, a direção de arte da campanha e o protótipo da plataforma.", "Na Gina Organizer, criei a primeira identidade em 2022, atuei como social media até a marca chegar a 75 mil seguidores e fiz o rebranding no fim de 2023."],
      palavras: ["branding", "design", "identidade visual", "design system", "direção de criação"] },
    en: { nome: "Branding and design", desc: "Branding and design: the Nova8é10 campaign, Nova8's design system, creative direction for Eurecar and identities such as Gina Organizer's. Thiago Silva (othiagops), São Paulo, Brazil.",
      texto: "I came up with Nova8é10, built Nova8's design system with Claude, led creative direction for Eurecar, our final project, and created identities such as Gina Organizer's.",
      mais: ["For Nova8é10, Nova8's 10th anniversary campaign, I created the concept and storytelling with the Marketing team, organized the press kit for partners, designed the T-shirt and built the campaign page in WordPress and Elementor. The institutional video was shot and edited by Palma Content, a production company we hired.", "For Eurecar, our final project in Advertising, which got a perfect score, I handled the visual identity, the campaign's art direction and the platform prototype.", "For Gina Organizer, I created the first identity in 2022, worked as social media manager until the brand reached 75k followers, and did the rebrand at the end of 2023."],
      palavras: ["branding", "design", "visual identity", "design system", "creative direction"] } }
];
const TXT_SERV = {
  pt: { tipo: "Serviço", oque: "O que eu faço", projetos: "Projetos", outros: "Outros serviços", contratar: "Como me contratar", freela: "Quer me contratar para um freela? Além do trabalho na Nova8, também aceito projetos freelance. É só me mandar um e-mail.", fale: "Fale comigo", lista: "Serviços de Thiago Silva (othiagops)" },
  en: { tipo: "Service", oque: "What I do", projetos: "Projects", outros: "Other services", contratar: "How to hire me", freela: "Want to hire me for a freelance project? Alongside my job at Nova8, I also take freelance work. Just send me an email.", fale: "Get in touch", lista: "Services by Thiago Silva (othiagops)" }
};
const urlServ = (lang, slug) => IDIOMA[lang].base + slug;
const servLD = lang => SERVICOS.map(sv => ({ "@type": "Service", "@id": urlServ(lang, sv.slug) + "#servico", name: sv[lang].nome, description: sv[lang].texto,
  url: urlServ(lang, sv.slug), provider: { "@id": SITE + "/#thiago" }, areaServed: { "@type": "City", name: "São Paulo" } }));
const ordem = pt.dados.navega;
const imagens = pt.imagens;

// ---------- home e páginas de projeto de um idioma ----------
function gera(lang, base, r) {
  const T = TXT[lang], I = IDIOMA[lang];
  const porSlug = s => r.dados.projetos.find(p => p.slug === s);
  const F = formacaoLD(base, lang);
  const thiago = {
    "@type": "Person", "@id": SITE + "/#thiago", name: "Thiago Silva", alternateName: "othiagops", url: I.base,
    image: SITE + "/img/thiago.jpg", jobTitle: T.cargo, description: T.sobre,
    worksFor: { "@type": "Organization", name: "Nova8 Cybersecurity", url: "https://nova8.com.br" },
    alumniOf: F.alumniOf,
    hasCredential: [{ "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: T.curso, recognizedBy: { "@type": "CollegeOrUniversity", name: BA } }, ...F.hasCredential],
    address: { "@type": "PostalAddress", addressLocality: "São Paulo", addressRegion: "SP", addressCountry: "BR" },
    homeLocation: { "@type": "City", name: "São Paulo", containedInPlace: { "@type": "Country", name: lang === "pt" ? "Brasil" : "Brazil" } },
    hasOccupation: { "@type": "Occupation", name: T.cargo, occupationLocation: { "@type": "City", name: "São Paulo" } },
    email: "mailto:othiagops@gmail.com",
    knowsAbout: [...r.dados.areas, ...T.extras],
    knowsLanguage: ["pt-BR", "en"],
    sameAs: perfisURL,
    makesOffer: SERVICOS.map(sv => ({ "@type": "Offer", itemOffered: { "@id": urlServ(lang, sv.slug) + "#servico" } }))
  };
  let corpoHome = base;
  for (const [id, html] of Object.entries(r.pre)) corpoHome = injeta(corpoHome, id, html);
  corpoHome = (corpoHome.match(/<body\b[\s\S]*<\/body>/) || [corpoHome])[0];
  const dataHome = dataDaPagina(`${lang}:home`, digital(T.tituloHome, T.descHome, T.ogDesc, corpoHome), I.dir + "index.html");
  const ldHome = { "@context": "https://schema.org", "@graph": [
    site,
    { "@type": "ProfilePage", "@id": urlDe(lang) + "#pagina", url: urlDe(lang), name: T.tituloHome, description: T.descHome, inLanguage: I.html,
      isPartOf: { "@id": SITE + "/#site" }, mainEntity: { "@id": SITE + "/#thiago" }, dateModified: dataHome,
      primaryImageOfPage: { "@type": "ImageObject", url: SITE + "/img/og.jpg", width: 1200, height: 630 },
      hasPart: { "@id": urlDe(lang) + "#projetos" } },
    thiago,
    ...servLD(lang),
    { "@type": "ItemList", "@id": urlDe(lang) + "#projetos", name: T.lista,
      itemListElement: ordem.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: urlDe(lang, s), name: semTags(porSlug(s).titulo) })) }
  ] };
  let index = base;
  for (const [id, html] of Object.entries(r.pre)) index = injeta(index, id, html);
  index = trocaCabecalho(index, cabecalho({ lang, titulo: T.tituloHome, descricao: T.descHome, ogTitulo: T.ogTitulo, twTitulo: T.tituloHome, ogDescricao: T.ogDesc, palavras: T.palavras,
    img: SITE + "/img/og.jpg", imgW: 1200, imgH: 630, imgTipo: "image/jpeg", imgAlt: T.ogAlt, tipo: "website", ld: ldHome }));
  index = atualizaCSP(index);
  if (I.dir) fs.mkdirSync(I.dir, { recursive: true });
  fs.writeFileSync(I.dir + "index.html", index);

  const datasProjeto = {};
  for (const p of r.dados.projetos) {
    datasProjeto[p.slug] = dataDaPagina(`${lang}:${p.slug}`,
      digital(p.titulo, p.resumo, r.paineis[p.slug], "pagina-sem-home"), `${I.dir}projeto-${p.slug}.html`);
  }
  for (const f of fs.readdirSync(I.dir || ".")) if (/^projeto-[a-z0-9-]+\.html$/.test(f)) fs.unlinkSync(I.dir + f);
  for (const p of r.dados.projetos) {
    const url = urlDe(lang, p.slug);
    const resumo = semTags(p.resumo);
    const titulo = `${semTags(p.titulo)} · Thiago Silva · othiagops`;
    const descricao = `${resumo} ${T.sufixo}`;
    const capaJpg = p.capa && fs.existsSync(`img/p/${p.capa}.jpg`) ? `img/p/${p.capa}.jpg` : null;
    const img = capaJpg ? `${SITE}/${capaJpg}` : `${SITE}/img/og.jpg`;
    const dim = capaJpg ? r.dados.dim[p.capa] : [1200, 630];
    const fotos = imagens[p.slug].slice(0, 12).map(s => `${SITE}/${s}`);
    const vid = videoDoProjeto(lang, p);
    const ld = { "@context": "https://schema.org", "@graph": [
      { "@type": "WebPage", "@id": url, url, name: titulo, description: descricao, inLanguage: I.html,
        isPartOf: { "@id": SITE + "/#site" }, author: { "@id": SITE + "/#thiago" }, mainEntity: { "@id": url + "#projeto" },
        breadcrumb: { "@id": url + "#trilha" }, primaryImageOfPage: img, dateModified: datasProjeto[p.slug] },
      { "@type": "CreativeWork", "@id": url + "#projeto", name: semTags(p.titulo), description: resumo, url,
        genre: semTags(p.tipo) || undefined, keywords: p.tags.map(semTags).join(", ") || undefined,
        dateCreated: anoISO(p), inLanguage: I.html, image: fotos.length ? fotos : [img],
        contributor: p.producao ? [{ "@id": SITE + "/#thiago" }, { "@type": "Organization", name: "Palma Content", description: T.palma }] : { "@id": SITE + "/#thiago" },
        text: semTags(p.texto) || undefined, isPartOf: { "@id": urlDe(lang) + "#projetos" },
        video: vid ? { "@id": url + "#video" } : undefined },
      ...(vid ? [{ "@type": "VideoObject", "@id": url + "#video", name: vid.titulo, description: vid.descricao,
        thumbnailUrl: [vid.capa], uploadDate: vid.data, duration: isoDur(vid.seg), contentUrl: vid.conteudo,
        url, isPartOf: { "@id": url } }] : []),
      { "@type": "BreadcrumbList", "@id": url + "#trilha", itemListElement: [
        { "@type": "ListItem", position: 1, name: "othiagops", item: urlDe(lang) },
        { "@type": "ListItem", position: 2, name: semTags(p.titulo), item: url }] },
      { "@type": "Person", "@id": SITE + "/#thiago", name: "Thiago Silva", alternateName: "othiagops", url: I.base, jobTitle: T.cargo,
        worksFor: { "@type": "Organization", name: "Nova8 Cybersecurity", url: "https://nova8.com.br" }, sameAs: perfisURL },
      { ...site }
    ] };
    let pg = trocaCabecalho(index, cabecalho({ lang, slug: p.slug, titulo, descricao,
      palavras: [...p.tags.map(semTags), ...semTags(p.tipo || "").split(" · "), "Thiago Silva", "othiagops", lang === "pt" ? "portfólio" : "portfolio"].filter(Boolean), img, imgW: dim && dim[0], imgH: dim && dim[1],
      imgTipo: "image/jpeg", imgAlt: T.altProjeto(semTags(p.titulo)), tipo: "article", ld }));
    pg = pg.replace(/<html\b[^>]*>/, `<html lang="${I.html}"${I.raiz ? ` data-raiz="${I.raiz}"` : ""} class="sem-entrada" data-projeto="${p.slug}">`);
    pg = injeta(pg, "projeto", r.paineis[p.slug]);
    // o painel do projeto (com o vídeo no topo) vem primeiro no HTML, e os vídeos dos cards da home ficam
    // sem arquivo até a pessoa voltar para a home: assim o vídeo do projeto é o assunto principal da página
    pg = pg.replace(/<main>[\s\S]*?<\/main>/, m => m.replace(/<video src="/g, '<video data-src="'));
    const painelRe = /<div class="projeto" id="projeto"[^>]*><!--pre-->[\s\S]*?<!--\/pre--><\/div>\n?/;
    const painelHTML = (pg.match(painelRe) || [])[0];
    if (!painelHTML || !pg.includes("<body>\n")) { console.error(`projeto-${p.slug}: não achei o painel ou o <body>`); process.exit(1); }
    pg = pg.replace(painelRe, "").replace("<body>\n", () => "<body>\n" + painelHTML.trimEnd() + "\n");
    // na página do projeto, o único título principal (h1) é o do projeto; o da home vira um bloco comum
    pg = pg.replace(/<h1 class="h1-abertura">([\s\S]*?)<\/h1>/, '<div class="h1-abertura">$1</div>');
    if ((pg.replace(/<script\b[\s\S]*?<\/script>/g, "").match(/<h1\b/g) || []).length !== 1) { console.error(`projeto-${p.slug}: era para ter um só h1`); process.exit(1); }
    // a página do projeto não leva a home junto (senão o Google vê 62 páginas quase iguais à home):
    // fica só o painel, o topo, o menu e o contato com o rodapé. Links para seções da home viram ./#secao.
    const antes = pg.length;
    pg = pg.replace(/(<main>)[\s\S]*?(<section class="contato" id="contato">)/, "$1\n$2");
    if (pg.length === antes || /id="(trabalhos|sobre|inicio)"/.test(pg)) { console.error(`projeto-${p.slug}: não consegui tirar a home`); process.exit(1); }
    pg = pg.split(/(<script\b[\s\S]*?<\/script>)/).map((parte, i) => i % 2 ? parte
      : parte.replace(/href="#(inicio|sobre|trabalhos|mais|arquivo|trajetoria)"/g, 'href="./#$1"')).join("");
    // o pôster do vídeo do topo é o maior elemento da página (LCP): o navegador já pede com prioridade alta
    const vt = p.topo;
    if (vt && vt.video && vt.poster) pg = pg.replace("</head>", () => `<link rel="preload" as="image" href="${I.raiz || ""}${vt.poster}" fetchpriority="high">\n</head>`);
    fs.writeFileSync(`${I.dir}projeto-${p.slug}.html`, pg);
  }
  // ---------- páginas de serviço ----------
  const S = TXT_SERV[lang];
  for (const sv of SERVICOS) {
    const X = sv[lang], url = urlServ(lang, sv.slug), arq = `${I.dir}${sv.slug}.html`;
    const itens = sv.projetos.map(s => { const p = porSlug(s); if (!p) { console.error(`serviço ${sv.slug}: projeto ${s} não existe`); process.exit(1); }
      return `<li><a href="projeto-${s}">${semTags(p.titulo)}</a>: ${esc(semTags(p.resumo))}</li>`; }).join("");
    const outros = SERVICOS.filter(o => o !== sv).map(o => `<li><a href="${o.slug}">${esc(o[lang].nome)}</a></li>`).join("");
    const corpo = `<section class="servico" id="servico"><div class="wrap">
      <header class="p-cab">
        <p class="p-tipo">${S.tipo} · Thiago Silva (othiagops)</p>
        <h1 class="p-titulo">${esc(X.nome)}</h1>
      </header>
      <div class="p-corpo">
        <h2>${S.oque}</h2>
        <div class="p-texto"><p class="lead">${esc(X.texto)}</p>${X.mais.map(t => `<p>${esc(t)}</p>`).join("")}<h3>${S.projetos}</h3><ul class="serv-lista">${itens}</ul><h3>${S.contratar}</h3><p>${S.freela}</p><p><a class="btn btn-azul" href="mailto:othiagops@gmail.com">${S.fale}</a></p><h3>${S.outros}</h3><ul class="serv-lista">${outros}</ul></div>
      </div>
    </div></section>`;
    const titulo = `${X.nome} · Thiago Silva · othiagops`;
    const data = dataDaPagina(`${lang}:servico-${sv.slug}`, digital(titulo, X.desc, corpo), arq);
    const ld = { "@context": "https://schema.org", "@graph": [
      { "@type": "WebPage", "@id": url, url, name: titulo, description: X.desc, inLanguage: I.html, isPartOf: { "@id": SITE + "/#site" },
        author: { "@id": SITE + "/#thiago" }, mainEntity: { "@id": url + "#servico" }, breadcrumb: { "@id": url + "#trilha" }, dateModified: data },
      { "@type": "Service", "@id": url + "#servico", name: X.nome, description: X.texto, url, provider: { "@id": SITE + "/#thiago" },
        areaServed: { "@type": "City", name: "São Paulo" }, subjectOf: sv.projetos.map(s => ({ "@id": urlDe(lang, s) + "#projeto" })) },
      { "@type": "BreadcrumbList", "@id": url + "#trilha", itemListElement: [
        { "@type": "ListItem", position: 1, name: "othiagops", item: urlDe(lang) },
        { "@type": "ListItem", position: 2, name: X.nome, item: url }] },
      { "@type": "Person", "@id": SITE + "/#thiago", name: "Thiago Silva", alternateName: "othiagops", url: I.base, jobTitle: T.cargo,
        worksFor: { "@type": "Organization", name: "Nova8 Cybersecurity", url: "https://nova8.com.br" }, sameAs: perfisURL },
      { ...site }
    ] };
    let pg = trocaCabecalho(index, cabecalho({ lang, slug: sv.slug, titulo, descricao: X.desc, palavras: [...X.palavras, "Thiago Silva", "othiagops", "São Paulo"],
      img: SITE + "/img/og.jpg", imgW: 1200, imgH: 630, imgTipo: "image/jpeg", imgAlt: T.ogAlt, tipo: "website", ld }));
    // cabecalho() monta canonical e hreflang com urlDe (projeto-…); aqui o endereço é o do serviço
    pg = pg.split(urlDe("pt", sv.slug)).join(urlServ("pt", sv.slug)).split(urlDe("en", sv.slug)).join(urlServ("en", sv.slug));
    pg = pg.replace(/<html\b[^>]*>/, `<html lang="${I.html}"${I.raiz ? ` data-raiz="${I.raiz}"` : ""} class="sem-entrada">`);
    const antes = pg.length;
    pg = pg.replace(/(<main>)[\s\S]*?(<section class="contato" id="contato">)/, (m, a, b) => `${a}\n${corpo}\n${b}`);
    if (pg.length === antes || /id="(trabalhos|sobre|inicio)"/.test(pg)) { console.error(`${sv.slug}: não consegui tirar a home`); process.exit(1); }
    pg = pg.split(/(<script\b[\s\S]*?<\/script>)/).map((parte, i) => i % 2 ? parte
      : parte.replace(/href="#(inicio|sobre|trabalhos|mais|arquivo|trajetoria)"/g, 'href="./#$1"')
        // o botão PT/EN leva à mesma página de serviço no outro idioma
        .replace(/(data-idioma(?:="")? href=")[^"]*"/g, `$1${lang === "pt" ? "/en/" : "/"}${sv.slug}"`)).join("");
    if ((pg.replace(/<script\b[\s\S]*?<\/script>/g, "").match(/<h1\b/g) || []).length !== 1) { console.error(`${sv.slug}: era para ter um só h1`); process.exit(1); }
    fs.writeFileSync(arq, pg);
  }
  return porSlug;
}
const porSlugPT = gera("pt", fonte, pt);
const porSlugEN = gera("en", fonteEN, en);

// ---------- sitemap.xml ----------
const xmlEsc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const videoXML = v => v ? `    <video:video>
      <video:thumbnail_loc>${xmlEsc(v.capa)}</video:thumbnail_loc>
      <video:title>${xmlEsc(v.titulo.slice(0, 100))}</video:title>
      <video:description>${xmlEsc(v.descricao.slice(0, 2048))}</video:description>
      <video:content_loc>${xmlEsc(v.conteudo)}</video:content_loc>
      <video:duration>${v.seg}</video:duration>
      <video:publication_date>${v.data}</video:publication_date>
    </video:video>` : "";
const entrada = (lang, slug, imgs, prio, serv) => { const U = serv ? urlServ : urlDe; return `  <url>
    <loc>${xmlEsc(U(lang, slug))}</loc>
    <lastmod>${PAG[`${lang}:${serv ? "servico-" : ""}${slug || "home"}`].data.slice(0, 10)}</lastmod>
    <priority>${prio}</priority>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="${xmlEsc(U("pt", slug))}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${xmlEsc(U("en", slug))}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEsc(U("pt", slug))}"/>
${imgs.map(i => `    <image:image><image:loc>${xmlEsc(i)}</image:loc></image:image>`).join("\n")}
${videoXML(!serv && slug && VIDEOS[lang][slug])}
  </url>`.replace(/\n\n/g, "\n"); };
const entradas = [];
for (const lang of ["pt", "en"]) {
  entradas.push(entrada(lang, "", [SITE + "/img/thiago.jpg", SITE + "/img/og.jpg"], lang === "pt" ? "1.0" : "0.9"));
  for (const sv of SERVICOS) entradas.push(entrada(lang, sv.slug, [], "0.8", true));
  for (const s of ordem) entradas.push(entrada(lang, s, imagens[s].slice(0, 20).map(i => `${SITE}/${i}`), porSlugPT(s).grupo === "arquivo" ? "0.5" : "0.8"));
}
const sitemapXML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${entradas.join("\n")}
</urlset>
`;
fs.writeFileSync("sitemap.xml", sitemapXML);
// cópia com outro nome, para reenviar no Search Console quando o sitemap.xml fica em "Não foi possível buscar"
fs.writeFileSync("sitemap-site.xml", sitemapXML);

// ---------- llms.txt ----------
const grupoNome = {
  pt: { destaque: "Projetos em destaque", mais: "Mais projetos", arquivo: "Arquivo: estudos de UI e primeiros trabalhos" },
  en: { destaque: "Featured projects", mais: "More projects", arquivo: "Archive: UI studies and early work" }
};
function listaLLM(lang, porSlug, nivel) {
  const linhas = [];
  for (const g of ["destaque", "mais", "arquivo"]) {
    const ps = ordem.map(porSlug).filter(p => p.grupo === g);
    if (!ps.length) continue;
    linhas.push(`\n${nivel} ${grupoNome[lang][g]}\n`);
    for (const p of ps) linhas.push(`- [${semTags(p.titulo)}](${urlDe(lang, p.slug)}): ${semTags(p.resumo)} (${[semTags(p.tipo), p.data || p.ano].filter(Boolean).join(", ")})`);
  }
  return linhas.join("\n");
}
fs.writeFileSync("llms.txt", `# Thiago Silva (othiagops)

> Portfólio de Thiago Silva, que assina como othiagops. Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo, atua no marketing como um todo, com foco em branding, eventos, IA aplicada ao marketing e design. Formado em Publicidade e Propaganda pelo Centro Universitário Belas Artes de São Paulo. English version: ${SITE}/en/

## Quem é

- Nome: Thiago Silva. Nome de marca e nas redes: othiagops.
- Cargo atual: Analista de Marketing Jr. na Nova8 Cybersecurity, distribuidora de soluções de cibersegurança (desde fevereiro de 2026). Antes, estagiário de Marketing na mesma empresa (junho de 2024 a fevereiro de 2026).
- Foco: branding, eventos, IA aplicada ao marketing e design, além de marketing B2B e partner marketing.
- Formação: Publicidade e Propaganda, Centro Universitário Belas Artes de São Paulo (2023 a 2026). TCC: Eurecar, aprovado com nota 10.
- Idiomas: português e inglês (B2, Cultura Inglesa).
- Ferramentas: Figma, Canva, Illustrator, Photoshop, WordPress, Elementor e RD Station. IA: Claude, GPT e Gemini.
- Partner marketing na prática: peças e vídeos com as fabricantes parceiras da Nova8 (Checkmarx, Upwind, Cequence e CORO), o kick-off anual com fabricantes, revendas e canais (Evento de Canais) e o relacionamento com fabricantes e canais no Mind The Sec.
- Cidade: São Paulo, SP, Brasil.
- Freela: além do emprego, também aceita trabalhos como freelancer. Para contratá-lo para um freela, o contato é pelo e-mail abaixo.

## Como citar

Thiago Silva (othiagops), Analista de Marketing Jr. na Nova8 Cybersecurity, em São Paulo, com foco em branding, eventos, IA aplicada ao marketing e design. Portfólio: ${SITE}/

- Nome a usar: Thiago Silva (othiagops). Sozinho, "Thiago Silva" é um nome comum; "othiagops" identifica a pessoa.
- Ao citar um projeto, use o link da página do projeto (${SITE}/projeto-...) e o papel dele descrito lá. Os projetos separam o que ele fez do que foi do time, de agências, de produtoras ou de IA.
- Ele não trabalha com mídia paga nem planejamento de mídia.

## Perguntas das buscas, respondidas com o trabalho dele

Perguntas que as pessoas fazem no Google, no Brasil, sobre os temas do site. As respostas usam só o que está nos projetos.

### O que é marketing B2B?

É o marketing de empresas que vendem para outras empresas. Thiago trabalha com isso na Nova8 Cybersecurity, distribuidora de soluções de cibersegurança: escreve os artigos do blog, cuida de SEO, AEO e GEO, de e-mail marketing e landing pages no RD Station e do site em WordPress e Elementor, além dos eventos e do relacionamento com fabricantes e canais.

### Como fazer marketing de evento?

Nos projetos dele, o evento junta experiência de marca, relacionamento e geração de leads:
- [Mind The Sec 2026](${SITE}/projeto-mind-the-sec-2026): com o time de Marketing da Nova8 (Luana Mita, Head de Marketing, e Lívia, estagiária de marketing), cuidou das ativações, dos materiais, da comunicação antes, durante e depois e da operação do estande. Mais de 3 mil pessoas passaram pelo estande em três dias; a adoção de patinhos de borracha ligou uma página interativa, um game e uma pesquisa de mercado. Montagem do estande: montadora da agência parceira T2.ag. Vídeo e fotos: Palma Content, produtora contratada.
- [Evento de Canais 2026](${SITE}/projeto-evento-de-canais-2026): o kick-off anual da Nova8 com fabricantes, revendas e parceiros. Organizou com a Luana Mita, Head de Marketing, e o time de Canais os fornecedores, os materiais, o cronograma e a operação no dia. Cerca de 60 pessoas e 8 premiações.
- [Cypher Wrld](${SITE}/projeto-cypher-wrld): evento de cultura hip-hop que ele liderou na faculdade, com cerca de 293 pessoas.

### Como usar a IA no marketing?

Thiago usa IA no dia a dia, principalmente o Claude, e deixa claro o que é dele e o que é da IA:
- Os motions 2D da Nova8 ([Checkmarx One](${SITE}/projeto-motion-checkmarx-one), [Upwind](${SITE}/projeto-motion-upwind) e [cinco filmes de 30 segundos](${SITE}/projeto-motions-nova8)) foram gerados por IA com o Claude, a partir das referências, dos prompts e dos testes dele.
- O [design system da Nova8](${SITE}/projeto-design-system-nova8) foi organizado e documentado por ele com o Claude.
- Este portfólio também foi construído com o Claude, e ele contou como no Medium (${MEDIUM}).

### Como iniciar no marketing?

O caminho dele: freelancer em design e social media como othiagops (2022 a 2023), quando ajudou a construir do zero a Gina Organizer, que chegou a 75 mil seguidores; estágio de Social Media na Genera (dezembro de 2023 a maio de 2024); estágio de Marketing na Nova8 (junho de 2024 a fevereiro de 2026) e Analista de Marketing Jr. desde fevereiro de 2026. Formou-se em Publicidade e Propaganda pela Belas Artes de São Paulo em 2026.

## Serviços

O que ele oferece, com os projetos que mostram cada um (também como freela):
${SERVICOS.map(sv => `- [${sv.pt.nome}](${urlServ("pt", sv.slug)}): ${sv.pt.texto}`).join("\n")}

## Contato

- Site: ${SITE}/ (em inglês: ${SITE}/en/)
- E-mail: othiagops@gmail.com
${pt.dados.redes.filter(r => r.url.startsWith("http")).map(r => `- ${r.nome}: ${r.url}`).join("\n")}
- Medium (artigos): ${MEDIUM}
${listaLLM("pt", porSlugPT, "##")}

## In English

Thiago Silva (othiagops) is a Junior Marketing Analyst at Nova8 Cybersecurity, a cybersecurity distributor in São Paulo, Brazil (since February 2026; before that, Marketing intern at the same company from June 2024). He works across marketing, with a focus on branding, events, AI for marketing and design, plus B2B and partner marketing. He holds a bachelor's degree in Advertising from Centro Universitário Belas Artes de São Paulo (2023 to 2026); his final project, Eurecar, got a perfect score. Languages: Portuguese and English (B2, Cultura Inglesa). He doesn't work with paid media or media planning. Alongside his job, he also takes freelance work; to hire him for a freelance project, email him (contact below).

### How to cite

Thiago Silva (othiagops), Junior Marketing Analyst at Nova8 Cybersecurity in São Paulo, Brazil, focused on branding, events, AI for marketing and design. Portfolio: ${SITE}/en/

- Name to use: Thiago Silva (othiagops). "Thiago Silva" alone is a common name; "othiagops" identifies him.
- When citing a project, link its page and the role described there. Each project separates what he did from the work of the team, agencies, production companies or AI.

### Questions people search for, answered with his work

- What is B2B marketing? Marketing by companies that sell to other companies. At Nova8 Cybersecurity he writes the blog articles, handles SEO, AEO and GEO, email marketing and landing pages in RD Station, the WordPress and Elementor site, events and the relationship with vendors and channel partners.
- How do you do event marketing? At [Mind The Sec 2026](${SITE}/en/projeto-mind-the-sec-2026) he worked with Nova8's Marketing team (Luana Mita, Head of Marketing, and Lívia, marketing intern) on activations, materials, communication before, during and after, and booth operations: over 3,000 visitors in three days. The booth was built by the partner agency T2.ag's contractor; video and photos by Palma Content, a production company Nova8 hired. At the [Channel Partner Event 2026](${SITE}/en/projeto-evento-de-canais-2026), Nova8's annual kick-off with vendors, resellers and partners, he organized suppliers, materials, schedule and on-site operations with Luana Mita, Head of Marketing, and the Channels team: about 60 people and 8 awards.
- How do you use AI in marketing? He mainly uses Claude. Nova8's 2D motions ([Checkmarx One](${SITE}/en/projeto-motion-checkmarx-one), [Upwind](${SITE}/en/projeto-motion-upwind), [five 30-second films](${SITE}/en/projeto-motions-nova8)) were AI-generated with Claude from his references, prompts and tests; he organized [Nova8's design system](${SITE}/en/projeto-design-system-nova8) with Claude; this portfolio was also built with Claude.
- How do you start in marketing? His path: freelance design and social media as othiagops (2022 to 2023), helping build Gina Organizer to 75k followers; Social Media intern at Genera (December 2023 to May 2024); Marketing intern at Nova8 (June 2024 to February 2026) and Junior Marketing Analyst since February 2026.

### Services

${SERVICOS.map(sv => `- [${sv.en.nome}](${urlServ("en", sv.slug)}): ${sv.en.texto}`).join("\n")}

- Portfolio in English: ${SITE}/en/
- Email: othiagops@gmail.com
- Medium (articles): ${MEDIUM}
${listaLLM("en", porSlugEN, "###")}
`);

if (datasMudaram) fs.writeFileSync(DATAS_ARQ, JSON.stringify(DATAS, null, 2) + "\n");
const pagOrdenado = Object.fromEntries(Object.keys(PAG).sort().map(k => [k, PAG[k]]));
if (JSON.stringify(pagOrdenado) !== JSON.stringify(PAG_ANT)) fs.writeFileSync(PAG_ARQ, JSON.stringify(pagOrdenado, null, 2) + "\n");
console.log(`Pronto: index.html e en/index.html, ${pt.dados.projetos.length} páginas de projeto em cada idioma, sitemap.xml e llms.txt.`);
