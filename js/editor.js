// Modo edición de la web (index.html?editar=1), solo para usuarios del panel.
// Textos (en español e inglés), colores, imágenes (también las de los juegos)
// y fechas del concurso. Cada cambio se guarda en el servidor y se ve al momento.
import { hayServidor } from './api.js';
import {
  sesionGuardada, llamarAdmin, mensajeError, prepararImagen,
  ponerFechas, leerFechas, fechasPorDefecto, AVISO_CONCURSO_NUEVO,
} from './admin-comun.js';
import { TEXTOS } from './textos.js';
import { plantilla, textoOriginal, textosCambiados } from './i18n.js';
import { contenidoActual, ponerContenido, ponerImagen, aplicarEstilo, VARIABLES_COLOR } from './contenido.js';
import { OBJETOS_JUEGOS } from './juegos/imagenes.js';
import { urlSegura, colorValido } from './util.js';
import { crear } from './dom.js';

let yo = null;
let barra = null;
let fila = null;
let botonTextos = null;
let botonLista = null;
let hoja = null;
let modoTextos = false;

const tiene = (permiso) => Boolean(yo && yo.permisos && yo.permisos.includes(permiso));

function boton(texto, clase, alPulsar) {
  const b = crear('button', clase, texto);
  b.type = 'button';
  if (alPulsar) b.addEventListener('click', alPulsar);
  return b;
}

function ponerAviso(el, texto, tipo) {
  el.textContent = texto || '';
  el.classList.remove('ok', 'error');
  if (tipo) el.classList.add(tipo);
}

function lineaMensaje() {
  const m = crear('p', 'mensaje');
  m.setAttribute('role', 'status');
  m.setAttribute('aria-live', 'polite');
  return m;
}

// Si la sesión caducó, la barra lo dice y deja de ofrecer cambios.
function fallo(e, el) {
  ponerAviso(el, mensajeError(e), 'error');
  if (e && e.codigo === 'sesion_caducada') avisoBarra(mensajeError(e), true);
}

async function conBoton(b, fn) {
  b.disabled = true;
  try {
    return await fn();
  } finally {
    b.disabled = false;
  }
}

function copiaContenido() {
  const c = contenidoActual() || {};
  return { ajustes: { ...(c.ajustes || {}) }, textos: { ...(c.textos || {}) }, ronda: c.ronda || null };
}

/* ---------------- Barra de edición ---------------- */

function crearBarra() {
  barra = crear('div', 'editor-barra');
  barra.setAttribute('role', 'region');
  barra.setAttribute('aria-label', 'Modo edición');
  fila = crear('div', 'editor-fila');
  fila.append(crear('span', 'editor-etiqueta', 'Modo edición'));
  barra.append(fila);
  document.querySelector('.cabecera').after(barra);
  document.documentElement.classList.add('modo-edicion');
  // En el móvil los botones no caben: una sombra avisa de que hay más a la derecha.
  fila.addEventListener('scroll', sombraFila, { passive: true });
  window.addEventListener('resize', sombraFila);
}

function sombraFila() {
  barra.classList.toggle('hay-mas', fila.scrollLeft + fila.clientWidth < fila.scrollWidth - 4);
}

function enlaceBarra(texto, href) {
  const a = crear('a', 'editor-chip', texto);
  a.href = href;
  return a;
}

function botonSalir() {
  const a = enlaceBarra('Salir', 'index.html');
  a.addEventListener('click', () => {
    a.href = `${location.pathname}${location.hash}`;
  });
  return a;
}

function avisoBarra(texto, conEntrar) {
  desactivarTextos();
  cerrarHoja();
  fila.classList.add('con-aviso');
  fila.replaceChildren(crear('span', 'editor-etiqueta', 'Modo edición'), crear('span', 'editor-texto-barra', texto));
  if (conEntrar) fila.append(enlaceBarra('Entrar al panel', 'admin.html'));
  fila.append(botonSalir());
  sombraFila();
}

