// Idioma de la web (ES / EN) y textos editables.
import { TEXTOS } from './textos.js';

const CLAVE_IDIOMA = 'tnx_idioma';
const oyentes = new Set();
let extra = {};
let idioma = elegirIdioma();

function elegirIdioma() {
  try {
    const guardado = localStorage.getItem(CLAVE_IDIOMA);
    if (guardado === 'es' || guardado === 'en') return guardado;
  } catch {
    /* almacenamiento bloqueado */
  }
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'es';
  return /^es\b/i.test(nav) ? 'es' : 'en';
}

export function idiomaActual() {
  return idioma;
}

// Texto sin rellenar, con las {variables} a la vista (lo usa el modo edición).
export function plantilla(clave, lang = idioma) {
  const cambiado = extra[clave] && extra[clave][lang];
  if (cambiado) return cambiado;
  const base = TEXTOS[clave];
  if (!base) return null;
  return base[lang] || base.es || '';
}

export function textoOriginal(clave, lang) {
  const base = TEXTOS[clave];
  return base ? base[lang] || '' : '';
}

export function rellenar(texto, vars) {
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m));
}

export function t(clave, vars) {
  const p = plantilla(clave);
  return p === null ? clave : rellenar(p, vars);
}

export function textosCambiados() {
  return extra;
}

export function ponerTextosCambiados(obj) {
  extra = obj && typeof obj === 'object' ? obj : {};
}

function variables(el) {
  if (!el.dataset.vars) return undefined;
  try {
    return JSON.parse(el.dataset.vars);
  } catch {
    return undefined;
  }
}

export function aplicarTextos(raiz = document) {
  raiz.querySelectorAll('[data-t]').forEach((el) => {
    const p = plantilla(el.dataset.t);
    if (p !== null) el.textContent = rellenar(p, variables(el));
  });
  raiz.querySelectorAll('[data-t-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.tPlaceholder);
  });
  raiz.querySelectorAll('[data-t-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.tAria));
  });
  if (raiz === document) {
    document.documentElement.lang = idioma;
    const titulo = document.querySelector('title[data-t-titulo]');
    if (titulo) document.title = t(titulo.dataset.tTitulo);
    document.querySelectorAll('[data-idioma]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.idioma === idioma));
    });
  }
}

export function cambiarIdioma(nuevo) {
  if (nuevo !== 'es' && nuevo !== 'en') return;
  idioma = nuevo;
  try {
    localStorage.setItem(CLAVE_IDIOMA, nuevo);
  } catch {
    /* almacenamiento bloqueado */
  }
  aplicarTextos();
  oyentes.forEach((fn) => fn(idioma));
}

export function alCambiarIdioma(fn) {
  oyentes.add(fn);
}

// Botones ES / EN con data-idioma.
export function activarBotonesIdioma() {
  document.querySelectorAll('[data-idioma]').forEach((b) => {
    b.addEventListener('click', () => cambiarIdioma(b.dataset.idioma));
  });
}
