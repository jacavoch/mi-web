// Textos, colores, imágenes y enlaces que se cambian desde el panel,
// más el concurso actual. Se guarda una copia para pintar al instante.
import { llamar, hayServidor } from './api.js';
import { ponerTextosCambiados, aplicarTextos } from './i18n.js';
import { colorValido, urlSegura } from './util.js';

const CLAVE_COPIA = 'tnx_contenido';

export const VARIABLES_COLOR = {
  fondo: '--fondo',
  superficie: '--superficie',
  texto: '--texto',
  textoSuave: '--texto-suave',
  dorado: '--dorado',
  rojo: '--rojo',
  resplandor: '--resplandor',
};

export const PUNTOS_POR_DEFECTO = { porMinuto: 5, divisor: 100, referidoInvita: 20, referidoInvitado: 20 };

let desfase = 0;
let actual = null;

// Hora del servidor (evita que un reloj mal puesto cambie la cuenta atrás).
export function ahora() {
  return Date.now() + desfase;
}

export function contenidoActual() {
  return actual;
}

export function puntosConfig() {
  const p = (actual && actual.ajustes && actual.ajustes.puntos) || {};
  return { ...PUNTOS_POR_DEFECTO, ...p };
}

function leerCopia() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_COPIA) || 'null');
    return c && typeof c === 'object' && c.ajustes ? c : null;
  } catch {
    return null;
  }
}

function guardarCopia(c) {
  try {
    localStorage.setItem(CLAVE_COPIA, JSON.stringify(c));
  } catch {
    /* sin espacio o bloqueado */
  }
}

// lh3.googleusercontent.com/d/ID → miniatura de Drive como segunda opción.
export function alternativaDrive(url) {
  const m = /^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]+)/.exec(url || '');
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600` : '';
}

export function ponerImagen(img, url) {
  if (img.dataset.original === undefined) img.dataset.original = img.getAttribute('src') || '';
  const original = img.dataset.original;
  const ocultable = img.hasAttribute('data-ocultar-sin-imagen');
  img.onerror = null;
  if (!urlSegura(url)) {
    if (original) img.src = original;
    else img.removeAttribute('src');
    if (ocultable) img.hidden = true;
    return;
  }
  const segunda = alternativaDrive(url);
  img.onerror = () => {
    if (segunda && img.src !== segunda) {
      img.src = segunda;
      return;
    }
    img.onerror = null;
    if (original) img.src = original;
    if (ocultable) img.hidden = true;
  };
  if (ocultable) img.hidden = false;
  img.src = url;
}

export function aplicarEstilo(ajustes) {
  const aj = ajustes || {};
  const raiz = document.documentElement.style;
  Object.entries(VARIABLES_COLOR).forEach(([clave, variable]) => {
    const v = aj.colores && aj.colores[clave];
    if (colorValido(v)) raiz.setProperty(variable, v);
    else raiz.removeProperty(variable);
  });
  const imagenes = aj.imagenes || {};
  document.querySelectorAll('img[data-img]').forEach((img) => ponerImagen(img, imagenes[img.dataset.img]));
  if (urlSegura(imagenes.fondo)) raiz.setProperty('--imagen-fondo', `url("${imagenes.fondo}")`);
  else raiz.removeProperty('--imagen-fondo');
  const enlaces = aj.enlaces || {};
  document.querySelectorAll('a[data-enlace]').forEach((a) => {
    if (a.dataset.original === undefined) a.dataset.original = a.getAttribute('href') || '';
    const u = enlaces[a.dataset.enlace];
    a.href = urlSegura(u) ? u : a.dataset.original;
  });
}

export function aplicarContenido(c) {
  actual = c;
  aplicarEstilo(c.ajustes);
  ponerTextosCambiados(c.textos);
  aplicarTextos();
  document.dispatchEvent(new CustomEvent('tnx:contenido'));
}

// El modo edición aplica cada cambio guardado al momento y actualiza la copia.
export function ponerContenido(c) {
  guardarCopia(c);
  aplicarContenido(c);
}

// estado: 'ok' | 'sin_servidor' | 'sin_conexion'
export async function cargarContenido() {
  const copia = leerCopia();
  if (copia) aplicarContenido(copia);
  else aplicarTextos();
  if (!hayServidor()) {
    if (!copia) actual = { ajustes: { puntos: { ...PUNTOS_POR_DEFECTO } }, textos: {}, ronda: null };
    return { contenido: actual, estado: 'sin_servidor' };
  }
  try {
    const c = await llamar('contenido');
    const t = Date.parse(c.ahora);
    if (Number.isFinite(t)) desfase = t - Date.now();
    const limpio = { ajustes: c.ajustes || {}, textos: c.textos || {}, ronda: c.ronda || null };
    guardarCopia(limpio);
    aplicarContenido(limpio);
    return { contenido: limpio, estado: 'ok' };
  } catch {
    if (!copia) actual = { ajustes: { puntos: { ...PUNTOS_POR_DEFECTO } }, textos: {}, ronda: null };
    return { contenido: actual, estado: 'sin_conexion' };
  }
}

// Recordar el @ del jugador en este dispositivo.
const CLAVE_USUARIO = 'tnx_usuario';
export function usuarioGuardado() {
  try {
    return localStorage.getItem(CLAVE_USUARIO) || '';
  } catch {
    return '';
  }
}
export function guardarUsuario(u) {
  try {
    if (u) localStorage.setItem(CLAVE_USUARIO, u);
    else localStorage.removeItem(CLAVE_USUARIO);
  } catch {
    /* bloqueado */
  }
}
