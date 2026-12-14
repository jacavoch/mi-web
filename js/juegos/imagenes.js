// Imágenes que los administradores pueden subir para los objetos de los
// juegos (modo edición → Imágenes). Si no hay imagen, se ve el emoji.
import { contenidoActual, alternativaDrive } from '../contenido.js';
import { urlSegura } from '../util.js';

const FIGURAS_MEMORIA = ['🐉', '🎁', '💎', '👑', '🔥', '⚡', '🪙', '🌙'];

export const OBJETOS_JUEGOS = [
  { clave: 'juego_regalo', nombre: 'Regalo', juegos: 'Atrapa los regalos', emoji: '🎁' },
  { clave: 'juego_diamante', nombre: 'Diamante', juegos: 'Atrapa los regalos', emoji: '💎' },
  { clave: 'juego_bomba', nombre: 'Bomba', juegos: 'Atrapa los regalos y Reflejos', emoji: '💣' },
  { clave: 'juego_cofre', nombre: 'Cofre', juegos: 'Atrapa los regalos', emoji: '🧰' },
  { clave: 'juego_dragon', nombre: 'Dragón', juegos: 'Esquiva al dragón y Reflejos', emoji: '🐉' },
  { clave: 'juego_moneda', nombre: 'Moneda', juegos: 'Esquiva al dragón', emoji: '🪙' },
  { clave: 'juego_fuego', nombre: 'Bola de fuego', juegos: 'Esquiva al dragón', emoji: '🔥' },
  { clave: 'juego_jugador', nombre: 'Tu ficha', juegos: 'Esquiva al dragón', emoji: '🛡️' },
  ...FIGURAS_MEMORIA.map((emoji, i) => ({ clave: `juego_carta${i + 1}`, nombre: `Carta ${i + 1}`, juegos: 'Memoria', emoji })),
  { clave: 'juego_dorso', nombre: 'Dorso de las cartas', juegos: 'Memoria', emoji: 'N' },
];

export { FIGURAS_MEMORIA };

const cargadas = new Map();

function urlDe(clave) {
  const c = contenidoActual();
  const u = c && c.ajustes && c.ajustes.imagenes && c.ajustes.imagenes[clave];
  return urlSegura(u) ? u : '';
}

// Imagen ya descargada para ese objeto, o null para usar el emoji.
export function imagenJuego(clave) {
  const url = urlDe(clave);
  if (!url) return null;
  let e = cargadas.get(clave);
  if (!e || e.url !== url) {
    const img = new Image();
    img.decoding = 'async';
    e = { url, img, lista: false };
    const entrada = e;
    // Se resuelve al cargar o al fallar del todo (para no esperar siempre).
    e.promesa = new Promise((resolver) => {
      img.onload = () => {
        entrada.lista = true;
        resolver();
      };
      img.onerror = () => {
        const otra = alternativaDrive(url);
        if (otra && img.src !== otra) img.src = otra;
        else resolver();
      };
    });
    img.src = url;
    cargadas.set(clave, e);
  }
  return e.lista ? e.img : null;
}

// Empieza a descargar las imágenes; la promesa avisa cuando ya están.
export function precargar(claves) {
  return Promise.all(claves.map((c) => {
    imagenJuego(c);
    const e = cargadas.get(c);
    return e && e.url === urlDe(c) ? e.promesa : null;
  }));
}

// Para los juegos hechos con HTML: <img> si hay imagen, si no el emoji.
export function rellenarConObjeto(el, clave, emoji) {
  const img = imagenJuego(clave);
  if (img) {
    const nueva = document.createElement('img');
    nueva.src = img.currentSrc || img.src;
    nueva.alt = '';
    nueva.draggable = false;
    nueva.className = 'objeto-imagen';
    el.replaceChildren(nueva);
  } else {
    el.textContent = emoji;
  }
}
