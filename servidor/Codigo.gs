/**
 * Team Nexus 🐉 — servidor del concurso (Google Apps Script).
 *
 * Guarda todo en una hoja de cálculo de Google Drive y responde a la web
 * (GitHub Pages) y al panel de administración.
 *
 * Publicación: Implementar → Nueva implementación → Aplicación web,
 * «Ejecutar como: Yo» y «Quién tiene acceso: Cualquier usuario».
 * Cada cambio de este código necesita «Gestionar implementaciones →
 * Editar → Versión nueva».
 *
 * Nota: este archivo evita `?.` y `??` a propósito.
 */

// Hoja «Team Nexus – Base de datos» y carpeta «Imágenes» de la carpeta
// «Team Nexus – Concurso» del Drive del dueño.
var ID_HOJA = '1VLuMZEn8xYIpftty655b70AzspYtBwacQISmLTeFu2s';
var ID_CARPETA_IMAGENES = '1TYAoTaNFyuZdds1SQfoX4-cbLdhi0f5f';

var PERMISOS = ['textos', 'diseno', 'puntos', 'moderar', 'concurso', 'usuarios'];

// Límites de cada juego para rechazar puntuaciones imposibles.
// duracionMax: segundos máximos que se tienen en cuenta en una partida.
// maxPorSegundo: puntuación máxima alcanzable por segundo de partida.
// maxPartida: puntuación máxima de una partida.
var JUEGOS = {
  regalos: { duracionMax: 50, maxPorSegundo: 1400, maxPartida: 60000 },
  memoria: { duracionMax: 70, maxPorSegundo: 2500, maxPartida: 35000 },
  dragon: { duracionMax: 1800, maxPorSegundo: 650, maxPartida: 1200000 },
  reflejos: { duracionMax: 35, maxPorSegundo: 1500, maxPartida: 45000 }
};

var AJUSTES_POR_DEFECTO = {
  puntos: { porMinuto: 5, divisor: 100, referidoInvita: 20, referidoInvitado: 20 },
  colores: {},
  imagenes: {},
  enlaces: {}
};

var COLORES_PERMITIDOS = ['fondo', 'superficie', 'texto', 'textoSuave', 'dorado', 'rojo', 'resplandor'];
// Imágenes de la web y de los objetos de los juegos (si no hay, se ven emojis).
var IMAGENES_PERMITIDAS = ['logo', 'portada', 'fondo',
  'juego_regalo', 'juego_diamante', 'juego_bomba', 'juego_cofre',
  'juego_dragon', 'juego_moneda', 'juego_fuego', 'juego_jugador',
  'juego_carta1', 'juego_carta2', 'juego_carta3', 'juego_carta4',
  'juego_carta5', 'juego_carta6', 'juego_carta7', 'juego_carta8', 'juego_dorso'];
var ENLACES_PERMITIDOS = ['tiktok'];
var TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

var SEGUNDOS_MAX_POR_LATIDO = 45;
var DURACION_SESION_PANEL = 21600; // 6 horas (máximo de CacheService)
var INTENTOS_LOGIN = 5;
var MINUTOS_BLOQUEO_LOGIN = 15;

var HOJAS = {
  Rondas: ['id', 'nombre', 'inicio', 'fin', 'creada', 'creadaPor'],
  Puntos: ['ronda', 'usuario', 'juegos', 'directos', 'referidos', 'ajustes', 'total', 'actualizado'],
  Jugadores: ['usuario', 'nombre', 'creado', 'bloqueado', 'ultimaVez'],
  Sesiones: ['id', 'ronda', 'usuario', 'juego', 'inicio', 'ultimoLatido', 'segundosActivos', 'minutosAcreditados',
    'puntosTiempo', 'partidas', 'puntosPartidas', 'mejorPuntuacion', 'partidaId', 'partidaInicio', 'estado'],
  Referidos: ['id', 'fecha', 'ronda', 'invitado', 'invitadoPor', 'estado', 'puntosInvitado', 'puntosInvitador'],
  Movimientos: ['id', 'fecha', 'ronda', 'usuario', 'tipo', 'puntos', 'detalle', 'autor', 'estado', 'ref'],
  Admins: ['usuario', 'hash', 'sal', 'permisos', 'activo', 'propietario', 'creado', 'creadoPor', 'intentos', 'bloqueadoHasta'],
  Ajustes: ['clave', 'valor'],
  Textos: ['clave', 'es', 'en'],
  Registro: ['fecha', 'admin', 'accion', 'detalle'],
  Privado: ['clave', 'valor']
};
var HOJA_INSTALACION = 'Instalación';

var ACCIONES = {
  contenido: accionContenido,
  ranking: accionRanking,
  referido: accionReferido,
  sesion_inicio: accionSesionInicio,
  sesion_latido: accionSesionLatido,
  sesion_fin: accionSesionFin,
  partida_inicio: accionPartidaInicio,
  partida_fin: accionPartidaFin,
  integracion_puntos: accionIntegracionPuntos,
  admin_estado: accionAdminEstado,
  admin_instalar: accionAdminInstalar,
  admin_login: accionAdminLogin,
  admin_logout: accionAdminLogout,
  admin_yo: accionAdminYo,
  admin_cambiar_clave: accionAdminCambiarClave,
  admin_usuarios: accionAdminUsuarios,
  admin_usuario_guardar: accionAdminUsuarioGuardar,
  admin_usuario_eliminar: accionAdminUsuarioEliminar,
  admin_puntos: accionAdminPuntos,
  admin_ranking: accionAdminRanking,
  admin_rondas: accionAdminRondas,
  admin_ronda_nueva: accionAdminRondaNueva,
  admin_ronda_editar: accionAdminRondaEditar,
  admin_ajustes_guardar: accionAdminAjustesGuardar,
  admin_integracion_clave: accionAdminIntegracionClave,
  admin_jugador: accionAdminJugador,
  admin_bloquear: accionAdminBloquear,
  admin_anular: accionAdminAnular,
  admin_textos_guardar: accionAdminTextosGuardar,
  admin_estilo_guardar: accionAdminEstiloGuardar,
  admin_imagen_subir: accionAdminImagenSubir,
  admin_registro: accionAdminRegistro
};
var ACCIONES_GET = ['contenido', 'ranking', 'admin_estado'];

/* ------------------------------------------------------------------ */
/* Entrada                                                             */
/* ------------------------------------------------------------------ */

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!p.accion) return responder({ ok: true, servicio: 'Team Nexus', ahora: ahoraIso() });
  if (ACCIONES_GET.indexOf(p.accion) < 0) return responder({ ok: false, error: 'accion_desconocida' });
  return responder(manejar({ accion: p.accion }));
}

function doPost(e) {
  var datos;
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return responder({ ok: false, error: 'peticion_invalida' });
  }
  if (!datos || typeof datos !== 'object') return responder({ ok: false, error: 'peticion_invalida' });
  return responder(manejar(datos));
}

