# Gera o currículo em PDF (português e inglês) na pasta cv/, com as fontes do site.
# Uso, na raiz do repositório:  python3 -m pip install reportlab fonttools brotli  (só na primeira vez)
#                                python3 tools/curriculo.py
# Os textos ficam aqui embaixo, em CV["pt"] e CV["en"]. Seguem as mesmas regras do site:
# deixar claro o que foi dele e o que foi de quem apoiou.
import os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as RLFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether, Table, TableStyle
from reportlab.platypus.flowables import HRFlowable

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(RAIZ)

# ---------- fontes do site (woff2 -> ttf) ----------
tmp = tempfile.mkdtemp()
def ttf(nome, origem, peso=None):
    f = TTFont(origem); f.flavor = None
    if peso: f = instancer.instantiateVariableFont(f, {"wght": peso})
    for r in f["name"].names:  # nome interno único, para o PDF não confundir os pesos
        if r.nameID in (1, 3, 4, 6): r.string = "othiagops-" + nome
    caminho = os.path.join(tmp, nome + ".ttf"); f.save(caminho)
    pdfmetrics.registerFont(RLFont(nome, caminho))
ttf("Kanit", "fonts/Kanit-Bold.woff2")
ttf("KanitM", "fonts/Kanit-Medium.woff2")
ttf("Inter", "fonts/Inter-Variable.woff2", 400)
ttf("InterB", "fonts/Inter-Variable.woff2", 600)
pdfmetrics.registerFontFamily("Inter", normal="Inter", bold="InterB", italic="Inter", boldItalic="InterB")

AZUL = HexColor("#0051ba"); TEXTO = HexColor("#16181d"); CINZA = HexColor("#5b616e"); FIO = HexColor("#d9dce3")
nome = ParagraphStyle("nome", fontName="Kanit", fontSize=26, leading=28, textColor=TEXTO)
cargo = ParagraphStyle("cargo", fontName="KanitM", fontSize=12.5, leading=16, textColor=AZUL, spaceBefore=2)
contato = ParagraphStyle("contato", fontName="Inter", fontSize=8.6, leading=12, textColor=CINZA, spaceBefore=5)
secao = ParagraphStyle("secao", fontName="KanitM", fontSize=10.5, leading=13, textColor=AZUL, spaceBefore=9, spaceAfter=2)
texto = ParagraphStyle("texto", fontName="Inter", fontSize=8.8, leading=12.2, textColor=TEXTO)
item = ParagraphStyle("item", parent=texto, leftIndent=9, bulletIndent=0, spaceBefore=1.2)
cargo_t = ParagraphStyle("cargo_t", fontName="InterB", fontSize=9.4, leading=12.5, textColor=TEXTO)
quando = ParagraphStyle("quando", fontName="Inter", fontSize=8.4, leading=12.5, textColor=CINZA, alignment=2)
rodape = ParagraphStyle("rodape", fontName="Inter", fontSize=8, leading=11, textColor=CINZA, spaceBefore=8)

def link(url, rotulo): return f'<a href="{url}" color="#0051ba">{rotulo}</a>'

