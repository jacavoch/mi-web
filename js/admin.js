// Panel de administración (solo en español).
import { llamar, hayServidor } from './api.js';
import {
  sesionGuardada, guardarSesion, borrarSesion, llamarAdmin, mensajeError, PERMISOS,
  ponerFechas, leerFechas, fechasPorDefecto, AVISO_CONCURSO_NUEVO,
} from './admin-comun.js';
import {
  normalizarUsuario, fechaColombia, estadoRonda, partesTiempo, formatoNumero, puntosPartida, buscarEnRanking,
} from './util.js';
import { $, crear } from './dom.js';

const SECCIONES = ['resumen', 'concurso', 'puntos', 'jugadores', 'ranking', 'usuarios', 'registro', 'cuenta'];
const VISTAS = ['cargando', 'vista-sin-servidor', 'vista-error', 'vista-instalar', 'vista-login', 'vista-panel'];
const ESTADOS = { proxima: 'Próximo', activa: 'Activo', terminada: 'Terminado' };
const NOMBRES_JUEGO = { regalos: 'Atrapa los regalos', memoria: 'Memoria', dragon: 'Esquiva al dragón', reflejos: 'Reflejos' };

let yo = null;
let rondas = null;
let rondaElegida = '';
let rankingActual = [];
let usuarioEditando = '';

const sinTildes = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tiene = (permiso) => Boolean(yo && yo.permisos && yo.permisos.includes(permiso));
const fmt = (n) => formatoNumero(Number(n) || 0, 'es');
const fecha = (iso) => (iso ? fechaColombia(iso, 'es') : '—');

/* ---------------- Utilidades de pantalla ---------------- */

function mostrarVista(id) {
  VISTAS.forEach((v) => {
    $(`#${v}`).hidden = v !== id;
  });
}

function toast(texto, error = false) {
  const t = $('#toast');
  t.textContent = texto;
  t.classList.toggle('error', error);
  t.hidden = false;
  clearTimeout(toast.reloj);
  toast.reloj = setTimeout(() => {
    t.hidden = true;
  }, 4000);
}

function mensaje(form, texto, tipo) {
  const m = form.querySelector('.mensaje');
  m.textContent = texto || '';
  m.classList.remove('ok', 'error');
  if (tipo) m.classList.add(tipo);
}

async function conBoton(boton, fn) {
  boton.disabled = true;
  try {
    return await fn();
  } finally {
    boton.disabled = false;
  }
}

function botonPequeno(texto, alPulsar, clase = 'boton secundario pequeno') {
  const b = crear('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', alPulsar);
  return b;
}

function chip(texto, clase = '') {
  return crear('span', `chip ${clase}`.trim(), texto);
}

function vacio(texto) {
  return crear('p', 'suave', texto);
}

function tabla(columnas, filas) {
  const envoltura = crear('div', 'tabla-scroll');
  const t = crear('table', 'tabla');
  const cabeza = crear('tr');
  columnas.forEach((c) => cabeza.append(crear('th', c.num ? 'num' : '', c.titulo)));
  const thead = crear('thead');
  thead.append(cabeza);
  const tbody = crear('tbody');
  filas.forEach((f) => tbody.append(f));
  t.append(thead, tbody);
  envoltura.append(t);
  return envoltura;
}

function celda(contenido, num = false) {
  const td = crear('td', num === true ? 'num' : num || '');
  if (contenido instanceof Node) td.append(contenido);
  else td.textContent = contenido === undefined || contenido === null ? '' : String(contenido);
  return td;
}

// Si la sesión caducó, vuelve a la pantalla de entrar.
function errorAdmin(e, form) {
  if (e && e.codigo === 'sesion_caducada') {
    irALogin(mensajeError(e));
    return;
  }
  if (form) mensaje(form, mensajeError(e), 'error');
  else toast(mensajeError(e), true);
}

/* ---------------- Arranque, instalación y acceso ---------------- */

async function arrancar() {
  if (!hayServidor()) {
    mostrarVista('vista-sin-servidor');
    return;
  }
  mostrarVista('cargando');
  const s = sesionGuardada();
  if (s) {
    try {
      const r = await llamarAdmin('admin_yo');
      yo = r;
      guardarSesion({ ...s, ...r });
      entrarPanel();
      return;
    } catch (e) {
      if (e.codigo !== 'sesion_caducada') {
        mostrarError(e);
        return;
      }
    }
  }
  try {
    const r = await llamar('admin_estado');
    if (r.instalado) irALogin();
    else mostrarVista('vista-instalar');
  } catch (e) {
    mostrarError(e);
  }
}

function mostrarError(e) {
  $('#error-texto').textContent = mensajeError(e);
  mostrarVista('vista-error');
}

