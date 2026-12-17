package com.mensajerapido;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class EnvioTest {

    @Test
    public void mensajeQueSigueEnElCampoNoSalio() {
        assertTrue(Envio.quedoSinEnviar("Gente tap tap", "Gente tap tap"));
    }

    @Test
    public void saltoDeLineaAlFinalTampocoCuentaComoEnviado() {
        // Pasa cuando "Enter" hace un salto de línea en vez de enviar.
        assertTrue(Envio.quedoSinEnviar("Gente tap tap\n", "Gente tap tap"));
    }

    @Test
    public void campoVacioSignificaQueSalio() {
        assertFalse(Envio.quedoSinEnviar("", "Gente tap tap"));
        assertFalse(Envio.quedoSinEnviar(null, "Gente tap tap"));
    }

    @Test
    public void textoDeAyudaDelCampoNoEsElMensaje() {
        assertFalse(Envio.quedoSinEnviar("Agrega un comentario...", "Gente tap tap"));
    }
}
