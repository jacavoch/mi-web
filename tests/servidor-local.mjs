// Servidor local para probar la web sin Google: sirve los archivos del
// repositorio y responde en /api con servidor/Codigo.gs cargado sobre las
// imitaciones de Apps Script. Uso: node tests/servidor-local.mjs [--semilla]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearEntorno } from './apps-script-falso.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

export const CLAVE_PRUEBA = 'dragon-blanco-1';

export function crearServidorLocal({ puerto = 0, semilla = false } = {}) {
  let srv;
  let desfase = 0;
  let conApi = true;
  let retraso = 0;

  function reiniciar() {
    srv = crearEntorno();
    desfase = 0;
    srv.contexto.ahoraMs = () => Date.now() + desfase;
  }

  function llamar(accion, datos = {}) {
    return srv.llamar(accion, datos);
  }

  function codigoInstalacion() {
    const h = srv.libro.getSheetByName('Instalación');
    return h ? h.datos[0][1] : '';
  }

  // Datos de ejemplo: dueño «dueno», concurso activo y algunos jugadores.
  function sembrar() {
    llamar('admin_estado');
    const { token } = llamar('admin_instalar', { codigo: codigoInstalacion(), usuario: 'dueno', clave: CLAVE_PRUEBA });
    if (!token) throw new Error('No se pudo instalar el panel de prueba');
    const hoy = Date.now() + desfase;
    llamar('admin_ronda_nueva', {
      token,
      nombre: 'Concurso de diciembre',
      inicio: new Date(hoy - 3 * 86400000).toISOString(),
      fin: new Date(hoy + 12 * 86400000 + 5 * 3600000).toISOString(),
    });
    const jugadores = [
      ['dragonfan_23', 'Luna', 1860, 'directo'],
      ['tnx.kevin', 'Kevin TNX', 1240, 'directo'],
      ['sofi.gamer', '', 960, 'directo'],
      ['el_nexus', 'Nexus Maestro', 610, 'directo'],
      ['ana.maria', 'Ana María', 420, 'directo'],
      ['javi_09', '', 150, 'directo'],
    ];
    jugadores.forEach(([usuario, nombre, puntos, tipo]) => {
      if (nombre) llamar('referido', { invitado: usuario, invitadoPor: 'el_nexus', nombre });
      llamar('admin_puntos', { token, usuario, puntos, tipo, detalle: 'Regalos en el directo' });
    });
    return token;
  }

  reiniciar();
  if (semilla) sembrar();

  async function leerCuerpo(req) {
    const partes = [];
    for await (const p of req) partes.push(p);
    return Buffer.concat(partes).toString('utf8');
  }

  async function control(cuerpo) {
    const d = JSON.parse(cuerpo || '{}');
    switch (d.op) {
      case 'reiniciar': reiniciar(); return { ok: true };
      case 'semilla': return { ok: true, token: sembrar() };
      case 'avanzar': desfase += (d.seg || 0) * 1000; return { ok: true, ahora: new Date(Date.now() + desfase).toISOString() };
      case 'api': conApi = Boolean(d.activo); return { ok: true };
      case 'retraso': retraso = Number(d.ms) || 0; return { ok: true };
      case 'codigo': return { ok: true, codigo: codigoInstalacion() };
      case 'llamar': return llamar(d.accion, d.datos || {});
      case 'hoja': {
        const h = srv.libro.getSheetByName(d.nombre);
        return { ok: true, datos: h ? h.datos : null };
      }
      default: return { ok: false, error: 'op_desconocida' };
    }
  }

  const servidor = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api') {
        if (req.method === 'OPTIONS') {
          res.writeHead(405).end();
          return;
        }
        const cuerpo = req.method === 'POST' ? await leerCuerpo(req) : '';
        if (retraso) await new Promise((r) => setTimeout(r, retraso));
        const salida = req.method === 'POST'
          ? srv.contexto.doPost({ postData: { contents: cuerpo } })
          : srv.contexto.doGet({ parameter: Object.fromEntries(url.searchParams) });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
        res.end(salida.getContent());
        return;
      }
      if (url.pathname === '/__control' && req.method === 'POST') {
        const r = await control(await leerCuerpo(req));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(r));
        return;
      }
      if (url.pathname === '/js/config.js') {
        res.writeHead(200, { 'Content-Type': TIPOS['.js'], 'Cache-Control': 'no-store' });
        res.end(`export const API_URL = ${JSON.stringify(conApi ? '/api' : '')};\n`);
        return;
      }
      let ruta = decodeURIComponent(url.pathname);
      if (ruta.endsWith('/')) ruta += 'index.html';
      const archivo = path.resolve(RAIZ, `.${ruta}`);
      if (!archivo.startsWith(RAIZ + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const datos = await readFile(archivo);
      res.writeHead(200, {
        'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(datos);
    } catch (e) {
      const status = e && e.code === 'ENOENT' ? 404 : 500;
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(status === 404 ? 'No encontrado' : String(e && e.stack));
    }
  });

  return new Promise((resolver) => {
    servidor.listen(puerto, '127.0.0.1', () => {
      const { port } = servidor.address();
      resolver({
        url: `http://127.0.0.1:${port}`,
        cerrar: () => new Promise((r) => servidor.close(r)),
        llamar,
        control,
        codigoInstalacion,
        sembrar,
      });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.env.PORT) || 8123;
  const local = await crearServidorLocal({ puerto, semilla: process.argv.includes('--semilla') });
  console.log(`Web de prueba en ${local.url}  (panel: ${local.url}/admin.html)`);
  if (process.argv.includes('--semilla')) console.log(`Usuario del panel: dueno / ${CLAVE_PRUEBA}`);
}