function irALogin(aviso) {
  yo = null;
  rondas = null;
  rondaElegida = '';
  rankingActual = [];
  usuarioEditando = '';
  $('#ficha-jugador').replaceChildren();
  $('#clave-socio').hidden = true;
  $('#mi-sesion').hidden = true;
  mostrarVista('vista-login');
  mensaje($('#vista-login'), aviso || '', aviso ? 'error' : null);
}

$('#reintentar').addEventListener('click', arrancar);

$('#vista-instalar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  const usuario = normalizarUsuario(d.usuario.value);
  if (!d.codigo.value.trim()) return mensaje(f, 'Escribe el código de instalación.', 'error');
  if (!usuario) return mensaje(f, mensajeError({ codigo: 'usuario_invalido' }), 'error');
  if (d.clave.value.length < 8) return mensaje(f, mensajeError({ codigo: 'clave_corta' }), 'error');
  if (d.clave.value !== d.clave2.value) return mensaje(f, 'Las dos contraseñas no coinciden.', 'error');
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      const r = await llamar('admin_instalar', { codigo: d.codigo.value.trim(), usuario, clave: d.clave.value });
      guardarSesion(r);
      yo = r;
      f.reset();
      entrarPanel();
      toast('¡Panel instalado! Ya eres el administrador principal.');
    } catch (e) {
      if (e.codigo === 'ya_instalado') irALogin(mensajeError(e));
      else mensaje(f, mensajeError(e), 'error');
    }
  });
});

$('#vista-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  const usuario = normalizarUsuario(d.usuario.value);
  if (!usuario || !d.clave.value) return mensaje(f, mensajeError({ codigo: 'credenciales' }), 'error');
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      const r = await llamar('admin_login', { usuario, clave: d.clave.value });
      guardarSesion(r);
      yo = r;
      d.clave.value = '';
      mensaje(f, '');
      entrarPanel();
    } catch (e) {
      mensaje(f, mensajeError(e), 'error');
    }
  });
});

$('#salir').addEventListener('click', async () => {
  try {
    await llamarAdmin('admin_logout');
  } catch {
    /* da igual: se borra la sesión de este dispositivo */
  }
  borrarSesion();
  irALogin();
});

/* ---------------- Secciones ---------------- */

function entrarPanel() {
  $('#mi-sesion').hidden = false;
  $('#mi-sesion-usuario').textContent = `@${yo.usuario}`;
  document.querySelectorAll('#admin-menu [data-permiso]').forEach((a) => {
    a.hidden = !tiene(a.dataset.permiso);
  });
  $('#boton-editar').hidden = !(tiene('textos') || tiene('diseno') || tiene('concurso'));
  rondas = null;
  mostrarVista('vista-panel');
  irASeccion(seccionDesdeHash());
}

function seccionDesdeHash() {
  const h = location.hash.slice(1);
  return SECCIONES.includes(h) ? h : 'resumen';
}

