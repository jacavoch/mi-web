package com.mensajerapido;

import java.util.ArrayList;
import java.util.List;

/**
 * Guarda una lista de mensajes en un solo texto: cada mensaje va como "largo:texto".
 * Aguanta saltos de línea, emojis y cualquier símbolo dentro de los mensajes.
 */
final class Lista {

    private Lista() {}

    static String codificar(List<String> items) {
        StringBuilder sb = new StringBuilder();
        for (String s : items) {
            String t = s == null ? "" : s;
            sb.append(t.length()).append(':').append(t);
        }
        return sb.toString();
    }

    /** Nunca falla: si el texto está dañado, devuelve los mensajes que alcanzó a leer. */
    static List<String> decodificar(String s) {
        List<String> res = new ArrayList<String>();
        if (s == null) {
            return res;
        }
        int i = 0;
        while (i < s.length()) {
            int dosPuntos = s.indexOf(':', i);
            if (dosPuntos <= i) {
                break;
            }
            int largo;
            try {
                largo = Integer.parseInt(s.substring(i, dosPuntos));
            } catch (NumberFormatException e) {
                break;
            }
            long fin = (long) dosPuntos + 1 + largo;
            if (largo < 0 || fin > s.length()) {
                break;
            }
            res.add(s.substring(dosPuntos + 1, (int) fin));
            i = (int) fin;
        }
        return res;
    }
}
