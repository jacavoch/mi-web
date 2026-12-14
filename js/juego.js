// Página de juego: pide el @, abre la sesión en el servidor, cuenta el tiempo
// jugado con latidos cada 30 s y envía la puntuación de cada partida.
import { llamar, avisar, hayServidor } from './api.js';
import { t, aplicarTextos, activarBotonesIdioma, alCambiarIdioma, idiomaActual } from './i18n.js';
import { cargarContenido, usuarioGuardado, guardarUsuario } from './contenido.js';
import { normalizarUsuario, formatoNumero } from './util.js';
import { $, crear, crearTexto, ponerTexto, ponerMensaje } from './dom.js';

const IDS = ['regalos', 'memoria', 'dragon', 'reflejos'];
const id = new URLSearchParams(location.search).get('j');
const LATIDO_MS = 30000;
const ERRORES_DE_SESION = ['sesion_cerrada', 'sesion_desconocida', 'ronda_inactiva'];

const estado = {
  info: null,
  juego: null,
  usuario: '',
  sid: null,
  pid: null,
  motivo: '', // por qué no suma: clave de texto
  interacciones: 0,
  latido: 0,
  fase: 'inicio', // inicio | conectando | cuenta | jugando | pausa | fin
};

/* ---------------- Marcador y avisos ---------------- */

function tiempoTexto(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
}

const eventos = {
  puntuacion: (n) => {
    $('#marcador-puntos').textContent = formatoNumero(n, idiomaActual());
  },
  tiempo: (seg) => {
    $('#marcador-tiempo').textContent = tiempoTexto(seg);
  },
  extra: (texto) => {
    $('#marcador-extra').textContent = texto;
  },
  fin: (puntuacion) => {
    terminarPartida(puntuacion);
  },
};

function pintarJugador() {
  const jugador = $('#jugador');
  if (estado.usuario) ponerTexto(jugador, 'juego.jugando_como', { usuario: estado.usuario });
  else ponerTexto(jugador, 'juego.practica');
  const linea = $('#estado-sesion');
  if (estado.motivo) ponerMensaje(linea, estado.motivo, null, 'error');
  else if (estado.sid) ponerMensaje(linea, 'juego.para_ti', null, 'ok');
  else ponerMensaje(linea, null);
}

function pintarResumen(sesion) {
  if (!sesion) return;
  ponerTexto($('#resumen'), 'juego.sesion', {
    partidas: sesion.partidas,
    minutos: sesion.minutos,
    puntos: formatoNumero(sesion.puntos, idiomaActual()),
  });
}

/* ---------------- Capa sobre el escenario ---------------- */

function mostrarCapa(...nodos) {
  const capa = $('#capa');
  const caja = crear('div', 'capa-caja');
  caja.append(...nodos);
  capa.replaceChildren(caja);
  capa.hidden = false;
}

function ocultarCapa() {
  $('#capa').hidden = true;
  $('#capa').replaceChildren();
}

function boton(clave, alPulsar, clase = 'boton') {
  const b = crearTexto('button', clase, clave);
  b.type = 'button';
  b.addEventListener('click', alPulsar);
  return b;
}

function capaInicio() {
  estado.fase = 'inicio';
  const jugar = boton('juego.jugar', empezarPartida);
  mostrarCapa(
    crear('div', 'capa-ico', estado.info.icono),
    crearTexto('p', 'capa-titulo', `j.${id}.nombre`),
    crearTexto('p', 'suave pequeno', `j.${id}.como`),
    jugar,
  );
  jugar.focus({ preventScroll: true });
}

/* ---------------- Sesión en el servidor ---------------- */

function cerrarSesionLocal(motivo) {
  clearInterval(estado.latido);
  estado.latido = 0;
  estado.sid = null;
  estado.pid = null;
  if (motivo) estado.motivo = motivo;
  pintarJugador();
}

function errorDeSesion(e) {
  const codigo = e && e.codigo;
  if (codigo === 'ronda_inactiva') cerrarSesionLocal('juego.ronda_fin_aviso');
  else if (codigo === 'sesion_cerrada' || codigo === 'sesion_desconocida') cerrarSesionLocal('juego.sesion_cerrada');
  return ERRORES_DE_SESION.includes(codigo);
}