export async function iniciarEditor() {
  if (barra) return;
  crearBarra();
  if (!hayServidor()) {
    avisoBarra('La web aún no está conectada al servidor: todavía no se puede editar.');
    return;
  }
  if (!sesionGuardada()) {
    avisoBarra('Para editar la web, entra primero al panel.', true);
    return;
  }
  fila.append(crear('span', 'editor-texto-barra', 'Comprobando tu usuario…'));
  try {
    yo = await llamarAdmin('admin_yo');
  } catch (e) {
    avisoBarra(mensajeError(e), e && e.codigo === 'sesion_caducada');
    return;
  }
  fila.lastChild.remove();
  if (!tiene('textos') && !tiene('diseno') && !tiene('concurso')) {
    avisoBarra('Tu usuario no tiene permisos para editar la web (Textos, Diseño o Concurso).');
    return;
  }
  if (tiene('textos')) {
    botonTextos = boton('✏️ Textos', 'editor-chip', () => (modoTextos ? desactivarTextos() : activarTextos()));
    botonTextos.setAttribute('aria-pressed', 'false');
    botonLista = boton('📋 Lista de textos', 'editor-chip', abrirListaTextos);
    botonLista.hidden = true;
    fila.append(botonTextos, botonLista);
    document.addEventListener('click', alPulsarTexto, true);
    document.addEventListener('mousedown', alApretarTexto, true);
  }
  if (tiene('diseno')) {
    fila.append(boton('🎨 Colores', 'editor-chip', abrirColores), boton('🖼️ Imágenes', 'editor-chip', abrirImagenes));
  }
  if (tiene('concurso')) fila.append(boton('📅 Concurso', 'editor-chip', abrirConcurso));
  fila.append(enlaceBarra('Panel', 'admin.html'), botonSalir());
  sombraFila();
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && hoja && !document.querySelector('dialog[open]')) cerrarHoja();
  });
}

/* ---------------- Textos ---------------- */

function activarTextos() {
  modoTextos = true;
  document.body.classList.add('editando-textos');
  botonTextos.setAttribute('aria-pressed', 'true');
  botonLista.hidden = false;
  sombraFila();
  avisoRapido('Toca un texto con borde dorado para cambiarlo. Los del menú y los que no se ven ahora están en «Lista de textos».', 7000);
}

function desactivarTextos() {
  modoTextos = false;
  document.body.classList.remove('editando-textos');
  if (botonTextos) botonTextos.setAttribute('aria-pressed', 'false');
  if (botonLista) botonLista.hidden = true;
  if (fila) sombraFila();
}

// El menú de pestañas sigue funcionando: sus textos se cambian desde la lista.
function textoEditable(objetivo) {
  if (!(objetivo instanceof Element)) return null;
  if (objetivo.closest('.editor-barra, .editor-hoja, .editor-dialogo, .pestanas')) return null;
  const el = objetivo.closest('[data-t], [data-t-placeholder]');
  if (!el) return null;
  const clave = el.dataset.t || el.dataset.tPlaceholder;
  return TEXTOS[clave] ? el : null;
}

function alPulsarTexto(ev) {
  if (!modoTextos) return;
  const el = textoEditable(ev.target);
  if (!el) return;
  ev.preventDefault();
  ev.stopPropagation();
  abrirTexto(el.dataset.t || el.dataset.tPlaceholder);
}

// Evita que el teclado del móvil se abra al tocar un campo para cambiar su texto de ejemplo.
function alApretarTexto(ev) {
  if (modoTextos && textoEditable(ev.target)) ev.preventDefault();
}

// Todo lo que vaya entre llaves sin espacios cuenta como dato (también {mañana}).
function variablesDe(texto) {
  return new Set((String(texto || '').match(/\{[^{}\s]+\}/g) || []).map((v) => v.slice(1, -1)));
}

const IDIOMAS = [['es', 'Español'], ['en', 'Inglés (English)']];

