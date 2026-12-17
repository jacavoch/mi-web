package com.mensajerapido;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class AjustesTest {

    @Test
    public void intervaloValidoSeRespeta() {
        assertEquals(15, Ajustes.intervalo("15"));
        assertEquals(20, Ajustes.intervalo(" 20 "));
    }

    @Test
    public void intervaloMuyCortoSubeAlMinimoDeDosSegundos() {
        assertEquals(2, Ajustes.intervalo("1"));
        assertEquals(2, Ajustes.intervalo("0"));
        assertEquals(2, Ajustes.intervalo("-5"));
    }

    @Test
    public void intervaloMuyLargoBajaAUnaHora() {
        assertEquals(3600, Ajustes.intervalo("999999"));
        assertEquals(3600, Ajustes.intervalo("99999999999"));
    }

    @Test
    public void textoInvalidoUsaDiezSegundos() {
        assertEquals(10, Ajustes.intervalo(""));
        assertEquals(10, Ajustes.intervalo(null));
        assertEquals(10, Ajustes.intervalo("abc"));
    }

    @Test
    public void clicNuncaEsMasRapidoQue40ms() {
        assertEquals(40, Ajustes.intervaloClicMs("10"));
        assertEquals(40, Ajustes.intervaloClicMs("0"));
        assertEquals(40, Ajustes.intervaloClicMs("-1"));
    }

    @Test
    public void clicValidoSeRespeta() {
        assertEquals(100, Ajustes.intervaloClicMs("100"));
        assertEquals(250, Ajustes.intervaloClicMs(" 250 "));
    }

    @Test
    public void clicMuyLentoBajaADiezSegundos() {
        assertEquals(10000, Ajustes.intervaloClicMs("999999"));
    }

    @Test
    public void clicInvalidoUsa100ms() {
        assertEquals(100, Ajustes.intervaloClicMs(""));
        assertEquals(100, Ajustes.intervaloClicMs(null));
        assertEquals(100, Ajustes.intervaloClicMs("abc"));
    }

    @Test
    public void tamanoQuedaEntre32Y120() {
        assertEquals(32, Ajustes.tamanoDp(10));
        assertEquals(120, Ajustes.tamanoDp(500));
        assertEquals(56, Ajustes.tamanoDp(56));
    }

    @Test
    public void visibilidadQuedaEntre0Y100() {
        assertEquals(0, Ajustes.visibilidad(-3));
        assertEquals(100, Ajustes.visibilidad(150));
        assertEquals(40, Ajustes.visibilidad(40));
    }
}