function manejar(datos) {
  try {
    var accion = ACCIONES[String(datos.accion || '')];
    if (!accion || !ACCIONES.hasOwnProperty(String(datos.accion))) return { ok: false, error: 'accion_desconocida' };
    var r = accion(datos) || {};
    if (r.ok === undefined) r.ok = true;
    return r;
  } catch (err) {
    if (err && err.codigoApi) return { ok: false, error: err.codigoApi };
    console.error('Error en ' + datos.accion + ': ' + (err && err.stack ? err.stack : err));
    return { ok: false, error: 'error_interno' };
  }
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fallo(codigo) {
  var e = new Error(codigo);
  e.codigoApi = codigo;
  throw e;
}

function conBloqueo(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) fallo('ocupado');
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function ahoraMs() { return Date.now(); }
function ahoraIso() { return new Date(ahoraMs()).toISOString(); }
function cache() { return CacheService.getScriptCache(); }
function texto(v) { return v === undefined || v === null ? '' : String(v); }
function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function esEntero(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }

function normalizarUsuario(valor) {
  var u = texto(valor).trim().replace(/^@+/, '').toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(u) ? u : '';
}

function limpiarTexto(valor, max) {
  return texto(valor).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function nuevoId(prefijo) {
  return prefijo + ahoraMs().toString(36) + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toLowerCase();
}

function aHex(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    s += (b < 16 ? '0' : '') + b.toString(16);
  }
  return s;
}

function sha256(txt) {
  return aHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, txt, Utilities.Charset.UTF_8));
}

function hashClave(clave, sal) {
  var h = sal + '|' + texto(clave);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h, sal));
  return h;
}

function aleatorioHex(n) {
  var s = '';
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, '').toLowerCase();
  return s.slice(0, n);
}

function esUrlSegura(v) {
  return typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>\\]+$/.test(v);
}

/* ------------------------------------------------------------------ */
/* Hoja de cálculo                                                     */
/* ------------------------------------------------------------------ */

var _libro = null;
function libro() {
  if (!_libro) _libro = SpreadsheetApp.openById(ID_HOJA);
  return _libro;
}