function irASeccion(seccion) {
  const enlace = document.querySelector(`[data-ir="${seccion}"]`);
  const destino = enlace && !enlace.hidden ? seccion : 'resumen';
  document.querySelectorAll('[data-panel]').forEach((s) => {
    s.hidden = s.dataset.panel !== destino;
  });
  document.querySelectorAll('[data-ir]').forEach((a) => {
    if (a.dataset.ir === destino) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const cargar = CARGAR[destino];
  if (cargar) cargar();
}

window.addEventListener('hashchange', () => {
  if (!yo) return;
  irASeccion(seccionDesdeHash());
  window.scrollTo(0, 0);
});

async function obtenerRondas(forzar = false) {
  if (!rondas || forzar) rondas = (await llamarAdmin('admin_rondas')).rondas;
  return rondas;
}

function textoCuenta(r) {
  const estado = estadoRonda(r, Date.now());
  if (estado === 'terminada') return 'Terminó el ' + fecha(r.fin);
  const objetivo = Date.parse(estado === 'proxima' ? r.inicio : r.fin);
  const p = partesTiempo(objetivo - Date.now());
  const quedan = `${p.dias} d ${p.horas} h ${p.minutos} min`;
  return estado === 'proxima' ? `Empieza en ${quedan}` : `Termina en ${quedan}`;
}

const CLASE_ESTADO = { proxima: 'oro', activa: 'verde', terminada: '' };

/* --- Resumen --- */

async function cargarResumen() {
  const caja = $('#resumen-concurso');
  const top = $('#resumen-top');
  caja.replaceChildren(vacio('Cargando…'));
  top.replaceChildren();
  try {
    const [contenido, ranking] = await Promise.all([llamar('contenido'), llamarAdmin('admin_ranking')]);
    const r = contenido.ronda;
    caja.replaceChildren();
    if (!r) {
      caja.append(vacio('Aún no hay concurso.'));
      if (tiene('concurso')) caja.append(crear('a', 'boton pequeno', 'Crear el concurso'));
      const a = caja.querySelector('a');
      if (a) a.href = '#concurso';
    } else {
      const estado = estadoRonda(r, Date.now());
      const titulo = crear('p', 'resumen-nombre');
      titulo.append(crear('b', '', r.nombre), ' ', chip(ESTADOS[estado], CLASE_ESTADO[estado]));
      caja.append(
        titulo,
        crear('p', 'suave', `Del ${fecha(r.inicio)} al ${fecha(r.fin)} (hora de Colombia)`),
        crear('p', '', textoCuenta(r)),
      );
    }
    const jugadores = ranking.jugadores || [];
    if (!jugadores.length) {
      top.append(vacio('Todavía nadie tiene puntos.'));
    } else {
      const ol = crear('ul', 'lista-top');
      jugadores.slice(0, 5).forEach((j) => {
        const li = crear('li');
        li.append(
          crear('span', 'top-puesto', String(j.puesto)),
          crear('span', 'top-nombre', j.nombre ? `${j.nombre} (@${j.usuario})` : `@${j.usuario}`),
          crear('b', '', fmt(j.total)),
        );
        if (j.bloqueado) li.append(chip('Bloqueado', 'rojo'));
        ol.append(li);
      });
      top.append(ol, crear('p', 'suave pequeno', `${fmt(jugadores.length)} jugadores con puntos en este concurso.`));
    }
  } catch (e) {
    caja.replaceChildren();
    errorAdmin(e);
  }
}

/* --- Concurso --- */

function pintarEjemploDivisor() {
  const f = $('#form-ajustes');
  const divisor = Number(f.elements.divisor.value) || 1;
  $('#ejemplo-divisor').textContent = `Ejemplo: una partida de 25.200 da ${fmt(puntosPartida(25200, divisor))} puntos.`;
}

async function cargarConcurso() {
  const editar = $('#form-ronda-editar');
  const nueva = $('#form-ronda-nueva');
  const lista = $('#lista-rondas');
  lista.replaceChildren(vacio('Cargando…'));
  try {
    const [todas, contenido] = await Promise.all([obtenerRondas(true), llamar('contenido')]);
    const actual = todas[0];
    editar.hidden = !actual;
    if (actual) {
      editar.elements.nombre.value = actual.nombre;
      ponerFechas(editar, actual.inicio, actual.fin);
    }
    if (!nueva.elements.inicio.value) ponerFechas(nueva, ...fechasPorDefecto());
    const p = contenido.ajustes.puntos;
    const fa = $('#form-ajustes').elements;
    fa.porMinuto.value = p.porMinuto;
    fa.divisor.value = p.divisor;
    fa.referidoInvita.value = p.referidoInvita;
    fa.referidoInvitado.value = p.referidoInvitado;
    pintarEjemploDivisor();
    lista.replaceChildren();
    if (!todas.length) {
      lista.append(vacio('Todavía no hay concursos. Crea el primero arriba.'));
      return;
    }
    const filas = todas.map((r, i) => {
      const tr = crear('tr');
      const nombre = crear('span', '', r.nombre);
      const celdaNombre = celda(nombre);
      if (i === 0) celdaNombre.append(' ', chip('Actual', 'oro'));
      tr.append(
        celdaNombre,
        celda(chip(ESTADOS[r.estado] || r.estado, CLASE_ESTADO[r.estado])),
        celda(fecha(r.inicio), 'fecha'),
        celda(fecha(r.fin), 'fecha'),
        celda(botonPequeno('Ver ranking', () => {
          rondaElegida = r.id;
          location.hash = 'ranking';
        })),
      );
      return tr;
    });
    lista.append(tabla([{ titulo: 'Nombre' }, { titulo: 'Estado' }, { titulo: 'Empieza' }, { titulo: 'Termina' }, { titulo: '' }], filas));
  } catch (e) {
    lista.replaceChildren();
    errorAdmin(e);
  }
}

$('#form-ajustes').elements.divisor.addEventListener('input', pintarEjemploDivisor);

$('#form-ronda-editar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const datos = leerFechas(f);
  if (datos.error) return mensaje(f, datos.error, 'error');
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_ronda_editar', datos);
      mensaje(f, '');
      toast('Concurso actualizado. Los puntos siguen igual.');
      cargarConcurso();
    } catch (e) {
      errorAdmin(e, f);
    }
  });
});

