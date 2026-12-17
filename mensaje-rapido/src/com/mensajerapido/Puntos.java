package com.mensajerapido;

import java.util.ArrayList;
import java.util.List;

/** Guarda la posición de los botones de clic como textos "x,y". */
final class Puntos {

    private Puntos() {}

    static List<String> codificar(List<int[]> puntos) {
        List<String> textos = new ArrayList<String>();
        for (int[] p : puntos) {
            textos.add(p[0] + "," + p[1]);
        }
        return textos;
    }

    /** Los textos dañados se saltan: nunca hacen fallar la app. */
    static List<int[]> decodificar(List<String> textos) {
        List<int[]> puntos = new ArrayList<int[]>();
        for (String t : textos) {
            String[] partes = t.split(",");
            if (partes.length != 2) {
                continue;
            }
            try {
                puntos.add(new int[] {Integer.parseInt(partes[0].trim()), Integer.parseInt(partes[1].trim())});
            } catch (NumberFormatException e) {
                // Se salta.
            }
        }
        return puntos;
    }
}