function obtenerHoja(nombre, crear) {
  var h = libro().getSheetByName(nombre);
  if (!h && crear) {
    h = libro().insertSheet(nombre);
    var cols = HOJAS[nombre];
    h.getRange(1, 1, 1, cols.length).setNumberFormat('@').setValues([cols]).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return h;
}

function asegurarHojas() {
  if (cache().get('hojas_ok')) return;
  for (var nombre in HOJAS) if (HOJAS.hasOwnProperty(nombre)) obtenerHoja(nombre, true);
  cache().put('hojas_ok', '1', 21600);
}

function celda(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : v.toISOString();
  return String(v);
}

function aObjeto(cols, vals, fila) {
  var o = { _fila: fila };
  for (var j = 0; j < cols.length; j++) o[cols[j]] = celda(vals[j]);
  return o;
}

function leerTabla(nombre) {
  var h = obtenerHoja(nombre, false);
  if (!h) return [];
  var ultima = h.getLastRow();
  if (ultima < 2) return [];
  var cols = HOJAS[nombre];
  var vals = h.getRange(2, 1, ultima - 1, cols.length).getValues();
  var filas = [];
  for (var i = 0; i < vals.length; i++) filas.push(aObjeto(cols, vals[i], i + 2));
  return filas;
}

function leerUltimas(nombre, n) {
  var h = obtenerHoja(nombre, false);
  if (!h) return [];
  var ultima = h.getLastRow();
  if (ultima < 2) return [];
  var desde = Math.max(2, ultima - n + 1);
  var cols = HOJAS[nombre];
  var vals = h.getRange(desde, 1, ultima - desde + 1, cols.length).getValues();
  var filas = [];
  for (var i = 0; i < vals.length; i++) filas.push(aObjeto(cols, vals[i], desde + i));
  return filas;
}

function leerFila(nombre, fila) {
  var h = obtenerHoja(nombre, false);
  if (!h || !(fila >= 2) || fila > h.getLastRow()) return null;
  var cols = HOJAS[nombre];
  return aObjeto(cols, h.getRange(fila, 1, 1, cols.length).getValues()[0], fila);
}

function valoresDe(nombre, obj) {
  var cols = HOJAS[nombre];
  var vals = [];
  for (var j = 0; j < cols.length; j++) vals.push(texto(obj[cols[j]]));
  return vals;
}

// Escribe una fila: si el objeto trae _fila la reescribe, si no la añade al final.
function escribirFila(nombre, obj) {
  var h = obtenerHoja(nombre, true);
  var cols = HOJAS[nombre];
  if (!obj._fila) obj._fila = Math.max(2, h.getLastRow() + 1);
  h.getRange(obj._fila, 1, 1, cols.length).setNumberFormat('@').setValues([valoresDe(nombre, obj)]);
  return obj;
}

function agregarFilas(nombre, objs) {
  if (!objs.length) return;
  var h = obtenerHoja(nombre, true);
  var cols = HOJAS[nombre];
  var desde = Math.max(2, h.getLastRow() + 1);
  var vals = [];
  for (var i = 0; i < objs.length; i++) {
    objs[i]._fila = desde + i;
    vals.push(valoresDe(nombre, objs[i]));
  }
  h.getRange(desde, 1, objs.length, cols.length).setNumberFormat('@').setValues(vals);
}

// Busca una fila por una columna clave, probando primero la fila guardada en caché.
function buscarFila(nombre, claveCache, coincide) {
  var f = cache().get(claveCache);
  if (f) {
    var o = leerFila(nombre, Number(f));
    if (o && coincide(o)) return o;
  }
  var filas = leerTabla(nombre);
  for (var i = filas.length - 1; i >= 0; i--) {
    if (coincide(filas[i])) {
      cache().put(claveCache, String(filas[i]._fila), 21600);
      return filas[i];
    }
  }
  return null;
}

function registrar(admin, accion, detalle) {
  escribirFila('Registro', {
    fecha: ahoraIso(), admin: admin, accion: accion,
    detalle: detalle ? JSON.stringify(detalle).slice(0, 500) : ''
  });
}

/* ------------------------------------------------------------------ */
/* Ajustes y datos privados                                            */
/* ------------------------------------------------------------------ */

function copiar(o) { return JSON.parse(JSON.stringify(o)); }

function leerAjustes() {
  var c = cache().get('ajustes');
  if (c) return JSON.parse(c);
  var aj = copiar(AJUSTES_POR_DEFECTO);
  var filas = leerTabla('Ajustes');
  for (var i = 0; i < filas.length; i++) {
    var f = filas[i];
    if (!f.clave || !aj.hasOwnProperty(f.clave)) continue;
    try {
      var v = JSON.parse(f.valor);
      if (v && typeof v === 'object') {
        for (var k in v) if (v.hasOwnProperty(k)) aj[f.clave][k] = v[k];
      }
    } catch (err) { /* valor roto: se ignora */ }
  }
  cache().put('ajustes', JSON.stringify(aj), 60);
  return aj;
}

function guardarAjuste(clave, valor) {
  var filas = leerTabla('Ajustes');
  var fila = null;
  for (var i = 0; i < filas.length; i++) if (filas[i].clave === clave) fila = filas[i];
  if (!fila) fila = { clave: clave };
  fila.valor = JSON.stringify(valor);
  escribirFila('Ajustes', fila);
  cache().remove('ajustes');
  cache().remove('contenido');
}

function leerPrivado(clave) {
  var filas = leerTabla('Privado');
  for (var i = filas.length - 1; i >= 0; i--) if (filas[i].clave === clave) return filas[i].valor;
  return '';
}

function guardarPrivado(clave, valor) {
  var filas = leerTabla('Privado');
  var fila = null;
  for (var i = 0; i < filas.length; i++) if (filas[i].clave === clave) fila = filas[i];
  if (!fila) fila = { clave: clave };
  fila.valor = valor;
  escribirFila('Privado', fila);
}

/* ------------------------------------------------------------------ */
/* Concursos (rondas)                                                  */
/* ------------------------------------------------------------------ */

function publicaRonda(f) {
  return { id: f.id, nombre: f.nombre, inicio: f.inicio, fin: f.fin };
}

function rondasOrdenadas() {
  var filas = leerTabla('Rondas').filter(function (r) { return r.id; });
  filas.sort(function (a, b) {
    if (a.creada !== b.creada) return a.creada < b.creada ? 1 : -1;
    return b._fila - a._fila;
  });
  return filas;
}

function rondaActual() {
  var c = cache().get('ronda');
  if (c) return c === 'null' ? null : JSON.parse(c);
  var filas = rondasOrdenadas();
  var r = filas.length ? publicaRonda(filas[0]) : null;
  cache().put('ronda', r ? JSON.stringify(r) : 'null', 60);
  return r;
}

function estadoRonda(r) {
  if (!r) return null;
  var t = ahoraMs();
  if (t < Date.parse(r.inicio)) return 'proxima';
  if (t > Date.parse(r.fin)) return 'terminada';
  return 'activa';
}

function conEstado(r) {
  if (!r) return null;
  return { id: r.id, nombre: r.nombre, inicio: r.inicio, fin: r.fin, estado: estadoRonda(r) };
}

function rondaActiva() {
  var r = rondaActual();
  return estadoRonda(r) === 'activa' ? r : null;
}

function olvidarRonda() {
  cache().remove('ronda');
  cache().remove('contenido');
}

/* ------------------------------------------------------------------ */
/* Jugadores y puntos                                                  */
/* ------------------------------------------------------------------ */

function buscarJugador(usuario) {
  return buscarFila('Jugadores', 'jg:' + usuario, function (o) { return o.usuario === usuario; });
}

function estaBloqueado(j) {
  if (!j) return false;
  var b = String(j.bloqueado).toUpperCase();
  return b === 'SI' || b === 'SÍ' || b === 'TRUE';
}

function asegurarJugador(usuario, nombre) {
  var j = buscarJugador(usuario);
  var nom = limpiarTexto(nombre, 30);
  var ahora = ahoraIso();
  if (!j) {
    j = escribirFila('Jugadores', { usuario: usuario, nombre: nom, creado: ahora, bloqueado: 'NO', ultimaVez: ahora });
    cache().put('jg:' + usuario, String(j._fila), 21600);
    return j;
  }
  var cambiar = false;
  if (nom && nom !== j.nombre) { j.nombre = nom; cambiar = true; }
  if (!j.ultimaVez || ahoraMs() - Date.parse(j.ultimaVez) > 3600000) { j.ultimaVez = ahora; cambiar = true; }
  if (cambiar) escribirFila('Jugadores', j);
  return j;
}

function filaPuntos(ronda, usuario, crear) {
  var f = buscarFila('Puntos', 'pt:' + ronda + ':' + usuario, function (o) {
    return o.ronda === ronda && o.usuario === usuario;
  });
  if (f || !crear) return f;
  return { ronda: ronda, usuario: usuario, juegos: '0', directos: '0', referidos: '0', ajustes: '0', total: '0', actualizado: '' };
}

// Suma (o resta) puntos en una categoría: juegos, directos, referidos o ajustes.
function sumarPuntos(ronda, usuario, categoria, delta) {
  if (!delta) return;
  var f = filaPuntos(ronda, usuario, true);
  f[categoria] = String(num(f[categoria]) + delta);
  f.total = String(num(f.juegos) + num(f.directos) + num(f.referidos) + num(f.ajustes));
  f.actualizado = ahoraIso();
  escribirFila('Puntos', f);
  cache().put('pt:' + ronda + ':' + usuario, String(f._fila), 21600);
}

function olvidarRanking(ronda) {
  if (ronda) cache().remove('rk:' + ronda);
}

function calcularRanking(rondaId, paraAdmin) {
  var jug = {};
  leerTabla('Jugadores').forEach(function (j) { if (j.usuario) jug[j.usuario] = j; });
  var invitados = {};
  leerTabla('Referidos').forEach(function (r) {
    if (r.ronda === rondaId && r.estado === 'valido') invitados[r.invitadoPor] = (invitados[r.invitadoPor] || 0) + 1;
  });
  var lista = [];
  leerTabla('Puntos').forEach(function (f) {
    if (f.ronda !== rondaId || !f.usuario) return;
    var j = jug[f.usuario];
    var bloqueado = estaBloqueado(j);
    if (bloqueado && !paraAdmin) return;
    var o = {
      usuario: f.usuario, nombre: j ? j.nombre : '', total: num(f.total), juegos: num(f.juegos),
      directos: num(f.directos), referidos: num(f.referidos), ajustes: num(f.ajustes),
      invitados: invitados[f.usuario] || 0
    };
    if (paraAdmin) o.bloqueado = bloqueado;
    lista.push(o);
  });
  lista.sort(function (a, b) {
    if (b.total !== a.total) return b.total - a.total;
    return a.usuario < b.usuario ? -1 : (a.usuario > b.usuario ? 1 : 0);
  });
  for (var i = 0; i < lista.length; i++) {
    lista[i].puesto = i > 0 && lista[i].total === lista[i - 1].total ? lista[i - 1].puesto : i + 1;
  }
  return lista;
}

/* ------------------------------------------------------------------ */
/* Acciones públicas                                                   */
/* ------------------------------------------------------------------ */

function accionContenido() {
  var c = cache().get('contenido');
  var base;
  if (c) {
    base = JSON.parse(c);
  } else {
    var textos = {};
    leerTabla('Textos').forEach(function (t) {
      if (!t.clave) return;
      var o = {};
      if (t.es) o.es = t.es;
      if (t.en) o.en = t.en;
      if (o.es || o.en) textos[t.clave] = o;
    });
    base = { ajustes: leerAjustes(), textos: textos };
    try { cache().put('contenido', JSON.stringify(base), 60); } catch (err) { /* demasiado grande */ }
  }
  return { ajustes: base.ajustes, textos: base.textos, ronda: conEstado(rondaActual()), ahora: ahoraIso() };
}

function accionRanking() {
  var r = rondaActual();
  if (!r) return { ronda: null, jugadores: [], actualizado: ahoraIso() };
  var c = cache().get('rk:' + r.id);
  var datos;
  if (c) {
    datos = JSON.parse(c);
  } else {
    datos = { jugadores: calcularRanking(r.id, false), actualizado: ahoraIso() };
    try { cache().put('rk:' + r.id, JSON.stringify(datos), 15); } catch (err) { /* demasiado grande */ }
  }
  return { ronda: conEstado(r), jugadores: datos.jugadores, actualizado: datos.actualizado };
}

function accionReferido(d) {
  var invitado = normalizarUsuario(d.invitado);
  var por = normalizarUsuario(d.invitadoPor);
  if (!invitado || !por) fallo('usuario_invalido');
  if (invitado === por) fallo('mismo_usuario');
  var ronda = rondaActiva();
  if (!ronda) fallo('ronda_inactiva');
  return conBloqueo(function () {
    var existentes = leerTabla('Referidos');
    for (var i = 0; i < existentes.length; i++) if (existentes[i].invitado === invitado) fallo('ya_invitado');
    if (estaBloqueado(buscarJugador(invitado)) || estaBloqueado(buscarJugador(por))) fallo('bloqueado');
    asegurarJugador(invitado, d.nombre);
    asegurarJugador(por, '');
    var p = leerAjustes().puntos;
    escribirFila('Referidos', {
      id: nuevoId('F'), fecha: ahoraIso(), ronda: ronda.id, invitado: invitado, invitadoPor: por,
      estado: 'valido', puntosInvitado: p.referidoInvitado, puntosInvitador: p.referidoInvita
    });
    sumarPuntos(ronda.id, invitado, 'referidos', p.referidoInvitado);
    sumarPuntos(ronda.id, por, 'referidos', p.referidoInvita);
    olvidarRanking(ronda.id);
    return { puntosInvitado: p.referidoInvitado, puntosInvitador: p.referidoInvita };
  });
}

/* --- Juegos -------------------------------------------------------- */

function resumenSesion(s) {
  return {
    partidas: num(s.partidas), minutos: num(s.minutosAcreditados),
    puntos: num(s.puntosTiempo) + num(s.puntosPartidas)
  };
}

function cargarSesion(sid) {
  sid = texto(sid);
  if (!/^S[a-z0-9]{4,40}$/.test(sid)) return null;
  var claveCache = 'ses:' + sid;
  var f = cache().get(claveCache);
  if (f) {
    var o = leerFila('Sesiones', Number(f));
    if (o && o.id === sid) return o;
  }
  var recientes = leerUltimas('Sesiones', 3000);
  for (var i = recientes.length - 1; i >= 0; i--) {
    if (recientes[i].id === sid) {
      cache().put(claveCache, String(recientes[i]._fila), 21600);
      return recientes[i];
    }
  }
  var todas = leerTabla('Sesiones');
  for (var k = todas.length - 1; k >= 0; k--) if (todas[k].id === sid) return todas[k];
  return null;
}

function sesionAbierta(sid) {
  var s = cargarSesion(sid);
  if (!s) fallo('sesion_desconocida');
  if (s.estado !== 'abierta') fallo('sesion_cerrada');
  return s;
}

// Si el concurso de la sesión ya no está activo, la cierra y avisa.
function exigirRondaDeSesion(s) {
  var r = rondaActual();
  if (r && r.id === s.ronda && estadoRonda(r) === 'activa') return r;
  s.estado = 'cerrada';
  escribirFila('Sesiones', s);
  fallo('ronda_inactiva');
}

// Cuenta el tiempo desde la última señal de actividad (máx. 45 s) y
// convierte los minutos completos en puntos.
function acreditarTiempo(s, activo) {
  var t = ahoraMs();
  var ultimo = Date.parse(s.ultimoLatido);
  if (!isFinite(ultimo)) ultimo = t;
  var dt = Math.max(0, (t - ultimo) / 1000);
  if (activo) {
    s.segundosActivos = String(num(s.segundosActivos) + Math.min(dt, SEGUNDOS_MAX_POR_LATIDO));
    var minutos = Math.floor(num(s.segundosActivos) / 60);
    var nuevos = minutos - num(s.minutosAcreditados);
    if (nuevos > 0) {
      var pts = nuevos * leerAjustes().puntos.porMinuto;
      s.minutosAcreditados = String(minutos);
      s.puntosTiempo = String(num(s.puntosTiempo) + pts);
      sumarPuntos(s.ronda, s.usuario, 'juegos', pts);
    }
  }
  s.ultimoLatido = new Date(t).toISOString();
}

function cerrarSesionesAbiertas(usuario, estado) {
  var sid = cache().get('sesact:' + usuario);
  if (sid) {
    var s = cargarSesion(sid);
    if (s && s.estado === 'abierta' && s.usuario === usuario) {
      s.estado = estado;
      escribirFila('Sesiones', s);
    }
  }
  // Por si la caché se perdió: revisar las sesiones recientes.
  var recientes = leerUltimas('Sesiones', 400);
  for (var i = 0; i < recientes.length; i++) {
    var r = recientes[i];
    if (r.usuario === usuario && r.estado === 'abierta') {
      r.estado = estado;
      escribirFila('Sesiones', r);
    }
  }
  cache().remove('sesact:' + usuario);
}

function accionSesionInicio(d) {
  var usuario = normalizarUsuario(d.usuario);
  if (!usuario) fallo('usuario_invalido');
  var juego = texto(d.juego);
  if (!JUEGOS.hasOwnProperty(juego)) fallo('juego_invalido');
  var p = leerAjustes().puntos;
  var valores = { porMinuto: p.porMinuto, divisor: p.divisor };
  var ronda = rondaActual();
  if (!ronda) return { sid: null, motivo: 'sin_ronda', puntos: valores };
  var estado = estadoRonda(ronda);
  if (estado !== 'activa') return { sid: null, motivo: 'ronda_' + estado, puntos: valores };
  if (estaBloqueado(buscarJugador(usuario))) return { sid: null, motivo: 'bloqueado', puntos: valores };
  return conBloqueo(function () {
    asegurarJugador(usuario, d.nombre);
    cerrarSesionesAbiertas(usuario, 'reemplazada');
    var ahora = ahoraIso();
    var s = escribirFila('Sesiones', {
      id: nuevoId('S'), ronda: ronda.id, usuario: usuario, juego: juego, inicio: ahora, ultimoLatido: ahora,
      segundosActivos: '0', minutosAcreditados: '0', puntosTiempo: '0', partidas: '0', puntosPartidas: '0',
      mejorPuntuacion: '0', partidaId: '', partidaInicio: '', estado: 'abierta'
    });
    cache().put('ses:' + s.id, String(s._fila), 21600);
    cache().put('sesact:' + usuario, s.id, 21600);
    return { sid: s.id, puntos: valores };
  });
}

function accionSesionLatido(d) {
  return conBloqueo(function () {
    var s = sesionAbierta(d.sid);
    exigirRondaDeSesion(s);
    acreditarTiempo(s, Math.floor(num(d.interacciones)) > 0);
    escribirFila('Sesiones', s);
    return { sesion: resumenSesion(s) };
  });
}

function accionSesionFin(d) {
  return conBloqueo(function () {
    var s = cargarSesion(d.sid);
    if (s && s.estado === 'abierta') {
      s.estado = 'cerrada';
      escribirFila('Sesiones', s);
      if (cache().get('sesact:' + s.usuario) === s.id) cache().remove('sesact:' + s.usuario);
    }
    return {};
  });
}

function accionPartidaInicio(d) {
  return conBloqueo(function () {
    var s = sesionAbierta(d.sid);
    exigirRondaDeSesion(s);
    acreditarTiempo(s, true);
    s.partidaId = nuevoId('P');
    s.partidaInicio = ahoraIso();
    escribirFila('Sesiones', s);
    return { pid: s.partidaId, sesion: resumenSesion(s) };
  });
}

function accionPartidaFin(d) {
  return conBloqueo(function () {
    var s = sesionAbierta(d.sid);
    if (!d.pid || !s.partidaId || s.partidaId !== texto(d.pid)) fallo('partida_desconocida');
    var juego = JUEGOS[s.juego];
    var inicio = Date.parse(s.partidaInicio);
    s.partidaId = '';
    s.partidaInicio = '';
    var puntuacion = Number(d.puntuacion);
    if (!esEntero(puntuacion) || puntuacion < 0) {
      escribirFila('Sesiones', s);
      fallo('puntuacion_invalida');
    }
    var segundos = Math.max(0, (ahoraMs() - inicio) / 1000);
    var permitido = Math.min(juego.maxPartida,
      Math.min(segundos + 2, juego.duracionMax) * juego.maxPorSegundo + 300);
    if (puntuacion > permitido) {
      escribirFila('Sesiones', s);
      registrar('sistema', 'puntuacion_imposible', {
        usuario: s.usuario, juego: s.juego, puntuacion: puntuacion, segundos: Math.round(segundos)
      });
      fallo('puntuacion_imposible');
    }
    var ronda = rondaActual();
    if (!ronda || ronda.id !== s.ronda || estadoRonda(ronda) !== 'activa') {
      s.estado = 'cerrada';
      escribirFila('Sesiones', s);
      return { puntos: 0, motivo: 'ronda_inactiva', sesion: resumenSesion(s) };
    }
    acreditarTiempo(s, true);
    var pts = Math.floor(puntuacion / leerAjustes().puntos.divisor);
    s.partidas = String(num(s.partidas) + 1);
    s.puntosPartidas = String(num(s.puntosPartidas) + pts);
    s.mejorPuntuacion = String(Math.max(num(s.mejorPuntuacion), puntuacion));
    escribirFila('Sesiones', s);
    if (pts > 0) sumarPuntos(s.ronda, s.usuario, 'juegos', pts);
    return { puntos: pts, sesion: resumenSesion(s) };
  });
}

/* --- Integración del socio (directos de TikTok) -------------------- */

function accionIntegracionPuntos(d) {
  var hash = leerPrivado('integracionHash');
  if (!hash || typeof d.clave !== 'string' || sha256(d.clave) !== hash) fallo('clave_incorrecta');
  if (!Array.isArray(d.eventos)) fallo('eventos_invalidos');
  if (d.eventos.length > 200) fallo('demasiados_eventos');
  var ronda = rondaActiva();
  if (!ronda) fallo('ronda_inactiva');
  return conBloqueo(function () {
    var usados = {};
    leerTabla('Movimientos').forEach(function (m) { if (m.ref) usados[m.ref] = true; });
    var aplicados = 0, repetidos = 0, rechazados = 0;
    var filas = [], sumas = {}, nombres = {};
    d.eventos.forEach(function (ev) {
      ev = ev || {};
      var u = normalizarUsuario(ev.usuario);
      var p = Number(ev.puntos);
      if (!u || !esEntero(p) || p === 0 || Math.abs(p) > 1000000) { rechazados++; return; }
      var ref = ev.id !== undefined && ev.id !== null && ev.id !== '' ? 'int:' + limpiarTexto(ev.id, 80) : '';
      if (ref && usados[ref]) { repetidos++; return; }
      if (ref) usados[ref] = true;
      filas.push({
        id: nuevoId('M'), fecha: ahoraIso(), ronda: ronda.id, usuario: u, tipo: 'directo', puntos: p,
        detalle: limpiarTexto(ev.detalle, 100), autor: 'integración', estado: 'valido', ref: ref
      });
      sumas[u] = (sumas[u] || 0) + p;
      if (ev.nombre) nombres[u] = ev.nombre;
      aplicados++;
    });
    agregarFilas('Movimientos', filas);
    for (var u in sumas) {
      if (!sumas.hasOwnProperty(u)) continue;
      asegurarJugador(u, nombres[u] || '');
      sumarPuntos(ronda.id, u, 'directos', sumas[u]);
    }
    olvidarRanking(ronda.id);
    return { aplicados: aplicados, repetidos: repetidos, rechazados: rechazados };
  });
}

/* ------------------------------------------------------------------ */
/* Panel: acceso                                                       */
/* ------------------------------------------------------------------ */

function buscarAdmin(usuario) {
  var filas = leerTabla('Admins');
  for (var i = 0; i < filas.length; i++) if (filas[i].usuario === usuario) return filas[i];
  return null;
}

function hayAdmins() {
  return leerTabla('Admins').some(function (a) { return a.usuario; });
}

function filtrarPermisos(lista) {
  var out = [];
  (Array.isArray(lista) ? lista : []).forEach(function (p) {
    p = texto(p);
    if (PERMISOS.indexOf(p) >= 0 && out.indexOf(p) < 0) out.push(p);
  });
  return out;
}

function permisosDe(a) {
  if (a.propietario === 'SI') return PERMISOS.slice();
  return filtrarPermisos(texto(a.permisos).split(','));
}

function publicoAdmin(a) {
  return {
    usuario: a.usuario, permisos: permisosDe(a), activo: a.activo === 'SI',
    propietario: a.propietario === 'SI', creado: a.creado, creadoPor: a.creadoPor
  };
}

function validarClave(clave) {
  clave = texto(clave);
  if (clave.length < 8) fallo('clave_corta');
  if (clave.length > 200) fallo('clave_larga');
  return clave;
}

function crearAdmin(usuario, clave, permisos, propietario, creadoPor, activo) {
  var sal = aleatorioHex(32);
  return escribirFila('Admins', {
    usuario: usuario, hash: hashClave(clave, sal), sal: sal, permisos: permisos.join(','),
    activo: activo === 'NO' ? 'NO' : 'SI', propietario: propietario ? 'SI' : 'NO',
    creado: ahoraIso(), creadoPor: creadoPor, intentos: '0', bloqueadoHasta: ''
  });
}

function sesionNueva(a) {
  var token = aleatorioHex(64);
  cache().put('tok:' + token, a.usuario, DURACION_SESION_PANEL);
  return { token: token, usuario: a.usuario, permisos: permisosDe(a), propietario: a.propietario === 'SI' };
}

// Comprueba la sesión del panel y, si se pide, un permiso.
function exigirAdmin(d, permiso) {
  var token = texto(d.token);
  if (!/^[a-f0-9]{64}$/.test(token)) fallo('sesion_caducada');
  var usuario = cache().get('tok:' + token);
  if (!usuario) fallo('sesion_caducada');
  var a = buscarAdmin(usuario);
  if (!a || a.activo !== 'SI') {
    cache().remove('tok:' + token);
    fallo('sesion_caducada');
  }
  var permisos = permisosDe(a);
  if (permiso && permisos.indexOf(permiso) < 0) fallo('sin_permiso');
  cache().put('tok:' + token, usuario, DURACION_SESION_PANEL);
  return { usuario: a.usuario, permisos: permisos, propietario: a.propietario === 'SI', fila: a };
}

function hojaInstalacion() {
  var h = libro().getSheetByName(HOJA_INSTALACION);
  if (h) return h;
  var hojas = libro().getSheets();
  for (var i = 0; i < hojas.length; i++) {
    var n = hojas[i].getName();
    if ((n === 'Hoja 1' || n === 'Sheet1' || n === 'Hoja1') && hojas[i].getLastRow() === 0) {
      return hojas[i].setName(HOJA_INSTALACION);
    }
  }
  return libro().insertSheet(HOJA_INSTALACION);
}

function escribirInstalacion(titulo, codigo, explicacion) {
  hojaInstalacion().getRange(1, 1, 3, 2).setNumberFormat('@').setValues([
    [titulo, codigo], ['', ''], [explicacion, '']
  ]);
}

function accionAdminEstado() {
  return conBloqueo(function () {
    asegurarHojas();
    var instalado = hayAdmins();
    if (!instalado && !leerPrivado('codigoInstalacion')) {
      var alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      var hex = aleatorioHex(16);
      var codigo = '';
      for (var i = 0; i < 8; i++) codigo += alfabeto.charAt(parseInt(hex.substr(i * 2, 2), 16) % alfabeto.length);
      guardarPrivado('codigoInstalacion', codigo);
      escribirInstalacion('Código de instalación del panel', codigo,
        'Abre el panel de administración de la web (admin.html) y escribe este código para crear tu cuenta de ' +
        'administrador principal. Después de usarlo deja de valer.');
    }
    return { instalado: instalado };
  });
}

function accionAdminInstalar(d) {
  return conBloqueo(function () {
    asegurarHojas();
    if (hayAdmins()) fallo('ya_instalado');
    var codigo = leerPrivado('codigoInstalacion');
    if (!codigo || texto(d.codigo).trim().toUpperCase() !== codigo) fallo('codigo_incorrecto');
    var usuario = normalizarUsuario(d.usuario);
    if (!usuario) fallo('usuario_invalido');
    var clave = validarClave(d.clave);
    var a = crearAdmin(usuario, clave, PERMISOS, true, 'instalación');
    guardarPrivado('codigoInstalacion', '');
    escribirInstalacion('Instalación completada', '',
      'El panel ya tiene administrador principal: ' + usuario + '. Este código ya no hace falta.');
    registrar(usuario, 'instalar', null);
    return sesionNueva(a);
  });
}

function accionAdminLogin(d) {
  var usuario = normalizarUsuario(d.usuario);
  var clave = texto(d.clave);
  return conBloqueo(function () {
    var a = usuario ? buscarAdmin(usuario) : null;
    if (!a || a.activo !== 'SI') fallo('credenciales');
    if (a.bloqueadoHasta && Date.parse(a.bloqueadoHasta) > ahoraMs()) fallo('bloqueado_temporal');
    if (hashClave(clave, a.sal) !== a.hash) {
      var n = num(a.intentos) + 1;
      a.intentos = String(n);
      if (n >= INTENTOS_LOGIN) {
        a.intentos = '0';
        a.bloqueadoHasta = new Date(ahoraMs() + MINUTOS_BLOQUEO_LOGIN * 60000).toISOString();
      }
      escribirFila('Admins', a);
      fallo('credenciales');
    }
    if (a.intentos !== '0' || a.bloqueadoHasta) {
      a.intentos = '0';
      a.bloqueadoHasta = '';
      escribirFila('Admins', a);
    }
    return sesionNueva(a);
  });
}

function accionAdminLogout(d) {
  var token = texto(d.token);
  if (/^[a-f0-9]{64}$/.test(token)) cache().remove('tok:' + token);
  return {};
}

function accionAdminYo(d) {
  var yo = exigirAdmin(d);
  return { usuario: yo.usuario, permisos: yo.permisos, propietario: yo.propietario };
}

function accionAdminCambiarClave(d) {
  var yo = exigirAdmin(d);
  return conBloqueo(function () {
    var a = buscarAdmin(yo.usuario);
    if (hashClave(texto(d.claveActual), a.sal) !== a.hash) fallo('credenciales');
    var nueva = validarClave(d.claveNueva);
    a.sal = aleatorioHex(32);
    a.hash = hashClave(nueva, a.sal);
    escribirFila('Admins', a);
    registrar(yo.usuario, 'cambiar_clave', null);
    return {};
  });
}

/* ------------------------------------------------------------------ */
/* Panel: usuarios                                                     */
/* ------------------------------------------------------------------ */

function accionAdminUsuarios(d) {
  exigirAdmin(d, 'usuarios');
  return {
    usuarios: leerTabla('Admins').filter(function (a) { return a.usuario; }).map(publicoAdmin),
    permisos: PERMISOS
  };
}

function accionAdminUsuarioGuardar(d) {
  var yo = exigirAdmin(d, 'usuarios');
  var usuario = normalizarUsuario(d.usuario);
  if (!usuario) fallo('usuario_invalido');
  var permisos = filtrarPermisos(d.permisos);
  var activo = d.activo === false ? 'NO' : 'SI';
  return conBloqueo(function () {
    var a = buscarAdmin(usuario);
    if (a) {
      if (a.propietario === 'SI') fallo('propietario_protegido');
      a.permisos = permisos.join(',');
      a.activo = activo;
      if (d.clave) {
        var clave = validarClave(d.clave);
        a.sal = aleatorioHex(32);
        a.hash = hashClave(clave, a.sal);
        a.intentos = '0';
        a.bloqueadoHasta = '';
      }
      escribirFila('Admins', a);
      registrar(yo.usuario, 'usuario_editar', { usuario: usuario, permisos: permisos, activo: activo });
    } else {
      a = crearAdmin(usuario, validarClave(d.clave), permisos, false, yo.usuario, activo);
      registrar(yo.usuario, 'usuario_crear', { usuario: usuario, permisos: permisos });
    }
    return { usuario: publicoAdmin(a) };
  });
}

function accionAdminUsuarioEliminar(d) {
  var yo = exigirAdmin(d, 'usuarios');
  var usuario = normalizarUsuario(d.usuario);
  return conBloqueo(function () {
    var a = buscarAdmin(usuario);
    if (!a) fallo('no_encontrado');
    if (a.propietario === 'SI') fallo('propietario_protegido');
    if (a.usuario === yo.usuario) fallo('no_a_ti_mismo');
    obtenerHoja('Admins', true).deleteRow(a._fila);
    registrar(yo.usuario, 'usuario_eliminar', { usuario: usuario });
    return {};
  });
}

function accionAdminIntegracionClave(d) {
  var yo = exigirAdmin(d, 'usuarios');
  return conBloqueo(function () {
    var clave = 'tnx_' + aleatorioHex(40);
    guardarPrivado('integracionHash', sha256(clave));
    registrar(yo.usuario, 'integracion_clave', null);
    return { clave: clave };
  });
}

/* ------------------------------------------------------------------ */
/* Panel: puntos, concursos y ranking                                  */
/* ------------------------------------------------------------------ */

function accionAdminPuntos(d) {
  var yo = exigirAdmin(d, 'puntos');
  var usuario = normalizarUsuario(d.usuario);
  if (!usuario) fallo('usuario_invalido');
  var p = Number(d.puntos);
  if (!esEntero(p) || p === 0 || Math.abs(p) > 1000000) fallo('puntos_invalidos');
  var tipo = texto(d.tipo);
  if (tipo !== 'directo' && tipo !== 'ajuste') fallo('tipo_invalido');
  var ronda = rondaActual();
  if (!ronda) fallo('sin_ronda');
  return conBloqueo(function () {
    asegurarJugador(usuario, '');
    var m = escribirFila('Movimientos', {
      id: nuevoId('M'), fecha: ahoraIso(), ronda: ronda.id, usuario: usuario, tipo: tipo, puntos: p,
      detalle: limpiarTexto(d.detalle, 100), autor: yo.usuario, estado: 'valido', ref: ''
    });
    sumarPuntos(ronda.id, usuario, tipo === 'directo' ? 'directos' : 'ajustes', p);
    olvidarRanking(ronda.id);
    registrar(yo.usuario, 'puntos', { usuario: usuario, puntos: p, tipo: tipo, detalle: m.detalle });
    return { movimiento: m.id };
  });
}

function accionAdminRanking(d) {
  exigirAdmin(d);
  var rondas = rondasOrdenadas();
  var r = null;
  for (var i = 0; i < rondas.length; i++) {
    if (!d.ronda ? i === 0 : rondas[i].id === d.ronda) { r = rondas[i]; break; }
  }
  if (!r) return { ronda: null, jugadores: [] };
  return { ronda: conEstado(publicaRonda(r)), jugadores: calcularRanking(r.id, true) };
}

function accionAdminRondas(d) {
  exigirAdmin(d);
  return {
    rondas: rondasOrdenadas().map(function (r) {
      var o = conEstado(publicaRonda(r));
      o.creada = r.creada;
      o.creadaPor = r.creadaPor;
      return o;
    })
  };
}

function leerFechasRonda(d) {
  var inicio = Date.parse(texto(d.inicio));
  var fin = Date.parse(texto(d.fin));
  if (!isFinite(inicio) || !isFinite(fin) || fin <= inicio) fallo('fechas_invalidas');
  return {
    nombre: limpiarTexto(d.nombre, 60) || 'Concurso',
    inicio: new Date(inicio).toISOString(), fin: new Date(fin).toISOString(), finMs: fin
  };
}

function accionAdminRondaNueva(d) {
  var yo = exigirAdmin(d, 'concurso');
  var f = leerFechasRonda(d);
  if (f.finMs <= ahoraMs()) fallo('fechas_invalidas');
  return conBloqueo(function () {
    var r = escribirFila('Rondas', {
      id: nuevoId('R'), nombre: f.nombre, inicio: f.inicio, fin: f.fin, creada: ahoraIso(), creadaPor: yo.usuario
    });
    olvidarRonda();
    registrar(yo.usuario, 'ronda_nueva', { id: r.id, nombre: f.nombre, inicio: f.inicio, fin: f.fin });
    return { ronda: conEstado(publicaRonda(r)) };
  });
}

function accionAdminRondaEditar(d) {
  var yo = exigirAdmin(d, 'concurso');
  var f = leerFechasRonda(d);
  return conBloqueo(function () {
    var rondas = rondasOrdenadas();
    if (!rondas.length) fallo('sin_ronda');
    var r = rondas[0];
    r.nombre = f.nombre;
    r.inicio = f.inicio;
    r.fin = f.fin;
    escribirFila('Rondas', r);
    olvidarRonda();
    olvidarRanking(r.id);
    registrar(yo.usuario, 'ronda_editar', { id: r.id, nombre: f.nombre, inicio: f.inicio, fin: f.fin });
    return { ronda: conEstado(publicaRonda(r)) };
  });
}

function accionAdminAjustesGuardar(d) {
  var yo = exigirAdmin(d, 'concurso');
  var nuevos = d.puntos || {};
  var actual = leerAjustes().puntos;
  var limites = { porMinuto: [0, 1000], divisor: [1, 1000000], referidoInvita: [0, 100000], referidoInvitado: [0, 100000] };
  var resultado = {};
  for (var k in limites) {
    if (!limites.hasOwnProperty(k)) continue;
    var v = nuevos.hasOwnProperty(k) ? Number(nuevos[k]) : actual[k];
    if (!esEntero(v) || v < limites[k][0] || v > limites[k][1]) fallo('valor_invalido');
    resultado[k] = v;
  }
  return conBloqueo(function () {
    guardarAjuste('puntos', resultado);
    registrar(yo.usuario, 'ajustes_puntos', resultado);
    return { puntos: resultado };
  });
}

/* ------------------------------------------------------------------ */
/* Panel: moderación                                                   */
/* ------------------------------------------------------------------ */

function accionAdminJugador(d) {
  exigirAdmin(d, 'moderar');
  var u = normalizarUsuario(d.usuario);
  if (!u) fallo('usuario_invalido');
  var ronda = rondaActual();
  var rid = texto(d.ronda) || (ronda ? ronda.id : '');
  var j = buscarJugador(u);
  var p = rid ? filaPuntos(rid, u, false) : null;
  var sesiones = leerTabla('Sesiones').filter(function (s) { return s.usuario === u && s.ronda === rid; })
    .slice(-100).reverse().map(function (s) {
      return {
        id: s.id, juego: s.juego, inicio: s.inicio, ultimoLatido: s.ultimoLatido, minutos: num(s.minutosAcreditados),
        partidas: num(s.partidas), puntos: num(s.puntosTiempo) + num(s.puntosPartidas),
        mejorPuntuacion: num(s.mejorPuntuacion), estado: s.estado
      };
    });
  var referidos = leerTabla('Referidos').filter(function (r) { return r.invitado === u || r.invitadoPor === u; })
    .reverse().map(function (r) {
      return {
        id: r.id, fecha: r.fecha, ronda: r.ronda, invitado: r.invitado, invitadoPor: r.invitadoPor, estado: r.estado,
        puntos: r.invitado === u ? num(r.puntosInvitado) : num(r.puntosInvitador)
      };
    });
  var movimientos = leerTabla('Movimientos').filter(function (m) { return m.usuario === u && m.ronda === rid; })
    .slice(-100).reverse().map(function (m) {
      return { id: m.id, fecha: m.fecha, tipo: m.tipo, puntos: num(m.puntos), detalle: m.detalle, autor: m.autor, estado: m.estado };
    });
  return {
    jugador: j ? { usuario: j.usuario, nombre: j.nombre, creado: j.creado, ultimaVez: j.ultimaVez, bloqueado: estaBloqueado(j) }
      : { usuario: u, nombre: '', creado: '', ultimaVez: '', bloqueado: false },
    ronda: rid,
    puntos: {
      juegos: p ? num(p.juegos) : 0, directos: p ? num(p.directos) : 0, referidos: p ? num(p.referidos) : 0,
      ajustes: p ? num(p.ajustes) : 0, total: p ? num(p.total) : 0
    },
    sesiones: sesiones, referidos: referidos, movimientos: movimientos
  };
}

function accionAdminBloquear(d) {
  var yo = exigirAdmin(d, 'moderar');
  var u = normalizarUsuario(d.usuario);
  if (!u) fallo('usuario_invalido');
  var bloquear = d.bloqueado === true;
  return conBloqueo(function () {
    var j = asegurarJugador(u, '');
    j.bloqueado = bloquear ? 'SI' : 'NO';
    escribirFila('Jugadores', j);
    if (bloquear) cerrarSesionesAbiertas(u, 'cerrada');
    var r = rondaActual();
    if (r) olvidarRanking(r.id);
    registrar(yo.usuario, bloquear ? 'bloquear' : 'desbloquear', { usuario: u });
    return {};
  });
}

function accionAdminAnular(d) {
  var yo = exigirAdmin(d, 'moderar');
  var tipo = texto(d.tipo);
  var id = texto(d.id);
  var hojas = { sesion: 'Sesiones', referido: 'Referidos', movimiento: 'Movimientos' };
  if (!hojas.hasOwnProperty(tipo)) fallo('tipo_invalido');
  return conBloqueo(function () {
    var filas = leerTabla(hojas[tipo]);
    var f = null;
    for (var i = 0; i < filas.length; i++) if (filas[i].id === id) f = filas[i];
    if (!f) fallo('no_encontrado');
    if (f.estado === 'anulada' || f.estado === 'anulado') fallo('ya_anulado');
    if (tipo === 'sesion') {
      sumarPuntos(f.ronda, f.usuario, 'juegos', -(num(f.puntosTiempo) + num(f.puntosPartidas)));
      f.estado = 'anulada';
    } else if (tipo === 'referido') {
      sumarPuntos(f.ronda, f.invitado, 'referidos', -num(f.puntosInvitado));
      sumarPuntos(f.ronda, f.invitadoPor, 'referidos', -num(f.puntosInvitador));
      f.estado = 'anulado';
    } else {
      sumarPuntos(f.ronda, f.usuario, f.tipo === 'directo' ? 'directos' : 'ajustes', -num(f.puntos));
      f.estado = 'anulado';
    }
    escribirFila(hojas[tipo], f);
    olvidarRanking(f.ronda);
    registrar(yo.usuario, 'anular', { tipo: tipo, id: id });
    return {};
  });
}

/* ------------------------------------------------------------------ */
/* Panel: textos, diseño e imágenes                                    */
/* ------------------------------------------------------------------ */

function accionAdminTextosGuardar(d) {
  var yo = exigirAdmin(d, 'textos');
  var cambios = d.cambios;
  if (!cambios || typeof cambios !== 'object' || Array.isArray(cambios)) fallo('valor_invalido');
  var claves = Object.keys(cambios);
  if (claves.length > 300) fallo('valor_invalido');
  claves.forEach(function (k) {
    if (!/^[a-z0-9_.-]{1,60}$/.test(k)) fallo('clave_invalida');
    var c = cambios[k];
    if (!c || typeof c !== 'object') fallo('valor_invalido');
    ['es', 'en'].forEach(function (idioma) {
      if (c.hasOwnProperty(idioma) && (typeof c[idioma] !== 'string' || c[idioma].length > 2000)) fallo('valor_invalido');
    });
  });
  return conBloqueo(function () {
    var filas = leerTabla('Textos');
    var porClave = {};
    filas.forEach(function (f) { if (f.clave) porClave[f.clave] = f; });
    claves.forEach(function (k) {
      var f = porClave[k] || { clave: k, es: '', en: '' };
      if (cambios[k].hasOwnProperty('es')) f.es = cambios[k].es.trim();
      if (cambios[k].hasOwnProperty('en')) f.en = cambios[k].en.trim();
      escribirFila('Textos', f);
      porClave[k] = f;
    });
    cache().remove('contenido');
    registrar(yo.usuario, 'textos', { claves: claves.slice(0, 20) });
    return {};
  });
}

function mezclarValores(actual, cambios, permitidos, valido, normalizar) {
  var out = {};
  for (var k in actual) if (actual.hasOwnProperty(k)) out[k] = actual[k];
  if (!cambios) return out;
  if (typeof cambios !== 'object' || Array.isArray(cambios)) fallo('valor_invalido');
  for (var c in cambios) {
    if (!cambios.hasOwnProperty(c)) continue;
    if (permitidos.indexOf(c) < 0) fallo('valor_invalido');
    var v = cambios[c];
    if (v === '' || v === null) { delete out[c]; continue; }
    if (!valido(v)) fallo('valor_invalido');
    out[c] = normalizar ? normalizar(v) : v;
  }
  return out;
}

function accionAdminEstiloGuardar(d) {
  var yo = exigirAdmin(d, 'diseno');
  var aj = leerAjustes();
  var colores = mezclarValores(aj.colores, d.colores, COLORES_PERMITIDOS,
    function (v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v); },
    function (v) { return v.toLowerCase(); });
  var imagenes = mezclarValores(aj.imagenes, d.imagenes, IMAGENES_PERMITIDAS, esUrlSegura);
  var enlaces = mezclarValores(aj.enlaces, d.enlaces, ENLACES_PERMITIDOS, esUrlSegura);
  return conBloqueo(function () {
    if (d.colores) guardarAjuste('colores', colores);
    if (d.imagenes) guardarAjuste('imagenes', imagenes);
    if (d.enlaces) guardarAjuste('enlaces', enlaces);
    registrar(yo.usuario, 'estilo', { colores: d.colores || null, imagenes: d.imagenes || null, enlaces: d.enlaces || null });
    return { colores: colores, imagenes: imagenes, enlaces: enlaces };
  });
}

