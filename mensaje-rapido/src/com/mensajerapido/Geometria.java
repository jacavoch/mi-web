package com.mensajerapido;

import java.util.List;

/** Cuentas de posición en pantalla para la burbuja y su menú (en píxeles). */
final class Geometria {

    private Geometria() {}

    /** Deja el valor entre min y max; si max quedó por debajo de min, gana min. */
    static int limitar(int v, int min, int max) {
        if (max < min) {
            return min;
        }
        return v < min ? min : (v > max ? max : v);
    }

    /** El menú va debajo de la burbuja si cabe; si no, arriba. Nunca se sale de la pantalla. */
    static int yMenu(int yBurbuja, int altoBurbuja, int altoMenu, int altoPantalla, int margen) {
        int abajo = yBurbuja + altoBurbuja + margen;
        int y = (abajo + altoMenu <= altoPantalla - margen) ? abajo : yBurbuja - margen - altoMenu;
        return limitar(y, margen, altoPantalla - margen - altoMenu);
    }

    /** El menú se centra con la burbuja, sin salirse por los lados. */
    static int xMenu(int xBurbuja, int anchoBurbuja, int anchoMenu, int anchoPantalla, int margen) {
        int x = xBurbuja + anchoBurbuja / 2 - anchoMenu / 2;
        return limitar(x, margen, anchoPantalla - margen - anchoMenu);
    }

    /** Caja {izquierda, arriba, derecha, abajo}; el borde derecho y el de abajo quedan por fuera. */
    static boolean contiene(int[] caja, int x, int y) {
        return x >= caja[0] && x < caja[2] && y >= caja[1] && y < caja[3];
    }

    /** De las cajas que tienen el punto, la más pequeña (el elemento más preciso); -1 si ninguna. */
    static int indiceMasPequenoQueContiene(List<int[]> cajas, int x, int y) {
        int mejor = -1;
        long mejorArea = Long.MAX_VALUE;
        for (int i = 0; i < cajas.size(); i++) {
            int[] c = cajas.get(i);
            if (!contiene(c, x, y)) {
                continue;
            }
            long area = (long) (c[2] - c[0]) * (c[3] - c[1]);
            if (area < mejorArea) {
                mejorArea = area;
                mejor = i;
            }
        }
        return mejor;
    }
}
