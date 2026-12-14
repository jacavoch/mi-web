import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './apps-script-falso.mjs';

const CLAVE_DUENO = 'dragon-blanco-1';

function codigoInstalacion(libro) {
  const h = libro.getSheetByName('Instalación');
  assert.ok(h, 'debe existir la pestaña Instalación');
  return h.datos[0][1];
}

function instalar(srv) {
  assert.equal(srv.llamar('admin_estado').instalado, false);
  const r = srv.llamar('admin_instalar', { codigo: codigoInstalacion(srv.libro), usuario: 'Jacavoch', clave: CLAVE_DUENO });
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.token;
}

function concursoActivo(srv, token, extra = {}) {
  const r = srv.llamar('admin_ronda_nueva', {
    token, nombre: 'Diciembre', inicio: '2026-12-15T05:00:00.000Z', fin: '2027-01-01T04:59:59.000Z', ...extra,
  });
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.ronda;
}

function entradaRanking(srv, usuario) {
  return srv.llamar('ranking').jugadores.find((j) => j.usuario === usuario);
}

test('contenido sin datos devuelve valores por defecto y sin concurso', () => {
  const srv = crearEntorno();
  const r = srv.llamar('contenido');
  assert.equal(r.ok, true);
  assert.deepEqual(r.ajustes.puntos, { porMinuto: 5, divisor: 100, referidoInvita: 20, referidoInvitado: 20 });
  assert.equal(r.ronda, null);
  assert.deepEqual(r.textos, {});
  assert.ok(r.ahora);
});

test('acción desconocida y cuerpo roto responden con error claro', () => {
  const srv = crearEntorno();
  assert.equal(srv.llamar('nada').error, 'accion_desconocida');
  const salida = srv.contexto.doPost({ postData: { contents: '{roto' } });
  assert.equal(JSON.parse(salida.getContent()).error, 'peticion_invalida');
});

test('doGet solo permite lecturas públicas', () => {
  const srv = crearEntorno();
  const leer = (p) => JSON.parse(srv.contexto.doGet({ parameter: p }).getContent());
  assert.equal(leer({ accion: 'contenido' }).ok, true);
  assert.equal(leer({ accion: 'admin_puntos' }).error, 'accion_desconocida');
  assert.equal(leer({}).ok, true);
});

test('instalación: código obligatorio, una sola vez, crea al propietario con todos los permisos', () => {
  const srv = crearEntorno();
  srv.llamar('admin_estado');
  assert.equal(srv.llamar('admin_instalar', { codigo: 'MALO', usuario: 'yo', clave: CLAVE_DUENO }).error, 'codigo_incorrecto');
  const r = srv.llamar('admin_instalar', { codigo: codigoInstalacion(srv.libro), usuario: '@Jacavoch', clave: CLAVE_DUENO });
  assert.equal(r.ok, true);
  assert.equal(r.usuario, 'jacavoch');
  assert.equal(r.propietario, true);
  assert.deepEqual(r.permisos.sort(), ['concurso', 'diseno', 'moderar', 'puntos', 'textos', 'usuarios']);
  assert.equal(srv.llamar('admin_estado').instalado, true);
  assert.equal(srv.llamar('admin_instalar', { codigo: 'X', usuario: 'otro', clave: CLAVE_DUENO }).error, 'ya_instalado');
  assert.equal(codigoInstalacion(srv.libro), '', 'el código se borra tras instalar');
});

test('instalación rechaza contraseñas cortas y usuarios no válidos', () => {
  const srv = crearEntorno();
  srv.llamar('admin_estado');
  const codigo = codigoInstalacion(srv.libro);
  assert.equal(srv.llamar('admin_instalar', { codigo, usuario: 'yo', clave: 'corta' }).error, 'clave_corta');
  assert.equal(srv.llamar('admin_instalar', { codigo, usuario: 'a b<', clave: CLAVE_DUENO }).error, 'usuario_invalido');
});

