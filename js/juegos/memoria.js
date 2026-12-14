// Memoria: 8 parejas en 60 s.
// Cada pareja 1.000 + 250 por cada acierto seguido; al terminar, cada
// segundo que sobre vale 50. Máximo unos 18.000 (límite del servidor 35.000).
import { bucle } from './lienzo.js';
import { FIGURAS_MEMORIA, precargar, rellenarConObjeto } from './imagenes.js';

export const info = { icono: '🃏', duracion: 60, cuadrado: true, extra: 'juego.racha' };

const DURACION = 60;
const FIGURAS = FIGURAS_MEMORIA;
const claveCarta = (i) => `juego_carta${i + 1}`;

function barajar(lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function crear(escenario, ev) {
  const tablero = document.createElement('div');
  tablero.className = 'memoria';
  escenario.prepend(tablero);
  let cartas = [];
  let primera = null;
  let bloqueado = false;
  let parejas = 0;
  let cadena = 0;
  let puntuacion = 0;
  let tiempo = 0;
  let terminado = true;
  let espera = null;

  function informar() {
    ev.puntuacion(puntuacion);
    ev.tiempo(Math.max(0, Math.ceil(DURACION - tiempo)));
    ev.extra(String(cadena));
  }

  function voltear(carta, arriba) {
    carta.arriba = arriba;
    carta.boton.classList.toggle('arriba', arriba);
    if (arriba) rellenarConObjeto(carta.cara, claveCarta(carta.figura), FIGURAS[carta.figura]);
    else carta.cara.replaceChildren();
  }

  function tocar(carta) {
    if (terminado || bloqueado || carta.arriba || carta.hecha) return;
    voltear(carta, true);
    if (!primera) {
      primera = carta;
      return;
    }
    const otra = primera;
    primera = null;
    if (otra.figura === carta.figura) {
      otra.hecha = true;
      carta.hecha = true;
      otra.boton.classList.add('hecha');
      carta.boton.classList.add('hecha');
      cadena += 1;
      parejas += 1;
      puntuacion += 1000 + 250 * (cadena - 1);
      informar();
      if (parejas === FIGURAS.length) {
        puntuacion += Math.max(0, Math.floor(DURACION - tiempo)) * 50;
        acabar();
      }
    } else {
      cadena = 0;
      bloqueado = true;
      informar();
      espera = setTimeout(() => {
        voltear(otra, false);
        voltear(carta, false);
        bloqueado = false;
      }, 700);
    }
  }

  function repartir() {
    clearTimeout(espera);
    tablero.replaceChildren();
    // Si el dorso tiene imagen y aún no había llegado, se pone al llegar.
    precargar([...FIGURAS.map((_, i) => claveCarta(i)), 'juego_dorso']).then(() => {
      cartas.forEach((c) => rellenarConObjeto(c.dorso, 'juego_dorso', 'N'));
    });
    const indices = FIGURAS.map((_, i) => i);
    cartas = barajar([...indices, ...indices]).map((figura, i) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'carta';
      boton.setAttribute('aria-label', String(i + 1));
      const cara = document.createElement('span');
      cara.className = 'carta-cara';
      const dorso = document.createElement('span');
      dorso.className = 'carta-dorso';
      rellenarConObjeto(dorso, 'juego_dorso', 'N');
      boton.append(dorso, cara);
      const carta = { figura, boton, cara, dorso, arriba: false, hecha: false };
      boton.addEventListener('click', () => tocar(carta));
      tablero.append(boton);
      return carta;
    });
    primera = null;
    bloqueado = false;
    parejas = 0;
    cadena = 0;
    puntuacion = 0;
    tiempo = 0;
  }

  const animacion = bucle((dt) => {
    if (terminado) return;
    tiempo += dt;
    informar();
    if (tiempo >= DURACION) acabar();
  });

  function acabar() {
    if (terminado) return;
    terminado = true;
    animacion.parar();
    clearTimeout(espera);
    informar();
    ev.fin(puntuacion);
  }

  repartir();
  informar();

  return {
    empezar() {
      repartir();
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
      clearTimeout(espera);
      tablero.remove();
    },
  };
}
