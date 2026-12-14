import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarUsuario, limpiarNombre, estadoRonda, partesTiempo, puntosPartida, buscarEnRanking,
  isoDesdeLocalColombia, localColombiaDesdeIso, colorValido, formatoNumero, urlSegura,
} from '../js/util.js';

test('normalizarUsuario: igual que el servidor', () => {
  assert.equal(normalizarUsuario(' @Ana_99 '), 'ana_99');
  assert.equal(normalizarUsuario('@@Beto.Tnx'), 'beto.tnx');
  assert.equal(normalizarUsuario('x'), '');
  assert.equal(normalizarUsuario('a'.repeat(25)), '');
  assert.equal(normalizarUsuario('eva<script>'), '');
  assert.equal(normalizarUsuario('con espacio'), '');
  assert.equal(normalizarUsuario(null), '');
  assert.equal(normalizarUsuario(12345), '12345');
});

test('limpiarNombre: sin saltos ni controles y como mucho 30 caracteres', () => {
  assert.equal(limpiarNombre('  Ana \n María  '), 'Ana María');
  assert.equal(limpiarNombre('x'.repeat(40)).length, 30);
  assert.equal(limpiarNombre(undefined), '');
});

test('estadoRonda según la hora', () => {
  const r = { inicio: '2026-12-15T05:00:00.000Z', fin: '2027-01-01T04:59:59.000Z' };
  assert.equal(estadoRonda(r, Date.parse('2026-12-14T00:00:00Z')), 'proxima');
  assert.equal(estadoRonda(r, Date.parse('2026-12-20T00:00:00Z')), 'activa');
  assert.equal(estadoRonda(r, Date.parse('2027-01-01T05:00:00Z')), 'terminada');
  assert.equal(estadoRonda(null, Date.now()), null);
});

test('partesTiempo descompone y no baja de cero', () => {
  assert.deepEqual(partesTiempo(((1 * 24 + 2) * 60 + 3) * 60000 + 4000), { dias: 1, horas: 2, minutos: 3, segundos: 4 });
  assert.deepEqual(partesTiempo(-5000), { dias: 0, horas: 0, minutos: 0, segundos: 0 });
});

test('puntosPartida: sin los dos últimos ceros', () => {
  assert.equal(puntosPartida(25200, 100), 252);
  assert.equal(puntosPartida(1250, 100), 12);
  assert.equal(puntosPartida(99, 100), 0);
  assert.equal(puntosPartida(25200, 1000), 25);
});

test('buscarEnRanking por @ o nombre, sin importar tildes ni mayúsculas', () => {
  const lista = [
    { usuario: 'ana_99', nombre: 'Ana María' },
    { usuario: 'beto.tnx', nombre: '' },
    { usuario: 'carla', nombre: 'Carlita Ñoña' },
  ];
  assert.deepEqual(buscarEnRanking(lista, '@ANA').map((j) => j.usuario), ['ana_99']);
  assert.deepEqual(buscarEnRanking(lista, 'maria').map((j) => j.usuario), ['ana_99']);
  assert.deepEqual(buscarEnRanking(lista, 'nona').map((j) => j.usuario), ['carla']);
  assert.deepEqual(buscarEnRanking(lista, 'tnx').map((j) => j.usuario), ['beto.tnx']);
  assert.equal(buscarEnRanking(lista, '   ').length, 3);
  assert.deepEqual(buscarEnRanking(lista, 'zzz'), []);
});

test('buscarEnRanking pone primero la coincidencia exacta del @', () => {
  const lista = [{ usuario: 'anabel', nombre: '' }, { usuario: 'ana', nombre: '' }];
  assert.deepEqual(buscarEnRanking(lista, 'ana').map((j) => j.usuario), ['ana', 'anabel']);
});

test('fechas en hora de Colombia para los formularios del panel', () => {
  assert.equal(isoDesdeLocalColombia('2026-12-31T23:59'), '2027-01-01T04:59:00.000Z');
  assert.equal(localColombiaDesdeIso('2027-01-01T04:59:00.000Z'), '2026-12-31T23:59');
  assert.equal(isoDesdeLocalColombia('nada'), '');
});

test('colorValido y urlSegura', () => {
  assert.equal(colorValido('#D4A857'), true);
  assert.equal(colorValido('red'), false);
  assert.equal(urlSegura('https://lh3.googleusercontent.com/d/abc'), true);
  assert.equal(urlSegura('javascript:alert(1)'), false);
  assert.equal(urlSegura('http://inseguro.com/a.png'), false);
});

test('formatoNumero con separadores según idioma', () => {
  assert.equal(formatoNumero(25200, 'es'), '25.200');
  assert.equal(formatoNumero(25200, 'en'), '25,200');
});
