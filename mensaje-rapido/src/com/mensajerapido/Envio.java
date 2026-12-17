package com.mensajerapido;

/** Comprueba si un mensaje salió o se quedó escrito en el campo. */
final class Envio {

    private Envio() {}

    /** El mensaje sigue en el campo (quizás con un salto de línea al final): no se envió. */
    static boolean quedoSinEnviar(String textoCampo, String mensaje) {
        if (textoCampo == null || mensaje == null) {
            return false;
        }
        String m = mensaje.trim();
        return !m.isEmpty() && textoCampo.trim().equals(m);
    }
}
