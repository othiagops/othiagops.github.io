"""Gera as versões WebP das imagens do site (as JPG ficam como originais).

Uso, na raiz do repositório:  python3 tools/imagens.py
Só converte o que ainda não tem .webp ou mudou depois da última conversão.
"""
import glob, os, sys
from PIL import Image, ImageOps

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(RAIZ)

def webp(origem, destino, tamanho=None, q=85):
    if os.path.exists(destino) and os.path.getmtime(destino) >= os.path.getmtime(origem) and tamanho is None:
        return False
    im = ImageOps.exif_transpose(Image.open(origem))
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    if tamanho:
        im.thumbnail(tamanho, Image.LANCZOS)
    im.save(destino, "WEBP", quality=q, method=6)
    return True

feitas = 0
for f in sorted(glob.glob("img/p/*.jpg")):
    feitas += webp(f, f[:-4] + ".webp")
# Retrato: versão inteira para o Sobre e uma pequena para o avatar de 52 px do topo (3x, mesma proporção).
feitas += webp("img/thiago.jpg", "img/thiago.webp")
webp("img/thiago.jpg", "img/thiago-avatar.webp", tamanho=(156, 999))
webp("img/thiago.jpg", "img/thiago-avatar-104.webp", tamanho=(104, 999))  # avatar em telas 2x
# Prévias dos destaques com vídeo no YouTube: versão de 880 px para telas que mostram o card menor (srcset).
for n in ("nova8e10-video", "mts26-video", "canais26-video"):
    webp(f"img/p/{n}.jpg", f"img/p/{n}-880.webp", tamanho=(880, 999))
# Fotos da galeria com mais de 1000 px: versão de 800 px para telas que as mostram menores (srcset800 no index.html).
for f in sorted(glob.glob("img/p/*.jpg")):
    d = f[:-4] + "-800.webp"
    if os.path.exists(d) and os.path.getmtime(d) >= os.path.getmtime(f):
        continue
    with Image.open(f[:-4] + ".webp") as w:
        if w.size[0] <= 1000:
            continue
    webp(f, d, tamanho=(800, 99999))
# E de 480 px, para fotos em grade de 2 ou 3 colunas no computador (srcset800 no index.html).
for f in sorted(glob.glob("img/p/*.jpg")):
    d = f[:-4] + "-480.webp"
    if os.path.exists(d) and os.path.getmtime(d) >= os.path.getmtime(f):
        continue
    with Image.open(f[:-4] + ".webp") as w:
        if w.size[0] <= 1000:
            continue
    webp(f, d, tamanho=(480, 99999))
print(f"{feitas} imagem(ns) convertida(s) para WebP")
