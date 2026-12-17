package com.mensajerapido;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class BotonEnviarTest {

    private static int[] caja(int izq, int arr, int der, int aba) {
        return new int[] {izq, arr, der, aba};
    }

    // --- Reconocer botones de enviar reales ---

    @Test
    public void descripcionEnviarEsCandidato() {
        // WhatsApp, Telegram, Messenger: botón de ícono con descripción "Enviar".
        assertTrue(BotonEnviar.puntaje(null, "Enviar", null) > 0);
    }

    @Test
    public void descripcionSendEnInglesEsCandidato() {
        assertTrue(BotonEnviar.puntaje(null, "Send", null) > 0);
    }

    @Test
    public void textoEnMayusculasEsCandidato() {
        assertTrue(BotonEnviar.puntaje("ENVIAR", null, null) > 0);
    }

    @Test
    public void idDeWhatsappEsCandidato() {
        assertTrue(BotonEnviar.puntaje(null, null, "com.whatsapp:id/send") > 0);
    }

    @Test
    public void idCompuestoConSendEsCandidato() {
        assertTrue(BotonEnviar.puntaje(null, null,
                "com.instagram.android:id/row_thread_composer_send_button_container") > 0);
    }

    @Test
    public void idEnCamelCaseConSendEsCandidato() {
        assertTrue(BotonEnviar.puntaje(null, null, "com.app:id/sendButton") > 0);
    }

    @Test
    public void descripcionEnviarSmsEsCandidato() {
        // Google Mensajes usa "Enviar SMS" / "Enviar mensaje".
        assertTrue(BotonEnviar.puntaje(null, "Enviar SMS", null) > 0);
    }

    @Test
    public void publicarEsCandidato() {
        // Comentarios de Instagram.
        assertTrue(BotonEnviar.puntaje("Publicar", null, null) > 0);
    }

    // --- Nunca tocar botones peligrosos o equivocados ---

    @Test
    public void noTocaEnviarDinero() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar dinero", null));
    }

    @Test
    public void noTocaReenviarAunqueContengaEnviar() {
        assertEquals(0, BotonEnviar.puntaje(null, "Reenviar", null));
    }

    @Test
    public void noTocaMensajeDeVoz() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar mensaje de voz", null));
    }

    @Test
    public void noTocaUnIdDeVozAunqueDigaSend() {
        assertEquals(0, BotonEnviar.puntaje(null, null, "com.app:id/send_voice"));
    }

    @Test
    public void exclusionEnUnAtributoVetaLosDemas() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar", "com.app:id/money_send_button"));
    }

    @Test
    public void noTocaEnviarFoto() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar foto", null));
    }

    @Test
    public void noTocaUbicacionConTilde() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar ubicación", null));
    }

    @Test
    public void noTocaSolicitudDeAmistad() {
        assertEquals(0, BotonEnviar.puntaje("Enviar solicitud", null, null));
    }

    @Test
    public void noTocaEnviarComentariosDeAyuda() {
        assertEquals(0, BotonEnviar.puntaje(null, "Enviar comentarios", null));
    }

    @Test
    public void palabrasQueSoloContienenSendNoCuentan() {
        assertEquals(0, BotonEnviar.puntaje("Sender", null, null));
        assertEquals(0, BotonEnviar.puntaje(null, null, "com.app:id/sender_name"));
        assertEquals(0, BotonEnviar.puntaje("Poster", null, null));
    }

    @Test
    public void textoLargoDeUnMensajeDelChatNoEsCandidato() {
        // Un mensaje recibido que menciona "send" no es un botón.
        assertEquals(0, BotonEnviar.puntaje("Please send me the file tomorrow", null, null));
        assertEquals(0, BotonEnviar.puntaje("Ya te voy a enviar la foto del carro", null, null));
    }

    @Test
    public void mensajeCortoDelChatQueMencionaEnviarNoEsCandidato() {
        // Texto visible de un mensaje recibido (3 palabras).
        assertEquals(0, BotonEnviar.puntaje("Lo puedes enviar", null, null));
        // Descripción de un mensaje recibido (5 palabras).
        assertEquals(0, BotonEnviar.puntaje(null, "Juan: me lo puedes enviar", null));
    }

    @Test
    public void vacioYNuloNoSonCandidatos() {
        assertEquals(0, BotonEnviar.puntaje(null, null, null));
        assertEquals(0, BotonEnviar.puntaje("", "  ", ""));
    }

    // --- Orden entre candidatos ---

    @Test
    public void etiquetaExactaGanaAEtiquetaParcial() {
        assertTrue(BotonEnviar.puntaje(null, "Enviar", null)
                > BotonEnviar.puntaje(null, "Botón para enviar", null));
        assertTrue(BotonEnviar.puntaje(null, "Botón para enviar", null) > 0);
    }

    @Test
    public void botonEnLaFilaDelCampoGanaAUnoMasArribaConMejorEtiqueta() {
        int[] campo = caja(0, 1800, 900, 1900);
        int[] burbujaDeMensajeArriba = caja(100, 1000, 300, 1080);
        int[] botonAlLado = caja(920, 1800, 1040, 1900);
        assertTrue(BotonEnviar.prioridad(50, campo, botonAlLado)
                > BotonEnviar.prioridad(100, campo, burbujaDeMensajeArriba));
    }

    @Test
    public void conIgualEtiquetaYFilaGanaElMasCercano() {
        int[] campo = caja(0, 1800, 700, 1900);
        int[] cerca = caja(720, 1800, 820, 1900);
        int[] lejos = caja(950, 1800, 1050, 1900);
        assertTrue(BotonEnviar.prioridad(100, campo, cerca) > BotonEnviar.prioridad(100, campo, lejos));
    }

    @Test
    public void fueraDeLaFilaGanaLaMejorEtiqueta() {
        // Gmail: el botón Enviar está arriba en la barra, lejos del cuerpo del correo.
        int[] campo = caja(0, 600, 1080, 1400);
        int[] enviarArriba = caja(900, 80, 1000, 180);
        int[] parcialCerca = caja(0, 1500, 300, 1600);
        assertTrue(BotonEnviar.prioridad(100, campo, enviarArriba)
                > BotonEnviar.prioridad(50, campo, parcialCerca));
    }

    @Test
    public void sinPuntajeNoHayPrioridad() {
        int[] campo = caja(0, 1800, 900, 1900);
        assertEquals(Long.MIN_VALUE, BotonEnviar.prioridad(0, campo, caja(920, 1800, 1040, 1900)));
    }

    // --- Coincidencias solo por texto visible: pueden ser mensajes del chat ---

    @Test
    public void textoSueltoLejosDelCampoNoEsConfiable() {
        // Un mensaje recibido que dice "Send it", más arriba en la conversación.
        int[] campo = caja(0, 1800, 900, 1900);
        int[] mensajeArriba = caja(100, 1000, 300, 1080);
        assertFalse(BotonEnviar.confiable("Send it", null, null, "android.widget.TextView", campo, mensajeArriba));
    }

    @Test
    public void textoEnLaFilaDelCampoEsConfiable() {
        // Instagram: el botón "Enviar" es un texto al lado del campo.
        int[] campo = caja(0, 1800, 900, 1900);
        int[] alLado = caja(920, 1800, 1040, 1900);
        assertTrue(BotonEnviar.confiable("Enviar", null, null, "android.widget.TextView", campo, alLado));
    }

    @Test
    public void textoEnUnBotonLejosDelCampoEsConfiable() {
        int[] campo = caja(0, 600, 1080, 1400);
        int[] barraDeArriba = caja(900, 80, 1040, 180);
        assertTrue(BotonEnviar.confiable("Publicar", null, null, "android.widget.Button", campo, barraDeArriba));
    }

    @Test
    public void descripcionLejosDelCampoEsConfiable() {
        // Gmail: ícono con descripción "Enviar" en la barra de arriba.
        int[] campo = caja(0, 600, 1080, 1400);
        int[] barraDeArriba = caja(900, 80, 1000, 180);
        assertTrue(BotonEnviar.confiable(null, "Enviar", null, "android.widget.ImageView", campo, barraDeArriba));
    }

    @Test
    public void idLejosDelCampoEsConfiable() {
        int[] campo = caja(0, 600, 1080, 1400);
        int[] barraDeArriba = caja(900, 80, 1000, 180);
        assertTrue(BotonEnviar.confiable(null, null, "com.app:id/send", "android.view.View", campo, barraDeArriba));
    }

    // --- Contenedores que se pueden tocar ---

    @Test
    public void ancestroDeTamanoParecidoSePuedeTocar() {
        assertTrue(BotonEnviar.ancestroAceptable(100 * 100, 140 * 140));
    }

    @Test
    public void ancestroGiganteNoSePuedeTocar() {
        // Por ejemplo, toda la lista de mensajes.
        assertFalse(BotonEnviar.ancestroAceptable(100 * 100, 1080 * 1500));
    }

    @Test
    public void nodoSinAreaNoTieneAncestroAceptable() {
        // Un elemento de tamaño cero no es algo que se pueda tocar, aunque su contenedor tampoco mida nada.
        assertFalse(BotonEnviar.ancestroAceptable(0, 0));
    }
}