function abrirTexto(clave) {
  const d = crear('dialog', 'editor-dialogo');
  d.setAttribute('aria-label', 'Cambiar texto');
  const f = crear('form', 'formulario');
  f.noValidate = true;
  const nombreClave = crear('p', 'suave pequeno');
  nombreClave.append('Texto: ', crear('code', '', clave));
  f.append(crear('h2', '', 'Cambiar texto'), nombreClave);

  const originales = { es: textoOriginal(clave, 'es'), en: textoOriginal(clave, 'en') };
  const permitidas = new Set([...variablesDe(originales.es), ...variablesDe(originales.en)]);
  if (permitidas.size) {
    const lista = [...permitidas].map((v) => `{${v}}`).join(', ');
    f.append(crear('p', 'editor-nota', `Lo que va entre llaves (${lista}) se cambia solo por un dato, como un número o una fecha. Déjalo tal cual.`));
  }
  const campos = {};
  IDIOMAS.forEach(([idioma, nombre]) => {
    const campo = crear('label', 'campo', nombre);
    const area = crear('textarea');
    area.name = idioma;
    area.rows = 3;
    area.maxLength = 2000;
    area.value = plantilla(clave, idioma) || '';
    campo.append(area);
    if (area.value !== originales[idioma]) campo.append(crear('small', 'suave editor-original', `Original: ${originales[idioma]}`));
    campos[idioma] = area;
    f.append(campo);
  });
  f.append(crear('p', 'suave pequeno', 'Si dejas un idioma vacío, se usa el texto original.'));

  const msg = lineaMensaje();
  const guardar = crear('button', 'boton', 'Guardar');
  guardar.type = 'submit';
  const acciones = crear('div', 'acciones');
  acciones.append(guardar);
  if (textosCambiados()[clave]) {
    acciones.append(boton('Volver al original', 'boton secundario', () => {
      if (!window.confirm('¿Volver a poner el texto original en los dos idiomas?')) return;
      enviar({ es: '', en: '' }, 'Texto original puesto.');
    }));
  }
  acciones.append(boton('Cancelar', 'boton secundario', () => d.close()));
  f.append(acciones, msg);

  async function enviar(valores, hecho) {
    await conBoton(guardar, async () => {
      try {
        await llamarAdmin('admin_textos_guardar', { cambios: { [clave]: valores } });
        const c = copiaContenido();
        const o = {};
        if (valores.es) o.es = valores.es;
        if (valores.en) o.en = valores.en;
        if (o.es || o.en) c.textos[clave] = o;
        else delete c.textos[clave];
        ponerContenido(c);
        d.close();
        avisoRapido(hecho);
      } catch (e) {
        fallo(e, msg);
      }
    });
  }

  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const valores = {};
    const faltan = new Set();
    for (const [idioma] of IDIOMAS) {
      const v = campos[idioma].value.trim();
      const usadas = variablesDe(v);
      const desconocida = [...usadas].find((x) => !permitidas.has(x));
      if (desconocida) {
        ponerAviso(msg, `{${desconocida}} no es un dato de este texto. Quítalo o copia el original.`, 'error');
        return;
      }
      if (v) variablesDe(originales[idioma]).forEach((x) => { if (!usadas.has(x)) faltan.add(x); });
      valores[idioma] = v === originales[idioma].trim() ? '' : v;
    }
    if (faltan.size) {
      const x = [...faltan][0];
      if (!window.confirm(`Has quitado {${x}}: ahí aparecía un dato automático. ¿Guardar así?`)) return;
    }
    enviar(valores, 'Texto guardado.');
  });

  d.append(f);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

const GRUPOS = {
  web: 'General', nav: 'Menú', aviso: 'Avisos', inicio: 'Inicio', concurso: 'Concurso', tiempo: 'Cuenta atrás',
  puntos: 'Cómo sumar puntos', premio: 'Premio', directos: 'Directos', ranking: 'Ranking', juegos: 'Pestaña Juegos',
  j: 'Cada juego', invita: 'Invita', error: 'Mensajes de error', pie: 'Pie de página', juego: 'Pantalla de juego',
};

