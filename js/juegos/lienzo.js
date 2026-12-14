// Ayudas para los juegos dibujados en <canvas>.
import { imagenJuego } from './imagenes.js';

export function prepararLienzo(escenario) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lienzo';
  escenario.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const dim = { ancho: 1, alto: 1 };
  function ajustar() {
    const r = escenario.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dim.ancho = Math.max(1, r.width);
    dim.alto = Math.max(1, r.height);
    canvas.width = Math.round(dim.ancho * dpr);
    canvas.height = Math.round(dim.alto * dpr);
    canvas.style.width = `${dim.ancho}px`;
    canvas.style.height = `${dim.alto}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  ajustar();
  const observador = new ResizeObserver(ajustar);
  observador.observe(escenario);
  return {
    canvas,
    ctx,
    dim,
    destruir() {
      observador.disconnect();
      canvas.remove();
    },
  };
}

const FUENTE_EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const sprites = new Map();

// Emoji dibujado una vez en un canvas aparte: luego se copia rápido.
function sprite(emoji, tam) {
  const clave = `${emoji}|${tam}`;
  let c = sprites.get(clave);
  if (!c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const lado = Math.ceil(tam * 1.3);
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(lado * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.font = `${tam}px ${FUENTE_EMOJI}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(emoji, lado / 2, lado / 2 + tam * 0.06);
    sprites.set(clave, c);
  }
  return c;
}

export function dibujarEmoji(ctx, emoji, x, y, tam) {
  const t = Math.max(8, Math.round(tam));
  const lado = Math.ceil(t * 1.3);
  ctx.drawImage(sprite(emoji, t), x - lado / 2, y - lado / 2, lado, lado);
}

// Objeto del juego: la imagen subida por el panel o, si no hay, el emoji.
export function dibujarObjeto(ctx, clave, emoji, x, y, tam) {
  const img = imagenJuego(clave);
  if (!img) {
    dibujarEmoji(ctx, emoji, x, y, tam);
    return;
  }
  const lado = tam * 1.15;
  const r = Math.min(lado / img.naturalWidth, lado / img.naturalHeight);
  const w = img.naturalWidth * r;
  const h = img.naturalHeight * r;
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}

// Bucle de animación con tiempo de juego: se puede pausar sin saltos.
export function bucle(paso) {
  let id = 0;
  let ultimo = 0;
  let activo = false;
  function cuadro(t) {
    if (!activo) return;
    const dt = Math.min(0.05, Math.max(0, (t - ultimo) / 1000));
    ultimo = t;
    paso(dt);
    if (activo) id = requestAnimationFrame(cuadro);
  }
  return {
    iniciar() {
      if (activo) return;
      activo = true;
      ultimo = performance.now();
      id = requestAnimationFrame(cuadro);
    },
    parar() {
      activo = false;
      cancelAnimationFrame(id);
    },
  };
}

// Control horizontal con el dedo, el ratón o las flechas del teclado.
// La posición va de 0 (izquierda) a 1 (derecha).
export function controlHorizontal(canvas) {
  let objetivo = 0.5;
  let izquierda = false;
  let derecha = false;
  const mover = (e) => {
    const r = canvas.getBoundingClientRect();
    objetivo = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const abajo = (e) => {
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* sin captura */
      }
    }
    mover(e);
  };
  const tecla = (valor) => (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      izquierda = valor;
      e.preventDefault();
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      derecha = valor;
      e.preventDefault();
    }
  };
  const teclaAbajo = tecla(true);
  const teclaArriba = tecla(false);
  canvas.addEventListener('pointerdown', abajo);
  canvas.addEventListener('pointermove', mover);
  window.addEventListener('keydown', teclaAbajo);
  window.addEventListener('keyup', teclaArriba);
  return {
    get objetivo() {
      return objetivo;
    },
    poner(v) {
      objetivo = v;
    },
    actualizar(dt, velocidad = 1.3) {
      if (izquierda) objetivo = Math.max(0, objetivo - velocidad * dt);
      if (derecha) objetivo = Math.min(1, objetivo + velocidad * dt);
    },
    destruir() {
      canvas.removeEventListener('pointerdown', abajo);
      canvas.removeEventListener('pointermove', mover);
      window.removeEventListener('keydown', teclaAbajo);
      window.removeEventListener('keyup', teclaArriba);
    },
  };
}

// Textos flotantes («+200», «−500») que suben y se desvanecen.
export function efectos() {
  let lista = [];
  return {
    agregar(texto, x, y, color) {
      lista.push({ texto, x, y, color, vida: 0.9 });
    },
    actualizar(dt) {
      lista.forEach((e) => {
        e.vida -= dt;
        e.y -= 40 * dt;
      });
      lista = lista.filter((e) => e.vida > 0);
    },
    dibujar(ctx) {
      ctx.save();
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lista.forEach((e) => {
        ctx.globalAlpha = Math.min(1, e.vida / 0.5);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.7)';
        ctx.strokeText(e.texto, e.x, e.y);
        ctx.fillStyle = e.color;
        ctx.fillText(e.texto, e.x, e.y);
      });
      ctx.restore();
    },
    limpiar() {
      lista = [];
    },
  };
}

// Colores actuales de la web (se pueden cambiar desde el panel).
export function leerPaleta() {
  const estilo = getComputedStyle(document.documentElement);
  const leer = (v, porDefecto) => estilo.getPropertyValue(v).trim() || porDefecto;
  return {
    fondo: leer('--fondo', '#0b0a09'),
    superficie: leer('--superficie', '#17130e'),
    texto: leer('--texto', '#f3ecdd'),
    dorado: leer('--dorado', '#d9ad55'),
    rojo: leer('--rojo', '#d6402f'),
    resplandor: leer('--resplandor', '#ffc75a'),
  };
}
