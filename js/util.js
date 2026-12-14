// Funciones puras compartidas por la web, los juegos y el panel.

// Mismas reglas que el servidor: letras, números, puntos y guiones bajos, 2–24.
export function normalizarUsuario(valor) {
  const u = String(valor ?? '').trim().replace(/^@+/, '').toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(u) ? u : '';
}

export function limpiarNombre(valor) {
  return String(valor ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
}

export function estadoRonda(ronda, ahoraMs) {
  if (!ronda) return null;
  if (ahoraMs < Date.parse(ronda.inicio)) return 'proxima';
  if (ahoraMs > Date.parse(ronda.fin)) return 'terminada';
  return 'activa';
}

export function partesTiempo(ms) {
  let s = Math.max(0, Math.floor(ms / 1000));
  const dias = Math.floor(s / 86400); s -= dias * 86400;
  const horas = Math.floor(s / 3600); s -= horas * 3600;
  const minutos = Math.floor(s / 60);
  return { dias, horas, minutos, segundos: s - minutos * 60 };
}

export function puntosPartida(puntuacion, divisor) {
  return Math.floor(puntuacion / (divisor || 100));
}

function sinTildes(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Filtra por @ o nombre. La coincidencia exacta del @ va primero.
export function buscarEnRanking(lista, consulta) {
  const q = sinTildes(consulta).replace(/^@+/, '');
  if (!q) return lista.slice();
  const encontrados = lista.filter((j) => j.usuario.includes(q) || sinTildes(j.nombre).includes(q));
  return encontrados.sort((a, b) => (b.usuario === q) - (a.usuario === q));
}

// Colombia está en UTC−5 todo el año (sin horario de verano).
const DESFASE_COLOMBIA = -5 * 3600 * 1000;

export function isoDesdeLocalColombia(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(valor || ''));
  if (!m) return '';
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - DESFASE_COLOMBIA;
  return new Date(utc).toISOString();
}

export function localColombiaDesdeIso(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return new Date(t + DESFASE_COLOMBIA).toISOString().slice(0, 16);
}

export function fechaColombia(iso, idioma) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CO', {
    timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(t);
}

export function colorValido(v) {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

export function urlSegura(v) {
  return typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>\\]+$/.test(v);
}

export function formatoNumero(n, idioma) {
  return new Intl.NumberFormat(idioma === 'en' ? 'en-US' : 'es-CO').format(n);
}
