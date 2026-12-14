// Pruebas de punta a punta en un navegador de verdad (Chromium con Playwright).
// Uso: npm run e2e
// Arranca su propio servidor local (tests/servidor-local.mjs) en un puerto libre,
// con el servidor de Apps Script cargado sobre las imitaciones de Google.
// Las capturas quedan en la carpeta temporal del sistema (o en E2E_CAPTURAS).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidorLocal, CLAVE_PRUEBA } from './servidor-local.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURAS = process.env.E2E_CAPTURAS || path.join(os.tmpdir(), 'team-nexus-e2e');
mkdirSync(CAPTURAS, { recursive: true });

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Falta Playwright. Instálalo con: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

// Las imágenes "subidas a Drive" se sirven con este PNG.
const PNG = readFileSync(path.join(RAIZ, 'img', 'favicon.png'));

const local = await crearServidorLocal({ puerto: 0 });
const BASE = local.url;
const navegador = await chromium.launch();

const control = async (op, datos = {}) => local.control(JSON.stringify({ op, ...datos }));
const llamar = (accion, datos = {}) => local.llamar(accion, datos);

// Abre una pestaña limpia; al final comprueba que no hubo errores en la consola.
async function conPagina(nombre, { ancho = 360, alto = 800 } = {}, fn) {
  const contexto = await navegador.newContext({ viewport: { width: ancho, height: alto }, locale: 'es-CO' });
  await contexto.route(/lh3\.googleusercontent\.com|drive\.google\.com\/thumbnail/, (r) => (
    r.fulfill({ status: 200, contentType: 'image/png', body: PNG })
  ));
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  pagina.on('pageerror', (e) => errores.push(e.message));
  pagina.on('dialog', (d) => d.accept());
  try {
    await fn(pagina);
    assert.deepEqual(errores, [], 'errores en la consola');
  } catch (e) {
    await pagina.screenshot({ path: path.join(CAPTURAS, `fallo-${nombre}.png`), fullPage: true }).catch(() => {});
    throw e;
  } finally {
    await contexto.close();
  }
}

async function sinDesborde(pagina, donde) {
  const extra = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(extra <= 0, `la página se sale por los lados en ${donde} (${extra}px)`);
}