test('login correcto, incorrecto y bloqueo de 15 minutos tras 5 fallos', () => {
  const srv = crearEntorno();
  instalar(srv);
  assert.equal(srv.llamar('admin_login', { usuario: 'jacavoch', clave: CLAVE_DUENO }).ok, true);
  assert.equal(srv.llamar('admin_login', { usuario: 'nadie', clave: CLAVE_DUENO }).error, 'credenciales');
  for (let i = 0; i < 5; i++) {
    assert.equal(srv.llamar('admin_login', { usuario: 'jacavoch', clave: 'mal-mal-mal' }).error, 'credenciales');
  }
  assert.equal(srv.llamar('admin_login', { usuario: 'jacavoch', clave: CLAVE_DUENO }).error, 'bloqueado_temporal');
  srv.reloj.avanzar(15 * 60 + 1);
  const ok = srv.llamar('admin_login', { usuario: 'JACAVOCH', clave: CLAVE_DUENO });
  assert.equal(ok.ok, true);
  assert.equal(srv.llamar('admin_yo', { token: ok.token }).usuario, 'jacavoch');
});

test('la sesión del panel caduca tras 6 horas sin uso y se cierra con logout', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  assert.equal(srv.llamar('admin_yo', { token }).ok, true);
  srv.reloj.avanzar(5 * 3600);
  assert.equal(srv.llamar('admin_yo', { token }).ok, true, 'usar la sesión la renueva');
  srv.reloj.avanzar(6 * 3600 + 5);
  assert.equal(srv.llamar('admin_yo', { token }).error, 'sesion_caducada');
  const t2 = srv.llamar('admin_login', { usuario: 'jacavoch', clave: CLAVE_DUENO }).token;
  srv.llamar('admin_logout', { token: t2 });
  assert.equal(srv.llamar('admin_yo', { token: t2 }).error, 'sesion_caducada');
  assert.equal(srv.llamar('admin_yo', { token: 'inventado' }).error, 'sesion_caducada');
});