$('#form-ronda-nueva').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const datos = leerFechas(f);
  if (datos.error) return mensaje(f, datos.error, 'error');
  if (!datos.nombre) return mensaje(f, 'Ponle un nombre al concurso.', 'error');
  if (!window.confirm(AVISO_CONCURSO_NUEVO(datos.nombre))) return undefined;
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_ronda_nueva', datos);
      mensaje(f, '');
      f.elements.nombre.value = '';
      toast('Concurso nuevo creado.');
      cargarConcurso();
    } catch (e) {
      errorAdmin(e, f);
    }
  });
});

$('#form-ajustes').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  const puntos = {
    porMinuto: Number(d.porMinuto.value),
    divisor: Number(d.divisor.value),
    referidoInvita: Number(d.referidoInvita.value),
    referidoInvitado: Number(d.referidoInvitado.value),
  };
  if (Object.values(puntos).some((v) => !Number.isInteger(v))) return mensaje(f, 'Usa números enteros.', 'error');
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_ajustes_guardar', { puntos });
      mensaje(f, 'Valores guardados.', 'ok');
    } catch (e) {
      errorAdmin(e, f);
    }
  });
});

/* --- Puntos --- */

$('#form-puntos').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  const usuario = normalizarUsuario(d.usuario.value);
  const puntos = Number(d.puntos.value);
  if (!usuario) return mensaje(f, mensajeError({ codigo: 'usuario_invalido' }), 'error');
  if (!Number.isInteger(puntos) || puntos === 0 || Math.abs(puntos) > 1000000) {
    return mensaje(f, mensajeError({ codigo: 'puntos_invalidos' }), 'error');
  }
  const tipo = d.tipo.value;
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_puntos', { usuario, puntos, tipo, detalle: d.detalle.value.trim() });
      const signo = puntos > 0 ? '+' : '−';
      mensaje(f, `Hecho: ${signo}${fmt(Math.abs(puntos))} puntos (${tipo === 'directo' ? 'directo' : 'ajuste'}) para @${usuario}.`, 'ok');
      d.puntos.value = '';
      d.detalle.value = '';
      d.puntos.focus();
    } catch (e) {
      errorAdmin(e, f);
    }
  });
});

/* --- Jugadores --- */

async function verJugador(usuario) {
  const f = $('#form-jugador');
  const ficha = $('#ficha-jugador');
  mensaje(f, '');
  ficha.replaceChildren(vacio('Cargando…'));
  try {
    const r = await llamarAdmin('admin_jugador', { usuario });
    pintarFicha(r);
  } catch (e) {
    ficha.replaceChildren();
    errorAdmin(e, f);
  }
}

async function anular(tipo, id, usuario) {
  if (!window.confirm('¿Anular? Se restarán los puntos que dio.')) return;
  try {
    await llamarAdmin('admin_anular', { tipo, id });
    toast('Anulado.');
    verJugador(usuario);
  } catch (e) {
    errorAdmin(e);
  }
}

