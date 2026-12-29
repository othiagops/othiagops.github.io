#!/usr/bin/env python3
"""Avisa os buscadores que usam o IndexNow (Bing, Yandex, Seznam, Naver e outros) quando páginas do site mudam.

Gratuito e sem conta: a chave é o arquivo <chave>.txt na raiz do site, que prova que o site é nosso.
Roda sozinho pela GitHub Action .github/workflows/indexnow.yml, depois de cada publicação na main.

Uso:
  git diff --name-only ANTES DEPOIS | python3 tools/indexnow.py   # só o que mudou
  python3 tools/indexnow.py --tudo                                  # todas as páginas do sitemap
"""
import json, re, sys, urllib.request, urllib.error
from pathlib import Path

SITE = "https://othiagops.github.io"
HOST = "othiagops.github.io"
RAIZ = Path(__file__).resolve().parent.parent

chaves = [p for p in RAIZ.iterdir() if re.fullmatch(r"[0-9a-f]{32}\.txt", p.name)]
if len(chaves) != 1:
    sys.exit("IndexNow: era para ter um só arquivo de chave (32 letras e números .txt) na raiz.")
chave = chaves[0].read_text().strip()
if chave != chaves[0].stem:
    sys.exit("IndexNow: o conteúdo do arquivo de chave precisa ser igual ao nome dele.")

no_sitemap = re.findall(r"<loc>([^<]+)</loc>", (RAIZ / "sitemap.xml").read_text(encoding="utf8"))

def url_de(arquivo):
    """Arquivo do repositório -> endereço público, ou None se não for uma página do site."""
    a = arquivo.strip()
    if re.fullmatch(r"cv/[^/]+\.pdf", a):
        return f"{SITE}/{a}"
    m = re.fullmatch(r"(en/)?([a-z0-9-]+)\.html", a)  # home, projetos e serviços; o sitemap filtra o resto
    if not m:
        return None
    u = f"{SITE}/{m.group(1) or ''}{'' if m.group(2) == 'index' else m.group(2)}"
    return u if u in no_sitemap else None

if "--tudo" in sys.argv:
    urls = list(no_sitemap)
else:
    urls = sorted({u for u in map(url_de, sys.stdin) if u})

if not urls:
    print("IndexNow: nenhuma página mudou, nada a avisar.")
    sys.exit(0)

corpo = json.dumps({"host": HOST, "key": chave, "keyLocation": f"{SITE}/{chave}.txt", "urlList": urls[:10000]}).encode()
req = urllib.request.Request("https://api.indexnow.org/indexnow", data=corpo, method="POST",
                             headers={"Content-Type": "application/json; charset=utf-8"})
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        print(f"IndexNow: {r.status}, {len(urls)} endereço(s) avisado(s):")
except urllib.error.HTTPError as e:
    print(f"IndexNow recusou ({e.code}): {e.read().decode(errors='replace')[:300]}")
    sys.exit(1)
print("\n".join(urls))
