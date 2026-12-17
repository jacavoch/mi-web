package com.mensajerapido;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import org.junit.Test;

public class SorteoTest {

    private static List<String> lista(String... textos) {
        return Arrays.asList(textos);
    }

    @Test
    public void listaVaciaDaNull() {
        Sorteo s = new Sorteo(new Random(1));
        assertNull(s.siguiente(Collections.<String>emptyList()));
    }

    @Test
    public void conUnSoloMensajeSaleSiempreEse() {
        Sorteo s = new Sorteo(new Random(2));
        for (int i = 0; i < 3; i++) {
            assertEquals("A", s.siguiente(lista("A")));
        }
    }

    @Test
    public void cadaVueltaSacaTodosUnaVez() {
        Sorteo s = new Sorteo(new Random(3));
        List<String> mensajes = lista("A", "B", "C", "D");
        for (int vuelta = 0; vuelta < 50; vuelta++) {
            Set<String> salieron = new HashSet<String>();
            for (int i = 0; i < 4; i++) {
                salieron.add(s.siguiente(mensajes));
            }
            assertEquals("vuelta " + vuelta, new HashSet<String>(mensajes), salieron);
        }
    }

    @Test
    public void nuncaElMismoDosVecesSeguidas() {
        for (List<String> mensajes : Arrays.asList(lista("A", "B"), lista("A", "B", "C"))) {
            Sorteo s = new Sorteo(new Random(4));
            String anterior = null;
            for (int i = 0; i < 400; i++) {
                String ahora = s.siguiente(mensajes);
                assertNotEquals("envío " + i + " de " + mensajes, anterior, ahora);
                anterior = ahora;
            }
        }
    }

    @Test
    public void alCambiarLaListaNoRepiteElUltimo() {
        // Con muchas semillas: así alguna vez la vuelta nueva empieza justo con el que acaba de salir.
        for (int semilla = 0; semilla < 60; semilla++) {
            Sorteo s = new Sorteo(new Random(semilla));
            String ultimo = s.siguiente(lista("A", "B"));
            assertNotEquals("semilla " + semilla, ultimo, s.siguiente(lista("A", "B", "C")));
        }
    }

    @Test
    public void elOrdenCambiaEntreVueltas() {
        Sorteo s = new Sorteo(new Random(5));
        List<String> mensajes = lista("A", "B", "C", "D");
        Set<String> primeros = new HashSet<String>();
        for (int vuelta = 0; vuelta < 20; vuelta++) {
            primeros.add(s.siguiente(mensajes));
            for (int i = 1; i < 4; i++) {
                s.siguiente(mensajes);
            }
        }
        assertTrue("el primero de cada vuelta fue siempre " + primeros, primeros.size() > 1);
    }

    @Test
    public void siCambiaLaListaUsaLaNueva() {
        Sorteo s = new Sorteo(new Random(6));
        s.siguiente(lista("A", "B", "C"));
        Set<String> salieron = new HashSet<String>();
        salieron.add(s.siguiente(lista("D", "E")));
        salieron.add(s.siguiente(lista("D", "E")));
        assertEquals(new HashSet<String>(lista("D", "E")), salieron);
    }

    @Test
    public void devolverHaceQueSalgaPrimero() {
        Sorteo s = new Sorteo(new Random(7));
        List<String> mensajes = lista("A", "B", "C");
        String x = s.siguiente(mensajes);
        assertTrue("salió " + x, mensajes.contains(x));
        s.devolver(x);
        assertEquals(x, s.siguiente(mensajes));
    }

    @Test(timeout = 2000)
    public void mensajesIgualesNoSeTraban() {
        Sorteo s = new Sorteo(new Random(8));
        for (int i = 0; i < 10; i++) {
            assertEquals("A", s.siguiente(lista("A", "A")));
        }
    }
}