function pintarFicha(r) {
  const ficha = $('#ficha-jugador');
  ficha.replaceChildren();
  const j = r.jugador;
  const cabecera = crear('div', 'tarjeta');
  const titulo = crear('h2', '', j.nombre ? `${j.nombre} · @${j.usuario}` : `@${j.usuario}`);
  if (j.bloqueado) titulo.append(' ', chip('Bloqueado', 'rojo'));
  cabecera.append(
    titulo,
    crear('p', 'suave pequeno', `Primera vez: ${fecha(j.creado)} · Última vez: ${fecha(j.ultimaVez)}`),
  );
  const desglose = crear('dl', 'desglose');
  [['Total', r.puntos.total], ['Juegos', r.puntos.juegos], ['Directos', r.puntos.directos], ['Invitaciones', r.puntos.referidos], ['Ajustes', r.puntos.ajustes]]
    .forEach(([nombre, valor]) => {
      const caja = crear('div');
      caja.append(crear('dt', '', nombre), crear('dd', '', fmt(valor)));
      desglose.append(caja);
    });
  cabecera.append(desglose);
  const accion = j.bloqueado ? 'Desbloquear' : 'Bloquear';
  cabecera.append(crear('div', 'acciones'));
  cabecera.lastChild.append(botonPequeno(`${accion} a @${j.usuario}`, async () => {
    const pregunta = j.bloqueado
      ? `¿Desbloquear a @${j.usuario}? Volverá a salir en el ranking y a sumar puntos.`
      : `¿Bloquear a @${j.usuario}? No sumará puntos y desaparecerá del ranking público.`;
    if (!window.confirm(pregunta)) return;
    try {
      await llamarAdmin('admin_bloquear', { usuario: j.usuario, bloqueado: !j.bloqueado });
      toast(j.bloqueado ? 'Desbloqueado.' : 'Bloqueado.');
      verJugador(j.usuario);
    } catch (e) {
      errorAdmin(e);
    }
  }, j.bloqueado ? 'boton secundario pequeno' : 'boton rojo pequeno'));
  ficha.append(cabecera);

  const anulable = (estado) => estado !== 'anulada' && estado !== 'anulado';
  const sesiones = crear('div', 'tarjeta');
  sesiones.append(crear('h3', '', 'Partidas en la web (este concurso)'));
  if (!r.sesiones.length) sesiones.append(vacio('Sin partidas.'));
  else {
    sesiones.append(tabla(
      [{ titulo: 'Inicio' }, { titulo: 'Juego' }, { titulo: 'Partidas', num: true }, { titulo: 'Minutos', num: true }, { titulo: 'Mejor', num: true }, { titulo: 'Puntos', num: true }, { titulo: 'Estado' }, { titulo: '' }],
      r.sesiones.map((s) => {
        const tr = crear('tr');
        tr.append(
          celda(fecha(s.inicio), 'fecha'), celda(NOMBRES_JUEGO[s.juego] || s.juego), celda(fmt(s.partidas), true), celda(fmt(s.minutos), true),
          celda(fmt(s.mejorPuntuacion), true), celda(fmt(s.puntos), true), celda(s.estado),
          celda(anulable(s.estado) && s.puntos ? botonPequeno('Anular', () => anular('sesion', s.id, j.usuario)) : ''),
        );
        return tr;
      }),
    ));
  }
  ficha.append(sesiones);

  const referidos = crear('div', 'tarjeta');
  referidos.append(crear('h3', '', 'Invitaciones'));
  if (!r.referidos.length) referidos.append(vacio('Sin invitaciones.'));
  else {
    referidos.append(tabla(
      [{ titulo: 'Fecha' }, { titulo: 'Invitado' }, { titulo: 'Invitado por' }, { titulo: 'Puntos', num: true }, { titulo: 'Estado' }, { titulo: '' }],
      r.referidos.map((x) => {
        const tr = crear('tr');
        tr.append(
          celda(fecha(x.fecha), 'fecha'), celda(`@${x.invitado}`), celda(`@${x.invitadoPor}`), celda(fmt(x.puntos), true), celda(x.estado),
          celda(anulable(x.estado) && x.ronda === r.ronda ? botonPequeno('Anular', () => anular('referido', x.id, j.usuario)) : ''),
        );
        return tr;
      }),
    ));
  }
  ficha.append(referidos);

  const movimientos = crear('div', 'tarjeta');
  movimientos.append(crear('h3', '', 'Puntos de directos y ajustes'));
  if (!r.movimientos.length) movimientos.append(vacio('Sin movimientos.'));
  else {
    movimientos.append(tabla(
      [{ titulo: 'Fecha' }, { titulo: 'Tipo' }, { titulo: 'Puntos', num: true }, { titulo: 'Detalle' }, { titulo: 'Por' }, { titulo: 'Estado' }, { titulo: '' }],
      r.movimientos.map((m) => {
        const tr = crear('tr');
        tr.append(
          celda(fecha(m.fecha), 'fecha'), celda(m.tipo), celda(fmt(m.puntos), true), celda(m.detalle, 'detalle'), celda(m.autor), celda(m.estado),
          celda(anulable(m.estado) ? botonPequeno('Anular', () => anular('movimiento', m.id, j.usuario)) : ''),
        );
        return tr;
      }),
    ));
  }
  ficha.append(movimientos);
}

$('#form-jugador').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const usuario = normalizarUsuario(f.elements.usuario.value);
  if (!usuario) return mensaje(f, mensajeError({ codigo: 'usuario_invalido' }), 'error');
  return verJugador(usuario);
});

/* --- Ranking --- */

async function cargarRanking() {
  const select = $('#ranking-ronda');
  const caja = $('#ranking-tabla');
  caja.replaceChildren(vacio('Cargando…'));
  try {
    const todas = await obtenerRondas();
    select.replaceChildren();
    todas.forEach((r, i) => {
      const o = crear('option', '', `${r.nombre}${i === 0 ? ' (actual)' : ''} · ${ESTADOS[r.estado] || r.estado}`);
      o.value = r.id;
      select.append(o);
    });
    if (!todas.length) {
      caja.replaceChildren(vacio('Todavía no hay concursos.'));
      return;
    }
    if (rondaElegida && todas.some((r) => r.id === rondaElegida)) select.value = rondaElegida;
    rondaElegida = select.value;
    const r = await llamarAdmin('admin_ranking', { ronda: select.value });
    rankingActual = r.jugadores || [];
    pintarRankingAdmin();
  } catch (e) {
    caja.replaceChildren();
    errorAdmin(e);
  }
}

