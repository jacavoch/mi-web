package com.mensajerapido;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class PuntosTest {

    @Test
    public void guardaYRecuperaLosBotonesDeClic() {
        List<int[]> puntos = Arrays.asList(new int[] {10, 20}, new int[] {300, 400});
        List<int[]> leidos = Puntos.decodificar(Puntos.codificar(puntos));
        assertEquals(2, leidos.size());
        assertArrayEquals(new int[] {10, 20}, leidos.get(0));
        assertArrayEquals(new int[] {300, 400}, leidos.get(1));
    }

    @Test
    public void datosDanadosSeSaltanSinRomperNada() {
        List<int[]> leidos = Puntos.decodificar(Arrays.asList("10,20", "abc", "5", "1,2,3", " 8 , 9 "));
        assertEquals(2, leidos.size());
        assertArrayEquals(new int[] {10, 20}, leidos.get(0));
        assertArrayEquals(new int[] {8, 9}, leidos.get(1));
    }

    @Test
    public void sinBotonesNoHayPuntos() {
        assertTrue(Puntos.decodificar(new ArrayList<String>()).isEmpty());
    }
}
