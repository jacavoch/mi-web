package com.mensajerapido;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class RepeticionTest {

    @Test
    public void empiezaDetenidaYSinEnvios() {
        Repeticion r = new Repeticion();
        assertEquals(Repeticion.Estado.DETENIDA, r.estado());
        assertEquals(0, r.enviados());
        assertFalse(r.activa());
    }

    @Test
    public void playEmpiezaARepetir() {
        Repeticion r = new Repeticion();
        assertTrue(r.reproducir());
        assertTrue(r.activa());
    }

    @Test
    public void playMientrasRepiteNoProgramaUnSegundoEnvio() {
        // Si devolviera true, habría dos ciclos de envío a la vez.
        Repeticion r = new Repeticion();
        r.reproducir();
        assertFalse(r.reproducir());
    }

    @Test
    public void pausaConservaLaCuenta() {
        Repeticion r = new Repeticion();
        r.reproducir();
        r.registrarEnvio();
        r.registrarEnvio();
        r.registrarEnvio();
        r.pausar();
        assertEquals(Repeticion.Estado.PAUSADA, r.estado());
        assertEquals(3, r.enviados());
        assertFalse(r.activa());
    }

    @Test
    public void playDespuesDePausaSigueContando() {
        Repeticion r = new Repeticion();
        r.reproducir();
        r.registrarEnvio();
        r.pausar();
        assertTrue(r.reproducir());
        r.registrarEnvio();
        assertEquals(2, r.enviados());
    }

    @Test
    public void stopReiniciaLaCuenta() {
        Repeticion r = new Repeticion();
        r.reproducir();
        r.registrarEnvio();
        r.registrarEnvio();
        r.detener();
        assertEquals(Repeticion.Estado.DETENIDA, r.estado());
        assertEquals(0, r.enviados());
    }

    @Test
    public void pausarEstandoDetenidaNoLaPoneEnPausa() {
        Repeticion r = new Repeticion();
        r.pausar();
        assertEquals(Repeticion.Estado.DETENIDA, r.estado());
    }

    @Test
    public void sinCampoPausaLaRepeticion() {
        Repeticion r = new Repeticion();
        r.reproducir();
        r.sinCampo();
        assertEquals(Repeticion.Estado.PAUSADA, r.estado());
    }

    @Test
    public void sinCampoNoActivaUnaRepeticionDetenida() {
        Repeticion r = new Repeticion();
        r.sinCampo();
        assertEquals(Repeticion.Estado.DETENIDA, r.estado());
    }

    @Test
    public void envioSueltoConLaRepeticionDetenidaNoSeCuenta() {
        Repeticion r = new Repeticion();
        r.registrarEnvio();
        assertEquals(0, r.enviados());
    }
}
