package com.mensajerapido;

import java.util.ArrayList;
import java.util.List;

/** Reglas de los botones de clic automático. */
final class Clics {

    /** Android no acepta más de 10 dedos en un mismo gesto. */
    static final int MAX_BOTONES = 10;

    private Clics() {}

    /** Los puntos que se pueden tocar: fuera del panel, de nuestras burbujas y del teclado; máximo 10. */
    static List<int[]> puntosLibres(List<int[]> puntos, List<int[]> prohibidas) {
        List<int[]> libres = new ArrayList<int[]>();
        for (int[] p : puntos) {
            if (libres.size() >= MAX_BOTONES) {
                break;
            }
            boolean bloqueado = false;
            for (int[] caja : prohibidas) {
                if (Geometria.contiene(caja, p[0], p[1])) {
                    bloqueado = true;
                    break;
                }
            }
            if (!bloqueado) {
                libres.add(p);
            }
        }
        return libres;
    }

    /** Un lote dura como mucho esto, para que un envío de mensaje nunca espere mucho a que termine. */
    static final int LOTE_MAX_MS = 200;

    /**
     * Un cuarto del intervalo, entre 5 y 20 ms: toque corto y bastante aire hasta el siguiente,
     * porque las apps solo cuentan como toques separados los que tienen un espacio entre sí.
     */
    static long duracionToque(int intervaloMs) {
        return Math.max(5, Math.min(20, intervaloMs / 4));
    }

    /** Tocan solo en Play, fuera de un envío de mensaje, con el panel cerrado y sin una pausa corta pendiente. */
    static boolean puedeTocar(boolean repitiendo, boolean enCiclo, boolean panelAbierto,
                              long ahora, long suspendidoHasta) {
        return repitiendo && !enCiclo && !panelAbierto && ahora >= suspendidoHasta;
    }

    /** Cuántas vueltas de toques caben en un lote: como mucho 200 ms y 10 dedos en total. */
    static int toquesPorLote(int botones, int intervaloMs) {
        if (botones <= 0) {
            return 0;
        }
        int porTiempo = Math.max(1, LOTE_MAX_MS / Math.max(1, intervaloMs));
        int porDedos = Math.max(1, MAX_BOTONES / botones);
        return Math.min(porTiempo, porDedos);
    }

    /**
     * Los toques de un lote como {x, y, inicio, duración} en milisegundos. En cada vuelta tocan
     * todos los botones a la vez; las vueltas van separadas por el intervalo.
     */
    static List<long[]> lote(List<int[]> puntos, int intervaloMs) {
        List<long[]> trazos = new ArrayList<long[]>();
        int vueltas = toquesPorLote(puntos.size(), intervaloMs);
        long duracion = duracionToque(intervaloMs);
        for (int v = 0; v < vueltas; v++) {
            for (int[] p : puntos) {
                trazos.add(new long[] {p[0], p[1], (long) v * intervaloMs, duracion});
            }
        }
        return trazos;
    }

    /**
     * El motor de clics se pasó más de 2 s de su turno estando en Play: hay que relanzarlo.
     * (Entre una vuelta y la siguiente espera como mucho el intervalo, o 200 ms si es corto.)
     */
    static boolean motorParado(boolean activos, long ahora, long ultimoTick, int intervaloMs) {
        return activos && ahora - ultimoTick > intervaloMs + 2000L;
    }

    /**
     * Los clics deberían estar tocando y llevan su intervalo y 3 s más sin hacerlo: hay que decir
     * por qué (como mucho un aviso cada 8 s, y nunca mientras esperan con razón).
     */
    static boolean avisarEspera(boolean activos, boolean enCiclo, boolean panelAbierto, long ahora,
                                long suspendidoHasta, long ultimoToque, long ultimoAviso, int intervaloMs) {
        return activos && !enCiclo && !panelAbierto && ahora >= suspendidoHasta
                && ahora - ultimoToque > intervaloMs + 3000L && ahora - ultimoAviso > 8000;
    }
}