async function latir() {
  if (!estado.sid || document.hidden) return;
  const interacciones = estado.interacciones;
  estado.interacciones = 0;
  try {
    const r = await llamar('sesion_latido', { sid: estado.sid, interacciones });
    pintarResumen(r.sesion);
  } catch (e) {
    errorDeSesion(e);
  }
}

async function abrirSesion() {
  cerrarSesionLocal();
  estado.motivo = '';
  if (!estado.usuario) {
    pintarJugador();
    return;
  }
  if (!hayServidor()) {
    estado.motivo = 'juego.sin_servidor';
    pintarJugador();
    return;
  }
  ponerMensaje($('#estado-sesion'), 'juego.conectando');
  try {
    const r = await llamar('sesion_inicio', { usuario: estado.usuario, juego: id });
    if (r.sid) {
      estado.sid = r.sid;
      estado.latido = setInterval(latir, LATIDO_MS);
    } else {
      estado.motivo = `juego.${r.motivo}`;
    }
  } catch (e) {
    estado.motivo = e && e.codigo === 'usuario_invalido' ? 'error.usuario_invalido' : 'juego.sin_conexion';
  }
  pintarJugador();
}

function cerrarSesionServidor() {
  if (estado.sid) avisar('sesion_fin', { sid: estado.sid });
  cerrarSesionLocal();
}

/* ---------------- Partidas ---------------- */

function cuentaAtras() {
  estado.fase = 'cuenta';
  return new Promise((resolver) => {
    let n = 3;
    const pintar = () => mostrarCapa(crear('p', 'capa-numero', String(n)));
    pintar();
    const reloj = setInterval(() => {
      n -= 1;
      if (n === 0) {
        clearInterval(reloj);
        resolver();
      } else {
        pintar();
      }
    }, 600);
  });
}

async function empezarPartida() {
  if (estado.fase !== 'inicio' && estado.fase !== 'fin') return;
  estado.pid = null;
  $('#cambiar').disabled = true;
  if (estado.sid) {
    estado.fase = 'conectando';
    mostrarCapa(crearTexto('p', 'capa-titulo', 'juego.conectando'));
    try {
      const r = await llamar('partida_inicio', { sid: estado.sid });
      estado.pid = r.pid;
      pintarResumen(r.sesion);
    } catch (e) {
      if (!errorDeSesion(e)) ponerMensaje($('#estado-sesion'), 'juego.sin_conexion', null, 'error');
    }
  }
  await cuentaAtras();
  ocultarCapa();
  estado.fase = 'jugando';
  estado.juego.empezar();
}

async function terminarPartida(puntuacion) {
  estado.fase = 'fin';
  $('#cambiar').disabled = false;
  const linea = crear('p', 'capa-puntos');
  const otra = boton('juego.otra', empezarPartida);
  mostrarCapa(
    crearTexto('p', 'capa-titulo', 'juego.fin'),
    crearTexto('p', 'capa-puntuacion', 'juego.resultado', { puntuacion: formatoNumero(puntuacion, idiomaActual()) }),
    linea,
    otra,
  );
  const pid = estado.pid;
  estado.pid = null;
  if (!pid || !estado.sid) {
    ponerMensaje(linea, estado.motivo || (estado.sid ? 'juego.sin_conexion' : 'juego.practica'));
    otra.focus({ preventScroll: true });
    return;
  }
  ponerMensaje(linea, 'juego.guardando');
  otra.disabled = true;
  try {
    const r = await llamar('partida_fin', { sid: estado.sid, pid, puntuacion });
    if (r.motivo === 'ronda_inactiva') {
      cerrarSesionLocal('juego.ronda_fin_aviso');
      ponerMensaje(linea, 'juego.ronda_fin_aviso', null, 'error');
    } else {
      ponerMensaje(linea, 'juego.ganaste', { puntos: formatoNumero(r.puntos, idiomaActual()), usuario: estado.usuario }, 'ok');
    }
    pintarResumen(r.sesion);
  } catch (e) {
    if (e && e.codigo === 'puntuacion_imposible') ponerMensaje(linea, 'juego.imposible', null, 'error');
    else if (errorDeSesion(e)) ponerMensaje(linea, estado.motivo, null, 'error');
    else ponerMensaje(linea, 'juego.error_guardar', null, 'error');
  } finally {
    otra.disabled = false;
    otra.focus({ preventScroll: true });
  }
}

