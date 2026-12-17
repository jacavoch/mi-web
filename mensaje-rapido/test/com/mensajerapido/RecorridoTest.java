package com.mensajerapido;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class RecorridoTest {

    // --- Cuándo tocar los pasos 1 (Abrir) y 2 (Escribir) ---

    @Test
    public void conElCampoCerradoTocaElPaso() {
        assertTrue(Recorrido.necesitaTocar(true, false));
    }

    @Test
    public void conElCampoYaAbiertoNoTocaElPaso() {
        // Con el campo abierto, el punto 1 puede quedar debajo del teclado: tocarlo escribiría una letra.
        assertFalse(Recorrido.necesitaTocar(true, true));
    }

    @Test
    public void pasoApagadoNuncaSeToca() {
        assertFalse(Recorrido.necesitaTocar(false, false));
    }

    // --- Qué hay encima en el punto que se va a tocar ---

    private static final List<int[]> CAJAS = Arrays.asList(
            new int[] {0, 0, 1080, 2400},     // la app (TikTok)
            new int[] {0, 1500, 1080, 2400},  // el teclado
            new int[] {900, 1600, 1000, 1700}); // una de nuestras burbujas

    @Test
    public void elTecladoEncimaDeLaAppGana() {
        int[] tipos = {Recorrido.TIPO_APP, Recorrido.TIPO_TECLADO, Recorrido.TIPO_NUESTRA};
        int[] capas = {1, 5, 9};
        assertEquals(Recorrido.TIPO_TECLADO, Recorrido.tipoArriba(tipos, capas, CAJAS, 950, 1650));
    }

    @Test
    public void nuestrasBurbujasNoCuentan() {
        int[] tipos = {Recorrido.TIPO_APP, Recorrido.TIPO_TECLADO, Recorrido.TIPO_NUESTRA};
        int[] capas = {1, 5, 9};
        // Fuera del teclado, en la burbuja: lo de abajo es la app.
        List<int[]> cajas = Arrays.asList(CAJAS.get(0), CAJAS.get(1), new int[] {900, 600, 1000, 700});
        assertEquals(Recorrido.TIPO_APP, Recorrido.tipoArriba(tipos, capas, cajas, 950, 650));
    }

    @Test
    public void ganaLaCapaMasAltaSinImportarElOrdenDeLaLista() {
        int[] tipos = {Recorrido.TIPO_TECLADO, Recorrido.TIPO_APP};
        int[] capas = {2, 7};
        List<int[]> cajas = Arrays.asList(new int[] {0, 0, 100, 100}, new int[] {0, 0, 100, 100});
        assertEquals(Recorrido.TIPO_APP, Recorrido.tipoArriba(tipos, capas, cajas, 50, 50));
    }

    @Test
    public void puntoFueraDeTodoEsOtra() {
        int[] tipos = {Recorrido.TIPO_APP};
        int[] capas = {1};
        assertEquals(Recorrido.TIPO_OTRA,
                Recorrido.tipoArriba(tipos, capas, Arrays.asList(new int[] {0, 0, 10, 10}), 500, 500));
    }

    @Test
    public void indiceDeLaVentanaDeArriba() {
        int[] tipos = {Recorrido.TIPO_APP, Recorrido.TIPO_TECLADO, Recorrido.TIPO_NUESTRA};
        int[] capas = {1, 5, 9};
        assertEquals(1, Recorrido.indiceArriba(tipos, capas, CAJAS, 950, 1650));
        assertEquals(0, Recorrido.indiceArriba(tipos, capas, CAJAS, 500, 300));
    }

    @Test
    public void sinVentanaEnElPuntoElIndiceEsMenosUno() {
        int[] tipos = {Recorrido.TIPO_APP};
        int[] capas = {1};
        assertEquals(-1, Recorrido.indiceArriba(tipos, capas, Arrays.asList(new int[] {0, 0, 10, 10}), 500, 500));
    }

    @Test
    public void unEnvioDeMasDeVeinteSegundosEstaTrabado() {
        assertTrue(Recorrido.trabado(true, 30000, 5000));
    }

    @Test
    public void unEnvioNormalNoEstaTrabado() {
        assertFalse(Recorrido.trabado(true, 10000, 5000));
        assertFalse(Recorrido.trabado(false, 99999, 0));
    }

    @Test
    public void soloSeTocaSiArribaEstaUnaApp() {
        assertTrue(Recorrido.sePuedeTocar(Recorrido.TIPO_APP));
        assertFalse(Recorrido.sePuedeTocar(Recorrido.TIPO_TECLADO));
        assertFalse(Recorrido.sePuedeTocar(Recorrido.TIPO_SISTEMA));
        assertFalse(Recorrido.sePuedeTocar(Recorrido.TIPO_OTRA));
    }
}
