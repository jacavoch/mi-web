// Imitación mínima de los servicios de Google Apps Script para probar
// servidor/Codigo.gs en Node. Solo implementa lo que usa el servidor.
import { createHmac, createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const RUTA_CODIGO = new URL('../servidor/Codigo.gs', import.meta.url);

const aFirmados = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
const aBuffer = (bytes) => Buffer.from(bytes.map((b) => b & 255));

class RangoFalso {
  constructor(hoja, fila, col, nFilas, nCols) {
    if (fila < 1 || col < 1 || nFilas < 1 || nCols < 1) throw new Error('Rango fuera de límites');
    Object.assign(this, { hoja, fila, col, nFilas, nCols });
  }
  getValues() {
    const out = [];
    for (let r = 0; r < this.nFilas; r++) {
      const fila = this.hoja.datos[this.fila - 1 + r] || [];
      const vals = [];
      for (let c = 0; c < this.nCols; c++) {
        const v = fila[this.col - 1 + c];
        vals.push(v === undefined ? '' : v);
      }
      out.push(vals);
    }
    return out;
  }
  setValues(valores) {
    if (valores.length !== this.nFilas || valores.some((f) => f.length !== this.nCols)) {
      throw new Error('Las dimensiones de los datos no coinciden con el rango');
    }
    valores.forEach((f, r) => {
      const idx = this.fila - 1 + r;
      while (this.hoja.datos.length <= idx) this.hoja.datos.push([]);
      f.forEach((v, c) => {
        this.hoja.datos[idx][this.col - 1 + c] = v;
      });
    });
    return this;
  }
  setNumberFormat() { return this; }
  setFontWeight() { return this; }
  setValue(v) { return this.setValues([[v]]); }
  clearContent() {
    for (let r = 0; r < this.nFilas; r++) {
      const fila = this.hoja.datos[this.fila - 1 + r];
      if (!fila) continue;
      for (let c = 0; c < this.nCols; c++) fila[this.col - 1 + c] = '';
    }
    return this;
  }
}

class HojaFalsa {
  constructor(nombre) { this.nombre = nombre; this.datos = []; }
  getName() { return this.nombre; }
  setName(n) { this.nombre = n; return this; }
  getLastRow() {
    for (let i = this.datos.length - 1; i >= 0; i--) {
      if ((this.datos[i] || []).some((v) => v !== '' && v !== undefined && v !== null)) return i + 1;
    }
    return 0;
  }
  getLastColumn() {
    return this.datos.reduce((m, f) => Math.max(m, (f || []).length), 0);
  }
  getRange(fila, col, nFilas = 1, nCols = 1) { return new RangoFalso(this, fila, col, nFilas, nCols); }
  setFrozenRows() { return this; }
  setColumnWidth() { return this; }
  insertRowBefore(fila) { this.datos.splice(fila - 1, 0, []); return this; }
  deleteRow(fila) { this.datos.splice(fila - 1, 1); return this; }
}

class LibroFalso {
  constructor() { this.hojas = [new HojaFalsa('Hoja 1')]; }
  getSheetByName(n) { return this.hojas.find((h) => h.nombre === n) || null; }
  getSheets() { return this.hojas.slice(); }
  insertSheet(n) {
    if (this.getSheetByName(n)) throw new Error('Ya existe una hoja con el nombre ' + n);
    const h = new HojaFalsa(n);
    this.hojas.push(h);
    return h;
  }
}

export function crearEntorno() {
  let ahoraMs = Date.parse('2026-12-15T15:00:00.000Z');
  const libro = new LibroFalso();
  const archivos = [];
  const cache = new Map();
  const registroConsola = [];

  const CacheService = {
    getScriptCache: () => ({
      get(k) {
        const e = cache.get(k);
        if (!e) return null;
        if (e.expira <= ahoraMs) { cache.delete(k); return null; }
        return e.v;
      },
      put(k, v, seg = 600) {
        if (String(k).length > 250) throw new Error('Clave de caché demasiado larga');
        if (String(v).length > 100000) throw new Error('Valor de caché demasiado grande');
        cache.set(k, { v: String(v), expira: ahoraMs + Math.min(seg, 21600) * 1000 });
      },
      remove(k) { cache.delete(k); },
      removeAll(ks) { ks.forEach((k) => cache.delete(k)); },
    }),
  };

  const LockService = {
    getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {}, hasLock: () => true }),
  };

  const Utilities = {
    getUuid: () => randomUUID(),
    computeHmacSha256Signature: (valor, clave) => aFirmados(createHmac('sha256', String(clave)).update(String(valor)).digest()),
    computeDigest: (_alg, valor) => aFirmados(createHash('sha256').update(String(valor)).digest()),
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
    base64Encode: (bytes) => aBuffer(bytes).toString('base64'),
    base64Decode: (txt) => {
      if (!/^[A-Za-z0-9+/=]*$/.test(txt)) throw new Error('Base64 no válido');
      return aFirmados(Buffer.from(txt, 'base64'));
    },
    newBlob: (bytes, tipo, nombre) => ({ bytes, tipo, nombre, getBytes: () => bytes }),
  };

  const DriveApp = {
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
    Permission: { VIEW: 'VIEW' },
    getFolderById: (id) => ({
      createFile: (blob) => {
        const archivo = { id: 'archivo' + (archivos.length + 1), carpeta: id, blob, compartido: null };
        archivos.push(archivo);
        return {
          getId: () => archivo.id,
          setSharing: (acceso, permiso) => { archivo.compartido = acceso + ':' + permiso; },
        };
      },
    }),
  };

  const ContentService = {
    MimeType: { JSON: 'JSON' },
    createTextOutput: (txt) => ({ contenido: txt, setMimeType() { return this; }, getContent() { return txt; } }),
  };

  const SpreadsheetApp = { openById: () => libro };

  const contexto = vm.createContext({
    SpreadsheetApp, CacheService, LockService, Utilities, DriveApp, ContentService,
    console: { log: (...a) => registroConsola.push(a.join(' ')), error: (...a) => registroConsola.push(a.join(' ')), warn: () => {} },
  });
  vm.runInContext(readFileSync(RUTA_CODIGO, 'utf8'), contexto, { filename: 'Codigo.gs' });
  // El servidor pide la hora con ahoraMs(); aquí la controla la prueba.
  contexto.ahoraMs = () => ahoraMs;

  function llamar(accion, datos = {}) {
    const salida = contexto.doPost({ postData: { contents: JSON.stringify({ accion, ...datos }) } });
    return JSON.parse(salida.getContent());
  }

  return {
    contexto, libro, archivos, cache, registroConsola, llamar,
    reloj: {
      ms: () => ahoraMs,
      fijar: (iso) => { ahoraMs = Date.parse(iso); },
      avanzar: (seg) => { ahoraMs += seg * 1000; },
    },
  };
}
