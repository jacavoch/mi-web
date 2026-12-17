"""Genera los íconos de Mensaje Rápido: círculo azul con la flecha de enviar."""
import pathlib
import sys

import cairocffi as cairo

RES = pathlib.Path(sys.argv[1])
DENSIDADES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}

# Ícono "send" de Material en una caja de 24 unidades.
FLECHA = [(2.01, 21), (23, 12), (2.01, 3), (2, 10), (17, 12), (2, 14)]


def flecha(ctx, cx, cy, lado):
    s = lado / 24.0
    # Centro de la caja de la flecha: x 2..23, y 3..21 -> (12.5, 12); un poco a la derecha por equilibrio.
    ox = cx - 12.5 * s + 0.6 * s
    oy = cy - 12.0 * s
    ctx.move_to(ox + FLECHA[0][0] * s, oy + FLECHA[0][1] * s)
    for x, y in FLECHA[1:]:
        ctx.line_to(ox + x * s, oy + y * s)
    ctx.close_path()
    ctx.set_source_rgb(1, 1, 1)
    ctx.fill()


def legado(tam):
    sup = cairo.ImageSurface(cairo.FORMAT_ARGB32, tam, tam)
    ctx = cairo.Context(sup)
    c = tam / 2.0
    r = tam * 0.458
    grad = cairo.LinearGradient(c - r, c - r, c + r, c + r)
    grad.add_color_stop_rgb(0, 0x42 / 255, 0xA5 / 255, 0xF5 / 255)
    grad.add_color_stop_rgb(1, 0x15 / 255, 0x65 / 255, 0xC0 / 255)
    ctx.arc(c, c, r, 0, 6.283185307)
    ctx.set_source(grad)
    ctx.fill()
    flecha(ctx, c, c, tam * 0.5)
    return sup


def frente(tam):
    sup = cairo.ImageSurface(cairo.FORMAT_ARGB32, tam, tam)
    ctx = cairo.Context(sup)
    flecha(ctx, tam / 2.0, tam / 2.0, tam * 0.40)
    return sup


for nombre, d in DENSIDADES.items():
    carpeta = RES / f"mipmap-{nombre}"
    carpeta.mkdir(parents=True, exist_ok=True)
    legado(round(48 * d)).write_to_png(str(carpeta / "ic_launcher.png"))
    frente(round(108 * d)).write_to_png(str(carpeta / "ic_launcher_foreground.png"))

# Vista previa para revisar a ojo: ícono clásico y adaptable recortado en círculo.
prev = cairo.ImageSurface(cairo.FORMAT_ARGB32, 420, 210)
ctx = cairo.Context(prev)
ctx.set_source_rgb(0.95, 0.95, 0.95)
ctx.paint()
ctx.set_source_surface(legado(192), 9, 9)
ctx.paint()
ctx.save()
ctx.arc(315, 105, 96 * 0.92, 0, 6.283185307)  # máscara circular típica del lanzador
ctx.clip()
grad = cairo.LinearGradient(219, 9, 411, 201)
grad.add_color_stop_rgb(0, 0x42 / 255, 0xA5 / 255, 0xF5 / 255)
grad.add_color_stop_rgb(1, 0x15 / 255, 0x65 / 255, 0xC0 / 255)
ctx.set_source(grad)
ctx.paint()
ctx.set_source_surface(frente(288), 315 - 144, 105 - 144)
ctx.paint()
ctx.restore()
prev.write_to_png(sys.argv[2])
print("íconos listos")
