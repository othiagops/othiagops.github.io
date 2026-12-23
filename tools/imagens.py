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
print(f"{feitas} imagem(ns) convertida(s) para WebP")