CV = {
 "pt": {
  "arquivo": "cv/thiago-silva-curriculo.pdf", "titulo": "Currículo · Thiago Silva",
  "cargo": "Analista de Marketing Jr. · Branding, eventos, IA e design",
  "contato": ["São Paulo, SP", link("mailto:othiagops@gmail.com", "othiagops@gmail.com"),
              link("https://www.linkedin.com/in/othiagops", "linkedin.com/in/othiagops"), link("https://othiagops.github.io", "othiagops.github.io")],
  "resumo_t": "Resumo",
  "resumo": "Atuo no marketing como um todo, com foco em branding, eventos, IA e design. Na Nova8, distribuidora de soluções de cibersegurança, "
            "trabalho com marketing B2B, conteúdo e eventos, em português e inglês, ao lado da nossa agência, de fabricantes e de canais.",
  "exp_t": "Experiência",
  "exp": [
   ("Analista de Marketing Jr.", "Nova8 Cybersecurity", "fev 2026 a hoje", [
     "Cuido da comunicação B2B e do posicionamento da marca, de olho nas metas comerciais.",
     "Escrevo os artigos do blog, e-books e cases, e trabalho com SEO, inbound marketing no RD Station e análise de métricas.",
     "Idealizei a <b>Nova8é10</b>, campanha dos 10 anos da empresa, e participei do planejamento ao encerramento.",
     "<b>Mind The Sec 2026</b>, minha terceira edição: mais de 3 mil pessoas no estande. Cuidei das ativações e da comunicação com o time de Marketing e a agência parceira T2.ag.",
     "<b>Evento de Canais 2026</b>: organizei o kick-off anual com os times de Marketing e de Canais, dos fornecedores à operação no dia."]),
   ("Estagiário de Marketing", "Nova8 Cybersecurity", "jun 2024 a fev 2026", [
     "Apoiei as campanhas B2B, escrevendo e revisando materiais, montando e-mails e ajudando nas redes sociais.",
     "Participei das rotinas de branding, organizei demandas internas e fiz a ponte entre as áreas. Mind The Sec 2024 e 2025."]),
   ("Estagiário de Social Media", "Genera", "dez 2023 a mai 2024", [
     "Cuidei das redes sociais e dos calendários editoriais, produzindo conteúdo e acompanhando os resultados."]),
   ("Diretor de Arte (voluntário)", "Agência Experimental Cápsula, Belas Artes", "mar a jun 2023", [
     "Criei conceitos, interpretei briefings e fiz peças para redes sociais, campanhas institucionais e iniciativas da faculdade."]),
   ("Design e Social Media", "othiagops, como freelancer", "mar 2022 a dez 2023", [
     "Identidades visuais, peças promocionais e conteúdo digital e impresso, com atendimento direto aos clientes.",
     "<b>Gina Organizer</b>: identidade visual, social media e rebranding. Ajudei a construir a marca até 75 mil seguidores."]),
  ],
  "acad_t": "Projetos acadêmicos",
  "acad": [
     "<b>Eurecar</b> (TCC, 2026): direção de criação de uma plataforma que recomenda carros a partir da rotina da pessoa. Aprovado com nota 10.",
     "<b>Cypher Wrld</b> (2024): liderei um evento de cultura hip-hop criado como projeto de extensão, com cerca de 293 pessoas.",
     "<b>Dengo Chocolates</b> (2024): estande conceitual e experiência de marca, em grupo.",
     "Finalista do LAB BIC + BA, desafio de inovação da BIC, e 11º lugar na Arena Universitária."],
  "info": [
     ("Formação", "Publicidade e Propaganda, Centro Universitário Belas Artes de São Paulo, 2023 a 2026"),
     ("Idiomas", "Português nativo e inglês B2 (Cultura Inglesa, Extension 2), que uso no trabalho com fabricantes e parceiros de fora"),
     ("Ferramentas", "Figma, Canva, Illustrator, Photoshop, WordPress, Elementor e RD Station"),
     ("IA", "LLMs, agentes e automações com Claude, GPT e Gemini"),
     ("Cursos", "Marketing com IA e Automação e Cresça On-line (Senac), Marketing Cultural (Belas Artes), SEO com Base em Conteúdo, Curso Intensivo de SEO e GA4 para SEO (Semrush Academy), "
                "Branding Essencial (Ana Couto), Mestre das Marcas (Pedro Panetto), Designer de Qualidade (DDQ Ensinos) e Oficina 5.0 de ferramentas Adobe (Escola SAGA)")],
  "rodape": "Todos os projetos, com fotos e vídeos: " + link("https://othiagops.github.io", "othiagops.github.io"),
 },
 "en": {
  "arquivo": "cv/thiago-silva-resume.pdf", "titulo": "Resume · Thiago Silva",
  "cargo": "Junior Marketing Analyst · Branding, events, AI and design",
  "contato": ["São Paulo, Brazil", link("mailto:othiagops@gmail.com", "othiagops@gmail.com"),
              link("https://www.linkedin.com/in/othiagops", "linkedin.com/in/othiagops"), link("https://othiagops.github.io/en/", "othiagops.github.io/en")],
  "resumo_t": "Summary",
  "resumo": "I work across marketing, with a focus on branding, events, AI and design. At Nova8, a cybersecurity solutions distributor, "
            "I work on B2B marketing, content and events, in Portuguese and English, alongside our agency, vendors and channel partners.",
  "exp_t": "Experience",
  "exp": [
   ("Junior Marketing Analyst", "Nova8 Cybersecurity", "Feb 2026 to now", [
     "I handle B2B communication and brand positioning, always with the sales goals in mind.",
     "I write the blog articles, e-books and case studies, and work on SEO, inbound marketing in RD Station and metrics analysis.",
     "I came up with <b>Nova8é10</b>, the company's 10th anniversary campaign, and took part from planning to wrap-up.",
     "<b>Mind The Sec 2026</b>, my third edition: more than 3,000 people at our booth. I handled the activations and communication with the Marketing team and our partner agency, T2.ag.",
     "<b>Channel Partner Event 2026</b>: I organized the annual kick-off with the Marketing and Channel teams, from vendors to on-the-day operations."]),
   ("Marketing Intern", "Nova8 Cybersecurity", "Jun 2024 to Feb 2026", [
     "I supported B2B campaigns, writing and reviewing materials, building emails and helping on social media.",
     "I took part in branding routines, organized internal requests and connected the teams. Mind The Sec 2024 and 2025."]),
   ("Social Media Intern", "Genera", "Dec 2023 to May 2024", [
     "I ran social media and editorial calendars, producing content and tracking results."]),
   ("Art Director (volunteer)", "Agência Experimental Cápsula, Belas Artes", "Mar to Jun 2023", [
     "I created concepts, worked from briefs and made pieces for social media, institutional campaigns and college initiatives."]),
   ("Design and Social Media", "othiagops, freelance", "Mar 2022 to Dec 2023", [
     "Visual identities, promotional pieces and digital and print content, working directly with clients.",
     "<b>Gina Organizer</b>: visual identity, social media and rebrand. I helped grow the brand to 75k followers."]),
  ],
  "acad_t": "Academic projects",
  "acad": [
     "<b>Eurecar</b> (final project, 2026): creative direction for a platform that recommends cars based on a person's routine. Graded 10/10.",
     "<b>Cypher Wrld</b> (2024): I led a hip-hop culture event created as a university extension project, with about 293 people.",
     "<b>Dengo Chocolates</b> (2024): a concept booth and brand experience, as a team.",
     "Finalist at LAB BIC + BA, BIC's innovation challenge, and 11th place at Arena Universitária."],
  "info": [
     ("Education", "Bachelor's degree in Advertising, Centro Universitário Belas Artes de São Paulo, 2023 to 2026"),
     ("Languages", "Portuguese (native) and English B2 (Cultura Inglesa, Extension 2), which I use at work with international vendors and partners"),
     ("Tools", "Figma, Canva, Illustrator, Photoshop, WordPress, Elementor and RD Station"),
     ("AI", "LLMs, agents and automations with Claude, GPT and Gemini"),
     ("Courses", "AI Marketing and Automation and Cresça On-line (Senac), Cultural Marketing (Belas Artes), Content-Based SEO, SEO Crash Course and GA4 for SEO (Semrush Academy), "
                 "Branding Essencial (Ana Couto), Mestre das Marcas (Pedro Panetto), Designer de Qualidade (DDQ Ensinos) and Oficina 5.0, an Adobe tools workshop (Escola SAGA)")],
  "rodape": "Every project, with photos and videos: " + link("https://othiagops.github.io/en/", "othiagops.github.io/en"),
 },
}