/* ---------------- Pasos de la página ---------------- */

function pedirUsuario() {
  if (estado.fase === 'jugando') return;
  cerrarSesionServidor();
  $('#zona-juego').hidden = true;
  const form = $('#form-usuario');
  form.hidden = false;
  form.elements.usuario.value = estado.usuario || usuarioGuardado();
  ponerMensaje($('#usuario-mensaje'), null);
}

async function entrarAlJuego(usuario) {
  estado.usuario = usuario;
  $('#form-usuario').hidden = true;
  $('#zona-juego').hidden = false;
  capaInicio();
  await abrirSesion();
}

function prepararFormulario() {
  const form = $('#form-usuario');
  const input = form.elements.usuario;
  input.addEventListener('input', () => {
    if (/^[@\s]/.test(input.value)) input.value = input.value.replace(/^[@\s]+/, '');
    input.closest('.arroba').classList.remove('invalido');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const u = normalizarUsuario(input.value);
    if (!u) {
      input.closest('.arroba').classList.add('invalido');
      ponerMensaje($('#usuario-mensaje'), 'error.usuario_invalido', null, 'error');
      input.focus();
      return;
    }
    guardarUsuario(u);
    entrarAlJuego(u);
  });
  $('#practicar').addEventListener('click', () => entrarAlJuego(''));
  $('#cambiar').addEventListener('click', pedirUsuario);
}

function pausar() {
  if (estado.fase !== 'jugando') return;
  estado.juego.pausar();
  estado.fase = 'pausa';
  mostrarCapa(
    crearTexto('p', 'capa-titulo', 'juego.pausa'),
    boton('juego.seguir', () => {
      ocultarCapa();
      estado.fase = 'jugando';
      estado.juego.reanudar();
    }),
  );
}

function contarInteraccion() {
  estado.interacciones += 1;
}

async function arrancar() {
  activarBotonesIdioma();
  aplicarTextos();
  if (!IDS.includes(id)) {
    $('#no-existe').hidden = false;
    $('#form-usuario').hidden = true;
    cargarContenido();
    return;
  }
  // Aplica ya la copia guardada (colores, textos, imágenes de los juegos).
  const contenidoListo = cargarContenido();
  const titulo = $('#juego-titulo');
  ponerTexto(titulo, `j.${id}.nombre`);
  ponerTexto($('#intro-nombre'), `j.${id}.nombre`);
  ponerTexto($('#intro-como'), `j.${id}.como`);
  const ponerTituloPagina = () => {
    document.title = t('juego.titulo_pagina', { juego: t(`j.${id}.nombre`) });
  };
  ponerTituloPagina();
  alCambiarIdioma(ponerTituloPagina);

  const modulo = await import(`./juegos/${id}.js`);
  estado.info = modulo.info;
  $('#intro-ico').textContent = modulo.info.icono;
  ponerTexto($('#marcador-extra-titulo'), modulo.info.extra);
  const escenario = $('#escenario');
  escenario.classList.add(`escenario-${id}`);
  if (modulo.info.cuadrado) escenario.classList.add('cuadrado');
  prepararFormulario();

  const guardado = usuarioGuardado();
  if (guardado) {
    $('#zona-juego').hidden = false;
    estado.juego = modulo.crear(escenario, eventos);
    entrarAlJuego(guardado);
  } else {
    $('#form-usuario').hidden = false;
    $('#zona-juego').hidden = false;
    estado.juego = modulo.crear(escenario, eventos);
    $('#zona-juego').hidden = true;
  }

  escenario.addEventListener('pointerdown', contarInteraccion);
  escenario.addEventListener('pointermove', contarInteraccion);
  window.addEventListener('keydown', contarInteraccion);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pausar();
    else latir();
  });
  window.addEventListener('pagehide', cerrarSesionServidor);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && estado.usuario) abrirSesion();
  });

  // Para las pruebas automáticas: termina la partida en curso.
  window.__terminar = () => {
    if (estado.fase === 'jugando') estado.juego.terminar();
  };

  const { estado: conexion } = await contenidoListo;
  const aviso = $('#aviso');
  if (conexion === 'sin_conexion') {
    ponerTexto(aviso, 'aviso.sin_conexion');
    aviso.hidden = false;
  }
}

arrancar();