test('usuarios del panel: permisos limitan las acciones y el propietario está protegido', () => {
  const srv = crearEntorno();
  const dueno = instalar(srv);
  concursoActivo(srv, dueno);
  let r = srv.llamar('admin_usuario_guardar', { token: dueno, usuario: 'socio', clave: 'clave-del-socio', permisos: ['puntos', 'inventado'], activo: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  const socio = srv.llamar('admin_login', { usuario: 'socio', clave: 'clave-del-socio' });
  assert.deepEqual(socio.permisos, ['puntos']);
  assert.equal(srv.llamar('admin_ronda_nueva', { token: socio.token, nombre: 'x', inicio: '2026-12-15T05:00:00Z', fin: '2026-12-30T05:00:00Z' }).error, 'sin_permiso');
  assert.equal(srv.llamar('admin_textos_guardar', { token: socio.token, cambios: {} }).error, 'sin_permiso');
  assert.equal(srv.llamar('admin_puntos', { token: socio.token, usuario: 'ana', puntos: 10, tipo: 'directo', detalle: 'regalo' }).ok, true);
  assert.equal(srv.llamar('admin_ranking', { token: socio.token }).ok, true, 'cualquier admin ve el ranking');

  // Gestor de usuarios que no es propietario no puede tocar al propietario
  srv.llamar('admin_usuario_guardar', { token: dueno, usuario: 'gestor', clave: 'clave-gestor-1', permisos: ['usuarios'], activo: true });
  const gestor = srv.llamar('admin_login', { usuario: 'gestor', clave: 'clave-gestor-1' }).token;
  assert.equal(srv.llamar('admin_usuario_guardar', { token: gestor, usuario: 'jacavoch', permisos: [], activo: false }).error, 'propietario_protegido');
  assert.equal(srv.llamar('admin_usuario_eliminar', { token: gestor, usuario: 'jacavoch' }).error, 'propietario_protegido');
  assert.equal(srv.llamar('admin_usuario_eliminar', { token: gestor, usuario: 'gestor' }).error, 'no_a_ti_mismo');

  // Desactivar a alguien corta su sesión en la siguiente petición
  srv.llamar('admin_usuario_guardar', { token: dueno, usuario: 'socio', permisos: ['puntos'], activo: false });
  assert.equal(srv.llamar('admin_yo', { token: socio.token }).error, 'sesion_caducada');
  assert.equal(srv.llamar('admin_login', { usuario: 'socio', clave: 'clave-del-socio' }).error, 'credenciales');

  // Quitar un permiso se aplica al momento
  srv.llamar('admin_usuario_guardar', { token: dueno, usuario: 'gestor', permisos: [], activo: true });
  assert.equal(srv.llamar('admin_usuarios', { token: gestor }).error, 'sin_permiso');

  const lista = srv.llamar('admin_usuarios', { token: dueno }).usuarios;
  assert.deepEqual(lista.map((u) => u.usuario).sort(), ['gestor', 'jacavoch', 'socio']);
  assert.ok(lista.every((u) => !('hash' in u) && !('sal' in u)), 'nunca devuelve hashes');
  assert.equal(srv.llamar('admin_usuario_eliminar', { token: dueno, usuario: 'socio' }).ok, true);
  assert.equal(srv.llamar('admin_usuario_guardar', { token: dueno, usuario: 'nuevo', permisos: [] }).error, 'clave_corta');
});

test('cambiar la propia contraseña exige la actual', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  assert.equal(srv.llamar('admin_cambiar_clave', { token, claveActual: 'mala', claveNueva: 'nueva-clave-1' }).error, 'credenciales');
  assert.equal(srv.llamar('admin_cambiar_clave', { token, claveActual: CLAVE_DUENO, claveNueva: 'nueva-clave-1' }).ok, true);
  assert.equal(srv.llamar('admin_login', { usuario: 'jacavoch', clave: 'nueva-clave-1' }).ok, true);
});

test('sin concurso activo no se suman puntos', () => {
  const srv = crearEntorno();
  assert.equal(srv.llamar('referido', { invitado: 'ana', invitadoPor: 'beto' }).error, 'ronda_inactiva');
  const s = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' });
  assert.equal(s.ok, true);
  assert.equal(s.sid, null);
  assert.equal(s.motivo, 'sin_ronda');
});

test('concurso: fechas válidas, próxima, activa y terminada', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  assert.equal(srv.llamar('admin_ronda_nueva', { token, nombre: 'x', inicio: '2026-12-20T05:00:00Z', fin: '2026-12-19T05:00:00Z' }).error, 'fechas_invalidas');
  assert.equal(srv.llamar('admin_ronda_nueva', { token, nombre: 'x', inicio: 'ayer', fin: '2026-12-19T05:00:00Z' }).error, 'fechas_invalidas');
  concursoActivo(srv, token, { inicio: '2026-12-20T05:00:00.000Z' });
  assert.equal(srv.llamar('contenido').ronda.estado, 'proxima');
  assert.equal(srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' }).motivo, 'ronda_proxima');
  srv.reloj.fijar('2026-12-21T00:00:00Z');
  assert.equal(srv.llamar('contenido').ronda.estado, 'activa');
  srv.reloj.fijar('2027-01-02T00:00:00Z');
  assert.equal(srv.llamar('contenido').ronda.estado, 'terminada');
  assert.equal(srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' }).motivo, 'ronda_terminada');
});

test('referidos: ambos suman, una vez por @, sin invitarse a sí mismo', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv));
  const r = srv.llamar('referido', { invitado: ' @Ana_99 ', invitadoPor: 'Beto.Tnx', nombre: 'Ana' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.puntosInvitado, r.puntosInvitador], [20, 20]);
  assert.equal(srv.llamar('referido', { invitado: 'ana_99', invitadoPor: 'carla' }).error, 'ya_invitado');
  assert.equal(srv.llamar('referido', { invitado: 'dani', invitadoPor: '@DANI' }).error, 'mismo_usuario');
  assert.equal(srv.llamar('referido', { invitado: 'x', invitadoPor: 'beto' }).error, 'usuario_invalido');
  assert.equal(srv.llamar('referido', { invitado: 'eva<script>', invitadoPor: 'beto' }).error, 'usuario_invalido');
  assert.equal(srv.llamar('referido', { invitado: 'a'.repeat(25), invitadoPor: 'beto' }).error, 'usuario_invalido');
  const ana = entradaRanking(srv, 'ana_99');
  assert.equal(ana.referidos, 20);
  assert.equal(ana.nombre, 'Ana');
  const beto = entradaRanking(srv, 'beto.tnx');
  assert.equal(beto.total, 20);
  assert.equal(beto.invitados, 1);
});

