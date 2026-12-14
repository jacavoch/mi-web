import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { TEXTOS } from '../js/textos.js';

const raiz = new URL('../', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');

function clavesUsadas() {
  const claves = new Set();
  const html = ['index.html', 'juego.html'].filter((f) => existsSync(new URL(f, raiz)));
  html.forEach((f) => {
    for (const m of leer(f).matchAll(/data-t(?:-placeholder|-aria|-titulo)?="([^"]+)"/g)) claves.add(m[1]);
  });
  const js = ['js/', 'js/juegos/']
    .filter((d) => existsSync(new URL(d, raiz)))
    .flatMap((d) => readdirSync(new URL(d, raiz)).filter((f) => f.endsWith('.js')).map((f) => d + f));
  js.forEach((f) => {
    const src = leer(f);
    for (const m of src.matchAll(/\bt\('([a-z0-9_.-]+)'/g)) claves.add(m[1]);
    for (const m of src.matchAll(/\b(?:ponerTexto|ponerMensaje|mensaje)\([^,()]+, '([a-z0-9_.-]+)'/g)) claves.add(m[1]);
  });
  return claves;
}

test('cada texto usado en la web existe en español y en inglés', () => {
  const faltan = [...clavesUsadas()].filter((c) => !TEXTOS[c] || !TEXTOS[c].es || !TEXTOS[c].en);
  assert.deepEqual(faltan, []);
});

test('las claves de texto cumplen la regla del servidor', () => {
  const malas = Object.keys(TEXTOS).filter((c) => !/^[a-z0-9_.-]{1,60}$/.test(c));
  assert.deepEqual(malas, []);
});

test('las {variables} de cada texto coinciden entre idiomas', () => {
  const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  const distintas = Object.entries(TEXTOS).filter(([, v]) => vars(v.es) !== vars(v.en)).map(([c]) => c);
  assert.deepEqual(distintas, []);
});

test('los textos de error cubren los códigos que muestra la web', () => {
  ['usuario_invalido', 'mismo_usuario', 'ronda_inactiva', 'ya_invitado', 'bloqueado', 'sin_servidor', 'sin_conexion', 'general']
    .forEach((c) => assert.ok(TEXTOS[`error.${c}`], c));
  ['sin_ronda', 'ronda_proxima', 'ronda_terminada', 'bloqueado', 'sin_servidor', 'sin_conexion']
    .forEach((c) => assert.ok(TEXTOS[`juego.${c}`], c));
});
