package com.mensajerapido;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.List;

/** Lo que la app recuerda: mensajes, burbujas, tamaño, transparencia e intervalo. */
final class Preferencias {

    static final String CLAVE_MENSAJES = "mensajes";
    static final String CLAVE_ACTUAL = "mensaje_actual";
    static final String CLAVE_AZAR = "al_azar";
    static final String CLAVE_VISIBLE = "burbuja_visible";
    static final String CLAVE_PASO_ABRIR = "paso_abrir";
    static final String CLAVE_PASO_ESCRIBIR = "paso_escribir";
    static final String CLAVE_TAMANO = "tamano";
    static final String CLAVE_VISIBILIDAD = "visibilidad";
    static final String CLAVE_INTERVALO = "intervalo";
    static final String CLAVE_CLICS = "clics";
    static final String CLAVE_CLIC_MS = "clic_ms";
    static final String CLAVE_ASA_X = "asa_x";
    static final String CLAVE_ASA_Y = "asa_y";
    // La burbuja 3 usa las claves de la versión 1.0 para no perder dónde la dejaste.
    static final String CLAVE_X = "burbuja_x";
    static final String CLAVE_Y = "burbuja_y";

    private static final String ARCHIVO = "mensaje_rapido";

    private Preferencias() {}

    static SharedPreferences de(Context contexto) {
        return contexto.getSharedPreferences(ARCHIVO, Context.MODE_PRIVATE);
    }

    // ---------- Mensajes ----------

    static List<String> mensajes(Context contexto) {
        return Lista.decodificar(de(contexto).getString(CLAVE_MENSAJES, ""));
    }

    static void guardarMensajes(Context contexto, List<String> mensajes) {
        de(contexto).edit().putString(CLAVE_MENSAJES, Lista.codificar(mensajes)).apply();
    }

    static int indiceActual(Context contexto) {
        return de(contexto).getInt(CLAVE_ACTUAL, 0);
    }

    static void ponerIndiceActual(Context contexto, int indice) {
        de(contexto).edit().putInt(CLAVE_ACTUAL, indice).apply();
    }

    /** El mensaje elegido; si el elegido ya no existe, el primero; null si no hay ninguno. */
    static String mensajeActual(Context contexto) {
        List<String> lista = mensajes(contexto);
        if (lista.isEmpty()) {
            return null;
        }
        return lista.get(Geometria.limitar(indiceActual(contexto), 0, lista.size() - 1));
    }

    /** 🎲 Al azar: cada envío saca uno de los mensajes guardados (si está apagado, se envía el ✓). */
    static boolean alAzar(Context contexto) {
        return de(contexto).getBoolean(CLAVE_AZAR, false);
    }

    static void ponerAlAzar(Context contexto, boolean alAzar) {
        de(contexto).edit().putBoolean(CLAVE_AZAR, alAzar).apply();
    }

    // ---------- Burbujas ----------

    static boolean burbujaVisible(Context contexto) {
        return de(contexto).getBoolean(CLAVE_VISIBLE, true);
    }

    static void ponerBurbujaVisible(Context contexto, boolean visible) {
        de(contexto).edit().putBoolean(CLAVE_VISIBLE, visible).apply();
    }

    /** Pasos 1 (Abrir) y 2 (Escribir); el 3 (Enviar) siempre está. */
    static boolean pasoActivo(Context contexto, int numero) {
        if (numero == 1) {
            return de(contexto).getBoolean(CLAVE_PASO_ABRIR, true);
        }
        if (numero == 2) {
            return de(contexto).getBoolean(CLAVE_PASO_ESCRIBIR, true);
        }
        return true;
    }

    static void ponerPasoActivo(Context contexto, int numero, boolean activo) {
        de(contexto).edit().putBoolean(numero == 1 ? CLAVE_PASO_ABRIR : CLAVE_PASO_ESCRIBIR, activo).apply();
    }

    static String claveX(int numero) {
        return numero == 3 ? CLAVE_X : "m" + numero + "_x";
    }

    static String claveY(int numero) {
        return numero == 3 ? CLAVE_Y : "m" + numero + "_y";
    }

    static int tamano(Context contexto) {
        return Ajustes.tamanoDp(de(contexto).getInt(CLAVE_TAMANO, Ajustes.TAMANO_DEFECTO));
    }

    static void ponerTamano(Context contexto, int dp) {
        de(contexto).edit().putInt(CLAVE_TAMANO, Ajustes.tamanoDp(dp)).apply();
    }

    static int visibilidad(Context contexto) {
        return Ajustes.visibilidad(de(contexto).getInt(CLAVE_VISIBILIDAD, 100));
    }

    static void ponerVisibilidad(Context contexto, int porcentaje) {
        de(contexto).edit().putInt(CLAVE_VISIBILIDAD, Ajustes.visibilidad(porcentaje)).apply();
    }

    static int intervalo(Context contexto) {
        return Ajustes.intervalo(String.valueOf(de(contexto).getInt(CLAVE_INTERVALO, Ajustes.INTERVALO_DEFECTO)));
    }

    static void ponerIntervalo(Context contexto, String texto) {
        de(contexto).edit().putInt(CLAVE_INTERVALO, Ajustes.intervalo(texto)).apply();
    }

    // ---------- Botones de clic ----------

    /** Esquina de arriba a la izquierda de cada botón de clic, en píxeles de pantalla. */
    static List<int[]> puntosClic(Context contexto) {
        return Puntos.decodificar(Lista.decodificar(de(contexto).getString(CLAVE_CLICS, "")));
    }

    static void guardarPuntosClic(Context contexto, List<int[]> puntos) {
        de(contexto).edit().putString(CLAVE_CLICS, Lista.codificar(Puntos.codificar(puntos))).apply();
    }

    static int intervaloClicMs(Context contexto) {
        return Ajustes.intervaloClicMs(String.valueOf(de(contexto).getInt(CLAVE_CLIC_MS, Ajustes.CLIC_DEFECTO_MS)));
    }

    static void ponerIntervaloClicMs(Context contexto, String texto) {
        de(contexto).edit().putInt(CLAVE_CLIC_MS, Ajustes.intervaloClicMs(texto)).apply();
    }
}
