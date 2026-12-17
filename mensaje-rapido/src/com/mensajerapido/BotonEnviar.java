package com.mensajerapido;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Decide si un elemento de la pantalla parece el botón de enviar de un chat.
 * No usa nada de Android para poder probarlo en el computador.
 */
final class BotonEnviar {

    private BotonEnviar() {}

    /** Etiquetas completas que casi seguro son el botón de enviar. */
    private static final Set<String> EXACTAS_FUERTES = conjunto("enviar", "send", "mandar");

    private static final Set<String> EXACTAS = conjunto(
            "enviar mensaje", "send message", "enviar sms", "send sms", "enviar mms", "send mms",
            "publicar", "post", "postear", "comentar", "enviar comentario", "enviar ahora", "send now");

    /** Etiquetas que empiezan con una de estas palabras: "Enviar a Juan", "Publicar comentario". */
    private static final Set<String> INICIOS = conjunto("enviar", "send", "mandar", "publicar");

    /** Palabras que, dentro de una descripción corta, indican el botón de enviar. */
    private static final Set<String> VERBOS = conjunto("enviar", "send", "mandar", "publicar", "postear");

    /** Palabras que, dentro de un ID, indican el botón de enviar. */
    private static final Set<String> VERBOS_ID = conjunto("send", "enviar");

    /** Si aparece cualquiera de estas palabras no se toca: no es enviar el texto escrito. */
    private static final Set<String> PROHIBIDAS = conjunto(
            // voz y audio
            "voz", "voice", "audio", "grabar", "grabacion", "record", "mic", "microfono", "microphone",
            // fotos, videos y archivos
            "foto", "fotos", "photo", "photos", "imagen", "imagenes", "image", "images", "video", "videos",
            "camara", "camera", "galeria", "gallery", "media", "archivo", "archivos", "file", "files",
            "adjuntar", "adjunto", "attach", "attachment", "documento", "document",
            "gif", "gifs", "sticker", "stickers", "emoji", "emojis",
            // otras cosas que también se "envían"
            "ubicacion", "location", "contacto", "contact", "encuesta", "poll", "evento", "event",
            // dinero
            "dinero", "money", "pago", "pagos", "pagar", "pay", "payment", "payments",
            "transferir", "transferencia", "transfer", "plata", "efectivo", "cash", "regalo", "gift",
            // reenviar, compartir, invitar, solicitudes
            "reenviar", "forward", "compartir", "share", "invitacion", "invitation", "invite", "invitar",
            "solicitud", "request",
            // ayuda, reportes, códigos, correos y envíos programados
            "comentarios", "feedback", "reporte", "report", "informe", "denunciar",
            "codigo", "code", "correo", "email", "mail", "programar", "programado", "schedule", "scheduled");

    /**
     * Qué tan probable es que el elemento sea el botón de enviar.
     * 0 significa que no se debe tocar; más alto es más probable.
     */
    static int puntaje(String texto, String descripcion, String idRecurso) {
        List<String> palabrasTexto = palabras(normalizar(texto));
        List<String> palabrasDescripcion = palabras(normalizar(descripcion));
        List<String> palabrasId = palabrasDeId(idRecurso);
        if (tieneProhibida(palabrasTexto) || tieneProhibida(palabrasDescripcion) || tieneProhibida(palabrasId)) {
            return 0;
        }
        // El texto visible puede ser un mensaje del chat: solo cuenta si es corto y exacto.
        int mejor = puntajeEtiqueta(palabrasTexto, 3, false);
        mejor = Math.max(mejor, puntajeEtiqueta(palabrasDescripcion, 6, true));
        mejor = Math.max(mejor, puntajeId(palabrasId));
        return mejor;
    }

