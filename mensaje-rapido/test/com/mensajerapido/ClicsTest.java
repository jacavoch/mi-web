package com.mensajerapido;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class ClicsTest {

    // --- Puntos que no se deben tocar (nuestro panel, nuestras burbujas, el teclado) ---

    @Test
    public void puntoDentroDeUnaZonaProhibidaNoSeToca() {
        List<int[]> puntos = Arrays.asList(new int[] {100, 100}, new int[] {500, 500});
        List<int[]> prohibidas = Arrays.asList(new int[] {0, 0, 200, 200});
        List<int[]> libres = Clics.puntosLibres(puntos, prohibidas);
        assertEquals(1, libres.size());
        assertArrayEquals(new int[] {500, 500}, libres.get(0));
    }

    @Test
    public void sinZonasProhibidasSeTocanTodos() {
        List<int[]> puntos = Arrays.asList(new int[] {100, 100}, new int[] {500, 500});
        assertEquals(2, Clics.puntosLibres(puntos, new ArrayList<int[]>()).size());
    }

    @Test
    public void nuncaSeTocanMasDeDiezPuntos() {
        // Android no deja más de 10 dedos en un mismo gesto.
        List<int[]> puntos = new ArrayList<int[]>();
        for (int i = 0; i < 15; i++) {
            puntos.add(new int[] {i * 10, 50});
        }
        assertEquals(10, Clics.puntosLibres(puntos, new ArrayList<int[]>()).size());
    }

    // --- Duración de cada toque ---

    @Test
    public void cadaToqueDuraUnCuartoDelIntervalo() {
        // Toque corto y pausa larga: las apps solo cuentan toques separados si hay aire entre uno y otro.
        assertEquals(10, Clics.duracionToque(40));
        assertEquals(15, Clics.duracionToque(60));
    }

    @Test
    public void cadaToqueDuraComoMucho20ms() {
        assertEquals(20, Clics.duracionToque(500));
    }

    @Test
    public void cadaToqueDuraAlMenos5ms() {
        assertEquals(5, Clics.duracionToque(12));
    }

    // --- Vigilancia: que los clics nunca se queden quietos sin decir por qué ---

    @Test
    public void motorSinCorrerHaceMasDeDosSegundosSeRelanza() {
        assertTrue(Clics.motorParado(true, 5000, 2000, 100));
    }

    @Test
    public void motorQueCorrioHacePocoSigueIgual() {
        assertFalse(Clics.motorParado(true, 3000, 2000, 100));
    }

    @Test
    public void clicsApagadosNoSeRelanzan() {
        assertFalse(Clics.motorParado(false, 9000, 0, 100));
    }

    @Test
    public void conClicsLentosElMotorEsperaSuTurnoSinQueLoRelancen() {
        // Clic cada 5 s: que el motor lleve 6 s sin correr es normal (le faltan 5 s + 2 s de margen).
        assertFalse(Clics.motorParado(true, 7000, 1000, 5000));
    }

    @Test
    public void conClicsLentosTambienSeRelanzaSiSePasaDelMargen() {
        assertTrue(Clics.motorParado(true, 8100, 1000, 5000));
    }

    @Test
    public void avisaSiLlevanTresSegundosSinTocarYNadaLosFrena() {
        assertTrue(Clics.avisarEspera(true, false, false, 10000, 0, 6000, 0, 100));
    }

    @Test
    public void noAvisaSiTocaronHacePoco() {
        assertFalse(Clics.avisarEspera(true, false, false, 10000, 0, 8000, 0, 100));
    }

    @Test
    public void noAvisaMientrasEsperanConRazon() {
        assertFalse(Clics.avisarEspera(true, true, false, 10000, 0, 0, 0, 100));      // enviando mensaje
        assertFalse(Clics.avisarEspera(true, false, true, 10000, 0, 0, 0, 100));      // panel abierto
        assertFalse(Clics.avisarEspera(true, false, false, 10000, 11000, 0, 0, 100)); // tocando una burbuja
        assertFalse(Clics.avisarEspera(false, false, false, 10000, 0, 0, 0, 100));    // apagados
    }

    @Test
    public void noRepiteElAvisoAntesDeOchoSegundos() {
        assertFalse(Clics.avisarEspera(true, false, false, 10000, 0, 0, 5000, 100));
    }

    @Test
    public void conClicsLentosNoAvisaEntreUnToqueYElSiguiente() {
        // Clic cada 5 s: 7 s sin tocar todavía es normal (5 s del turno + 3 s de margen).
        assertFalse(Clics.avisarEspera(true, false, false, 9000, 0, 2000, 0, 5000));
    }

    @Test
    public void conClicsLentosAvisaSiSePasaDelMargen() {
        assertTrue(Clics.avisarEspera(true, false, false, 10100, 0, 2000, 0, 5000));
    }

    // --- Lotes: varios toques en un solo gesto, para que Android no los cancele entre sí ---

    @Test
    public void unBotonA40msHaceCincoToquesPorLote() {
        // Un lote dura como mucho 200 ms, así no estorba al recorrido de los mensajes.
        assertEquals(5, Clics.toquesPorLote(1, 40));
    }

    @Test
    public void variosBotonesNoPasanDeDiezDedosPorLote() {
        assertEquals(5, Clics.toquesPorLote(2, 40));
        assertEquals(3, Clics.toquesPorLote(3, 40));
        assertEquals(1, Clics.toquesPorLote(10, 40));
    }

    @Test
    public void clicsLentosVanDeAUnoODos() {
        assertEquals(2, Clics.toquesPorLote(1, 100));
        assertEquals(1, Clics.toquesPorLote(1, 1000));
    }

    @Test
    public void sinBotonesNoHayLote() {
        assertEquals(0, Clics.toquesPorLote(0, 40));
    }

    @Test
    public void elLoteRepiteElPuntoCadaIntervalo() {
        List<long[]> lote = Clics.lote(Arrays.asList(new int[] {100, 200}), 40);
        assertEquals(5, lote.size());
        for (int i = 0; i < 5; i++) {
            assertArrayEquals(new long[] {100, 200, i * 40L, 10}, lote.get(i));
        }
    }

    @Test
    public void conVariosBotonesTodosTocanALaVezEnCadaVuelta() {
        List<long[]> lote = Clics.lote(Arrays.asList(new int[] {100, 200}, new int[] {300, 400}), 40);
        assertEquals(10, lote.size());
        assertArrayEquals(new long[] {100, 200, 0, 10}, lote.get(0));
        assertArrayEquals(new long[] {300, 400, 0, 10}, lote.get(1));
        assertArrayEquals(new long[] {100, 200, 40, 10}, lote.get(2));
    }

    // --- Cuándo pueden tocar ---

    @Test
    public void tocanCuandoEstanEnPlayYNadaLosFrena() {
        assertTrue(Clics.puedeTocar(true, false, false, 1000, 0));
    }

    @Test
    public void esperanMientrasSeEnviaUnMensaje() {
        assertFalse(Clics.puedeTocar(true, true, false, 1000, 0));
    }

    @Test
    public void esperanMientrasElPanelEstaAbierto() {
        assertFalse(Clics.puedeTocar(true, false, true, 1000, 0));
    }

    @Test
    public void esperanSiTocasteUnaBurbujaHacePoco() {
        assertFalse(Clics.puedeTocar(true, false, false, 1000, 1500));
        assertTrue(Clics.puedeTocar(true, false, false, 1500, 1500));
    }

    @Test
    public void enPausaODetenidosNoTocan() {
        assertFalse(Clics.puedeTocar(false, false, false, 1000, 0));
    }
}
