# Gera o currículo em PDF (português e inglês) na pasta cv/, com as fontes do site.
# Uso, na raiz do repositório:  python3 -m pip install reportlab fonttools brotli svglib pillow  (só na primeira vez)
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
from reportlab.platypus import CondPageBreak, SimpleDocTemplate, Paragraph, Spacer, KeepTogether, Table, TableStyle, Image, Flowable
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg
from PIL import Image as PILImage, ImageDraw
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

# ---------- design system othiagops: preto, branco e azul #0051ba; Kanit nos títulos, Inter no texto ----------
AZUL = HexColor("#0051ba"); PRETO = HexColor("#000000"); SUAVE = HexColor("#565b63"); FIO = HexColor("#d6d9de"); SUP = HexColor("#f1f2f4")
nome = ParagraphStyle("nome", fontName="Kanit", fontSize=30, leading=29, textColor=PRETO)
cargo = ParagraphStyle("cargo", fontName="KanitM", fontSize=12.5, leading=15, textColor=AZUL, spaceBefore=5)
chip = ParagraphStyle("chip", fontName="Inter", fontSize=7.9, leading=9.5, textColor=PRETO)
sec_num = ParagraphStyle("sec_num", fontName="KanitM", fontSize=9, leading=12, textColor=AZUL)
sec_tit = ParagraphStyle("sec_tit", fontName="Kanit", fontSize=13, leading=15, textColor=PRETO)
texto = ParagraphStyle("texto", fontName="Inter", fontSize=8.5, leading=11.4, textColor=PRETO)
item = ParagraphStyle("item", parent=texto, leftIndent=10, bulletIndent=0, spaceBefore=1.1, bulletFontName="InterB", bulletColor=AZUL, bulletFontSize=9)
cargo_t = ParagraphStyle("cargo_t", fontName="InterB", fontSize=9.4, leading=12, textColor=PRETO)
onde_t = ParagraphStyle("onde_t", fontName="Inter", fontSize=8.4, leading=11, textColor=SUAVE)
quando = ParagraphStyle("quando", fontName="Inter", fontSize=8.2, leading=12, textColor=SUAVE, alignment=2)
curso_q = ParagraphStyle("curso_q", parent=texto, textColor=SUAVE, alignment=2)

def link(url, rotulo): return f'<a href="{url}" color="#000000">{rotulo}</a>'

class Simbolo(Flowable):
    """Símbolo azul da othiagops, desenhado a partir do SVG do site."""
    def __init__(self, largura):
        super().__init__(); self.d = svg2rlg("img/othiagops-simbolo-azul.svg")
        self.k = largura / self.d.width; self.width = largura; self.height = self.d.height * self.k
    def draw(self):
        self.canv.saveState(); self.canv.scale(self.k, self.k); renderPDF.draw(self.d, self.canv, 0, 0); self.canv.restoreState()