function accionAdminImagenSubir(d) {
  var yo = exigirAdmin(d, 'diseno');
  var tipo = texto(d.tipo);
  if (TIPOS_IMAGEN.indexOf(tipo) < 0) fallo('tipo_invalido');
  var datos = texto(d.datos);
  if (!datos) fallo('imagen_invalida');
  if (datos.length > 5600000) fallo('imagen_grande');
  var bytes;
  try {
    bytes = Utilities.base64Decode(datos);
  } catch (err) {
    fallo('imagen_invalida');
  }
  var nombre = limpiarTexto(d.nombre, 80).replace(/[^\w.\- ]+/g, '') || 'imagen';
  var archivo = DriveApp.getFolderById(ID_CARPETA_IMAGENES).createFile(Utilities.newBlob(bytes, tipo, nombre));
  archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var id = archivo.getId();
  conBloqueo(function () { registrar(yo.usuario, 'imagen_subir', { id: id, nombre: nombre }); });
  return { id: id, url: 'https://lh3.googleusercontent.com/d/' + id };
}

function accionAdminRegistro(d) {
  exigirAdmin(d);
  return {
    registro: leerUltimas('Registro', 200).reverse().map(function (r) {
      return { fecha: r.fecha, admin: r.admin, accion: r.accion, detalle: r.detalle };
    })
  };
}