function pintarRankingAdmin() {
  const caja = $('#ranking-tabla');
  caja.replaceChildren();
  const lista = buscarEnRanking(rankingActual, $('#ranking-buscar').value);
  if (!rankingActual.length) {
    caja.append(vacio('Nadie tiene puntos en este concurso.'));
    return;
  }
  if (!lista.length) {
    caja.append(vacio('Sin resultados.'));
    return;
  }
  const filas = lista.map((j) => {
    const tr = crear('tr');
    const nombre = crear('span', '', j.nombre ? `${j.nombre} (@${j.usuario})` : `@${j.usuario}`);
    const celdaNombre = celda(nombre);
    if (j.bloqueado) celdaNombre.append(' ', chip('Bloqueado', 'rojo'));
    tr.append(
      celda(j.puesto, true), celdaNombre, celda(fmt(j.total), true), celda(fmt(j.juegos), true), celda(fmt(j.directos), true),
      celda(fmt(j.referidos), true), celda(fmt(j.ajustes), true), celda(fmt(j.invitados), true),
    );
    if (tiene('moderar')) {
      tr.classList.add('fila-clic');
      tr.title = 'Ver jugador';
      tr.addEventListener('click', () => {
        location.hash = 'jugadores';
        $('#form-jugador').elements.usuario.value = j.usuario;
        verJugador(j.usuario);
      });
    }
    return tr;
  });
  caja.append(tabla([
    { titulo: '#', num: true }, { titulo: 'Jugador' }, { titulo: 'Total', num: true }, { titulo: 'Juegos', num: true },
    { titulo: 'Directos', num: true }, { titulo: 'Invitaciones', num: true }, { titulo: 'Ajustes', num: true }, { titulo: 'Invitó a', num: true },
  ], filas));
}

$('#ranking-ronda').addEventListener('change', (ev) => {
  rondaElegida = ev.target.value;
  cargarRanking();
});
$('#ranking-buscar').addEventListener('input', pintarRankingAdmin);