def titulo_secao(t):
    return [Paragraph(t.upper(), secao), HRFlowable(width="100%", thickness=0.6, color=FIO, spaceBefore=0, spaceAfter=4)]

def gera(c):
    doc = SimpleDocTemplate(c["arquivo"], pagesize=A4, leftMargin=17*mm, rightMargin=17*mm, topMargin=14*mm, bottomMargin=11*mm,
                            title=c["titulo"], author="Thiago Silva (othiagops)", subject=c["cargo"], creator="othiagops.github.io")
    larg = A4[0] - 34*mm
    h = [Paragraph("Thiago Silva", nome), Paragraph(c["cargo"], cargo), Paragraph("  ·  ".join(c["contato"]), contato)]
    h += titulo_secao(c["resumo_t"]) + [Paragraph(c["resumo"], texto)]
    h += titulo_secao(c["exp_t"])
    for (cg, onde, qdo, itens) in c["exp"]:
        topo = Table([[Paragraph(f"{cg} <font name='Inter' color='#5b616e'>· {onde}</font>", cargo_t), Paragraph(qdo, quando)]],
                     colWidths=[larg*0.74, larg*0.26])
        topo.setStyle(TableStyle([("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),0),("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),1),("VALIGN",(0,0),(-1,-1),"TOP")]))
        h.append(KeepTogether([topo] + [Paragraph(i, item, bulletText="•") for i in itens]))
    h += titulo_secao(c["acad_t"]) + [Paragraph(i, item, bulletText="•") for i in c["acad"]]
    linhas = [[Paragraph(f"<b>{k}</b>", texto), Paragraph(v, texto)] for k, v in c["info"]]
    t = Table(linhas, colWidths=[larg*0.17, larg*0.83])
    t.setStyle(TableStyle([("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),0),("TOPPADDING",(0,0),(-1,-1),2.4),("BOTTOMPADDING",(0,0),(-1,-1),2.4),("VALIGN",(0,0),(-1,-1),"TOP")]))
    h += [Spacer(1, 9), HRFlowable(width="100%", thickness=0.6, color=FIO, spaceAfter=3), t, Paragraph(c["rodape"], rodape)]
    doc.build(h)
    print("gerado:", c["arquivo"])

os.makedirs("cv", exist_ok=True)
for lang in ("pt", "en"): gera(CV[lang])