test('juego: el tiempo solo cuenta con interacción, 5 puntos por minuto, máximo 45 s por latido', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv));
  const s = srv.llamar('sesion_inicio', { usuario: 'ana', nombre: 'Ana', juego: 'regalos' });
  assert.ok(s.sid);
  assert.deepEqual(s.puntos, { porMinuto: 5, divisor: 100 });
  srv.reloj.avanzar(30);
  assert.equal(srv.llamar('sesion_latido', { sid: s.sid, interacciones: 4 }).sesion.puntos, 0);
  srv.reloj.avanzar(30);
  let l = srv.llamar('sesion_latido', { sid: s.sid, interacciones: 2 });
  assert.equal(l.sesion.minutos, 1);
  assert.equal(l.sesion.puntos, 5);
  srv.reloj.avanzar(30);
  srv.llamar('sesion_latido', { sid: s.sid, interacciones: 0 });
  srv.reloj.avanzar(30);
  l = srv.llamar('sesion_latido', { sid: s.sid, interacciones: 0 });
  assert.equal(l.sesion.minutos, 1, 'sin interacción no suma tiempo');
  srv.reloj.avanzar(600);
  l = srv.llamar('sesion_latido', { sid: s.sid, interacciones: 9 });
  assert.equal(l.sesion.minutos, 1, 'un latido tardío solo cuenta 45 s');
  srv.reloj.avanzar(20);
  l = srv.llamar('sesion_latido', { sid: s.sid, interacciones: 1 });
  assert.equal(l.sesion.minutos, 2);
  assert.equal(entradaRanking(srv, 'ana').juegos, 10);
});

test('latidos muy seguidos no inflan el tiempo', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv));
  const { sid } = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'memoria' });
  for (let i = 0; i < 100; i++) {
    srv.reloj.avanzar(0.5);
    srv.llamar('sesion_latido', { sid, interacciones: 1 });
  }
  assert.equal(srv.llamar('sesion_latido', { sid, interacciones: 1 }).sesion.minutos, 0);
});

test('partidas: puntuación sin los dos ceros y puntuaciones imposibles rechazadas', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  // sin puntos por tiempo para comprobar solo los de las partidas
  srv.llamar('admin_ajustes_guardar', { token, puntos: { porMinuto: 0, divisor: 100, referidoInvita: 20, referidoInvitado: 20 } });
  const { sid } = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' });
  let p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(45);
  let f = srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 25200 });
  assert.equal(f.ok, true, JSON.stringify(f));
  assert.equal(f.puntos, 252);
  assert.equal(f.sesion.partidas, 1);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 100 }).error, 'partida_desconocida', 'no se puede cerrar dos veces');

  p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(2);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 29000 }).error, 'puntuacion_imposible');
  p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(3600);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 900000 }).error, 'puntuacion_imposible', 'tope por partida');
  p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(10);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: -5 }).error, 'puntuacion_invalida');
  p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(10);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 1250 }).puntos, 12, 'redondea hacia abajo');
  assert.equal(entradaRanking(srv, 'ana').juegos, 264);
  assert.equal(srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'tetris' }).error, 'juego_invalido');
});

test('una sola sesión abierta por @: abrir otra cierra la anterior', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv));
  const a = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' });
  srv.reloj.avanzar(5);
  const b = srv.llamar('sesion_inicio', { usuario: '@ANA', juego: 'memoria' });
  assert.notEqual(a.sid, b.sid);
  srv.reloj.avanzar(30);
  assert.equal(srv.llamar('sesion_latido', { sid: a.sid, interacciones: 3 }).error, 'sesion_cerrada');
  assert.equal(srv.llamar('partida_inicio', { sid: a.sid }).error, 'sesion_cerrada');
  assert.equal(srv.llamar('sesion_latido', { sid: b.sid, interacciones: 3 }).ok, true);
  // aunque la caché se pierda, se sigue detectando la sesión abierta
  srv.cache.clear();
  const c = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'dragon' });
  srv.reloj.avanzar(30);
  assert.equal(srv.llamar('sesion_latido', { sid: b.sid, interacciones: 3 }).error, 'sesion_cerrada');
  assert.equal(srv.llamar('sesion_latido', { sid: c.sid, interacciones: 3 }).ok, true);
  srv.llamar('sesion_fin', { sid: c.sid });
  assert.equal(srv.llamar('sesion_latido', { sid: c.sid, interacciones: 3 }).error, 'sesion_cerrada');
  assert.equal(srv.llamar('sesion_latido', { sid: 'Snoexiste', interacciones: 3 }).error, 'sesion_desconocida');
});