    /**
     * Ordena candidatos: primero los que están en la misma fila del campo,
     * después la mejor etiqueta y al final el más cercano.
     * Las cajas son {izquierda, arriba, derecha, abajo} en píxeles de pantalla.
     */
    static long prioridad(int puntaje, int[] campo, int[] boton) {
        if (puntaje <= 0) {
            return Long.MIN_VALUE;
        }
        long dx = (boton[0] + boton[2]) / 2 - (campo[0] + campo[2]) / 2;
        long dy = (boton[1] + boton[3]) / 2 - (campo[1] + campo[3]) / 2;
        long distancia = Math.min((long) Math.sqrt((double) (dx * dx + dy * dy)), 99_999L);
        return (mismaFila(campo, boton) ? 1_000_000_000L : 0L) + puntaje * 100_000L - distancia;
    }

    /**
     * Una coincidencia solo por el texto visible puede ser un mensaje del chat ("Send it").
     * Se acepta si es un botón o si está en la fila del campo. Descripción e ID siempre valen.
     */
    static boolean confiable(String texto, String descripcion, String idRecurso, String clase,
                             int[] campo, int[] boton) {
        if (puntaje(null, descripcion, idRecurso) > 0) {
            return true;
        }
        boolean esBoton = clase != null && clase.endsWith("Button");
        return esBoton || mismaFila(campo, boton);
    }

    /** El centro del botón cae a la altura del campo (con un margen corto para campos bajitos). */
    static boolean mismaFila(int[] campo, int[] boton) {
        int altoCampo = Math.max(0, campo[3] - campo[1]);
        int tolerancia = Math.min(altoCampo / 2, 100);
        int centroY = (boton[1] + boton[3]) / 2;
        return centroY >= campo[1] - tolerancia && centroY <= campo[3] + tolerancia;
    }

    /** Un contenedor tocable sirve solo si no es mucho más grande que el botón (no la lista entera). */
    static boolean ancestroAceptable(long areaNodo, long areaAncestro) {
        return areaNodo > 0 && areaAncestro <= areaNodo * 9;
    }

    private static int puntajeEtiqueta(List<String> p, int maxPalabras, boolean permiteParcial) {
        if (p.isEmpty() || p.size() > maxPalabras) {
            return 0;
        }
        String frase = unir(p);
        if (EXACTAS_FUERTES.contains(frase)) {
            return 100;
        }
        if (EXACTAS.contains(frase)) {
            return 90;
        }
        if (INICIOS.contains(p.get(0))) {
            return 70;
        }
        if (permiteParcial && p.size() <= 4) {
            for (String w : p) {
                if (VERBOS.contains(w)) {
                    return 50;
                }
            }
        }
        return 0;
    }

    private static int puntajeId(List<String> p) {
        if (p.size() == 1 && VERBOS_ID.contains(p.get(0))) {
            return 80;
        }
        for (String w : p) {
            if (VERBOS_ID.contains(w)) {
                return 60;
            }
        }
        return 0;
    }

    private static boolean tieneProhibida(List<String> p) {
        for (String w : p) {
            if (PROHIBIDAS.contains(w)) {
                return true;
            }
        }
        return false;
    }

    /** Minúsculas, sin tildes y solo letras o números separados por un espacio. */
    static String normalizar(String s) {
        if (s == null) {
            return "";
        }
        String sinTildes = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return sinTildes.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    /** "com.app:id/row_sendButton" -> [row, send, button] */
    private static List<String> palabrasDeId(String id) {
        if (id == null) {
            return new ArrayList<String>();
        }
        String nombre = id.substring(id.lastIndexOf('/') + 1);
        String separado = nombre.replaceAll("([\\p{Ll}\\p{N}])(\\p{Lu})", "$1 $2");
        return palabras(normalizar(separado));
    }

    private static List<String> palabras(String normalizado) {
        List<String> res = new ArrayList<String>();
        for (String w : normalizado.split(" ")) {
            if (!w.isEmpty()) {
                res.add(w);
            }
        }
        return res;
    }

    private static String unir(List<String> p) {
        StringBuilder sb = new StringBuilder();
        for (String w : p) {
            if (sb.length() > 0) {
                sb.append(' ');
            }
            sb.append(w);
        }
        return sb.toString();
    }

    private static Set<String> conjunto(String... palabras) {
        return new HashSet<String>(Arrays.asList(palabras));
    }
}
