// Página principal: pestañas, concurso, reglas, ranking e invitaciones.
import { llamar } from './api.js';
import { t, aplicarTextos, alCambiarIdioma, activarBotonesIdioma, idiomaActual } from './i18n.js';
import { cargarContenido, ahora, puntosConfig, contenidoActual, usuarioGuardado, guardarUsuario } from './contenido.js';
import {
  estadoRonda, partesTiempo, puntosPartida, buscarEnRanking, fechaColombia, formatoNumero,
  normalizarUsuario, limpiarNombre,
} from './util.js';

const $ = (sel) => document.querySelector(sel);
const PESTANAS = ['inicio', 'ranking', 'juegos', 'invita'];
const parametros = new URLSearchParams(location.search);
let pestanaActual = 'inicio';

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Texto que se vuelve a traducir solo al cambiar de idioma.
function ponerTexto(el, clave, vars) {
  el.dataset.t = clave;
  if (vars) el.dataset.vars = JSON.stringify(vars);
  else delete el.dataset.vars;
  el.textContent = t(clave, vars);
}

function ponerMensaje(el, clave, vars, tipo) {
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

function claveError(e) {
  const codigo = e && e.codigo;
  const conocidos = ['usuario_invalido', 'mismo_usuario', 'ronda_inactiva', 'ya_invitado', 'bloqueado', 'sin_servidor', 'sin_conexion'];
  return conocidos.includes(codigo) ? `error.${codigo}` : 'error.general';
}

/* ---------------- Pestañas ---------------- */

function mostrarPestana(nombre, { enfocar = false } = {}) {
  pestanaActual = nombre;
  document.querySelectorAll('[data-seccion]').forEach((s) => {
    s.hidden = s.dataset.seccion !== nombre;
  });
  document.querySelectorAll('[data-pestana]').forEach((a) => {
    if (a.dataset.pestana === nombre) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (nombre === 'ranking') cargarRanking();
  window.scrollTo(0, 0);
  if (enfocar) $('#contenido').focus({ preventScroll: true });
}

window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (!h) mostrarPestana('inicio', { enfocar: true });
  else if (PESTANAS.includes(h)) mostrarPestana(h, { enfocar: true });
});

/* ---------------- Concurso y cuenta atrás ---------------- */

let estadoPintado;

function pintarConcurso() {
  const r = contenidoActual() && contenidoActual().ronda;
  const estado = estadoRonda(r, ahora());
  estadoPintado = estado;
  const nombre = $('#concurso-nombre');
  nombre.textContent = r ? r.nombre : '';
  nombre.hidden = !r || !r.nombre;
  const claves = { proxima: 'concurso.empieza', activa: 'concurso.termina', terminada: 'concurso.terminado' };
  ponerTexto($('#concurso-estado'), claves[estado] || 'concurso.sin');
  $('#cuenta').hidden = estado !== 'proxima' && estado !== 'activa';
  $('#concurso-nota').hidden = estado !== 'terminada';
  const fechas = $('#concurso-fechas');
  fechas.hidden = !r;
  if (r) {
    const idioma = idiomaActual();
    ponerTexto(fechas, 'concurso.fechas', { inicio: fechaColombia(r.inicio, idioma), fin: fechaColombia(r.fin, idioma) });
  }
  tic();
}

function tic() {
  const r = contenidoActual() && contenidoActual().ronda;
  const estado = estadoRonda(r, ahora());
  if (estado !== estadoPintado) {
    pintarConcurso();
    return;
  }
  if (estado !== 'proxima' && estado !== 'activa') return;
  const objetivo = Date.parse(estado === 'proxima' ? r.inicio : r.fin);
  const p = partesTiempo(objetivo - ahora());
  const dos = (n) => String(n).padStart(2, '0');
  $('#cuenta-dias').textContent = String(p.dias);
  $('#cuenta-horas').textContent = dos(p.horas);
  $('#cuenta-minutos').textContent = dos(p.minutos);
  $('#cuenta-segundos').textContent = dos(p.segundos);
}

/* ---------------- Reglas con los valores del servidor ---------------- */

function pintarReglas() {
  const p = puntosConfig();
  const idioma = idiomaActual();
  const ejemplo = 25200;
  ponerTexto($('#regla-juegos'), p.divisor === 100 ? 'puntos.juegos_100' : 'puntos.juegos_div', {
    ejemplo: formatoNumero(ejemplo, idioma),
    resultado: formatoNumero(puntosPartida(ejemplo, p.divisor), idioma),
    porMinuto: formatoNumero(p.porMinuto, idioma),
    divisor: formatoNumero(p.divisor, idioma),
  });
  ponerTexto($('#regla-invita'), 'puntos.invita', {
    invita: formatoNumero(p.referidoInvita, idioma),
    invitado: formatoNumero(p.referidoInvitado, idioma),
  });
}

/* ---------------- Ranking ---------------- */

let ranking = null;
let estadoRanking = 'cargando';
let cargadoEn = 0;
let cargando = null;
const abiertos = new Set();

function cargarRanking(forzar = false) {
  if (cargando) return cargando;
  if (!forzar && ranking && Date.now() - cargadoEn < 30000) {
    pintarRanking();
    return Promise.resolve();
  }
  if (!ranking) {
    estadoRanking = 'cargando';
    pintarRanking();
  }
  cargando = llamar('ranking')
    .then((r) => {
      ranking = r;
      cargadoEn = Date.now();
      estadoRanking = 'ok';
    })
    .catch((e) => {
      estadoRanking = e && e.codigo === 'sin_servidor' ? 'sin_servidor' : 'error';
    })
    .finally(() => {
      cargando = null;
      pintarRanking();
    });
  return cargando;
}

function desglose(j) {
  const idioma = idiomaActual();
  const dl = crear('dl', 'desglose');
  const partes = [
    ['ranking.juegos', j.juegos],
    ['ranking.directos', j.directos],
    ['ranking.referidos', j.referidos],
  ];
  if (j.ajustes) partes.push(['ranking.ajustes', j.ajustes]);
  partes.push(['ranking.invitados', j.invitados || 0]);
  partes.forEach(([clave, valor]) => {
    const caja = crear('div');
    caja.append(crear('dt', '', t(clave)), crear('dd', '', formatoNumero(valor || 0, idioma)));
    dl.append(caja);
  });
  return dl;
}

const MEDALLAS = { 1: '🥇', 2: '🥈', 3: '🥉' };

function filaRanking(j, yo) {
  const li = crear('li', 'fila');
  if (j.puesto <= 3) li.classList.add('podio');
  if (yo && j.usuario === yo) li.classList.add('tu');
  const boton = crear('button', 'fila-boton');
  boton.type = 'button';
  const puesto = crear('span', 'fila-puesto');
  if (MEDALLAS[j.puesto]) {
    puesto.classList.add('medalla');
    puesto.textContent = MEDALLAS[j.puesto];
    puesto.setAttribute('aria-label', String(j.puesto));
  } else {
    puesto.textContent = String(j.puesto);
  }
  const nombre = crear('span', 'fila-nombre');
  const principal = crear('b', '', j.nombre || `@${j.usuario}`);
  if (yo && j.usuario === yo) principal.append(crear('span', 'etiqueta-tu', t('ranking.tu')));
  nombre.append(principal);
  if (j.nombre) nombre.append(crear('small', '', `@${j.usuario}`));
  const puntos = crear('span', 'fila-puntos', formatoNumero(j.total, idiomaActual()));
  boton.append(puesto, nombre, puntos);
  const detalle = crear('div', 'fila-detalle');
  detalle.id = `detalle-${j.usuario}`;
  detalle.append(desglose(j));
  const abierto = abiertos.has(j.usuario);
  detalle.hidden = !abierto;
  boton.setAttribute('aria-expanded', String(abierto));
  boton.setAttribute('aria-controls', detalle.id);
  boton.addEventListener('click', () => {
    const ahoraAbierto = boton.getAttribute('aria-expanded') !== 'true';
    boton.setAttribute('aria-expanded', String(ahoraAbierto));
    detalle.hidden = !ahoraAbierto;
    if (ahoraAbierto) abiertos.add(j.usuario);
    else abiertos.delete(j.usuario);
  });
  li.append(boton, detalle);
  return li;
}

function tarjetaResultado(j, total) {
  const caja = $('#ranking-resultado');
  caja.replaceChildren();
  if (!j) {
    caja.hidden = true;
    return;
  }
  caja.hidden = false;
  caja.append(
    crear('p', 'resultado-puesto', MEDALLAS[j.puesto] ? `${MEDALLAS[j.puesto]} #${j.puesto}` : `#${j.puesto}`),
    crear('p', 'resultado-nombre', j.nombre ? `${j.nombre} · @${j.usuario}` : `@${j.usuario}`),
    crear('p', 'suave pequeno', t('ranking.puesto', { puesto: j.puesto, total })),
    crear('p', 'resultado-total', `${formatoNumero(j.total, idiomaActual())} ${t('ranking.puntos')}`),
    desglose(j),
  );
}

function pintarRanking() {
  const lista = $('#ranking-lista');
  const mensaje = $('#ranking-mensaje');
  const tabla = $('#ranking');
  lista.replaceChildren();
  mensaje.replaceChildren();
  const r = ranking && ranking.ronda;
  ponerTexto($('#ranking-titulo'), r && estadoRonda(r, ahora()) === 'terminada' ? 'ranking.final' : 'ranking.titulo');
  $('#ranking-ronda').textContent = r ? r.nombre : '';
  $('#ranking-actualizado').textContent = '';
  if (estadoRanking === 'cargando' || estadoRanking === 'sin_servidor' || (estadoRanking === 'error' && !ranking)) {
    tabla.hidden = true;
    tarjetaResultado(null);
    const claves = { cargando: 'ranking.cargando', sin_servidor: 'error.sin_servidor', error: 'ranking.error' };
    mensaje.append(crear('p', '', t(claves[estadoRanking])));
    if (estadoRanking === 'error') {
      const reintentar = crear('button', 'boton secundario pequeno', t('ranking.reintentar'));
      reintentar.type = 'button';
      reintentar.addEventListener('click', () => cargarRanking(true));
      mensaje.append(reintentar);
    }
    return;
  }
  const todos = (ranking && ranking.jugadores) || [];
  const yo = usuarioGuardado();
  const consulta = $('#buscar').value.trim();
  const encontrados = buscarEnRanking(todos, consulta);
  if (!todos.length) {
    tabla.hidden = true;
    tarjetaResultado(null);
    mensaje.append(crear('p', '', t(r ? 'ranking.vacio' : 'concurso.sin')));
    return;
  }
  tabla.hidden = encontrados.length === 0;
  if (consulta && !encontrados.length) mensaje.append(crear('p', '', t('ranking.no_encontrado', { q: consulta })));
  const exacto = normalizarUsuario(consulta);
  let destacado = null;
  if (consulta) {
    if (encontrados.length === 1 || (encontrados[0] && encontrados[0].usuario === exacto)) destacado = encontrados[0];
  } else if (yo) {
    destacado = todos.find((j) => j.usuario === yo) || null;
  }
  tarjetaResultado(destacado, todos.length);
  const fragmento = document.createDocumentFragment();
  encontrados.forEach((j) => fragmento.append(filaRanking(j, yo)));
  lista.append(fragmento);
  const cuando = Date.parse(ranking.actualizado);
  if (Number.isFinite(cuando)) {
    const hora = new Intl.DateTimeFormat(idiomaActual() === 'en' ? 'en-US' : 'es-CO', { hour: 'numeric', minute: '2-digit' }).format(cuando);
    $('#ranking-actualizado').textContent = t('ranking.actualizado', { hora });
  }
}

$('#buscar').addEventListener('input', () => pintarRanking());

setInterval(() => {
  if (!document.hidden && pestanaActual === 'ranking') cargarRanking(true);
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && pestanaActual === 'ranking') cargarRanking();
});