function sinTildes(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function abrirListaTextos() {
  const cuerpo = crear('div', 'editor-lista');
  const buscar = crear('input');
  buscar.type = 'search';
  buscar.placeholder = 'Buscar un texto…';
  buscar.setAttribute('aria-label', 'Buscar un texto');
  const lista = crear('div');
  function pintar() {
    const q = sinTildes(buscar.value.trim());
    const cambiados = textosCambiados();
    lista.replaceChildren();
    let grupo = '';
    let n = 0;
    Object.keys(TEXTOS).forEach((clave) => {
      const es = plantilla(clave, 'es') || '';
      if (q && !sinTildes(`${clave} ${es} ${plantilla(clave, 'en') || ''}`).includes(q)) return;
      const g = clave.split('.')[0];
      if (g !== grupo) {
        lista.append(crear('h3', 'editor-grupo', GRUPOS[g] || g));
        grupo = g;
      }
      const b = boton('', 'editor-texto', () => abrirTexto(clave));
      b.append(crear('span', '', es));
      if (cambiados[clave]) b.append(crear('span', 'chip oro', 'Cambiado'));
      lista.append(b);
      n += 1;
    });
    if (!n) lista.append(crear('p', 'suave', 'Ningún texto coincide.'));
  }
  buscar.addEventListener('input', pintar);
  document.addEventListener('tnx:contenido', pintar);
  pintar();
  cuerpo.append(buscar, lista);
  abrirHoja('Todos los textos', cuerpo, { alCerrar: () => document.removeEventListener('tnx:contenido', pintar) });
}

/* ---------------- Hoja inferior y avisos ---------------- */

function abrirHoja(titulo, cuerpo, { baja = false, alCerrar } = {}) {
  cerrarHoja();
  hoja = crear('section', `editor-hoja${baja ? ' baja' : ''}`);
  hoja.setAttribute('role', 'dialog');
  hoja.setAttribute('aria-label', titulo);
  const cabeza = crear('div', 'editor-hoja-cabeza');
  const cerrar = boton('✕', 'editor-cerrar', () => cerrarHoja());
  cerrar.setAttribute('aria-label', 'Cerrar');
  cabeza.append(crear('h2', '', titulo), cerrar);
  hoja.append(cabeza, cuerpo);
  hoja.alCerrar = alCerrar;
  document.body.append(hoja);
  document.body.classList.add('con-hoja');
  cerrar.focus();
}

function cerrarHoja() {
  if (!hoja) return;
  const h = hoja;
  hoja = null;
  if (h.alCerrar) h.alCerrar();
  h.remove();
  document.body.classList.remove('con-hoja');
}

function avisoRapido(texto, ms = 3000) {
  let t = document.querySelector('.editor-toast');
  if (!t) {
    t = crear('p', 'toast editor-toast');
    t.setAttribute('role', 'status');
    document.body.append(t);
  }
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(avisoRapido.reloj);
  avisoRapido.reloj = setTimeout(() => {
    t.hidden = true;
  }, ms);
}

async function guardarEstilo(datos) {
  const r = await llamarAdmin('admin_estilo_guardar', datos);
  const c = copiaContenido();
  c.ajustes = { ...c.ajustes, colores: r.colores, imagenes: r.imagenes, enlaces: r.enlaces };
  ponerContenido(c);
}

/* ---------------- Colores ---------------- */

const NOMBRES_COLOR = {
  fondo: ['Fondo', 'Lo que hay detrás de todo.'],
  superficie: ['Tarjetas', 'El fondo de los recuadros.'],
  texto: ['Texto', 'El color de las letras.'],
  textoSuave: ['Texto suave', 'Explicaciones y datos secundarios.'],
  dorado: ['Dorado', 'El color principal: títulos, botones y puntos.'],
  rojo: ['Rojo', 'Botón de TikTok, avisos y tu fila del ranking.'],
  resplandor: ['Brillo', 'Destellos y degradado de los botones.'],
};

// El color de la hoja de estilos, sin lo que se haya cambiado desde el panel.
function colorOriginal(variable) {
  const estilo = document.documentElement.style;
  const puesto = estilo.getPropertyValue(variable);
  estilo.removeProperty(variable);
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim().toLowerCase();
  if (puesto) estilo.setProperty(variable, puesto);
  return v;
}

function abrirColores() {
  const c = contenidoActual() || {};
  const guardados = (c.ajustes && c.ajustes.colores) || {};
  const originales = {};
  const entradas = {};
  let guardado = false;
  const f = crear('form', 'formulario');
  f.noValidate = true;
  f.append(crear('p', 'suave pequeno', 'Los cambios se ven al momento en la web. Pulsa «Guardar colores» para que se queden.'));
  Object.entries(VARIABLES_COLOR).forEach(([clave, variable]) => {
    originales[clave] = colorOriginal(variable);
    const etiqueta = crear('label', 'editor-color');
    const textos = crear('span');
    textos.append(crear('b', '', NOMBRES_COLOR[clave][0]), crear('small', 'suave', NOMBRES_COLOR[clave][1]));
    const entrada = crear('input');
    entrada.type = 'color';
    entrada.name = clave;
    entrada.value = colorValido(guardados[clave]) ? guardados[clave].toLowerCase() : originales[clave];
    entrada.addEventListener('input', () => document.documentElement.style.setProperty(variable, entrada.value));
    entradas[clave] = entrada;
    etiqueta.append(textos, entrada);
    f.append(etiqueta);
  });
  const msg = lineaMensaje();
  const guardar = crear('button', 'boton', 'Guardar colores');
  guardar.type = 'submit';
  const acciones = crear('div', 'acciones');
  acciones.append(guardar, boton('Volver a los originales', 'boton secundario', () => {
    Object.entries(entradas).forEach(([clave, entrada]) => {
      entrada.value = originales[clave];
      document.documentElement.style.setProperty(VARIABLES_COLOR[clave], entrada.value);
    });
    ponerAviso(msg, 'Colores originales puestos. Pulsa «Guardar colores» para que se queden.', 'ok');
  }));
  f.append(acciones, msg);
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const colores = {};
    Object.entries(entradas).forEach(([clave, entrada]) => {
      colores[clave] = entrada.value.toLowerCase() === originales[clave] ? '' : entrada.value.toLowerCase();
    });
    conBoton(guardar, async () => {
      try {
        await guardarEstilo({ colores });
        guardado = true;
        cerrarHoja();
        avisoRapido('Colores guardados.');
      } catch (e) {
        fallo(e, msg);
      }
    });
  });
  // Al cerrar sin guardar, vuelven los colores de antes.
  abrirHoja('Colores', f, {
    baja: true,
    alCerrar: () => {
      if (!guardado) aplicarEstilo((contenidoActual() || {}).ajustes);
    },
  });
}

