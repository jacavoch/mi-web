package com.mensajerapido;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class ListaTest {

    @Test
    public void guardaYRecuperaMensajesConCaracteresDificiles() {
        List<String> mensajes = Arrays.asList(
                "Hola, ¿cómo estás?",
                "línea 1\nlínea 2",
                "12:30 | a;b,c \"comillas\"",
                "Con emoji 😀👍",
                "3:abc");
        assertEquals(mensajes, Lista.decodificar(Lista.codificar(mensajes)));
    }

    @Test
    public void listaVaciaSeRecuperaVacia() {
        assertEquals(new ArrayList<String>(), Lista.decodificar(Lista.codificar(new ArrayList<String>())));
    }

    @Test
    public void nuloSeLeeComoListaVacia() {
        assertTrue(Lista.decodificar(null).isEmpty());
    }

    @Test
    public void datosDanadosNoRompenLaApp() {
        assertTrue(Lista.decodificar("basura sin formato").isEmpty());
        assertTrue(Lista.decodificar("999:corto").isEmpty());
    }

    @Test
    public void datosDanadosConservanLosMensajesQueSiSeLeen() {
        assertEquals(Arrays.asList("hola"), Lista.decodificar("4:hola" + "50:incompleto"));
    }
}
