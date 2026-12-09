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


def fondo_doodle(ruta):
    """Baldosa SVG de 360x360 que se repite. Opacidad baja para que sea sutil."""
    espiral = remolino()
    elementos = [
        # (x, y, giro, escala, tipo)
        (28, 30, -8, 1.0, "llama"),
        (205, 62, 10, 0.75, "llama"),
        (110, 215, 6, 0.9, "llama"),
        (292, 250, -12, 0.7, "llama"),
        (150, 70, 0, 1.0, "remolino"),
        (300, 150, 0, 0.8, "remolino"),
        (45, 290, 0, 0.9, "remolino"),
        (235, 330, 0, 0.6, "remolino"),
        (70, 140, 0, 1.0, "damero"),
        (250, 185, 0, 0.9, "damero"),
        (190, 15, 0, 0.7, "damero"),
        (335, 40, 0, 0.8, "puntos"),
        (15, 215, 0, 0.8, "puntos"),
        (180, 160, 0, 0.8, "puntos"),
    ]
    partes = []
    for x, y, giro, esc, tipo in elementos:
        t = f'translate({x} {y}) rotate({giro}) scale({esc})'
        if tipo == "llama":
            cuerpo = rects_llama(3, MORADO_CLARO) + rects_llama(3, MAGENTA, NUCLEO)
        elif tipo == "remolino":
            cuerpo = f'<path d="{espiral}" fill="none" stroke="{MORADO}" stroke-width="2.2" stroke-linecap="round"/>'
        elif tipo == "damero":
            cuerpo = damero()
        else:  # puntos en cruz, como confeti pixelado
            cuerpo = "".join(f'<rect x="{a}" y="{b}" width="3" height="3" fill="{MORADO_CLARO}"/>'
                             for a, b in [(0, 6), (6, 0), (6, 6), (6, 12), (12, 6)])
        partes.append(f'<g transform="{t}">{cuerpo}</g>')
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">'
        '<g opacity="0.085">' + "".join(partes) + "</g></svg>"
    )
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(svg, encoding="utf-8")
    print("fondo", ruta.relative_to(RAIZ))


if __name__ == "__main__":
    carpeta = RAIZ / "icons"
    icono(180, 20, carpeta / "apple-touch-icon.png")
    icono(192, 20, carpeta / "icon-192.png")
    icono(512, 20, carpeta / "icon-512.png")
    icono(512, 15, carpeta / "icon-maskable-512.png")  # símbolo más pequeño: zona segura
    fondo_doodle(RAIZ / "assets" / "doodle.svg")
