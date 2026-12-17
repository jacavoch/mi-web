package com.mensajerapido;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * Elige los mensajes al azar como una bolsa barajada: cada mensaje sale una vez antes de que se
 * repita alguno, y nunca sale el mismo dos veces seguidas (tampoco al empezar una vuelta nueva).
 */
final class Sorteo {

    private final Random azar;
    private final List<String> bolsa = new ArrayList<String>();
    private List<String> barajadaDe = new ArrayList<String>();
    private String ultimo;

    Sorteo(Random azar) {
        this.azar = azar;
    }

    /** El próximo mensaje que toca, o null si no hay mensajes. */
    String siguiente(List<String> mensajes) {
        if (mensajes.isEmpty()) {
            return null;
        }
        if (!mensajes.equals(barajadaDe)) {
            // Agregaron, editaron o borraron mensajes: se baraja una vuelta nueva con la lista de ahora.
            barajadaDe = new ArrayList<String>(mensajes);
            bolsa.clear();
        }
        if (bolsa.isEmpty()) {
            bolsa.addAll(mensajes);
            Collections.shuffle(bolsa, azar);
            if (bolsa.get(0).equals(ultimo)) {
                for (int i = 1; i < bolsa.size(); i++) {
                    if (!bolsa.get(i).equals(ultimo)) {
                        Collections.swap(bolsa, 0, i);
                        break;
                    }
                }
            }
        }
        ultimo = bolsa.remove(0);
        return ultimo;
    }

    /** El envío de ese mensaje falló: vuelve a ser el primero de la bolsa. */
    void devolver(String mensaje) {
        if (mensaje != null) {
            bolsa.add(0, mensaje);
        }
    }
}