test('al terminar el concurso las sesiones abiertas dejan de sumar', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv), { fin: '2026-12-15T15:01:00.000Z' });
  const { sid } = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' });
  const p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(40);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 5000 }).puntos, 50);
  srv.reloj.avanzar(40);
  const l = srv.llamar('sesion_latido', { sid, interacciones: 1 });
  assert.equal(l.error, 'ronda_inactiva');
  assert.equal(entradaRanking(srv, 'ana').total, 50);
});

test('concurso nuevo pone los puntos a 0; cambiar fechas del actual no', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  const r1 = concursoActivo(srv, token);
  srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 40, tipo: 'directo', detalle: 'regalos' });
  const editado = srv.llamar('admin_ronda_editar', { token, nombre: 'Diciembre largo', inicio: '2026-12-15T05:00:00.000Z', fin: '2027-01-15T04:59:59.000Z' });
  assert.equal(editado.ok, true, JSON.stringify(editado));
  assert.equal(entradaRanking(srv, 'ana').total, 40);
  assert.equal(srv.llamar('contenido').ronda.nombre, 'Diciembre largo');
  const r2 = srv.llamar('admin_ronda_nueva', { token, nombre: 'Enero', inicio: '2026-12-15T05:00:00.000Z', fin: '2027-02-01T04:59:59.000Z' }).ronda;
  assert.notEqual(r1.id, r2.id);
  assert.deepEqual(srv.llamar('ranking').jugadores, []);
  const viejo = srv.llamar('admin_ranking', { token, ronda: r1.id });
  assert.equal(viejo.jugadores[0].usuario, 'ana');
  assert.equal(viejo.jugadores[0].total, 40);
  assert.deepEqual(srv.llamar('admin_rondas', { token }).rondas.map((r) => r.id), [r2.id, r1.id]);
  // el referido ya usado en otro concurso no se puede repetir
  srv.llamar('referido', { invitado: 'luis', invitadoPor: 'ana' });
  srv.llamar('admin_ronda_nueva', { token, nombre: 'Feb', inicio: '2026-12-15T05:00:00.000Z', fin: '2027-03-01T04:59:59.000Z' });
  assert.equal(srv.llamar('referido', { invitado: 'luis', invitadoPor: 'eva' }).error, 'ya_invitado');
});

test('ranking: orden, empates, buscador de datos y desglose', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('admin_puntos', { token, usuario: 'zoe', puntos: 30, tipo: 'directo', detalle: '' });
  srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 30, tipo: 'directo', detalle: '' });
  srv.llamar('admin_puntos', { token, usuario: 'luis', puntos: 50, tipo: 'directo', detalle: '' });
  srv.llamar('admin_puntos', { token, usuario: 'luis', puntos: -10, tipo: 'ajuste', detalle: 'corrección' });
  const j = srv.llamar('ranking').jugadores;
  assert.deepEqual(j.map((x) => [x.puesto, x.usuario, x.total]), [[1, 'luis', 40], [2, 'ana', 30], [2, 'zoe', 30]]);
  assert.deepEqual([j[0].directos, j[0].ajustes, j[0].juegos, j[0].referidos], [50, -10, 0, 0]);
  assert.equal(srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 0, tipo: 'directo' }).error, 'puntos_invalidos');
  assert.equal(srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 2.5, tipo: 'directo' }).error, 'puntos_invalidos');
  assert.equal(srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 5, tipo: 'regalo' }).error, 'tipo_invalido');
});