/* ---------------- Imágenes y enlace de TikTok ---------------- */

const IMAGENES_WEB = [
  {
    clave: 'logo', nombre: 'Logo', original: 'img/logo.webp', transparente: true, lado: 768,
    nota: 'Arriba a la izquierda y en grande en Inicio. Mejor PNG con fondo transparente.',
  },
  {
    clave: 'portada', nombre: 'Imagen de portada', lado: 1600,
    nota: 'Se ve en Inicio, debajo de la cuenta atrás. Si no hay, no se muestra.',
  },
  {
    clave: 'fondo', nombre: 'Fondo de la web', lado: 1600,
    nota: 'Detrás de todo, oscurecida para que se lea bien.',
  },
];

function imagenesGuardadas() {
  const c = contenidoActual() || {};
  return (c.ajustes && c.ajustes.imagenes) || {};
}

function filaImagen(o, repintes) {
  const fila = crear('div', 'editor-imagen');
  const vista = crear('div', 'editor-vista');
  const textos = crear('div', 'editor-imagen-textos');
  textos.append(crear('b', '', o.nombre), crear('small', 'suave', o.nota));
  const elegir = crear('label', 'boton secundario pequeno', 'Subir imagen');
  const archivo = crear('input', 'solo-lector');
  archivo.type = 'file';
  archivo.accept = 'image/png,image/jpeg,image/webp,image/gif';
  elegir.append(archivo);
  const msg = lineaMensaje();
  const quitar = boton('Quitar', 'boton secundario pequeno', () => {
    if (!window.confirm(`¿Quitar la imagen de «${o.nombre}»?${o.emoji ? ' Se volverá a ver el emoji.' : ''}`)) return;
    conBoton(quitar, async () => {
      try {
        ponerAviso(msg, 'Guardando…');
        await guardarEstilo({ imagenes: { [o.clave]: '' } });
        ponerAviso(msg, 'Imagen quitada.', 'ok');
      } catch (e) {
        fallo(e, msg);
      }
    });
  });
  const botones = crear('div', 'editor-imagen-botones');
  botones.append(elegir, quitar);
  fila.append(vista, textos, botones, msg);

  function pintar() {
    const url = imagenesGuardadas()[o.clave];
    vista.replaceChildren();
    if (urlSegura(url) || o.original) {
      const img = crear('img');
      img.alt = '';
      if (o.original) img.src = o.original;
      vista.append(img);
      if (urlSegura(url)) ponerImagen(img, url);
    } else {
      vista.append(crear('span', o.emoji ? 'editor-emoji' : 'suave pequeno', o.emoji || 'Sin imagen'));
    }
    quitar.hidden = !urlSegura(url);
  }
  repintes.push(pintar);
  pintar();

  archivo.addEventListener('change', async () => {
    const elegido = archivo.files && archivo.files[0];
    archivo.value = '';
    if (!elegido) return;
    elegir.classList.add('ocupado');
    try {
      ponerAviso(msg, 'Preparando la imagen…');
      const datos = await prepararImagen(elegido, { lado: o.lado, transparente: Boolean(o.transparente) });
      ponerAviso(msg, 'Subiendo…');
      const r = await llamarAdmin('admin_imagen_subir', datos);
      await guardarEstilo({ imagenes: { [o.clave]: r.url } });
      ponerAviso(msg, 'Imagen cambiada.', 'ok');
    } catch (e) {
      fallo(e, msg);
    } finally {
      elegir.classList.remove('ocupado');
    }
  });
  return fila;
}