/* ---------------- Invitaciones ---------------- */

const formInvita = $('#form-invita');
const botonInvita = formInvita.querySelector('button[type="submit"]');
const mensajeInvita = $('#invita-mensaje');

function marcarCampo(input, invalido) {
  const caja = input.closest('.arroba') || input;
  caja.classList.toggle('invalido', invalido);
  input.setAttribute('aria-invalid', String(invalido));
}

formInvita.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const campos = formInvita.elements;
  const invitado = normalizarUsuario(campos.invitado.value);
  const por = normalizarUsuario(campos.invitadoPor.value);
  marcarCampo(campos.invitado, !invitado);
  marcarCampo(campos.invitadoPor, !por);
  if (!invitado || !por) {
    ponerMensaje(mensajeInvita, 'error.usuario_invalido', null, 'error');
    return;
  }
  if (invitado === por) {
    marcarCampo(campos.invitadoPor, true);
    ponerMensaje(mensajeInvita, 'error.mismo_usuario', null, 'error');
    return;
  }
  ponerMensaje(mensajeInvita, null);
  botonInvita.disabled = true;
  botonInvita.textContent = t('invita.enviando');
  try {
    const r = await llamar('referido', { invitado, invitadoPor: por, nombre: limpiarNombre(campos.nombre.value) });
    ponerMensaje(mensajeInvita, 'invita.ok', { invitado: r.puntosInvitado, invita: r.puntosInvitador, por }, 'ok');
    guardarUsuario(invitado);
    if (!$('#mi-usuario').value) {
      $('#mi-usuario').value = invitado;
      pintarEnlace();
    }
    cargadoEn = 0;
  } catch (e) {
    ponerMensaje(mensajeInvita, claveError(e), null, 'error');
  } finally {
    botonInvita.disabled = false;
    botonInvita.textContent = t('invita.enviar');
  }
});

