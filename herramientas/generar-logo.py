# Genera img/logo.svg (el dragón de Team Nexus). Uso: python3 herramientas/generar-logo.py img/logo.svg
import math, sys

C = 256.0
R = 158.0
TH_HEAD = -78.0          # grados: dónde está el cuello (arriba)
TH_TAIL = -397.0         # punta de la cola, justo bajo la boca
N = 220

def lerp(a, b, t): return a + (b - a) * t

def width(t):
    # grosor del cuerpo: cuello 30, barriga 36, cola fina
    if t < 0.12: return lerp(30, 36, t / 0.12)
    return max(1.5, 36 * (1 - (t - 0.12) / 0.88) ** 0.85)

def radius(t):
    return R + 5 * math.sin(t * math.pi * 5.0)

def pt(t):
    th = math.radians(lerp(TH_HEAD, TH_TAIL, t))
    r = radius(t)
    return (C + r * math.cos(th), C + r * math.sin(th)), th, r

def normal_out(th):
    return (math.cos(th), math.sin(th))

outer, inner, center = [], [], []
for i in range(N + 1):
    t = i / N
    (x, y), th, r = pt(t)
    w = width(t) / 2
    nx, ny = normal_out(th)
    outer.append((x + nx * w, y + ny * w))
    inner.append((x - nx * w, y - ny * w))
    center.append((x, y))

def poly(points):
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in points)

body = poly(outer + inner[::-1]) + ' Z'

# aletas del lomo (por fuera)
fins = []
for i in range(4, int(N * 0.86), 7):
    t = i / N
    (x, y), th, r = pt(t)
    w = width(t) / 2
    nx, ny = normal_out(th)
    h = lerp(15, 4, t)
    # tangente
    t2 = min(1, t + 0.012)
    (x2, y2), th2, _ = pt(t2)
    tx, ty = x2 - x, y2 - y
    L = math.hypot(tx, ty) or 1
    tx, ty = tx / L, ty / L
    bx, by = x + nx * (w - 1), y + ny * (w - 1)
    a = (bx - tx * 5, by - ty * 5)
    b = (bx + tx * 5, by + ty * 5)
    tip = (bx + nx * h - tx * 6, by + ny * h - ty * 6)  # aleta inclinada hacia la cola... hacia el cuello
    fins.append(f'M{a[0]:.1f},{a[1]:.1f} Q{tip[0]:.1f},{tip[1]:.1f} {tip[0]:.1f},{tip[1]:.1f} L{b[0]:.1f},{b[1]:.1f} Z')

# escamas: chevrones a lo largo del cuerpo
scales = []
for i in range(6, int(N * 0.93), 4):
    t = i / N
    (x, y), th, r = pt(t)
    w = width(t) / 2 * 0.62
    nx, ny = normal_out(th)
    t2 = min(1, t + 0.01)
    (x2, y2), _, _ = pt(t2)
    tx, ty = x2 - x, y2 - y
    L = math.hypot(tx, ty) or 1
    tx, ty = tx / L, ty / L
    p1 = (x + nx * w, y + ny * w)
    p2 = (x + tx * w * 0.55, y + ty * w * 0.55)
    p3 = (x - nx * w, y - ny * w)
    scales.append(f'M{p1[0]:.1f},{p1[1]:.1f} Q{p2[0]:.1f},{p2[1]:.1f} {p3[0]:.1f},{p3[1]:.1f}')

# vientre: línea por dentro
belly = []
for i in range(2, int(N * 0.9)):
    t = i / N
    (x, y), th, r = pt(t)
    w = width(t) / 2 * 0.78
    nx, ny = normal_out(th)
    belly.append((x - nx * w, y - ny * w))

(tx_, ty_), tth, _ = pt(1.0)
(px_, py_), _, _ = pt(0.985)
tang = math.degrees(math.atan2(ty_ - py_, tx_ - px_))
tail = f'''<g transform="translate({tx_:.1f},{ty_:.1f}) rotate({tang:.1f})">
  <path d="M-4,0 C2,-10 12,-16 22,-14 C14,-10 12,-4 16,0 C12,4 14,10 22,14 C12,16 2,10 -4,0 Z" fill="url(#oro)"/>
</g>'''
# cabeza: en coordenadas locales mirando a +x, cuello en el origen
(hx, hy), hth, _ = pt(0)
# dirección del hocico = hacia donde crece el ángulo (hacia la cola)
dirx, diry = -math.sin(hth), math.cos(hth)
ang = math.degrees(math.atan2(diry, dirx))
# el cuerpo avanza en -theta; el hocico en +theta (mira a su cola)