test('moderación: bloquear oculta del ranking y anular resta puntos', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('referido', { invitado: 'ana', invitadoPor: 'beto' });
  const { sid } = srv.llamar('sesion_inicio', { usuario: 'beto', juego: 'reflejos' });
  const p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(30);
  srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 10000 });
  srv.llamar('admin_puntos', { token, usuario: 'beto', puntos: 7, tipo: 'directo', detalle: 'rosa' });
  assert.equal(entradaRanking(srv, 'beto').total, 127);

  const det = srv.llamar('admin_jugador', { token, usuario: 'beto' });
  assert.equal(det.ok, true);
  assert.equal(det.sesiones.length, 1);
  assert.equal(det.referidos.length, 1);
  assert.equal(det.movimientos.length, 1);
  assert.equal(det.puntos.total, 127);

  assert.equal(srv.llamar('admin_anular', { token, tipo: 'sesion', id: det.sesiones[0].id }).ok, true);
  assert.equal(srv.llamar('admin_anular', { token, tipo: 'sesion', id: det.sesiones[0].id }).error, 'ya_anulado');
  assert.equal(entradaRanking(srv, 'beto').total, 27);
  srv.llamar('admin_anular', { token, tipo: 'movimiento', id: det.movimientos[0].id });
  assert.equal(entradaRanking(srv, 'beto').total, 20);
  srv.llamar('admin_anular', { token, tipo: 'referido', id: det.referidos[0].id });
  assert.equal(entradaRanking(srv, 'beto').total, 0);
  assert.equal(entradaRanking(srv, 'ana').total, 0);
  assert.equal(srv.llamar('admin_anular', { token, tipo: 'otro', id: 'x' }).error, 'tipo_invalido');

  srv.llamar('admin_puntos', { token, usuario: 'eva', puntos: 99, tipo: 'directo' });
  assert.equal(srv.llamar('admin_bloquear', { token, usuario: 'eva', bloqueado: true }).ok, true);
  assert.equal(entradaRanking(srv, 'eva'), undefined);
  assert.equal(srv.llamar('admin_ranking', { token }).jugadores.find((x) => x.usuario === 'eva').bloqueado, true);
  assert.equal(srv.llamar('sesion_inicio', { usuario: 'eva', juego: 'regalos' }).motivo, 'bloqueado');
  assert.equal(srv.llamar('referido', { invitado: 'nuevo1', invitadoPor: 'eva' }).error, 'bloqueado');
  srv.llamar('admin_bloquear', { token, usuario: 'eva', bloqueado: false });
  assert.equal(entradaRanking(srv, 'eva').total, 99);
});

test('integración del socio: clave, eventos repetidos y rechazados', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  assert.equal(srv.llamar('integracion_puntos', { clave: 'nada', eventos: [] }).error, 'clave_incorrecta');
  const { clave } = srv.llamar('admin_integracion_clave', { token });
  assert.match(clave, /^tnx_[0-9a-f]{40}$/);
  const eventos = [
    { usuario: 'ana', puntos: 10, detalle: 'Rosa', id: 'ev1' },
    { usuario: 'ana', puntos: 100, detalle: 'León', id: 'ev2' },
    { usuario: 'no valido!', puntos: 5, id: 'ev3' },
    { usuario: 'beto', puntos: 'muchos', id: 'ev4' },
  ];
  let r = srv.llamar('integracion_puntos', { clave, eventos });
  assert.deepEqual([r.aplicados, r.repetidos, r.rechazados], [2, 0, 2]);
  r = srv.llamar('integracion_puntos', { clave, eventos: eventos.slice(0, 2) });
  assert.deepEqual([r.aplicados, r.repetidos, r.rechazados], [0, 2, 0]);
  assert.equal(entradaRanking(srv, 'ana').directos, 110);
  const nueva = srv.llamar('admin_integracion_clave', { token }).clave;
  assert.equal(srv.llamar('integracion_puntos', { clave, eventos: [] }).error, 'clave_incorrecta', 'la clave vieja deja de valer');
  assert.equal(srv.llamar('integracion_puntos', { clave: nueva, eventos: new Array(201).fill(eventos[0]) }).error, 'demasiados_eventos');
});