['invitado', 'invitadoPor'].forEach((nombre) => {
  formInvita.elements[nombre].addEventListener('input', (ev) => marcarCampo(ev.target, false));
});

// En los campos con @ delante no hace falta escribir otra @.
document.querySelectorAll('.arroba input').forEach((input) => {
  input.addEventListener('input', () => {
    if (/^[@\s]/.test(input.value)) input.value = input.value.replace(/^[@\s]+/, '');
  });
  input.addEventListener('blur', () => {
    const u = normalizarUsuario(input.value);
    if (u) input.value = u;
  });
});

function enlaceInvitacion(usuario) {
  const url = new URL(location.href);
  url.pathname = url.pathname.replace(/index\.html$/, '');
  url.search = `?ref=${encodeURIComponent(usuario)}`;
  url.hash = 'invita';
  return url.toString();
}

function pintarEnlace() {
  const u = normalizarUsuario($('#mi-usuario').value);
  const caja = $('#enlace-invitar');
  caja.hidden = !u;
  caja.textContent = u ? enlaceInvitacion(u) : '';
  $('#copiar').disabled = !u;
  $('#compartir').disabled = !u;
  ponerMensaje($('#copiar-mensaje'), null);
}

$('#mi-usuario').addEventListener('input', pintarEnlace);