head = f'''
<g transform="translate({hx:.1f},{hy:.1f}) rotate({ang:.1f}) scale(1.32)">
  <!-- cuernos -->
  <path d="M6,-14 C-10,-30 -34,-42 -58,-40 C-36,-34 -16,-24 -2,-8 Z" fill="url(#oro)"/>
  <path d="M2,-6 C-14,-14 -34,-18 -52,-12 C-32,-8 -16,-4 -4,4 Z" fill="url(#oro)" opacity=".85"/>
  <!-- melena -->
  <path d="M-4,-16 L-20,-26 L-10,-12 L-28,-14 L-12,-4 L-26,2 L-8,4 Z" fill="#e9dcc5"/>
  <!-- mandíbula inferior -->
  <path d="M-2,16 C14,18 30,16 44,13 C52,11 58,11 60,13 C56,17 44,21 24,22 C12,23 2,22 -6,20 Z" fill="url(#marfil)" stroke="#9c8869" stroke-width="1"/>
  <!-- boca -->
  <path d="M18,6 C32,9 46,10 58,11 C46,14 32,15 18,13 Z" fill="#4a0d0d"/>
  <path d="M26,8.5 l2,4 l2,-4 M36,9.5 l2,4 l2,-4 M46,10.5 l2,3.5 l2,-3.5" fill="#fff8ec" stroke="#fff8ec" stroke-width=".8"/>
  <!-- cráneo y hocico -->
  <path d="M-6,-17 C6,-25 22,-25 32,-19 C42,-15 58,-13 70,-10 C76,-9 79,-4 76,0 C72,4 58,6 40,7 L18,7 C8,8 0,12 -6,16 Z" fill="url(#marfil)" stroke="#9c8869" stroke-width="1"/>
  <!-- ceja -->
  <path d="M22,-17 C30,-21 38,-19 44,-14 C38,-15 30,-15 24,-12 Z" fill="#cdb894"/>
  <!-- ojo -->
  <ellipse cx="34" cy="-11" rx="5" ry="2.6" fill="#e0242b" filter="url(#brillo)"/>
  <circle cx="35.5" cy="-11.3" r="1" fill="#fff"/>
  <!-- fosa nasal -->
  <path d="M68,-7 q3,-2 5,0" stroke="#7a6548" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <!-- bigotes -->
  <path d="M66,2 C74,12 70,24 54,28 C36,32 18,30 -2,36" stroke="url(#oro)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <path d="M62,-7 C74,-18 70,-32 54,-36 C38,-40 18,-36 0,-44" stroke="url(#oro)" stroke-width="1.5" fill="none" stroke-linecap="round"/>
</g>'''

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Team Nexus">
  <defs>
    <radialGradient id="fondo" cx="50%" cy="45%" r="60%">
      <stop offset="0" stop-color="#2a2016"/>
      <stop offset=".55" stop-color="#120e0a"/>
      <stop offset="1" stop-color="#060504"/>
    </radialGradient>
    <linearGradient id="marfil" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fffaf1"/>
      <stop offset=".55" stop-color="#f1e6d3"/>
      <stop offset="1" stop-color="#cdb894"/>
    </linearGradient>
    <linearGradient id="oro" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe7a3"/>
      <stop offset=".5" stop-color="#d4a857"/>
      <stop offset="1" stop-color="#8f6420"/>
    </linearGradient>
    <filter id="aura" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feColorMatrix in="b" type="matrix" values="1 0 0 0 0.35  0 1 0 0 0.22  0 0 1 0 0.05  0 0 0 .75 0"/>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="brillo" x="-200%" y="-200%" width="500%" height="500%">
      <feGaussianBlur stdDeviation="2.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <circle cx="256" cy="256" r="250" fill="url(#fondo)"/>
  <circle cx="256" cy="256" r="238" fill="none" stroke="#d4a857" stroke-opacity=".55" stroke-width="2"/>
  <circle cx="256" cy="256" r="229" fill="none" stroke="#d4a857" stroke-opacity=".18" stroke-width="1"/>
  <!-- N de Nexus -->
  <g filter="url(#aura)">
    <path d="M184,178 L232,178 L290,270 L290,188 L278,188 L278,178 L328,178 L328,188 L316,188 L316,334 L296,334 L222,218 L222,324 L234,324 L234,334 L184,334 L184,324 L196,324 L196,188 L184,188 Z" fill="url(#oro)"/>
  </g>
  <g filter="url(#aura)">
    <path d="{' '.join(fins)}" fill="#e6d6b8"/>
    <path d="{body}" fill="url(#marfil)" stroke="#9c8869" stroke-width="1.2"/>
    <path d="{' '.join(scales)}" fill="none" stroke="#b9a37f" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
    <path d="{poly(belly)}" fill="none" stroke="#d9c39c" stroke-width="2" opacity=".6"/>
    {tail}
    {head}
  </g>
</svg>'''
open(sys.argv[1], 'w').write(svg)
print('ok', round(ang, 1))