const texto = async (pagina, selector) => ((await pagina.textContent(selector)) || '').replace(/\s+/g, ' ').trim();
const foto = (pagina, nombre) => pagina.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`), fullPage: true });

async function entrarAlPanel(pagina, usuario = 'dueno', clave = CLAVE_PRUEBA) {
  await pagina.goto(`${BASE}/admin.html`);
  await pagina.waitForSelector('#vista-login:not([hidden])');
  await pagina.fill('#vista-login [name=usuario]', usuario);
  await pagina.fill('#vista-login [name=clave]', clave);
  await pagina.click('#vista-login button[type=submit]');
  await pagina.waitForSelector('#vista-panel:not([hidden])');
}

async function salirDelPanel(pagina) {
  await pagina.click('#salir');
  await pagina.waitForSelector('#vista-login:not([hidden])');
}

async function irA(pagina, seccion) {
  await pagina.click(`[data-ir=${seccion}]`);
  await pagina.waitForSelector(`[data-panel=${seccion}]:not([hidden])`);
}

const pruebas = [];
const prueba = (nombre, fn) => pruebas.push({ nombre, fn });

/* ------------------------------------------------------------------ */

prueba('web pública: concurso, ranking con buscador, invitaciones e idioma', async () => {
  await control('semilla');
  await conPagina('web', {}, async (p) => {
    await p.goto(`${BASE}/`);
    await p.waitForSelector('#cuenta:not([hidden])');
    assert.equal(await texto(p, '#concurso-estado'), 'Termina en');
    assert.equal(await texto(p, '#concurso-nombre'), 'Concurso de diciembre');
    await sinDesborde(p, 'Inicio');
    await foto(p, 'web-inicio');

    await p.click('[data-pestana="ranking"]');
    await p.waitForSelector('.fila');
    assert.ok(await p.locator('.fila').count() >= 6, 'el ranking tiene a los jugadores');
    assert.match(await texto(p, '.fila'), /Luna/);
    await p.fill('#buscar', 'sofi');
    await p.waitForFunction(() => document.querySelectorAll('.fila').length === 1);
    assert.match(await texto(p, '#ranking-resultado'), /sofi\.gamer/);
    await p.fill('#buscar', 'nadie_con_este_nombre');
    await p.waitForFunction(() => document.querySelectorAll('.fila').length === 0);
    assert.match(await texto(p, '#ranking-mensaje'), /nadie_con_este_nombre/);
    await p.fill('#buscar', '');

    await p.click('[data-pestana="invita"]');
    await p.fill('#form-invita [name=invitado]', '@Nuevo_Amigo');
    assert.equal(await p.inputValue('#form-invita [name=invitado]'), 'Nuevo_Amigo', 'la @ escrita se quita');
    await p.fill('#form-invita [name=invitadoPor]', 'nuevo_amigo');
    await p.click('#form-invita button[type=submit]');
    await p.waitForSelector('#invita-mensaje.error');
    await p.fill('#form-invita [name=invitadoPor]', 'dragonfan_23');
    await p.click('#form-invita button[type=submit]');
    await p.waitForSelector('#invita-mensaje.ok');
    const ranking = llamar('ranking');
    assert.equal(ranking.jugadores.find((j) => j.usuario === 'nuevo_amigo').total, 20);
    await p.click('#form-invita button[type=submit]');
    await p.waitForSelector('#invita-mensaje.error');
    assert.match(await texto(p, '#invita-mensaje'), /ya está registrado/);
    await sinDesborde(p, 'Invita');

    await p.click('[data-idioma="en"]');
    await p.click('[data-pestana="inicio"]');
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
    assert.equal(await texto(p, '[data-t="inicio.subtitulo"]'), "The community of Kyonax's live streams 🐉");
    assert.equal(await texto(p, '#concurso-estado'), 'Ends in');
  });
});

prueba('una partida en la web suma puntos al ranking', async () => {
  await control('semilla');
  await conPagina('partida', {}, async (p) => {
    await p.goto(`${BASE}/juego.html?j=reflejos`);
    await p.fill('#form-usuario [name=usuario]', '@Jugador_E2E');
    await p.click('#form-usuario button[type=submit]');
    await p.waitForSelector('#capa .boton');
    await p.waitForFunction(() => document.querySelector('#estado-sesion').textContent.length > 0);
    await p.click('#capa .boton');
    await p.waitForFunction(() => document.querySelector('#capa').hidden, null, { timeout: 8000 });
    for (let i = 0; i < 40; i += 1) {
      const diana = p.locator('.hueco.activo:not(.bomba)');
      if (await diana.count()) await diana.first().dispatchEvent('pointerdown');
      if (Number((await texto(p, '#marcador-puntos')).replace(/\D/g, '')) >= 300) break;
      await p.waitForTimeout(200);
    }
    assert.ok(Number((await texto(p, '#marcador-puntos')).replace(/\D/g, '')) > 0, 'acertó alguna diana');
    await p.evaluate(() => window.__terminar());
    await p.waitForSelector('.capa-puntos.ok', { timeout: 10000 });
    await foto(p, 'partida-fin');
    const yo = llamar('ranking').jugadores.find((j) => j.usuario === 'jugador_e2e');
    assert.ok(yo && yo.juegos > 0, 'los puntos de la partida están en el ranking');
  });
});

prueba('panel: instalar, concurso, puntos, usuarios con permisos y concurso nuevo', async () => {
  await conPagina('panel', {}, async (p) => {
    await p.goto(`${BASE}/admin.html`);
    await p.waitForSelector('#vista-instalar:not([hidden])');
    const { codigo } = await control('codigo');
    assert.match(codigo, /^[A-Z0-9]{8}$/);
    const f = '#vista-instalar';
    await p.fill(`${f} [name=codigo]`, 'MALCODIGO');
    await p.fill(`${f} [name=usuario]`, 'dueno');
    await p.fill(`${f} [name=clave]`, CLAVE_PRUEBA);
    await p.fill(`${f} [name=clave2]`, CLAVE_PRUEBA);
    await p.click(`${f} button[type=submit]`);
    await p.waitForSelector(`${f} .mensaje.error`);
    await p.fill(`${f} [name=codigo]`, codigo.toLowerCase());
    await p.click(`${f} button[type=submit]`);
    await p.waitForSelector('#vista-panel:not([hidden])');
    assert.equal(await texto(p, '#mi-sesion-usuario'), '@dueno');
    await p.waitForSelector('#resumen-concurso a');
    await foto(p, 'panel-instalado');

    await irA(p, 'concurso');
    await p.waitForSelector('#lista-rondas p:has-text("Todavía no hay concursos")');
    assert.ok(await p.isHidden('#form-ronda-editar'), 'sin concurso no hay nada que editar');
    await p.fill('#form-ronda-nueva [name=nombre]', 'Concurso de prueba');
    await p.click('#form-ronda-nueva button[type=submit]');
    await p.waitForSelector('#lista-rondas tr:has-text("Concurso de prueba")');
    assert.ok(await p.isVisible('#form-ronda-editar'));

    await irA(p, 'puntos');
    await p.fill('#form-puntos [name=usuario]', 'fan_uno');
    await p.fill('#form-puntos [name=puntos]', '500');
    await p.click('#form-puntos button[type=submit]');
    await p.waitForSelector('#form-puntos .mensaje.ok');

    await irA(p, 'usuarios');
    await p.waitForSelector('#lista-usuarios .lista-admins');
    await p.fill('#form-usuario [name=usuario]', 'ayudante');
    await p.fill('#form-usuario [name=clave]', 'clave-ayudante-1');
    await p.check('#permisos input[value=puntos]');
    await p.click('#form-usuario button[type=submit]');
    await p.waitForSelector('#lista-usuarios li:has-text("@ayudante")');
    await sinDesborde(p, 'Usuarios');
    await salirDelPanel(p);

    // Un usuario con permiso solo de puntos
    await entrarAlPanel(p, 'ayudante', 'clave-ayudante-1');
    const menu = await p.$$eval('#admin-menu a', (as) => as.filter((a) => !a.hidden).map((a) => a.dataset.ir));
    assert.deepEqual(menu, ['resumen', 'puntos', 'ranking', 'registro', 'cuenta']);
    assert.ok(await p.isHidden('#boton-editar'), 'sin permisos de la web no ve «Editar la web»');
    await irA(p, 'puntos');
    await p.fill('#form-puntos [name=usuario]', 'fan_uno');
    await p.fill('#form-puntos [name=puntos]', '-100');
    await p.check('#form-puntos [name=tipo][value=ajuste]');
    await p.click('#form-puntos button[type=submit]');
    await p.waitForSelector('#form-puntos .mensaje.ok');
    const fan = llamar('ranking').jugadores.find((j) => j.usuario === 'fan_uno');
    assert.deepEqual([fan.total, fan.directos, fan.ajustes], [400, 500, -100]);
    await salirDelPanel(p);

    // Concurso nuevo: los puntos empiezan de 0 y el anterior se puede consultar
    await entrarAlPanel(p);
    await irA(p, 'concurso');
    await p.waitForSelector('#lista-rondas table');
    await p.fill('#form-ronda-nueva [name=nombre]', 'Segunda ronda');
    await p.click('#form-ronda-nueva button[type=submit]');
    await p.waitForSelector('#lista-rondas tr:has-text("Segunda ronda")');
    assert.equal(llamar('ranking').jugadores.length, 0);
    await p.click('#lista-rondas tr:has-text("Concurso de prueba") button');
    await p.waitForSelector('#ranking-tabla tbody tr');
    assert.match(await texto(p, '#ranking-tabla tbody tr'), /fan_uno.*400/);

    await irA(p, 'registro');
    await p.waitForSelector('#lista-registro li');
    assert.match(await texto(p, '#lista-registro'), /Empezó un concurso nuevo/);
    await foto(p, 'panel-registro');
  });
});

prueba('modo edición: textos, colores, imágenes de los juegos y fechas', async () => {
  await control('semilla');
  await conPagina('edicion', {}, async (p) => {
    await entrarAlPanel(p);
    await p.click('#boton-editar');
    await p.waitForSelector('.editor-chip:has-text("Textos")');
    await sinDesborde(p, 'la barra de edición');

    // Texto, tocándolo en la página
    await p.click('.editor-chip:has-text("Textos")');
    await p.click('[data-t="inicio.subtitulo"]');
    await p.waitForSelector('dialog.editor-dialogo[open]');
    await p.fill('dialog [name=es]', 'La comunidad más fuerte de Kyonax 🐉');
    await p.fill('dialog [name=en]', 'The strongest Kyonax community 🐉');
    await p.click('dialog button[type=submit]');
    await p.waitForSelector('dialog.editor-dialogo', { state: 'detached' });
    assert.equal(await texto(p, '[data-t="inicio.subtitulo"]'), 'La comunidad más fuerte de Kyonax 🐉');
    assert.deepEqual(llamar('contenido').textos['inicio.subtitulo'], {
      es: 'La comunidad más fuerte de Kyonax 🐉', en: 'The strongest Kyonax community 🐉',
    });
    // Una {variable} que no existe no se guarda
    await p.click('#concurso-fechas');
    await p.fill('dialog [name=es]', 'Del {inicio} al {mañana}');
    await p.click('dialog button[type=submit]');
    await p.waitForSelector('dialog .mensaje.error');
    await p.click('dialog button:has-text("Cancelar")');
    await p.click('.editor-chip:has-text("Textos")');

    // Colores
    await p.click('.editor-chip:has-text("Colores")');
    await p.fill('.editor-hoja [name=dorado]', '#3fa7ff');
    await p.click('.editor-hoja button[type=submit]');
    await p.waitForSelector('.editor-hoja', { state: 'detached' });
    assert.equal(llamar('contenido').ajustes.colores.dorado, '#3fa7ff');
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dorado').trim()), '#3fa7ff');

    // Imagen de un objeto de los juegos
    await p.click('.editor-chip:has-text("Imágenes")');
    const fila = p.locator('.editor-imagen', { has: p.locator('b', { hasText: /^Dragón$/ }) });
    await fila.locator('input[type=file]').setInputFiles({ name: 'dragon.png', mimeType: 'image/png', buffer: PNG });
    await fila.locator('.mensaje.ok').waitFor();
    assert.match(llamar('contenido').ajustes.imagenes.juego_dragon, /^https:\/\/lh3\.googleusercontent\.com\/d\//);
    await p.click('.editor-cerrar');

    // Fechas del concurso actual
    await p.click('.editor-chip:has-text("Concurso")');
    const editar = p.locator('.editor-concurso form').first();
    await editar.locator('[name=nombre]').fill('Gran concurso de diciembre');
    await editar.locator('button[type=submit]').click();
    await editar.locator('.mensaje.ok').waitFor();
    assert.equal(await texto(p, '#concurso-nombre'), 'Gran concurso de diciembre');
    await p.click('.editor-cerrar');
    await foto(p, 'edicion');

    // El juego usa la imagen subida en lugar del emoji
    await p.goto(`${BASE}/juego.html?j=reflejos`);
    await p.click('#practicar');
    await p.waitForSelector('#capa .boton');
    await p.click('#capa .boton');
    await p.waitForSelector('.hueco.activo:not(.bomba) .hueco-icono .objeto-imagen', { timeout: 10000 });

    // Sin modo edición, la web muestra lo guardado
    await p.goto(`${BASE}/`);
    await p.waitForSelector('#cuenta:not([hidden])');
    assert.equal(await texto(p, '[data-t="inicio.subtitulo"]'), 'La comunidad más fuerte de Kyonax 🐉');
    assert.equal(await p.locator('.editor-barra').count(), 0);
  });
});

prueba('sin servidor: avisos claros y se puede practicar', async () => {
  await control('semilla');
  await control('api', { activo: false });
  try {
    await conPagina('sin-servidor', {}, async (p) => {
      await p.goto(`${BASE}/`);
      await p.waitForSelector('#aviso:not([hidden])');
      assert.match(await texto(p, '#aviso'), /no está conectada/);
      await p.goto(`${BASE}/admin.html`);
      await p.waitForSelector('#vista-sin-servidor:not([hidden])');
      await p.goto(`${BASE}/index.html?editar=1`);
      await p.waitForSelector('.editor-barra');
      assert.match(await texto(p, '.editor-barra'), /no está conectada/);
      await p.goto(`${BASE}/juego.html?j=memoria`);
      await p.click('#practicar');
      await p.waitForSelector('#capa .boton');
      await p.click('#capa .boton');
      await p.waitForFunction(() => document.querySelector('#capa').hidden, null, { timeout: 8000 });
      assert.equal(await p.locator('.carta').count(), 16);
    });
  } finally {
    await control('api', { activo: true });
  }
});

prueba('ninguna página se sale por los lados (móvil y ordenador)', async () => {
  await control('semilla');
  for (const ancho of [360, 1280]) {
    await conPagina(`anchos-${ancho}`, { ancho }, async (p) => {
      for (const ruta of ['/', '/#ranking', '/#juegos', '/#invita', '/juego.html?j=regalos', '/admin.html']) {
        await p.goto(`${BASE}${ruta}`, { waitUntil: 'networkidle' });
        await sinDesborde(p, `${ruta} a ${ancho}px`);
      }
      await entrarAlPanel(p);
      for (const seccion of ['resumen', 'concurso', 'puntos', 'jugadores', 'ranking', 'usuarios', 'registro', 'cuenta']) {
        await irA(p, seccion);
        await p.waitForFunction((s) => !document.querySelector(`[data-panel=${s}]`).textContent.includes('Cargando…'), seccion);
        await sinDesborde(p, `el panel (${seccion}) a ${ancho}px`);
      }
    });
  }
});

/* ------------------------------------------------------------------ */

let fallos = 0;
for (const { nombre, fn } of pruebas) {
  await control('reiniciar');
  const inicio = Date.now();
  try {
    await fn();
    console.log(`✔ ${nombre} (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
  } catch (e) {
    fallos += 1;
    console.log(`✖ ${nombre}\n  ${String(e && e.stack ? e.stack : e).split('\n').slice(0, 6).join('\n  ')}`);
  }
}
await navegador.close();
await local.cerrar();
console.log(`\n${pruebas.length - fallos} de ${pruebas.length} pruebas bien. Capturas en ${CAPTURAS}`);
process.exit(fallos ? 1 : 0);
