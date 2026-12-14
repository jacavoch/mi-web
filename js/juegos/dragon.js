// Esquiva al dragón: sobrevive al fuego y recoge monedas.
// Cada segundo vivo +100 y cada 🪙 +500 (unos 350 por segundo como mucho,
// por debajo del límite del servidor). Termina solo a los 30 minutos.
import { prepararLienzo, dibujarEmoji, dibujarObjeto, bucle, controlHorizontal, efectos, leerPaleta } from './lienzo.js';
import { imagenJuego, precargar } from './imagenes.js';

export const info = { icono: '🐉', duracion: 0, extra: 'juego.monedas' };

const DURACION_MAXIMA = 1800;

export function crear(escenario, ev) {
  const lz = prepararLienzo(escenario);
  const { ctx, dim } = lz;
  const control = controlHorizontal(lz.canvas);
  const textos = efectos();
  let paleta = leerPaleta();
  let jugadorX = 0.5;
  let dragonX = 0.5;
  let dragonObjetivo = 0.5;
  let cambioDragon = 0;
  let bolas = [];
  let monedas = [];
  let tiempo = 0;
  let siguienteBola = 1.2;
  let siguienteMoneda = 2.5;
  let monedasCogidas = 0;
  let explosion = 0;
  let terminado = true;
  let muerto = false;

  const puntuacion = () => Math.floor(tiempo) * 100 + monedasCogidas * 500;
  const lado = () => Math.min(dim.ancho, dim.alto);
  const radioJugador = () => Math.max(14, lado() * 0.05);
  const radioBola = () => Math.max(9, lado() * 0.03);

  function informar() {
    ev.puntuacion(puntuacion());
    ev.tiempo(Math.floor(tiempo));
    ev.extra(String(monedasCogidas));
  }

  function dificultad() {
    return Math.min(1, tiempo / 120);
  }

  function lanzarFuego() {
    const d = dificultad();
    const origenX = dragonX * dim.ancho;
    const origenY = dim.alto * 0.17;
    const destinoX = (jugadorX + (Math.random() - 0.5) * 0.5) * dim.ancho;
    const destinoY = dim.alto * 0.9;
    const velocidad = dim.alto * (0.42 + 0.48 * d) * (0.9 + Math.random() * 0.2);
    const angulo = Math.atan2(destinoY - origenY, destinoX - origenX);
    const rafaga = tiempo > 30 && Math.random() < 0.25 + 0.25 * d ? [-0.28, 0, 0.28] : [0];
    rafaga.forEach((desvio) => {
      bolas.push({
        x: origenX, y: origenY,
        vx: Math.cos(angulo + desvio) * velocidad,
        vy: Math.sin(angulo + desvio) * velocidad,
      });
    });
  }

  function paso(dt) {
    if (terminado) return;
    if (muerto) {
      explosion += dt;
      textos.actualizar(dt);
      dibujar();
      if (explosion > 0.7) acabar();
      return;
    }
    tiempo += dt;
    control.actualizar(dt, 1.1);
    jugadorX += (control.objetivo - jugadorX) * Math.min(1, dt * 12);

    cambioDragon -= dt;
    if (cambioDragon <= 0) {
      dragonObjetivo = 0.12 + Math.random() * 0.76;
      cambioDragon = 1.2 + Math.random() * 1.3;
    }
    dragonX += Math.sign(dragonObjetivo - dragonX) * Math.min(Math.abs(dragonObjetivo - dragonX), 0.35 * dt);

    siguienteBola -= dt;
    if (siguienteBola <= 0) {
      lanzarFuego();
      siguienteBola = 1.0 - 0.7 * dificultad();
    }
    siguienteMoneda -= dt;
    if (siguienteMoneda <= 0) {
      monedas.push({ x: 0.08 + Math.random() * 0.84, y: -0.05 });
      siguienteMoneda = 2 + Math.random() * 2;
    }

    const jx = jugadorX * dim.ancho;
    const jy = dim.alto * 0.88;
    const rj = radioJugador();
    const rb = radioBola();
    const imagenFuego = imagenJuego('juego_fuego');
    bolas.forEach((b) => {
      if (imagenFuego) {
        dibujarObjeto(ctx, 'juego_fuego', '🔥', b.x, b.y, rb * 2.6);
        return;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.x - jx, b.y - jy) < (rj + rb) * 0.78) muerto = true;
    });
    bolas = bolas.filter((b) => b.y < dim.alto + 40 && b.x > -40 && b.x < dim.ancho + 40);
    monedas.forEach((m) => {
      m.y += 0.3 * dt;
      if (!m.cogida && Math.hypot(m.x * dim.ancho - jx, m.y * dim.alto - jy) < rj * 1.6) {
        m.cogida = true;
        monedasCogidas += 1;
        textos.agregar('+500', m.x * dim.ancho, m.y * dim.alto - 10, paleta.resplandor);
      }
    });
    monedas = monedas.filter((m) => !m.cogida && m.y < 1.05);
    textos.actualizar(dt);
    if (muerto && navigator.vibrate) navigator.vibrate(150);
    dibujar();
    informar();
    if (tiempo >= DURACION_MAXIMA) acabar();
  }

  function dibujar() {
    ctx.clearRect(0, 0, dim.ancho, dim.alto);
    const l = lado();
    // Dragón
    ctx.save();
    ctx.shadowColor = paleta.rojo;
    ctx.shadowBlur = 24;
    dibujarObjeto(ctx, 'juego_dragon', '🐉', dragonX * dim.ancho, dim.alto * 0.1, Math.max(40, l * 0.16));
    ctx.restore();
    // Monedas
    monedas.forEach((m) => dibujarObjeto(ctx, 'juego_moneda', '🪙', m.x * dim.ancho, m.y * dim.alto, Math.max(22, l * 0.07)));
    // Bolas de fuego
    const rb = radioBola();
    const imagenFuego = imagenJuego('juego_fuego');
    bolas.forEach((b) => {
      if (imagenFuego) {
        dibujarObjeto(ctx, 'juego_fuego', '🔥', b.x, b.y, rb * 2.6);
        return;
      }
      const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, rb * 1.8);
      g.addColorStop(0, '#fff6c8');
      g.addColorStop(0.35, paleta.resplandor);
      g.addColorStop(0.7, paleta.rojo);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rb * 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    // Jugador: orbe de marfil con aro dorado
    const jx = jugadorX * dim.ancho;
    const jy = dim.alto * 0.88;
    const rj = radioJugador();
    if (muerto) {
      dibujarEmoji(ctx, '💥', jx, jy, rj * 3 * (1 + explosion));
    } else if (imagenJuego('juego_jugador')) {
      dibujarObjeto(ctx, 'juego_jugador', '🛡️', jx, jy, rj * 2.2);
    } else {
      ctx.save();
      ctx.shadowColor = paleta.resplandor;
      ctx.shadowBlur = 16;
      ctx.fillStyle = paleta.texto;
      ctx.beginPath();
      ctx.arc(jx, jy, rj, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = paleta.dorado;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = paleta.fondo;
      ctx.font = `900 ${Math.round(rj * 1.1)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', jx, jy + 1);
    }
    textos.dibujar(ctx);
  }

  const animacion = bucle(paso);

  function acabar() {
    if (terminado) return;
    terminado = true;
    animacion.parar();
    informar();
    ev.fin(puntuacion());
  }

  function reiniciar() {
    paleta = leerPaleta();
    precargar(['juego_dragon', 'juego_moneda', 'juego_fuego', 'juego_jugador']);
    jugadorX = 0.5;
    control.poner(0.5);
    dragonX = 0.5;
    dragonObjetivo = 0.5;
    cambioDragon = 0.8;
    bolas = [];
    monedas = [];
    tiempo = 0;
    siguienteBola = 1.2;
    siguienteMoneda = 2.5;
    monedasCogidas = 0;
    explosion = 0;
    muerto = false;
    textos.limpiar();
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
