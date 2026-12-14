// Conexión con el servidor (Google Apps Script).
// Todas las peticiones van por POST con texto plano para evitar la
// comprobación previa de CORS, que Apps Script no admite.
import { API_URL } from './config.js';

export class ErrorApi extends Error {
  constructor(codigo) {
    super(codigo);
    this.codigo = codigo;
  }
}

export function hayServidor() {
  return Boolean(API_URL);
}

export async function llamar(accion, datos = {}, { tiempo = 30000 } = {}) {
  if (!API_URL) throw new ErrorApi('sin_servidor');
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), tiempo);
  let respuesta;
  try {
    respuesta = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...datos, accion }),
      credentials: 'omit',
      signal: control.signal,
    });
  } catch {
    throw new ErrorApi('sin_conexion');
  } finally {
    clearTimeout(reloj);
  }
  let json;
  try {
    json = await respuesta.json();
  } catch {
    throw new ErrorApi('sin_conexion');
  }
  if (!json || json.ok !== true) throw new ErrorApi((json && json.error) || 'error_interno');
  return json;
}

// Para avisos al salir de la página: no espera la respuesta.
export function avisar(accion, datos = {}) {
  if (!API_URL) return;
  try {
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...datos, accion }),
      credentials: 'omit',
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* el navegador no lo permite: el servidor cerrará la sesión solo */
  }
}