$('#copiar').addEventListener('click', async () => {
  const u = normalizarUsuario($('#mi-usuario').value);
  if (!u) return;
  const texto = enlaceInvitacion(u);
  let copiado = false;
  try {
    await navigator.clipboard.writeText(texto);
    copiado = true;
  } catch {
    const seleccion = window.getSelection();
    const rango = document.createRange();
    rango.selectNodeContents($('#enlace-invitar'));
    seleccion.removeAllRanges();
    seleccion.addRange(rango);
    try {
      copiado = document.execCommand('copy');
    } catch {
      copiado = false;
    }
  }
  if (copiado) {
    guardarUsuario(u);
    ponerMensaje($('#copiar-mensaje'), 'invita.copiado', null, 'ok');
  }
});

if (navigator.share) {
  $('#compartir').hidden = false;
  $('#compartir').addEventListener('click', () => {
    const u = normalizarUsuario($('#mi-usuario').value);
    if (!u) return;
    guardarUsuario(u);
    navigator.share({ title: 'Team NEXUS 🐉', text: t('invita.mensaje'), url: enlaceInvitacion(u) }).catch(() => {});
  });
}

function prepararInvitacion() {
  let ref = normalizarUsuario(parametros.get('ref'));
  try {
    if (ref) sessionStorage.setItem('tnx_ref', ref);
    else ref = normalizarUsuario(sessionStorage.getItem('tnx_ref'));
  } catch {
    /* almacenamiento bloqueado */
  }
  const campos = formInvita.elements;
  if (ref) campos.invitadoPor.value = ref;
  const yo = usuarioGuardado();
  if (yo && yo !== ref) campos.invitado.value = yo;
  if (yo) $('#mi-usuario').value = yo;
  pintarEnlace();
  return ref;
}

/* ---------------- Arranque ---------------- */

function repintar() {
  pintarConcurso();
  pintarReglas();
  if (ranking || estadoRanking !== 'cargando') pintarRanking();
}

async function arrancar() {
  activarBotonesIdioma();
  alCambiarIdioma(repintar);
  document.addEventListener('tnx:contenido', repintar);
  const ref = prepararInvitacion();
  const h = location.hash.slice(1);
  mostrarPestana(PESTANAS.includes(h) ? h : ref ? 'invita' : 'inicio');
  repintar();
  setInterval(tic, 1000);

  const { estado } = await cargarContenido();
  const aviso = $('#aviso');
  if (estado === 'ok') {
    aviso.hidden = true;
  } else {
    ponerTexto(aviso, estado === 'sin_servidor' ? 'aviso.sin_servidor' : 'aviso.sin_conexion');
    aviso.hidden = false;
  }
  repintar();

  if (parametros.has('editar')) {
    import('./editor.js')
      .then((m) => m.iniciarEditor())
      .catch((e) => console.error('No se pudo abrir el modo edición', e));
  }
}

aplicarTextos();
arrancar();