function formularioTiktok() {
  const f = crear('form', 'formulario editor-enlace');
  f.noValidate = true;
  const a = document.querySelector('a[data-enlace="tiktok"]');
  const original = (a && a.dataset.original) || 'https://www.tiktok.com/@is.kyonax';
  const actual = () => {
    const c = contenidoActual() || {};
    const u = c.ajustes && c.ajustes.enlaces && c.ajustes.enlaces.tiktok;
    return urlSegura(u) ? u : '';
  };
  const campo = crear('label', 'campo', 'Enlace del botón «Ver a Kyonax en TikTok»');
  const entrada = crear('input');
  entrada.type = 'url';
  entrada.name = 'tiktok';
  entrada.inputMode = 'url';
  entrada.autocomplete = 'off';
  entrada.value = actual() || original;
  campo.append(entrada);
  const msg = lineaMensaje();
  const guardar = crear('button', 'boton pequeno', 'Guardar enlace');
  guardar.type = 'submit';
  const acciones = crear('div', 'acciones');
  acciones.append(guardar);
  f.append(campo, acciones, msg);
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = entrada.value.trim();
    if (!urlSegura(v)) {
      ponerAviso(msg, 'Escribe un enlace completo que empiece por https://', 'error');
      return;
    }
    conBoton(guardar, async () => {
      try {
        await guardarEstilo({ enlaces: { tiktok: v === original ? '' : v } });
        ponerAviso(msg, 'Enlace guardado.', 'ok');
      } catch (e) {
        fallo(e, msg);
      }
    });
  });
  return f;
}

function abrirImagenes() {
  const cuerpo = crear('div', 'editor-imagenes');
  const repintes = [];
  cuerpo.append(crear('h3', 'editor-grupo', 'La web'));
  IMAGENES_WEB.forEach((o) => cuerpo.append(filaImagen(o, repintes)));
  cuerpo.append(formularioTiktok());
  cuerpo.append(
    crear('h3', 'editor-grupo', 'Objetos de los juegos'),
    crear('p', 'suave pequeno', 'Cambia los emojis de los juegos por tus imágenes. Mejor PNG cuadrado con fondo transparente. Si no subes nada, se ve el emoji.'),
  );
  OBJETOS_JUEGOS.forEach((o) => {
    cuerpo.append(filaImagen({ ...o, nota: `Se usa en: ${o.juegos}`, transparente: true, lado: 320 }, repintes));
  });
  const repintar = () => repintes.forEach((fn) => fn());
  document.addEventListener('tnx:contenido', repintar);
  abrirHoja('Imágenes', cuerpo, { alCerrar: () => document.removeEventListener('tnx:contenido', repintar) });
}

