// Atrapa los regalos: mueve el cofre y atrapa lo que cae durante 45 s.
// 🎁 +100 × combo (×1 a ×5), 💎 +500, 💣 −500 y pierdes el combo.
// Máximo teórico muy por debajo del límite del servidor (60.000).
import { prepararLienzo, dibujarObjeto, bucle, controlHorizontal, efectos, leerPaleta } from './lienzo.js';
import { imagenJuego, precargar } from './imagenes.js';

export const info = { icono: '🎁', duracion: 45, extra: 'juego.combo' };

const DURACION = 45;
const CLAVES = { regalo: 'juego_regalo', diamante: 'juego_diamante', bomba: 'juego_bomba' };

export function crear(escenario, ev) {
  const lz = prepararLienzo(escenario);
  const { ctx, dim } = lz;
  const control = controlHorizontal(lz.canvas);
  const textos = efectos();
  let objetos = [];
  let cofreX = 0.5;
  let tiempo = 0;
  let siguiente = 0.5;
  let puntuacion = 0;
  let combo = 0;
  let temblor = 0;
  let terminado = true;
  let paleta = leerPaleta();

  const multiplicador = () => Math.min(5, 1 + Math.floor(combo / 5));

  function informar() {
    ev.puntuacion(puntuacion);
    ev.tiempo(Math.max(0, Math.ceil(DURACION - tiempo)));
    const m = multiplicador();
    ev.extra(`×${m}`);
  }

  function crearObjeto() {
    const r = Math.random();
    const tipo = r < 0.08 ? 'diamante' : r < 0.25 ? 'bomba' : 'regalo';
    const progreso = tiempo / DURACION;
    const velocidad = (0.27 + 0.25 * progreso) * (0.85 + Math.random() * 0.3) * (tipo === 'diamante' ? 1.3 : 1);
    objetos.push({ tipo, x: 0.08 + Math.random() * 0.84, y: -0.06, velocidad });
  }

  function tamObjeto() {
    return Math.max(28, Math.min(46, dim.ancho * 0.1));
  }

  function anchoCofre() {
    return Math.max(70, Math.min(120, dim.ancho * 0.22));
  }

  function atrapar(o) {
    const x = o.x * dim.ancho;
    const y = 0.86 * dim.alto;
    if (o.tipo === 'regalo') {
      const ganado = 100 * multiplicador();
      puntuacion += ganado;
      combo += 1;
      textos.agregar(`+${ganado}`, x, y, paleta.resplandor);
    } else if (o.tipo === 'diamante') {
      puntuacion += 500;
      combo += 1;
      textos.agregar('+500', x, y, '#9fe8ff');
    } else {
      puntuacion = Math.max(0, puntuacion - 500);
      combo = 0;
      temblor = 0.3;
      textos.agregar('−500', x, y, paleta.rojo);
      if (navigator.vibrate) navigator.vibrate(80);
    }
  }

  function paso(dt) {
    if (terminado) return;
    tiempo += dt;
    control.actualizar(dt);
    cofreX += (control.objetivo - cofreX) * Math.min(1, dt * 14);
    siguiente -= dt;
    if (siguiente <= 0 && tiempo < DURACION - 0.8) {
      crearObjeto();
      siguiente = 0.7 - 0.35 * (tiempo / DURACION);
    }
    const tam = tamObjeto();
    const mitadCofre = anchoCofre() / 2 / dim.ancho;
    const radio = tam * 0.45 / dim.ancho;
    const bordeCofre = 0.84;
    objetos.forEach((o) => {
      const antes = o.y;
      o.y += o.velocidad * dt;
      if (!o.fin && antes < bordeCofre && o.y >= bordeCofre && Math.abs(o.x - cofreX) < mitadCofre + radio) {
        o.fin = true;
        atrapar(o);
      } else if (!o.fin && o.y > 1.05) {
        o.fin = true;
        if (o.tipo !== 'bomba') combo = 0;
      }
    });
    objetos = objetos.filter((o) => !o.fin);
    temblor = Math.max(0, temblor - dt);
    textos.actualizar(dt);
    dibujar();
    informar();
    if (tiempo >= DURACION) acabar();
  }

  function dibujarCofre() {
    const w = anchoCofre();
    const imagen = imagenJuego('juego_cofre');
    if (imagen) {
      const h = w * (imagen.naturalHeight / imagen.naturalWidth);
      ctx.drawImage(imagen, cofreX * dim.ancho - w / 2, 0.88 * dim.alto - h / 2, w, h);
      return;
    }
    const h = w * 0.55;
    const x = cofreX * dim.ancho - w / 2;
    const y = 0.86 * dim.alto - h * 0.35;
    const dorado = paleta.dorado;
    ctx.save();
    ctx.shadowColor = paleta.resplandor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#5a3a1c';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = dorado;
    ctx.fillRect(x, y + h * 0.28, w, h * 0.14);
    ctx.fillRect(x + w * 0.12, y, w * 0.08, h);
    ctx.fillRect(x + w * 0.8, y, w * 0.08, h);
    ctx.fillStyle = paleta.texto;
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 7, y + h * 0.22, 14, h * 0.28, 4);
    ctx.fill();
    ctx.restore();
  }

  function dibujar() {
    ctx.clearRect(0, 0, dim.ancho, dim.alto);
    ctx.save();
    if (temblor > 0) ctx.translate((Math.random() - 0.5) * 10 * temblor, (Math.random() - 0.5) * 10 * temblor);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = paleta.dorado;
    ctx.fillRect(0, dim.alto * 0.94, dim.ancho, 2);
    ctx.globalAlpha = 1;
    const tam = tamObjeto();
    const emojis = { regalo: '🎁', diamante: '💎', bomba: '💣' };
    objetos.forEach((o) => dibujarObjeto(ctx, CLAVES[o.tipo], emojis[o.tipo], o.x * dim.ancho, o.y * dim.alto, tam));
    dibujarCofre();
    textos.dibujar(ctx);
    ctx.restore();
  }

  const animacion = bucle(paso);

  function acabar() {
    if (terminado) return;
    terminado = true;
    animacion.parar();
    informar();
    ev.fin(puntuacion);
  }

  function reiniciar() {
    paleta = leerPaleta();
    precargar([...Object.values(CLAVES), 'juego_cofre']);
    objetos = [];
    textos.limpiar();
    cofreX = 0.5;
    control.poner(0.5);
    tiempo = 0;
    siguiente = 0.5;
    puntuacion = 0;
    combo = 0;
    temblor = 0;
  }

  reiniciar();
  dibujar();
  informar();

  return {
    empezar() {
      reiniciar();
      terminado = false;
      animacion.iniciar();
    },
    pausar() {
      animacion.parar();
    },
    reanudar() {
      if (!terminado) animacion.iniciar();
    },
    terminar: acabar,
    destruir() {
      animacion.parar();
      control.destruir();
      lz.destruir();
    },
  };
}