// Evita que una hoja de cálculo interprete un nombre como fórmula.
function campoCsv(v) {
  let s = String(v === undefined || v === null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

$('#ranking-csv').addEventListener('click', () => {
  if (!rankingActual.length) return;
  const columnas = ['puesto', 'usuario', 'nombre', 'total', 'juegos', 'directos', 'referidos', 'ajustes', 'invitados', 'bloqueado'];
  const lineas = [columnas.join(',')].concat(rankingActual.map((j) => columnas.map((c) => campoCsv(c === 'bloqueado' ? (j.bloqueado ? 'SI' : 'NO') : j[c])).join(',')));
  const blob = new Blob([`﻿${lineas.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = crear('a');
  a.href = URL.createObjectURL(blob);
  const ronda = (rondas || []).find((r) => r.id === rondaElegida);
  const nombre = sinTildes(ronda ? ronda.nombre : 'concurso').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  a.download = `ranking-${nombre || 'concurso'}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* --- Usuarios del panel --- */

function pintarPermisos(marcados = []) {
  const caja = $('#permisos');
  caja.querySelectorAll('.permiso').forEach((p) => p.remove());
  PERMISOS.forEach((p) => {
    const etiqueta = crear('label', 'permiso');
    const casilla = crear('input');
    casilla.type = 'checkbox';
    casilla.name = 'permiso';
    casilla.value = p.id;
    casilla.checked = marcados.includes(p.id);
    const texto = crear('span');
    texto.append(crear('b', '', p.nombre), crear('small', '', p.descripcion));
    etiqueta.append(casilla, texto);
    caja.append(etiqueta);
  });
}

function formularioUsuario(a) {
  const f = $('#form-usuario');
  usuarioEditando = a ? a.usuario : '';
  $('#form-usuario-titulo').textContent = a ? `Editar a @${a.usuario}` : 'Nuevo usuario';
  $('#etiqueta-clave').textContent = a ? 'Contraseña nueva (déjala vacía para no cambiarla)' : 'Contraseña (mínimo 8 caracteres)';
  f.elements.usuario.value = a ? a.usuario : '';
  f.elements.usuario.disabled = Boolean(a);
  f.elements.clave.value = '';
  f.elements.activo.checked = a ? a.activo : true;
  pintarPermisos(a ? a.permisos : []);
  $('#usuario-cancelar').hidden = !a;
  mensaje(f, '');
}

async function cargarUsuarios() {
  const caja = $('#lista-usuarios');
  caja.replaceChildren(vacio('Cargando…'));
  if (!usuarioEditando) formularioUsuario(null);
  try {
    const r = await llamarAdmin('admin_usuarios');
    caja.replaceChildren();
    const lista = crear('ul', 'lista-admins');
    r.usuarios.forEach((a) => {
      const li = crear('li');
      const cabeza = crear('div', 'admin-fila-cabeza');
      cabeza.append(crear('b', '', `@${a.usuario}`));
      if (a.propietario) cabeza.append(chip('Principal', 'oro'));
      if (!a.activo) cabeza.append(chip('Inactivo', 'rojo'));
      const permisos = crear('div', 'chips');
      const ids = a.propietario ? PERMISOS.map((p) => p.id) : a.permisos;
      ids.forEach((id) => {
        const p = PERMISOS.find((x) => x.id === id);
        permisos.append(chip(p ? p.nombre : id));
      });
      if (!ids.length) permisos.append(crear('span', 'suave pequeno', 'Sin permisos: solo puede ver.'));
      li.append(cabeza, permisos);
      if (!a.propietario) {
        const botones = crear('div', 'botones');
        botones.append(botonPequeno('Editar', () => {
          formularioUsuario(a);
          $('#form-usuario').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }));
        if (a.usuario !== yo.usuario) {
          botones.append(botonPequeno('Borrar', async () => {
            if (!window.confirm(`¿Borrar el usuario @${a.usuario} del panel?`)) return;
            try {
              await llamarAdmin('admin_usuario_eliminar', { usuario: a.usuario });
              toast('Usuario borrado.');
              cargarUsuarios();
            } catch (e) {
              errorAdmin(e);
            }
          }, 'boton rojo pequeno'));
        }
        li.append(botones);
      }
      lista.append(li);
    });
    caja.append(lista);
  } catch (e) {
    caja.replaceChildren();
    errorAdmin(e);
  }
}

$('#usuario-cancelar').addEventListener('click', () => formularioUsuario(null));

$('#form-usuario').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  const usuario = usuarioEditando || normalizarUsuario(d.usuario.value);
  if (!usuario) return mensaje(f, mensajeError({ codigo: 'usuario_invalido' }), 'error');
  const clave = d.clave.value;
  if (!usuarioEditando && clave.length < 8) return mensaje(f, mensajeError({ codigo: 'clave_corta' }), 'error');
  if (usuarioEditando && clave && clave.length < 8) return mensaje(f, mensajeError({ codigo: 'clave_corta' }), 'error');
  const permisos = Array.from(f.querySelectorAll('input[name="permiso"]:checked')).map((c) => c.value);
  const datos = { usuario, permisos, activo: d.activo.checked };
  if (clave) datos.clave = clave;
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_usuario_guardar', datos);
      toast(usuarioEditando ? 'Usuario actualizado.' : `Usuario @${usuario} creado.`);
      formularioUsuario(null);
      cargarUsuarios();
    } catch (e) {
      errorAdmin(e, f);
    }
  });
});

$('#generar-clave').addEventListener('click', async (ev) => {
  const pregunta = 'Se generará una clave nueva para el sistema del socio. Si ya había una, dejará de funcionar. ¿Seguir?';
  if (!window.confirm(pregunta)) return;
  const tarjeta = ev.currentTarget.closest('.tarjeta');
  await conBoton(ev.currentTarget, async () => {
    try {
      const r = await llamarAdmin('admin_integracion_clave');
      $('#clave-socio-texto').textContent = r.clave;
      $('#clave-socio').hidden = false;
      mensaje(tarjeta, '');
    } catch (e) {
      errorAdmin(e, tarjeta);
    }
  });
});

$('#copiar-clave').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#clave-socio-texto').textContent);
    toast('Clave copiada.');
  } catch {
    toast('Selecciona la clave y cópiala a mano.', true);
  }
});

/* --- Registro --- */

const ACCIONES = {
  instalar: 'Instaló el panel',
  usuario_crear: 'Creó un usuario del panel',
  usuario_editar: 'Editó un usuario del panel',
  usuario_eliminar: 'Borró un usuario del panel',
  integracion_clave: 'Generó la clave del socio',
  puntos: 'Puntos a un jugador',
  ronda_nueva: 'Empezó un concurso nuevo',
  ronda_editar: 'Cambió el concurso actual',
  ajustes_puntos: 'Cambió los valores de puntos',
  bloquear: 'Bloqueó a un jugador',
  desbloquear: 'Desbloqueó a un jugador',
  anular: 'Anuló puntos',
  textos: 'Cambió textos de la web',
  estilo: 'Cambió el diseño',
  imagen_subir: 'Subió una imagen',
  cambiar_clave: 'Cambió su contraseña',
  puntuacion_imposible: 'Rechazó una puntuación imposible',
};