/* ---------------- Fechas del concurso ---------------- */

function formularioRonda({ titulo, nota, textoBoton, peligro, nombre, inicio, fin }) {
  const f = crear('form', `formulario${peligro ? ' peligro' : ''}`);
  f.noValidate = true;
  f.append(crear('h3', '', titulo), crear('p', 'suave pequeno', nota));
  const campoNombre = crear('label', 'campo', 'Nombre del concurso');
  const entradaNombre = crear('input');
  entradaNombre.type = 'text';
  entradaNombre.name = 'nombre';
  entradaNombre.maxLength = 60;
  entradaNombre.value = nombre || '';
  if (peligro) entradaNombre.placeholder = 'Ej.: Concurso de enero';
  campoNombre.append(entradaNombre);
  const fechas = crear('div', 'fila-campos');
  [['inicio', 'Empieza (hora de Colombia)'], ['fin', 'Termina (hora de Colombia)']].forEach(([nombreCampo, texto]) => {
    const campo = crear('label', 'campo', texto);
    const entrada = crear('input');
    entrada.type = 'datetime-local';
    entrada.name = nombreCampo;
    campo.append(entrada);
    fechas.append(campo);
  });
  const enviar = crear('button', `boton${peligro ? ' rojo' : ''}`, textoBoton);
  enviar.type = 'submit';
  f.append(campoNombre, fechas, enviar, lineaMensaje());
  ponerFechas(f, inicio, fin);
  return f;
}

function abrirConcurso() {
  const cuerpo = crear('div', 'editor-concurso');
  const r = (contenidoActual() || {}).ronda;
  const aplicarRonda = (ronda) => {
    const c = copiaContenido();
    c.ronda = ronda;
    ponerContenido(c);
  };

  if (r) {
    const editar = formularioRonda({
      titulo: 'Concurso actual',
      nota: 'Cambiar las fechas o el nombre no borra los puntos de nadie.',
      textoBoton: 'Guardar fechas',
      nombre: r.nombre,
      inicio: r.inicio,
      fin: r.fin,
    });
    editar.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const msg = editar.querySelector('.mensaje');
      const datos = leerFechas(editar);
      if (datos.error) {
        ponerAviso(msg, datos.error, 'error');
        return;
      }
      conBoton(editar.querySelector('button[type="submit"]'), async () => {
        try {
          const res = await llamarAdmin('admin_ronda_editar', datos);
          aplicarRonda(res.ronda);
          ponerAviso(msg, 'Fechas guardadas. Los puntos siguen igual.', 'ok');
        } catch (e) {
          fallo(e, msg);
        }
      });
    });
    cuerpo.append(editar);
  }

  const [inicio, fin] = fechasPorDefecto();
  const nueva = formularioRonda({
    titulo: 'Empezar un concurso nuevo',
    nota: 'Los puntos de todos empiezan de 0. El concurso anterior queda guardado y su ranking se puede ver en el panel.',
    textoBoton: 'Empezar concurso nuevo',
    peligro: true,
    inicio,
    fin,
  });
  nueva.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const msg = nueva.querySelector('.mensaje');
    const datos = leerFechas(nueva);
    if (datos.error) {
      ponerAviso(msg, datos.error, 'error');
      return;
    }
    if (!datos.nombre) {
      ponerAviso(msg, 'Ponle un nombre al concurso.', 'error');
      return;
    }
    if (!window.confirm(AVISO_CONCURSO_NUEVO(datos.nombre))) return;
    conBoton(nueva.querySelector('button[type="submit"]'), async () => {
      try {
        const res = await llamarAdmin('admin_ronda_nueva', datos);
        aplicarRonda(res.ronda);
        cerrarHoja();
        avisoRapido('Concurso nuevo creado.');
      } catch (e) {
        fallo(e, msg);
      }
    });
  });
  cuerpo.append(nueva);
  abrirHoja('Concurso', cuerpo);
}
