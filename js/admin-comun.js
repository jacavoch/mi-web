// Lo que comparten el panel (admin.html) y el modo edición (index.html?editar=1).
import { llamar, ErrorApi } from './api.js';
import { isoDesdeLocalColombia, localColombiaDesdeIso } from './util.js';

const CLAVE_SESION = 'tnx_admin';

export function sesionGuardada() {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null');
    return s && /^[a-f0-9]{64}$/.test(s.token) ? s : null;
  } catch {
    return null;
  }
}

export function guardarSesion(s) {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify({
      token: s.token, usuario: s.usuario, permisos: s.permisos || [], propietario: Boolean(s.propietario),
    }));
  } catch {
    /* almacenamiento bloqueado */
  }
}

export function borrarSesion() {
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    /* almacenamiento bloqueado */
  }
}

// Llamada con la sesión del panel. Si caducó, la olvida.
export async function llamarAdmin(accion, datos = {}) {
  const s = sesionGuardada();
  if (!s) throw new ErrorApi('sesion_caducada');
  try {
    return await llamar(accion, { ...datos, token: s.token });
  } catch (e) {
    if (e && e.codigo === 'sesion_caducada') borrarSesion();
    throw e;
  }
}

export const PERMISOS = [
  { id: 'textos', nombre: 'Textos', descripcion: 'Cambiar los textos de la web, en español y en inglés.' },
  { id: 'diseno', nombre: 'Diseño', descripcion: 'Colores, logo, imágenes y enlace de TikTok.' },
  { id: 'puntos', nombre: 'Puntos', descripcion: 'Sumar o quitar puntos a un @ (directos y ajustes).' },
  { id: 'moderar', nombre: 'Moderar', descripcion: 'Ver jugadores, anular partidas, invitaciones o puntos y bloquear @.' },
  { id: 'concurso', nombre: 'Concurso', descripcion: 'Fechas del concurso, concurso nuevo y valores de puntos.' },
  { id: 'usuarios', nombre: 'Usuarios', descripcion: 'Crear y editar usuarios del panel y la clave de conexión del socio.' },
];

const ERRORES = {
  credenciales: 'Usuario o contraseña incorrectos.',
  bloqueado_temporal: 'Demasiados intentos fallidos. Espera 15 minutos y vuelve a probar.',
  sesion_caducada: 'Tu sesión caducó. Vuelve a entrar.',
  sin_permiso: 'Tu usuario no tiene permiso para hacer esto.',
  codigo_incorrecto: 'El código no es correcto. Míralo en la pestaña «Instalación» de la hoja de Google.',
  ya_instalado: 'El panel ya está instalado. Entra con tu usuario.',
  usuario_invalido: 'Ese usuario no es válido: usa de 2 a 24 letras, números, puntos o guiones bajos.',
  clave_corta: 'La contraseña debe tener al menos 8 caracteres.',
  clave_larga: 'La contraseña es demasiado larga.',
  propietario_protegido: 'El administrador principal no se puede cambiar ni borrar.',
  no_a_ti_mismo: 'No puedes borrar tu propio usuario.',
  no_encontrado: 'No se encontró.',
  puntos_invalidos: 'Escribe un número entero distinto de 0 (en negativo para quitar), hasta 1.000.000.',
  tipo_invalido: 'Tipo no válido.',
  sin_ronda: 'Primero crea un concurso.',
  fechas_invalidas: 'Revisa las fechas: el final debe ser después del inicio y, en un concurso nuevo, en el futuro.',
  valor_invalido: 'Algún valor no es válido.',
  ya_anulado: 'Eso ya estaba anulado.',
  clave_invalida: 'Clave de texto no válida.',
  imagen_grande: 'La imagen es demasiado grande.',
  imagen_invalida: 'La imagen no es válida.',
  sin_servidor: 'La web aún no está conectada al servidor de Google.',
  sin_conexion: 'No hay conexión con el servidor. Inténtalo de nuevo.',
  ocupado: 'El servidor está ocupado. Inténtalo de nuevo en unos segundos.',
  error_interno: 'Error en el servidor. Inténtalo de nuevo; si sigue pasando, avisa al dueño.',
};

export function mensajeError(e) {
  const codigo = e && e.codigo;
  return ERRORES[codigo] || `Algo salió mal (${codigo || 'error desconocido'}).`;
}

// Reduce una imagen en el navegador antes de subirla.
// Devuelve { datos (base64 sin prefijo), tipo, nombre }.
export async function prepararImagen(archivo, { lado = 1600, transparente = false } = {}) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(archivo.type)) throw new ErrorApi('tipo_invalido');
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((resolver, rechazar) => {
      const i = new Image();
      i.onload = () => resolver(i);
      i.onerror = () => rechazar(new ErrorApi('imagen_invalida'));
      i.src = url;
    });
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * escala));
    const alto = Math.max(1, Math.round(img.naturalHeight * escala));
    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!transparente) {
      ctx.fillStyle = '#0b0a09';
      ctx.fillRect(0, 0, ancho, alto);
    }
    ctx.drawImage(img, 0, 0, ancho, alto);
    const tipo = transparente ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((resolver) => canvas.toBlob(resolver, tipo, 0.86));
    if (!blob) throw new ErrorApi('imagen_invalida');
    const datos = await new Promise((resolver, rechazar) => {
      const lector = new FileReader();
      lector.onload = () => resolver(String(lector.result).replace(/^data:[^,]*,/, ''));
      lector.onerror = () => rechazar(new ErrorApi('imagen_invalida'));
      lector.readAsDataURL(blob);
    });
    const base = (archivo.name || 'imagen').replace(/\.[^.]+$/, '').slice(0, 60);
    return { datos, tipo, nombre: `${base}.${tipo === 'image/png' ? 'png' : 'jpg'}` };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Formularios de fechas del concurso (campos nombre, inicio y fin, en hora de Colombia).
export function ponerFechas(form, inicioIso, finIso) {
  form.elements.inicio.value = localColombiaDesdeIso(inicioIso);
  form.elements.fin.value = localColombiaDesdeIso(finIso);
}

export function leerFechas(form) {
  const inicio = isoDesdeLocalColombia(form.elements.inicio.value);
  const fin = isoDesdeLocalColombia(form.elements.fin.value);
  if (!inicio || !fin) return { error: 'Elige la fecha y la hora de inicio y de fin.' };
  if (Date.parse(fin) <= Date.parse(inicio)) return { error: 'El final debe ser después del inicio.' };
  return { inicio, fin, nombre: form.elements.nombre.value.trim() };
}

// Para un concurso nuevo: desde esta hora en punto y durante 30 días.
export function fechasPorDefecto() {
  const inicio = new Date();
  inicio.setUTCMinutes(0, 0, 0);
  return [inicio.toISOString(), new Date(inicio.getTime() + 30 * 86400000).toISOString()];
}

export const AVISO_CONCURSO_NUEVO = (nombre) =>
  `¿Empezar el concurso «${nombre}»?\n\nLos puntos de todos empiezan de 0. El concurso actual queda guardado y se puede consultar su ranking.`;
