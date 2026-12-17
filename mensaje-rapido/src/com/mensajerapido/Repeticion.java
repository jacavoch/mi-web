package com.mensajerapido;

/** Estado de la repetición: ▶ repetir, ⏸ pausar (guarda la cuenta) y ⏹ detener (la reinicia). */
final class Repeticion {

    enum Estado { DETENIDA, REPITIENDO, PAUSADA }

    private Estado estado = Estado.DETENIDA;
    private int enviados;

    Estado estado() {
        return estado;
    }

    int enviados() {
        return enviados;
    }

    boolean activa() {
        return estado == Estado.REPITIENDO;
    }

    /** Empieza o sigue. Devuelve true si hay que programar un envío; false si ya estaba repitiendo. */
    boolean reproducir() {
        if (estado == Estado.REPITIENDO) {
            return false;
        }
        estado = Estado.REPITIENDO;
        return true;
    }

    void pausar() {
        if (estado == Estado.REPITIENDO) {
            estado = Estado.PAUSADA;
        }
    }

    void detener() {
        estado = Estado.DETENIDA;
        enviados = 0;
    }

    /** Si no se puede escribir o enviar, la repetición se pausa sola en vez de seguir a ciegas. */
    void sinCampo() {
        pausar();
    }

    /** Solo cuenta los envíos de una repetición en curso o en pausa. */
    void registrarEnvio() {
        if (estado != Estado.DETENIDA) {
            enviados++;
        }
    }
}