test('textos, colores, imágenes y enlaces se guardan y salen en contenido', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  let r = srv.llamar('admin_textos_guardar', { token, cambios: { 'inicio.titulo': { es: 'Hola <b>', en: 'Hi' }, 'mala clave!': { es: 'x' } } });
  assert.equal(r.error, 'clave_invalida');
  r = srv.llamar('admin_textos_guardar', { token, cambios: { 'inicio.titulo': { es: 'Hola <b>', en: 'Hi' } } });
  assert.equal(r.ok, true);
  assert.deepEqual(srv.llamar('contenido').textos, { 'inicio.titulo': { es: 'Hola <b>', en: 'Hi' } });
  srv.llamar('admin_textos_guardar', { token, cambios: { 'inicio.titulo': { es: 'Hola' } } });
  assert.deepEqual(srv.llamar('contenido').textos['inicio.titulo'], { es: 'Hola', en: 'Hi' }, 'solo cambia el idioma enviado');
  srv.llamar('admin_textos_guardar', { token, cambios: { 'inicio.titulo': { es: '', en: '' } } });
  assert.deepEqual(srv.llamar('contenido').textos, {}, 'vacío vuelve al texto por defecto');

  assert.equal(srv.llamar('admin_estilo_guardar', { token, colores: { dorado: 'red' } }).error, 'valor_invalido');
  assert.equal(srv.llamar('admin_estilo_guardar', { token, colores: { inventado: '#ffffff' } }).error, 'valor_invalido');
  assert.equal(srv.llamar('admin_estilo_guardar', { token, imagenes: { logo: 'javascript:alert(1)' } }).error, 'valor_invalido');
  assert.equal(srv.llamar('admin_estilo_guardar', { token, colores: { dorado: '#D4A857' }, imagenes: { logo: 'https://ejemplo.com/a.png' }, enlaces: { tiktok: 'https://www.tiktok.com/@is.kyonax' } }).ok, true);
  srv.llamar('admin_estilo_guardar', { token, colores: { rojo: '#e0242b' } });
  const c = srv.llamar('contenido').ajustes;
  assert.deepEqual(c.colores, { dorado: '#d4a857', rojo: '#e0242b' });
  assert.equal(c.imagenes.logo, 'https://ejemplo.com/a.png');
  assert.equal(c.enlaces.tiktok, 'https://www.tiktok.com/@is.kyonax');

  // Imágenes de los objetos de los juegos
  assert.equal(srv.llamar('admin_estilo_guardar', { token, imagenes: { juego_regalo: 'https://ejemplo.com/rosa.png', juego_carta3: 'https://ejemplo.com/c3.png' } }).ok, true);
  assert.equal(srv.llamar('admin_estilo_guardar', { token, imagenes: { juego_inventado: 'https://ejemplo.com/x.png' } }).error, 'valor_invalido');
  const conJuegos = srv.llamar('contenido').ajustes.imagenes;
  assert.equal(conJuegos.juego_regalo, 'https://ejemplo.com/rosa.png');
  assert.equal(conJuegos.juego_carta3, 'https://ejemplo.com/c3.png');
  assert.equal(conJuegos.logo, 'https://ejemplo.com/a.png', 'las demás imágenes se mantienen');
  srv.llamar('admin_estilo_guardar', { token, imagenes: { juego_regalo: '' } });
  assert.equal(srv.llamar('contenido').ajustes.imagenes.juego_regalo, undefined, 'vacío vuelve al emoji');

  const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
  const sub = srv.llamar('admin_imagen_subir', { token, nombre: 'logo.png', tipo: 'image/png', datos: png });
  assert.equal(sub.ok, true, JSON.stringify(sub));
  assert.match(sub.url, /^https:\/\/lh3\.googleusercontent\.com\/d\/archivo1$/);
  assert.equal(srv.archivos[0].compartido, 'ANYONE_WITH_LINK:VIEW');
  assert.equal(srv.llamar('admin_imagen_subir', { token, nombre: 'x.svg', tipo: 'image/svg+xml', datos: png }).error, 'tipo_invalido');

  assert.equal(srv.llamar('admin_ajustes_guardar', { token, puntos: { porMinuto: 8, divisor: 10, referidoInvita: 30, referidoInvitado: 15 } }).ok, true);
  assert.deepEqual(srv.llamar('contenido').ajustes.puntos, { porMinuto: 8, divisor: 10, referidoInvita: 30, referidoInvitado: 15 });
  assert.equal(srv.llamar('admin_ajustes_guardar', { token, puntos: { porMinuto: -1, divisor: 10, referidoInvita: 30, referidoInvitado: 15 } }).error, 'valor_invalido');
  assert.equal(srv.llamar('admin_ajustes_guardar', { token, puntos: { porMinuto: 1, divisor: 0, referidoInvita: 30, referidoInvitado: 15 } }).error, 'valor_invalido');
});

