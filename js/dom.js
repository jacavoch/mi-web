// Pequeñas ayudas para crear elementos y textos traducibles.
import { t } from './i18n.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);

export function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined && texto !== null) el.textContent = texto;
  return el;
}

// Texto que se vuelve a traducir solo al cambiar de idioma.
export function ponerTexto(el, clave, vars) {
  el.dataset.t = clave;
  if (vars) el.dataset.vars = JSON.stringify(vars);
  else delete el.dataset.vars;
  el.textContent = t(clave, vars);
  return el;
}

export function crearTexto(etiqueta, clase, clave, vars) {
  return ponerTexto(crear(etiqueta, clase), clave, vars);
}

export function ponerMensaje(el, clave, vars, tipo) {
  el.classList.remove('ok', 'error');
  if (!clave) {
    delete el.dataset.t;
    delete el.dataset.vars;
    el.textContent = '';
    return;
  }
  if (tipo) el.classList.add(tipo);
  ponerTexto(el, clave, vars);
}