// El detalle se guarda como JSON: aquí se cuenta en palabras.
function detalleLegible(texto) {
  if (!texto) return '';
  let o;
  try {
    o = JSON.parse(texto);
  } catch {
    return texto;
  }
  if (!o || typeof o !== 'object') return String(o);
  const partes = [];
  if (o.usuario) partes.push(`@${o.usuario}`);
  if (o.nombre) partes.push(`«${o.nombre}»`);
  if (o.juego) partes.push(NOMBRES_JUEGO[o.juego] || o.juego);
  if (typeof o.puntos === 'number') partes.push(`${o.puntos > 0 ? '+' : ''}${fmt(o.puntos)} puntos`);
  if (typeof o.puntuacion === 'number') partes.push(`puntuación ${fmt(o.puntuacion)} en ${fmt(o.segundos)} s`);
  if (o.tipo) partes.push(o.tipo);
  if (o.detalle) partes.push(`“${o.detalle}”`);
  if (o.inicio && o.fin) partes.push(`del ${fecha(o.inicio)} al ${fecha(o.fin)}`);
  if (Array.isArray(o.permisos)) {
    const nombres = o.permisos.map((id) => (PERMISOS.find((p) => p.id === id) || { nombre: id }).nombre);
    partes.push(nombres.length ? `permisos: ${nombres.join(', ')}` : 'sin permisos');
  }
  if (o.activo === 'NO') partes.push('inactivo');
  if (Array.isArray(o.claves)) partes.push(`textos: ${o.claves.join(', ')}`);
  [['colores', 'colores'], ['imagenes', 'imágenes'], ['enlaces', 'enlaces']].forEach(([k, nombre]) => {
    if (o[k] && typeof o[k] === 'object') partes.push(`${nombre}: ${Object.keys(o[k]).join(', ')}`);
  });
  if ('porMinuto' in o) {
    partes.push(`${o.porMinuto} por minuto · divisor ${o.divisor} · ${o.referidoInvita} a quien invita · ${o.referidoInvitado} al invitado`);
  }
  return partes.join(' · ');
}

async function cargarRegistro() {
  const caja = $('#lista-registro');
  caja.replaceChildren(vacio('Cargando…'));
  try {
    const r = await llamarAdmin('admin_registro');
    caja.replaceChildren();
    if (!r.registro.length) {
      caja.append(vacio('Todavía no hay cambios.'));
      return;
    }
    const lista = crear('ul', 'lista-registro');
    r.registro.forEach((x) => {
      const li = crear('li');
      const quien = x.admin === 'sistema' ? 'automático' : `@${x.admin}`;
      li.append(crear('small', 'suave', `${fecha(x.fecha)} · ${quien}`), crear('b', '', ACCIONES[x.accion] || x.accion));
      const detalle = detalleLegible(x.detalle);
      if (detalle) li.append(crear('span', 'registro-detalle', detalle));
      lista.append(li);
    });
    caja.append(lista);
  } catch (e) {
    caja.replaceChildren();
    errorAdmin(e);
  }
}

/* --- Mi cuenta --- */

function cargarCuenta() {
  $('#cuenta-datos').textContent = `Usuario: @${yo.usuario}${yo.propietario ? ' (administrador principal)' : ''}`;
  const nombres = PERMISOS.filter((p) => yo.permisos.includes(p.id)).map((p) => p.nombre);
  $('#cuenta-permisos').textContent = `Permisos: ${nombres.length ? nombres.join(', ') : 'ninguno (solo puede ver)'}`;
}

$('#form-clave').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const d = f.elements;
  if (d.nueva.value.length < 8) return mensaje(f, mensajeError({ codigo: 'clave_corta' }), 'error');
  if (d.nueva.value !== d.nueva2.value) return mensaje(f, 'Las dos contraseñas nuevas no coinciden.', 'error');
  return conBoton(f.querySelector('button[type="submit"]'), async () => {
    try {
      await llamarAdmin('admin_cambiar_clave', { claveActual: d.actual.value, claveNueva: d.nueva.value });
      f.reset();
      mensaje(f, 'Contraseña cambiada.', 'ok');
    } catch (e) {
      if (e.codigo === 'credenciales') mensaje(f, 'La contraseña actual no es correcta.', 'error');
      else errorAdmin(e, f);
    }
  });
});

// Campos con @ delante: no hace falta escribir otra.
document.querySelectorAll('.arroba input').forEach((input) => {
  input.addEventListener('input', () => {
    if (/^[@\s]/.test(input.value)) input.value = input.value.replace(/^[@\s]+/, '');
  });
});

const CARGAR = {
  resumen: cargarResumen,
  concurso: cargarConcurso,
  ranking: cargarRanking,
  usuarios: cargarUsuarios,
  registro: cargarRegistro,
  cuenta: cargarCuenta,
};

arrancar();