test('los valores de puntos configurados se aplican a referidos y juegos', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('admin_ajustes_guardar', { token, puntos: { porMinuto: 2, divisor: 1000, referidoInvita: 30, referidoInvitado: 15 } });
  const r = srv.llamar('referido', { invitado: 'ana', invitadoPor: 'beto' });
  assert.deepEqual([r.puntosInvitado, r.puntosInvitador], [15, 30]);
  const { sid } = srv.llamar('sesion_inicio', { usuario: 'ana', juego: 'regalos' });
  const p = srv.llamar('partida_inicio', { sid });
  srv.reloj.avanzar(45);
  assert.equal(srv.llamar('partida_fin', { sid, pid: p.pid, puntuacion: 25200 }).puntos, 25);
  srv.reloj.avanzar(30);
  assert.equal(srv.llamar('sesion_latido', { sid, interacciones: 1 }).sesion.puntos, 25 + 2);
});

test('el registro guarda las acciones del panel', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 5, tipo: 'directo', detalle: 'rosa' });
  const reg = srv.llamar('admin_registro', { token }).registro;
  assert.deepEqual(reg.map((x) => x.accion).slice(0, 3), ['puntos', 'ronda_nueva', 'instalar']);
  assert.equal(reg[0].admin, 'jacavoch');
});

test('si alguien mueve filas a mano en la hoja, los puntos van a la fila correcta', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 10, tipo: 'directo' });
  srv.llamar('admin_puntos', { token, usuario: 'beto', puntos: 20, tipo: 'directo' });
  const hoja = srv.libro.getSheetByName('Puntos');
  hoja.insertRowBefore(2); // fila vacía insertada a mano
  hoja.datos.splice(2, 2, hoja.datos[3], hoja.datos[2]); // y además cambia el orden
  srv.llamar('admin_puntos', { token, usuario: 'ana', puntos: 1, tipo: 'directo' });
  srv.llamar('admin_puntos', { token, usuario: 'beto', puntos: 2, tipo: 'directo' });
  assert.equal(entradaRanking(srv, 'ana').total, 11);
  assert.equal(entradaRanking(srv, 'beto').total, 22);
  const filasAna = hoja.datos.filter((f) => f && f[1] === 'ana');
  assert.equal(filasAna.length, 1, 'no duplica la fila');
});

test('todo lo que se escribe en la hoja es texto', () => {
  const srv = crearEntorno();
  const token = instalar(srv);
  concursoActivo(srv, token);
  srv.llamar('referido', { invitado: '12345', invitadoPor: '1.5e3' });
  for (const h of srv.libro.getSheets()) {
    for (const fila of h.datos) {
      for (const v of fila || []) assert.equal(typeof v, 'string', `${h.getName()}: ${v}`);
    }
  }
  assert.ok(entradaRanking(srv, '1.5e3'));
});

test('el ranking público no incluye datos internos', () => {
  const srv = crearEntorno();
  concursoActivo(srv, instalar(srv));
  srv.llamar('referido', { invitado: 'ana', invitadoPor: 'beto' });
  const j = srv.llamar('ranking').jugadores[0];
  assert.deepEqual(Object.keys(j).sort(), ['ajustes', 'directos', 'invitados', 'juegos', 'nombre', 'puesto', 'referidos', 'total', 'usuario']);
});
