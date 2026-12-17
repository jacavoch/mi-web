package com.mensajerapido;

/** Límites de los ajustes que elige el usuario. */
final class Ajustes {

    static final int INTERVALO_MIN = 2;
    static final int INTERVALO_MAX = 3600;
    static final int INTERVALO_DEFECTO = 10;
    static final int CLIC_MIN_MS = 40;
    static final int CLIC_MAX_MS = 10000;
    static final int CLIC_DEFECTO_MS = 100;
    static final int TAMANO_MIN = 32;
    static final int TAMANO_MAX = 120;
    static final int TAMANO_DEFECTO = 56;

    private Ajustes() {}

    /** Segundos entre mensajes, entre 2 y 3600. Si el texto no es un número, 10. */
    static int intervalo(String texto) {
        return numeroEntre(texto, INTERVALO_MIN, INTERVALO_MAX, INTERVALO_DEFECTO);
    }

    /** Milisegundos entre clics, entre 40 y 10000. Si el texto no es un número, 100. */
    static int intervaloClicMs(String texto) {
        return numeroEntre(texto, CLIC_MIN_MS, CLIC_MAX_MS, CLIC_DEFECTO_MS);
    }

    static int tamanoDp(int dp) {
        return Geometria.limitar(dp, TAMANO_MIN, TAMANO_MAX);
    }

    /** 0 = invisible, 100 = se ve completa. */
    static int visibilidad(int porcentaje) {
        return Geometria.limitar(porcentaje, 0, 100);
    }

    private static int numeroEntre(String texto, int min, int max, int defecto) {
        if (texto == null || texto.trim().isEmpty()) {
            return defecto;
        }
        String t = texto.trim();
        long valor;
        try {
            valor = Long.parseLong(t);
        } catch (NumberFormatException e) {
            // Puros dígitos que no caben en un número: es enorme.
            return t.matches("\\d+") ? max : defecto;
        }
        if (valor < min) {
            return min;
        }
        return valor > max ? max : (int) valor;
    }
}
