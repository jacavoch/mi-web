package com.mensajerapido;

import java.util.List;

/** Reglas del recorrido 1 Abrir → 2 Escribir → 3 Enviar. */
final class Recorrido {

    static final int TIPO_APP = 1;
    static final int TIPO_TECLADO = 2;
    static final int TIPO_SISTEMA = 3;
    static final int TIPO_NUESTRA = 4;
    static final int TIPO_OTRA = 5;

    private Recorrido() {}

    /** Los pasos 1 y 2 solo se tocan si están activos y el campo todavía no está listo para escribir. */
    static boolean necesitaTocar(boolean pasoActivo, boolean campoListo) {
        return pasoActivo && !campoListo;
    }

    /** Índice de la ventana de más arriba que tiene el punto, sin contar nuestras burbujas; -1 si ninguna. */
    static int indiceArriba(int[] tipos, int[] capas, List<int[]> cajas, int x, int y) {
        int indice = -1;
        int capaMasAlta = Integer.MIN_VALUE;
        for (int i = 0; i < tipos.length; i++) {
            if (tipos[i] == TIPO_NUESTRA || !Geometria.contiene(cajas.get(i), x, y)) {
                continue;
            }
            if (capas[i] > capaMasAlta) {
                capaMasAlta = capas[i];
                indice = i;
            }
        }
        return indice;
    }

    /** Tipo de la ventana de más arriba que tiene el punto, sin contar nuestras burbujas. */
    static int tipoArriba(int[] tipos, int[] capas, List<int[]> cajas, int x, int y) {
        int i = indiceArriba(tipos, capas, cajas, x, y);
        return i < 0 ? TIPO_OTRA : tipos[i];
    }

    /** Solo se toca si encima está una app: nunca el teclado ni las barras del sistema. */
    static boolean sePuedeTocar(int tipoArriba) {
        return tipoArriba == TIPO_APP;
    }

    /** Un envío que lleva más de 20 s sin terminar se trabó y hay que soltarlo. */
    static boolean trabado(boolean enCiclo, long ahora, long empezoEn) {
        return enCiclo && ahora - empezoEn > 20000;
    }
}