def foto_redonda():
    im = PILImage.open("img/thiago.jpg").convert("RGB"); w, h = im.size; lado = min(w, h)
    im = im.crop(((w - lado) // 2, 0, (w - lado) // 2 + lado, lado)).resize((480, 480), PILImage.LANCZOS)
    m = PILImage.new("L", (480, 480), 0); ImageDraw.Draw(m).ellipse((0, 0, 479, 479), fill=255)
    fundo = PILImage.new("RGB", (480, 480), (255, 255, 255)); fundo.paste(im, (0, 0), m)
    caminho = os.path.join(tmp, "foto.jpg"); fundo.save(caminho, quality=88); return caminho

CV = {
 "pt": {
  "arquivo": "cv/thiago-silva-curriculo.pdf", "titulo": "Currículo · Thiago Silva", "site": "othiagops.github.io", "url": "https://othiagops.github.io",
  "cargo": "Analista de Marketing Jr. · Branding, eventos, IA e design",
  "contato": ["São Paulo, SP", link("mailto:othiagops@gmail.com", "othiagops@gmail.com"),
              link("https://www.linkedin.com/in/othiagops", "linkedin.com/in/othiagops"), link("https://othiagops.github.io", "othiagops.github.io")],
  "pagina": "Página {n} de {t}",
  "secoes": ["Resumo", "Experiência", "Formação", "Projetos acadêmicos e de extensão", "Habilidades", "Cursos e certificações", "Idiomas"],
  "resumo": "Analista de marketing com experiência em marketing B2B, branding, eventos corporativos e campanhas, hoje na Nova8 Cybersecurity, "
            "distribuidora de soluções de cibersegurança. Idealizei a campanha de 10 anos da empresa e organizo eventos e ativações de marca do "
            "planejamento à operação, negociando com fornecedores e cuidando de orçamentos e cronogramas. Crio peças em Figma, Canva e Adobe, faço "
            "e-mail marketing e inbound no RD Station, cuido do site em WordPress e aplico IA nos processos de marketing. Formado em Publicidade e "
            "Propaganda pela Belas Artes, uso inglês (B2) com parceiros internacionais.",
  "exp": [
   ("Analista de Marketing Jr.", "Nova8 Cybersecurity", "fev 2026 a hoje", [
     "Idealizei e acompanhei, ao longo de 2026, a <b>Nova8é10</b>, campanha institucional dos 10 anos da empresa: conceito criativo, storytelling, press kit para parceiros, camiseta, página no site e o vídeo institucional, gravado pela Palma Content, produtora contratada.",
     "Organizei com o time o <b>Evento de Canais 2026</b>, kick-off anual com fabricantes, revendas e parceiros, com patrocínio da Cequence e da Upwind: fornecedores de brindes, restaurante e audiovisual, materiais, cronograma e operação no dia.",
     "Planejei com o time e a agência parceira T2.ag as ativações de marca, os materiais e a comunicação da Nova8 no <b>Mind The Sec 2026</b>, com mais de 3 mil visitantes no estande em três dias; no pós-evento, qualifiquei os leads com os times de SDR e Vendas.",
     "Negocio com fornecedores de ponta a ponta, de cotações, preços e prazos a orçamentos, cronogramas e brindes de eventos presenciais e webinars, e faço a interface com agência e produtoras, do briefing à aprovação.",
     "Mantenho o relacionamento com fabricantes e canais nacionais e internacionais, em português e inglês, e com as áreas internas (Vendas, SDR, Canais e RH), incluindo ações de comunicação interna.",
     "Crio e adapto materiais institucionais, comerciais e técnicos no Figma, Canva, Photoshop e Illustrator e organizei o design system da Nova8, com cerca de 60 referências de aplicação.",
     "Produzo e-mail marketing, landing pages e gated content no RD Station (inbound marketing) e mantenho o site em WordPress e Elementor, com blogposts e otimizações de SEO, AEO e GEO.",
     "Acompanho indicadores das ações de marketing e aplico IA generativa (Claude, ChatGPT e Gemini), agentes e automações nos processos, incluindo vídeos em motion 2D gerados com IA sobre soluções de fabricantes parceiros, como Checkmarx e Upwind."]),
   ("Estagiário de Marketing", "Nova8 Cybersecurity", "jun 2024 a fev 2026", [
     "Gerenciei as redes sociais da Nova8: calendário editorial, peças, redação, publicação e acompanhamento de desempenho.",
     "Apoiei a participação da Nova8 no Mind The Sec 2024 e 2025 com materiais, brindes, ativações, redes sociais e atendimento no estande; em 2025, a pesquisa do nosso game virou o material Cibersegurança 2026.",
     "Criei, adaptei e traduzi materiais institucionais, comerciais e promocionais e apoiei campanhas com fabricantes e canais, e-mail marketing no RD Station e conteúdos no WordPress.",
     "Apoiei briefings e entregas com fornecedores, parceiros e agência, cronogramas, indicadores e relatórios de marketing, até ser efetivado como Analista de Marketing Jr."]),
   ("Estagiário de Social Media", "Genera", "dez 2023 a mai 2024", [
     "Participei da gestão das redes sociais e do calendário editorial de uma empresa de testes genéticos, com conteúdos que traduziam temas científicos para o consumidor final, relatórios de desempenho e apoio a fornecedores."]),
   ("Designer Gráfico e Social Media", "othiagops, como freelancer", "mar 2022 a dez 2023", [
     "Criei logotipos, identidades visuais, peças promocionais, materiais digitais e impressos e vídeos para marcas e profissionais autônomos, com atendimento direto ao cliente, do briefing à entrega.",
     "Na <b>Gina Organizer</b>, criei a identidade visual (2022) e o rebranding (2023) e cuidei do planejamento editorial e do perfil, que ajudei a levar a 75 mil seguidores, com vídeos de 7 mil a 15 mil visualizações em média."]),
  ],
  "form": [
   ("Bacharelado em Publicidade e Propaganda", "Centro Universitário Belas Artes de São Paulo", "fev 2023 a dez 2026, concluído", [
     "Ênfase em branding, criação, planejamento estratégico e comportamento do consumidor; TCC aprovado com nota 10.",
     "<b>Agência Experimental Cápsula</b> (mar a jun 2023): diretor de arte voluntário, com conceitos e peças para redes sociais e campanhas institucionais da faculdade; pela agência, participei do CENP HUB."]),
  ],
  "acad": [
     "<b>Eurecar</b>, TCC aprovado com nota 10 (2026): plataforma que recomenda carros usados e seminovos a partir da rotina, do orçamento e das prioridades de cada pessoa. Na equipe de quatro, fiquei com a direção de criação, a identidade visual, a direção de arte da campanha e o protótipo no Figma.",
     "<b>Cypher Wrld</b>, projeto extensionista (jun 2024): liderei a criação e a produção de um evento de cultura hip-hop, com batalhas de rima, dança, brechó e parcerias com Red Bull e Bem Bolado: cerca de 293 pessoas e arrecadação para a ONG Caminhando.",
     "<b>Dengo Chocolates</b>, projeto acadêmico (ago a nov 2024): estande conceitual de brand experience e merchandising no ponto de venda (PDV), do conceito ao storytelling e à jornada do visitante.",
     "<b>LAB BIC + BA</b>, finalista: no desafio de inovação da BIC, criamos em um dia uma campanha para lâminas de barbear e ficamos entre os sete grupos finalistas.",
     "<b>Arena Universitária</b>, 11º lugar nacional: competição com mais de 50 equipes de todo o Brasil, com rodadas de repertório, criação de produto e campanha de lançamento."],
  "hab": [
     ("Marketing e marca", "marketing B2B, branding, campanhas institucionais e comerciais, partner marketing e marketing de canais, inbound marketing, geração e qualificação de leads, planejamento, briefing, storytelling e copywriting."),
     ("Eventos e experiência de marca", "eventos corporativos, feiras e congressos, ativações de marca, webinars, gestão e negociação com fornecedores, cotações e orçamentos, cronogramas, brindes e press kits."),
     ("Design e conteúdo", "identidade visual, direção de arte, design gráfico, design system, motion 2D com IA, edição de vídeo, social media, blogposts, SEO, AEO e GEO."),
     ("Gestão e dados", "gestão de projetos, análise de indicadores (KPIs), relatórios e relacionamento com stakeholders."),
     ("Ferramentas", "Excel e Pacote Office, Figma, Canva, Adobe Illustrator e Photoshop, RD Station, WordPress e Elementor."),
     ("IA aplicada", "IA generativa com Claude, ChatGPT e Gemini, agentes e automações em processos de marketing."),
     ("Comportamentais", "comunicação, organização, criatividade, visão analítica e trabalho em equipe.")],
  "cursos": [
     ("Marketing com IA e Automação", "Senac Brasil", "abr 2026"),
     ("Cresça On-line: Estratégias de Marketing para Redes Sociais", "Senac Brasil", "abr 2026"),
     ("Marketing Cultural", "Centro Universitário Belas Artes de São Paulo", "abr 2026"),
     ("GA4 para SEO: como os dados ajudam as empresas a crescer", "Semrush Academy, com Jeff Sauer", "jan 2025"),
     ("SEO com Base em Conteúdo", "Semrush Academy, com Brian Dean", "jan 2025"),
     ("Curso Intensivo de SEO da Semrush", "Semrush Academy, com Brian Dean", "jan 2025"),
     ("Oficina 5.0: Ferramentas da Adobe", "Escola SAGA", "abr 2024"),
     ("Branding Essencial", "LAJE, com Ana Couto", "mai 2023"),
     ("Designer de Qualidade", "DDQ Ensinos, com João Vitor Figueiredo", ""),
     ("Mestre das Marcas", "Pedro Panetto", "jun 2021")],
  "idiomas": [
     ("Português", "nativo."),
     ("Inglês", "intermediário avançado (B2), Cultura Inglesa, nível Extension 2. Uso no dia a dia em reuniões com fabricantes e parceiros internacionais e na tradução e adaptação de materiais.")],
 },
 "en": {
  "arquivo": "cv/thiago-silva-resume.pdf", "titulo": "Resume · Thiago Silva", "site": "othiagops.github.io/en", "url": "https://othiagops.github.io/en/",
  "cargo": "Junior Marketing Analyst · Branding, events, AI and design",
  "contato": ["São Paulo, Brazil", link("mailto:othiagops@gmail.com", "othiagops@gmail.com"),
              link("https://www.linkedin.com/in/othiagops", "linkedin.com/in/othiagops"), link("https://othiagops.github.io/en/", "othiagops.github.io/en")],
  "pagina": "Page {n} of {t}",
  "secoes": ["Summary", "Experience", "Education", "Academic and extension projects", "Skills", "Courses and certifications", "Languages"],
  "resumo": "Marketing analyst with experience in B2B marketing, branding, corporate events and campaigns, currently at Nova8 Cybersecurity, "
            "a cybersecurity solutions distributor. I came up with the company's 10th anniversary campaign and run events and brand activations "
            "from planning to operations, negotiating with vendors and managing budgets and timelines. I design in Figma, Canva and Adobe, do "
            "email and inbound marketing in RD Station, look after the WordPress site and apply AI to marketing processes. I hold a degree in "
            "Advertising from Belas Artes and use English (B2) with international partners.",
  "exp": [
   ("Junior Marketing Analyst", "Nova8 Cybersecurity", "Feb 2026 to now", [
     "Throughout 2026, I came up with and followed <b>Nova8é10</b>, the company's 10th anniversary campaign: creative concept, storytelling, a press kit for partners, a T-shirt, a page on the website and the corporate video, shot by Palma Content, the production company we hired.",
     "With the team, I organized the <b>Channel Partner Event 2026</b>, our annual kick-off with vendors, resellers and partners, sponsored by Cequence and Upwind: suppliers for gifts, restaurant and AV, materials, timeline and on-the-day operations.",
     "With the team and our partner agency, T2.ag, I planned Nova8's brand activations, materials and communication at <b>Mind The Sec 2026</b>, with more than 3,000 visitors at the booth over three days; after the event, I qualified the leads with the SDR and Sales teams.",
     "I handle vendors end to end, from quotes, prices and deadlines to budgets, timelines and giveaways for in-person events and webinars, and I am the link with the agency and production companies, from brief to approval.",
     "I manage relationships with local and international vendors and channel partners, in Portuguese and English, and with internal teams (Sales, SDR, Channels and HR), including internal communication.",
     "I create and adapt corporate, sales and technical materials in Figma, Canva, Photoshop and Illustrator, and I organized Nova8's design system, with about 60 application references.",
     "I produce emails, landing pages and gated content in RD Station (inbound marketing) and maintain the WordPress and Elementor website, with blog posts and SEO, AEO and GEO optimization.",
     "I track marketing KPIs and apply generative AI (Claude, ChatGPT and Gemini), agents and automations to our processes, including AI-generated 2D motion videos about partner vendors' solutions, such as Checkmarx and Upwind."]),
   ("Marketing Intern", "Nova8 Cybersecurity", "Jun 2024 to Feb 2026", [
     "I ran Nova8's social media: editorial calendar, design, copy, publishing and performance tracking.",
     "I supported Nova8 at Mind The Sec 2024 and 2025 with materials, giveaways, activations, social media and booth staffing; in 2025, the survey from our game became the Cibersegurança 2026 report.",
     "I created, adapted and translated corporate, sales and promotional materials and supported campaigns with vendors and channel partners, email marketing in RD Station and WordPress content.",
     "I supported briefs and deliveries with suppliers, partners and the agency, plus timelines, KPIs and marketing reports, until I was hired as Junior Marketing Analyst."]),
   ("Social Media Intern", "Genera", "Dec 2023 to May 2024", [
     "I helped run the social media and editorial calendar of a genetic testing company, with content that made scientific topics clear for consumers, performance reports and support with suppliers."]),
   ("Graphic Designer and Social Media", "othiagops, freelance", "Mar 2022 to Dec 2023", [
     "I created logos, visual identities, promotional pieces, digital and print materials and videos for brands and self-employed professionals, working directly with clients from brief to delivery.",
     "For <b>Gina Organizer</b>, I created the visual identity (2022) and the rebrand (2023) and handled editorial planning and the profile, which I helped grow to 75k followers, with videos averaging 7k to 15k views."]),
  ],
  "form": [
   ("Bachelor's degree in Advertising", "Centro Universitário Belas Artes de São Paulo", "Feb 2023 to Dec 2026, completed", [
     "Focus on branding, creative, strategic planning and consumer behavior; final project graded 10/10.",
     "<b>Agência Experimental Cápsula</b> (Mar to Jun 2023): volunteer art director, creating concepts and pieces for the college's social media and institutional campaigns; through the agency, I attended CENP HUB."]),
  ],
  "acad": [
     "<b>Eurecar</b>, final project graded 10/10 (2026): a platform that recommends used and pre-owned cars based on each person's routine, budget and priorities. In a team of four, I led creative direction, the visual identity, the campaign's art direction and the Figma prototype.",
     "<b>Cypher Wrld</b>, extension project (Jun 2024): I led the creation and production of a hip-hop culture event, with rap battles, dance, a thrift market and partnerships with Red Bull and Bem Bolado: about 293 people and fundraising for the NGO Caminhando.",
     "<b>Dengo Chocolates</b>, academic project (Aug to Nov 2024): a brand experience concept booth and point-of-sale merchandising, from concept to storytelling and the visitor journey.",
     "<b>LAB BIC + BA</b>, finalist: in BIC's innovation challenge, we created a campaign for razor blades in one day and were among the seven finalist teams.",
     "<b>Arena Universitária</b>, 11th place nationwide: a competition with more than 50 teams from across Brazil, with rounds on cultural knowledge, product creation and a launch campaign."],
  "hab": [
     ("Marketing and brand", "B2B marketing, branding, corporate and sales campaigns, partner and channel marketing, inbound marketing, lead generation and qualification, planning, briefs, storytelling and copywriting."),
     ("Events and brand experience", "corporate events, trade shows and conferences, brand activations, webinars, vendor management and negotiation, quotes and budgets, timelines, giveaways and press kits."),
     ("Design and content", "visual identity, art direction, graphic design, design systems, AI-generated 2D motion, video editing, social media, blog posts, SEO, AEO and GEO."),
     ("Management and data", "project management, KPI analysis, reporting and stakeholder relations."),
     ("Tools", "Excel and Microsoft Office, Figma, Canva, Adobe Illustrator and Photoshop, RD Station, WordPress and Elementor."),
     ("Applied AI", "generative AI with Claude, ChatGPT and Gemini, agents and automations in marketing processes."),
     ("Soft skills", "communication, organization, creativity, analytical thinking and teamwork.")],
  "cursos": [
     ("AI Marketing and Automation", "Senac Brasil", "Apr 2026"),
     ("Cresça On-line: Social Media Marketing Strategies", "Senac Brasil", "Apr 2026"),
     ("Cultural Marketing", "Centro Universitário Belas Artes de São Paulo", "Apr 2026"),
     ("GA4 for SEO: How Data Helps Businesses Grow", "Semrush Academy, with Jeff Sauer", "Jan 2025"),
     ("Content-Based SEO", "Semrush Academy, with Brian Dean", "Jan 2025"),
     ("Semrush SEO Crash Course", "Semrush Academy, with Brian Dean", "Jan 2025"),
     ("Oficina 5.0: Adobe Tools Workshop", "Escola SAGA", "Apr 2024"),
     ("Branding Essencial", "LAJE, with Ana Couto", "May 2023"),
     ("Designer de Qualidade", "DDQ Ensinos, with João Vitor Figueiredo", ""),
     ("Mestre das Marcas", "Pedro Panetto", "Jun 2021")],
  "idiomas": [
     ("Portuguese", "native."),
     ("English", "upper intermediate (B2), Cultura Inglesa, Extension 2 level. I use it daily in meetings with international vendors and partners and to translate and adapt materials.")],
 },
}

def titulo_secao(n, t):
    tb = Table([[Paragraph(f"{n:02d} /", sec_num), Paragraph(t, sec_tit)]], colWidths=[9*mm, A4[0] - 32*mm - 9*mm])
    tb.setStyle(TableStyle([("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),0),("TOPPADDING",(0,0),(-1,-1),0),("BOTTOMPADDING",(0,0),(-1,-1),0),("VALIGN",(0,0),(-1,-1),"BOTTOM")]))
    return [Spacer(1, 9), tb, HRFlowable(width="100%", thickness=0.6, color=FIO, spaceBefore=4, spaceAfter=3)]

def secao_com(n, t, conteudo):
    return [CondPageBreak(32*mm)] + titulo_secao(n, t) + conteudo

def sem_pad(t, top=0, bottom=0):
    t.setStyle(TableStyle([("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),0),("TOPPADDING",(0,0),(-1,-1),top),("BOTTOMPADDING",(0,0),(-1,-1),bottom),("VALIGN",(0,0),(-1,-1),"TOP")]))
    return t

def bloco(titulo, onde, qdo, itens, larg):
    topo = sem_pad(Table([[Paragraph(titulo, cargo_t), Paragraph(qdo, quando)], [Paragraph(onde, onde_t), ""]], colWidths=[larg*0.7, larg*0.3]), 0, 0)
    ps = [Paragraph(i, item, bulletText="•") for i in itens]
    return [KeepTogether([Spacer(1, 4.5), topo] + ps[:2])] + ps[2:]

def gera(c):
    larg = A4[0] - 32*mm
    def pagina(canv, doc):
        canv.saveState()
        canv.setFillColor(AZUL); canv.rect(0, A4[1] - 3*mm, A4[0], 3*mm, stroke=0, fill=1)
        canv.setFont("Inter", 7.4); canv.setFillColor(SUAVE)
        canv.drawString(16*mm, 9*mm, "Thiago Silva · ")
        x = 16*mm + pdfmetrics.stringWidth("Thiago Silva · ", "Inter", 7.4)
        canv.setFillColor(AZUL); canv.drawString(x, 9*mm, c["site"])
        canv.linkURL(c["url"], (x, 8*mm, x + pdfmetrics.stringWidth(c["site"], "Inter", 7.4), 11*mm), relative=0)
        canv.setFillColor(SUAVE); canv.drawRightString(A4[0] - 16*mm, 9*mm, c["pagina"].format(n=doc.page, t=doc._total))
        canv.restoreState()
    def monta(total):
        doc = SimpleDocTemplate(c["arquivo"], pagesize=A4, leftMargin=16*mm, rightMargin=16*mm, topMargin=12*mm, bottomMargin=15*mm,
                                title=c["titulo"], author="Thiago Silva (othiagops)", subject=c["cargo"], creator="othiagops.github.io")
        doc._total = total
        chips = []
        for t in c["contato"]:
            ch = Table([[Paragraph(t, chip)]]); ch.setStyle(TableStyle([("BOX",(0,0),(-1,-1),0.7,FIO),("ROUNDEDCORNERS",[6,6,6,6]),
                ("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6),("TOPPADDING",(0,0),(-1,-1),2.6),("BOTTOMPADDING",(0,0),(-1,-1),3.4)]))
            chips.append(ch)
        import re as _re
        larguras = [pdfmetrics.stringWidth(_re.sub(r"<[^>]+>", "", t), "Inter", 7.9) + 16 for t in c["contato"]]
        linha_chips = Table([chips], hAlign="LEFT", colWidths=larguras); linha_chips.setStyle(TableStyle([("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),4),("TOPPADDING",(0,0),(-1,-1),0),("BOTTOMPADDING",(0,0),(-1,-1),0)]))
        foto = Image(foto_redonda(), width=27*mm, height=27*mm)
        miolo = [Paragraph("Thiago Silva", nome), Paragraph(c["cargo"], cargo), Spacer(1, 8), linha_chips]
        cab = sem_pad(Table([[foto, miolo, Simbolo(15*mm)]], colWidths=[32*mm, larg - 32*mm - 15*mm, 15*mm]))
        cab.setStyle(TableStyle([("VALIGN",(0,0),(1,0),"MIDDLE")]))
        h = [Spacer(1, 4), cab]
        s = c["secoes"]
        h += secao_com(1, s[0], [Paragraph(c["resumo"], texto)])
        h += secao_com(2, s[1], [f for e in c["exp"] for f in bloco(*e, larg)])
        h += secao_com(3, s[2], [f for e in c["form"] for f in bloco(*e, larg)])
        h += secao_com(4, s[3], [Paragraph(i, item, bulletText="•") for i in c["acad"]])
        h += secao_com(5, s[4], [Paragraph(f"<b>{k}:</b> {v}", item, bulletText="•") for k, v in c["hab"]])
        cur = sem_pad(Table([[Paragraph(f"<b>{n}</b> <font color='#565b63'>· {o}</font>", texto), Paragraph(q, curso_q)] for n, o, q in c["cursos"]],
                            colWidths=[larg*0.84, larg*0.16]), 1.6, 1.6)
        h += secao_com(6, s[5], [cur])
        h += secao_com(7, s[6], [Paragraph(f"<b>{k}:</b> {v}", item, bulletText="•") for k, v in c["idiomas"]])
        doc.build(h, onFirstPage=pagina, onLaterPages=pagina)
        return doc.page
    total = monta(1); total = monta(total)
    print("gerado:", c["arquivo"], total, "página(s)")

os.makedirs("cv", exist_ok=True)
for lang in ("pt", "en"): gera(CV[lang])
