"""Genera los iconos PNG y el fondo SVG de los chats.

Uso (desde la raíz del proyecto):  py tools/generar_assets.py
Necesita Pillow:  py -m pip install pillow
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent

# Paleta (la misma que css/variables.css)
FONDO = "#0B141A"
MORADO = "#8B5CF6"
MORADO_CLARO = "#A855F7"
MAGENTA = "#D946EF"

# Llama pixel art de 14 x 16. '#' = pixel encendido.
LLAMA = [
    "......#.......",
    ".....##.......",
    ".....###......",
    "....####......",
    "....#####..#..",
    "...######..##.",
    "...#######.##.",
    "..###########.",
    "..############",
    ".#############",
    ".#############",
    ".#############",
    ".#############",
    "..############",
    "..###########.",
    "....#######...",
]
# Núcleo de la llama, alineado con el mismo cuadrante (filas 8..15)
NUCLEO = {
    8: "......#.......",
    9: ".....###......",
    10: "....#####.....",
    11: "....######....",
    12: "....######....",
    13: "....######....",
    14: ".....#####....",
    15: ".....#####....",
}


def celdas(filas):
    """Devuelve (x, y) de cada pixel encendido."""
    for y, fila in enumerate(filas):
        for x, c in enumerate(fila):
            if c == "#":
                yield x, y


def icono(tam, pixel, ruta):
    """Dibuja el icono a 'tam' px con píxeles de 'pixel' px (a 512 de base)."""
    base = 512
    img = Image.new("RGB", (base, base), FONDO)
    d = ImageDraw.Draw(img)
    ancho, alto = 14 * pixel, 16 * pixel
    ox, oy = (base - ancho) // 2, (base - alto) // 2 + pixel // 2
    for x, y in celdas(LLAMA):
        d.rectangle([ox + x * pixel, oy + y * pixel,
                     ox + (x + 1) * pixel - 1, oy + (y + 1) * pixel - 1], fill=MORADO)
    for y, fila in NUCLEO.items():
        for x, c in enumerate(fila):
            if c == "#":
                d.rectangle([ox + x * pixel, oy + y * pixel,
                             ox + (x + 1) * pixel - 1, oy + (y + 1) * pixel - 1], fill=MAGENTA)
    if tam != base:
        img = img.resize((tam, tam), Image.Resampling.LANCZOS)
    ruta.parent.mkdir(parents=True, exist_ok=True)
    img.save(ruta, "PNG", optimize=True)
    print("icono", ruta.relative_to(RAIZ), tam)


def rects_llama(px, color, filas=None):
    """Rectángulos SVG de una llama, uniendo píxeles contiguos por fila."""
    salida = []
    filas = filas or LLAMA
    for y, fila in enumerate(filas if isinstance(filas, list) else [filas.get(i, "." * 14) for i in range(16)]):
        x = 0
        while x < len(fila):
            if fila[x] == "#":
                ini = x
                while x < len(fila) and fila[x] == "#":
                    x += 1
                salida.append(f'<rect x="{ini*px}" y="{y*px}" width="{(x-ini)*px}" height="{px}" fill="{color}"/>')
            else:
                x += 1
    return "".join(salida)


def remolino(vueltas=2.4, paso=3.2):
    """Espiral de Arquímedes como path SVG."""
    pts = []
    n = int(vueltas * 40)
    for i in range(n + 1):
        ang = i / 40 * 2 * math.pi
        r = paso * ang / (2 * math.pi) * 4
        pts.append(f"{r*math.cos(ang):.1f},{r*math.sin(ang):.1f}")
    return "M" + " L".join(pts)


def damero(n=4, lado=7, color=MORADO):
    cuadros = []
    for j in range(n):
        for i in range(n):
            if (i + j) % 2 == 0:
                cuadros.append(f'<rect x="{i*lado}" y="{j*lado}" width="{lado}" height="{lado}" fill="{color}"/>')
    return "".join(cuadros)


if __name__ == "__main__":
    carpeta = RAIZ / "icons"
    icono(180, 20, carpeta / "apple-touch-icon.png")
    icono(192, 20, carpeta / "icon-192.png")
    icono(512, 20, carpeta / "icon-512.png")
    icono(512, 15, carpeta / "icon-maskable-512.png")  # símbolo más pequeño: zona segura
