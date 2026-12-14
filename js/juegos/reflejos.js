// Reflejos: toca cada 🐉 en cuanto aparezca, durante 30 s.
// Rapidísimo (<350 ms) +500, rápido (<600 ms) +300, a tiempo +100.
// Tocar una 💣 resta 500. Entre objetivo y objetivo hay 0,3–0,7 s, así que
// una persona no pasa de unos 30.000 (límite del servidor 45.000).
import { bucle } from './lienzo.js';
import { precargar, rellenarConObjeto } from './imagenes.js';

export const info = { icono: '⚡', duracion: 30, cuadrado: true, extra: 'juego.aciertos' };

const DURACION = 30;

export function crear(escenario, ev) {
  const rejilla = document.createElement('div');
  rejilla.className = 'reflejos';
  escenario.prepend(rejilla);
  const huecos = Array.from({ length: 9 }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hueco';
    b.setAttribute('aria-label', String(i + 1));
    const icono = document.createElement('span');
    icono.className = 'hueco-icono';
    const aviso = document.createElement('span');
    aviso.className = 'hueco-aviso';
    b.append(icono, aviso);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      tocar(i);
    });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        tocar(i);
      }
    });
    rejilla.append(b);
    return { boton: b, icono, aviso };
  });

  let tiempo = 0;
  let puntuacion = 0;
  let aciertos = 0;
  let objetivo = null; // { hueco, tipo, aparecio, ventana }
  let esperaHasta = 0.6;
  let ultimoHueco = -1;
  let terminado = true;

  function informar() {
    ev.puntuacion(puntuacion);
    ev.tiempo(Math.max(0, Math.ceil(DURACION - tiempo)));
    ev.extra(String(aciertos));
  }

  function avisar(i, texto, clase) {
    const { aviso } = huecos[i];
    aviso.textContent = texto;
    aviso.className = `hueco-aviso ${clase}`;
    void aviso.offsetWidth;
    aviso.classList.add('visible');
  }

  function ocultar() {
    if (!objetivo) return;
    const h = huecos[objetivo.hueco];
    h.icono.replaceChildren();
    h.boton.classList.remove('activo', 'bomba');
    objetivo = null;
    esperaHasta = tiempo + 0.3 + Math.random() * 0.4;
  }

  function mostrar() {
    let i;
    do {
      i = Math.floor(Math.random() * 9);
    } while (i === ultimoHueco);
    ultimoHueco = i;
    const tipo = Math.random() < 0.2 ? 'bomba' : 'dragon';
    const ventana = 1.1 - 0.45 * (tiempo / DURACION);
    objetivo = { hueco: i, tipo, aparecio: tiempo, ventana };
    const h = huecos[i];
    if (tipo === 'bomba') rellenarConObjeto(h.icono, 'juego_bomba', '💣');
    else rellenarConObjeto(h.icono, 'juego_dragon', '🐉');
    h.boton.classList.add('activo');
    h.boton.classList.toggle('bomba', tipo === 'bomba');
  }

  function tocar(i) {
    if (terminado || !objetivo || objetivo.hueco !== i) return;
    const reaccion = tiempo - objetivo.aparecio;
    if (objetivo.tipo === 'bomba') {
      puntuacion = Math.max(0, puntuacion - 500);
      avisar(i, '−500', 'malo');
      if (navigator.vibrate) navigator.vibrate(80);
    } else {
      const ganado = reaccion < 0.35 ? 500 : reaccion < 0.6 ? 300 : 100;
      puntuacion += ganado;
      aciertos += 1;
      avisar(i, `+${ganado}`, ganado === 500 ? 'genial' : 'bueno');
    }
    ocultar();
    informar();
  }

  const animacion = bucle((dt) => {
    if (terminado) return;
    tiempo += dt;
    if (objetivo && tiempo - objetivo.aparecio > objetivo.ventana) ocultar();
    if (!objetivo && tiempo >= esperaHasta && tiempo < DURACION - 0.4) mostrar();
    informar();
    if (tiempo >= DURACION) acabar();
  });

  function acabar() {
    if (terminado) return;
    terminado = true;
    animacion.parar();
    ocultar();
    informar();
    ev.fin(puntuacion);
  }

  function reiniciar() {
    precargar(['juego_dragon', 'juego_bomba']);
    huecos.forEach((h) => {
      h.icono.replaceChildren();
      h.aviso.textContent = '';
      h.boton.classList.remove('activo', 'bomba');
    });
    tiempo = 0;
    puntuacion = 0;
    aciertos = 0;
    objetivo = null;
    esperaHasta = 0.6;
    ultimoHueco = -1;
  }

  reiniciar();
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
      rejilla.remove();
    },
  };
}
