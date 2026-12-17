package com.mensajerapido;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class GeometriaTest {

    // Pantalla de 1080 x 2400, margen de 24.

    @Test
    public void menuVaDebajoDeLaBurbujaSiCabe() {
        // Burbuja en y=500 de 150 de alto: el menú empieza en 500 + 150 + 24.
        assertEquals(674, Geometria.yMenu(500, 150, 600, 2400, 24));
    }

    @Test
    public void menuVaArribaSiNoCabeDebajo() {
        // Burbuja abajo en y=2000: arriba queda en 2000 - 24 - 600.
        assertEquals(1376, Geometria.yMenu(2000, 150, 600, 2400, 24));
    }

    @Test
    public void menuMasAltoQueElEspacioSeQuedaDentroDeLaPantalla() {
        // Ni arriba ni abajo cabe: se pega al margen superior.
        assertEquals(24, Geometria.yMenu(300, 150, 2500, 2400, 24));
    }

    @Test
    public void menuSeCentraBajoLaBurbuja() {
        // Burbuja de 150 en x=400: centro 475, menú de 600 -> 175.
        assertEquals(175, Geometria.xMenu(400, 150, 600, 1080, 24));
    }

    @Test
    public void menuNoSeSalePorLaDerecha() {
        // Burbuja pegada a la derecha: el menú termina en 1080 - 24.
        assertEquals(456, Geometria.xMenu(930, 150, 600, 1080, 24));
    }

    @Test
    public void menuNoSeSalePorLaIzquierda() {
        assertEquals(24, Geometria.xMenu(0, 150, 600, 1080, 24));
    }

    @Test
    public void contieneIncluyeElBordeDeArribaALaIzquierdaPeroNoElDeAbajoALaDerecha() {
        int[] caja = {10, 10, 20, 20};
        assertEquals(true, Geometria.contiene(caja, 10, 10));
        assertEquals(true, Geometria.contiene(caja, 15, 15));
        assertEquals(false, Geometria.contiene(caja, 20, 15));
        assertEquals(false, Geometria.contiene(caja, 15, 20));
        assertEquals(false, Geometria.contiene(caja, 9, 15));
    }

    @Test
    public void eligeLaCajaMasPequenaQueTieneElPunto() {
        // Pantalla completa, contenedor del botón y el ícono de enviar.
        java.util.List<int[]> cajas = java.util.Arrays.asList(
                new int[] {0, 0, 1080, 2400},
                new int[] {900, 1800, 1060, 1900},
                new int[] {950, 1820, 1000, 1880});
        assertEquals(2, Geometria.indiceMasPequenoQueContiene(cajas, 970, 1850));
    }

    @Test
    public void sinCajaQueTengaElPuntoDevuelveMenosUno() {
        java.util.List<int[]> cajas = java.util.Arrays.asList(new int[] {0, 0, 100, 100});
        assertEquals(-1, Geometria.indiceMasPequenoQueContiene(cajas, 500, 500));
    }

    @Test
    public void limitarRespetaLosBordes() {
        assertEquals(10, Geometria.limitar(5, 10, 20));
        assertEquals(20, Geometria.limitar(25, 10, 20));
        assertEquals(15, Geometria.limitar(15, 10, 20));
        // Si el máximo queda por debajo del mínimo, gana el mínimo.
        assertEquals(10, Geometria.limitar(15, 10, 5));
    }
}
