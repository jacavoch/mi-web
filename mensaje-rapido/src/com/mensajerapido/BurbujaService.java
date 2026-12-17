package com.mensajerapido;

import android.accessibilityservice.AccessibilityService;
import android.app.ActivityManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Servicio de accesibilidad de Mensaje Rápido.
 * - Burbujas 1 Abrir, 2 Escribir y 3 Enviar: el recorrido para mandar el mensaje.
 * - Botones de clic: tocan su punto cada N milisegundos.
 * - Botón ☰ con el panel (mantener presionado): ▶ ⏸ ⏹ de mensajes y de clics, y lo demás.
 */
public class BurbujaService extends AccessibilityService {

    private static final int MAX_NODOS = 4000;
    private static final long VIGILAR_CADA_MS = 1000;
    private static final long ANTES_DEL_RECORRIDO_MS = 150;
    private static final long ESPERA_TRAS_ABRIR_MS = 700;
    private static final long REINTENTO_CAMPO_MS = 250;
    private static final int INTENTOS_CAMPO = 8;
    private static final long ESPERA_TRAS_TOCAR_CAMPO_MS = 400;
    private static final long ESPERA_TRAS_ESCRIBIR_MS = 350;
    private static final long ESPERA_TRAS_ENVIAR_MS = 700;
    private static final long DURACION_AVISO_MS = 2500;
    private static final long DURACION_TOQUE_MS = 60;
    private static final long SUSPENSION_POR_TOQUE_MS = 1500;
    private static final long ZONAS_CADA_MS = 500;
    private static final int TAMANO_ASA_DP = 44;
    /** AccessibilityServiceInfo.CAPABILITY_CAN_PERFORM_GESTURES (Android 7). */
    private static final int CAPACIDAD_GESTOS = 0x20;

    private static final int FLAGS_VENTANA = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
            | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Marcador[] marcadores = {new Marcador(1), new Marcador(2), new Marcador(3)};
    private final List<MarcadorClic> marcadoresClic = new ArrayList<MarcadorClic>();
    private final Repeticion repeticion = new Repeticion();
    private final Repeticion clics = new Repeticion();
    private WindowManager ventanas;
    private SharedPreferences prefs;
    private VistaAsa asa;
    private WindowManager.LayoutParams paramsAsa;
    private View panel;
    private boolean panelAbierto;
    private TextView textoEstadoMensajes;
    private TextView textoEstadoClics;
    private TextView textoMensaje;
    private TextView textoOcultar;
    private TextView textoAzar;
    private TextView aviso;
    private WindowManager.LayoutParams paramsAviso;
    private boolean enCiclo;
    private String paqueteObjetivo;
    private AccessibilityNodeInfo ultimoCampo;
    private long clicsSuspendidosHasta;
    private long ultimoTickMotor;
    private long ultimoToqueEn;
    private long ultimoAvisoEsperaEn = -100000;
    private long cicloEmpezoEn;
    private final Sorteo sorteo = new Sorteo(new Random());
    private int cicloActual;
    private long finDelLoteEn;
    private String motivoSinToques = "";
    private int toquesAlEmpezar;
    private int[] ventanasTipos = new int[0];
    private int[] ventanasCapas = new int[0];
    private List<int[]> ventanasCajas = new ArrayList<int[]>();
    private long ventanasLeidasEn = -ZONAS_CADA_MS;
    private int estadoGestos; // 0 sin preparar, 1 listos, -1 no disponibles
    private Constructor<?> constructorTrazo;
    private Constructor<?> constructorGesto;
    private Method metodoAgregarTrazo;
    private Method metodoConstruirGesto;
    private Method metodoDespacharGesto;

    /** Una burbuja numerada del recorrido y su ventana. */
    private static final class Marcador {
        final int numero;
        VistaBurbuja vista;
        WindowManager.LayoutParams params;

        Marcador(int numero) {
            this.numero = numero;
        }
    }

    /** Un botón de clic y su ventana. */
    private static final class MarcadorClic {
        final int indice;
        VistaClic vista;
        WindowManager.LayoutParams params;

        MarcadorClic(int indice) {
            this.indice = indice;
        }
    }

    /** Lo que se lleva de un paso al siguiente en una vuelta del recorrido. */
    private static final class Ciclo {
        final String mensaje;
        final boolean repitiendo;
        final int id;
        final boolean delSorteo;
        AccessibilityNodeInfo campo;

        Ciclo(String mensaje, boolean repitiendo, int id, boolean delSorteo) {
            this.mensaje = mensaje;
            this.repitiendo = repitiendo;
            this.id = id;
            this.delSorteo = delSorteo;
        }
    }

    private final SharedPreferences.OnSharedPreferenceChangeListener oyente =
            new SharedPreferences.OnSharedPreferenceChangeListener() {
                @Override
                public void onSharedPreferenceChanged(SharedPreferences p, String clave) {
                    if (Preferencias.CLAVE_TAMANO.equals(clave) || Preferencias.CLAVE_VISIBILIDAD.equals(clave)) {
                        aplicarApariencia();
                    } else if (Preferencias.CLAVE_VISIBLE.equals(clave)
                            || Preferencias.CLAVE_PASO_ABRIR.equals(clave)
                            || Preferencias.CLAVE_PASO_ESCRIBIR.equals(clave)
                            || Preferencias.CLAVE_CLICS.equals(clave)) {
                        actualizarMarcadores();
                    }
                }
            };

    /** Revisa cada segundo si la app sigue abierta; si la quitaste de recientes, se cierra todo. */
    private final Runnable vigilante = new Runnable() {
        @Override
        public void run() {
            try {
                actualizarMarcadores();
                revisarMotores();
            } catch (RuntimeException e) {
                // Que un error raro nunca apague la vigilancia.
            }
            handler.postDelayed(this, VIGILAR_CADA_MS);
        }
    };

    private final Runnable cicloRepeticion = new Runnable() {
        @Override
        public void run() {
            if (!repeticion.activa()) {
                return;
            }
            if (enCiclo) {
                handler.postDelayed(this, 500);
            } else {
                iniciarCiclo(true);
            }
        }
    };

    /**
     * Toca todos los botones de clic a la vez, cada N milisegundos, cuando nada lo impide.
     * Los toques van en lotes de hasta 200 ms dentro de un solo gesto: si cada toque fuera un gesto
     * aparte, el siguiente podría cancelar al anterior antes de que la app lo cuente.
     */
    private final Runnable motorClics = new Runnable() {
        @Override
        public void run() {
            if (!clics.activa()) {
                return;
            }
            int intervalo = Preferencias.intervaloClicMs(BurbujaService.this);
            long espera = intervalo;
            try {
                espera = tocarLote(intervalo);
            } catch (RuntimeException e) {
                motivoSinToques = "hubo un error al tocar";
            }
            handler.removeCallbacks(this);
            handler.postDelayed(this, Math.max(Ajustes.CLIC_MIN_MS, espera));
        }
    };

    /** Una vuelta del motor de clics. Devuelve cuánto esperar hasta la siguiente. */
    private long tocarLote(int intervalo) {
        long espera = intervalo;
        long ahora = SystemClock.uptimeMillis();
        ultimoTickMotor = ahora;
        if (enCiclo) {
            motivoSinToques = "se está enviando un mensaje";
        } else if (panelAbierto) {
            motivoSinToques = "el panel está abierto";
        } else if (ahora < clicsSuspendidosHasta) {
            motivoSinToques = "estás tocando el ☰ o una burbuja";
        }
        if (Clics.puedeTocar(true, enCiclo, panelAbierto, ahora, clicsSuspendidosHasta)) {
            List<int[]> libres = puntosTocables();
            if (!libres.isEmpty()) {
                List<long[]> trazos = Clics.lote(libres, intervalo);
                if (despacharTrazos(trazos)) {
                    for (int i = 0; i < trazos.size(); i++) {
                        clics.registrarEnvio();
                    }
                    espera = (long) Clics.toquesPorLote(libres.size(), intervalo) * intervalo;
                    finDelLoteEn = ahora + espera;
                    ultimoToqueEn = ahora;
                    for (MarcadorClic c : marcadoresClic) {
                        c.vista.pulso();
                    }
                } else {
                    motivoSinToques = "Android no aceptó el toque; apaga y prende el permiso";
                }
            }
        } else {
            // Esperan con razón (envío, panel abierto, burbuja tocada): ese rato no cuenta para el aviso.
            ultimoToqueEn = ahora;
        }
        return espera;
    }

    /**
     * Vigilancia cada segundo: relanza el motor de clics si dejó de correr, avisa por qué los clics
     * están quietos si llevan rato sin tocar, y suelta un envío de mensaje que se haya trabado.
     */
    private void revisarMotores() {
        long ahora = SystemClock.uptimeMillis();
        int intervaloClic = Preferencias.intervaloClicMs(this);
        if (Clics.motorParado(clics.activa(), ahora, ultimoTickMotor, intervaloClic)) {
            ultimoTickMotor = ahora;
            handler.removeCallbacks(motorClics);
            handler.post(motorClics);
            avisar("Los clics se habían parado; los volví a prender.");
        }
        if (Clics.avisarEspera(clics.activa(), enCiclo, panelAbierto, ahora, clicsSuspendidosHasta, ultimoToqueEn,
                ultimoAvisoEsperaEn, intervaloClic)) {
            ultimoAvisoEsperaEn = ahora;
            avisar("⚠ Los clics están en espera: " + motivoSinToques + ".");
        }
        if (Recorrido.trabado(enCiclo, ahora, cicloEmpezoEn)) {
            cicloActual++; // Lo que quedaba de ese envío ya no cuenta.
            terminarCiclo();
            avisar("El envío se trabó; lo solté para que todo siga.");
            if (repeticion.activa()) {
                handler.removeCallbacks(cicloRepeticion);
                handler.postDelayed(cicloRepeticion, Preferencias.intervalo(this) * 1000L);
            }
        }
    }

    /** Dos segundos después de ▶ dice si los clics están saliendo, y si no, por qué. */
    private final Runnable revisarClics = new Runnable() {
        @Override
        public void run() {
            if (!clics.activa()) {
                return;
            }
            int hechos = clics.enviados() - toquesAlEmpezar;
            int intervalo = Preferencias.intervaloClicMs(BurbujaService.this);
            if (hechos > 0) {
                avisar("✓ Clics: " + hechos + " toques en 2 s."
                        + (intervalo < 80 ? " Si TikTok no los cuenta, sube a 80 ms: tan seguidos, las apps los juntan." : ""));
            } else {
                avisar("⚠ No están saliendo clics: " + motivoSinToques + ".");
            }
        }
    };

    private final Runnable quitarAvisoTarea = new Runnable() {
        @Override
        public void run() {
            quitarAviso();
        }
    };

    // ---------- Ciclo de vida ----------

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        ventanas = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        prefs = Preferencias.de(this);
        prefs.registerOnSharedPreferenceChangeListener(oyente);
        handler.post(vigilante);
    }

    @Override
    public boolean onUnbind(Intent intent) {
        apagar();
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        apagar();
        super.onDestroy();
    }

    @Override
    public void onInterrupt() {
        // No hay nada que interrumpir.
    }

    @Override
    public void onConfigurationChanged(Configuration nueva) {
        super.onConfigurationChanged(nueva);
        if (ventanas == null) {
            return;
        }
        cerrarPanel();
        for (Marcador m : marcadores) {
            if (m.vista != null) {
                moverVentana(m.vista, m.params, m.params.x, m.params.y);
            }
        }
        if (asa != null) {
            moverVentana(asa, paramsAsa, paramsAsa.x, paramsAsa.y);
        }
    }

    /** Recuerda el último campo de texto que tocaste, por si pierde el foco. */
    @Override
    public void onAccessibilityEvent(AccessibilityEvent evento) {
        if (evento == null) {
            return;
        }
        int tipo = evento.getEventType();
        if (tipo != AccessibilityEvent.TYPE_VIEW_FOCUSED
                && tipo != AccessibilityEvent.TYPE_VIEW_CLICKED
                && tipo != AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED) {
            return;
        }
        AccessibilityNodeInfo fuente = evento.getSource();
        if (fuente != null && fuente.isEditable()) {
            ultimoCampo = fuente;
        }
    }

    private void apagar() {
        handler.removeCallbacksAndMessages(null);
        if (prefs != null) {
            prefs.unregisterOnSharedPreferenceChangeListener(oyente);
        }
        repeticion.detener();
        clics.detener();
        enCiclo = false;
        cerrarPanel();
        quitarAviso();
        quitarAsa();
        for (Marcador m : marcadores) {
            quitar(m);
        }
        sincronizarClics(false);
    }

    // ---------- Qué se muestra ----------

    private void actualizarMarcadores() {
        if (ventanas == null) {
            return;
        }
        if (!appAbierta()) {
            if (repeticion.estado() != Repeticion.Estado.DETENIDA) {
                detener(false);
            }
            if (clics.estado() != Repeticion.Estado.DETENIDA) {
                detenerClics(false);
            }
            cerrarPanel();
            quitarAviso();
            quitarAsa();
            for (Marcador m : marcadores) {
                quitar(m);
            }
            sincronizarClics(false);
            return;
        }
        mostrarAsa();
        boolean visibles = Preferencias.burbujaVisible(this);
        for (Marcador m : marcadores) {
            boolean debe = visibles && Preferencias.pasoActivo(this, m.numero);
            if (debe && m.vista == null) {
                mostrar(m);
            } else if (!debe && m.vista != null) {
                quitar(m);
            }
        }
        sincronizarClics(visibles);
        refrescarPanel();
    }

    /** La app está abierta mientras su tarea exista (no la hayas quitado de recientes). */
    private boolean appAbierta() {
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            return am == null || !am.getAppTasks().isEmpty();
        } catch (RuntimeException e) {
            return true;
        }
    }

    private WindowManager.LayoutParams nuevosParams(int ancho, int alto, int x, int y) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(ancho, alto,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, FLAGS_VENTANA, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        int[] pantalla = tamanoPantalla();
        p.x = Geometria.limitar(x, 0, pantalla[0] - ancho);
        p.y = Geometria.limitar(y, 0, pantalla[1] - alto);
        return p;
    }

    private boolean agregarVentana(View vista, WindowManager.LayoutParams p) {
        try {
            ventanas.addView(vista, p);
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }

    private void quitarVentana(View vista) {
        if (vista != null && ventanas != null) {
            try {
                ventanas.removeView(vista);
            } catch (RuntimeException yaNoEstaba) {
                // Nada que hacer.
            }
        }
    }

    private void moverVentana(View vista, WindowManager.LayoutParams p, int x, int y) {
        if (vista == null || p == null) {
            return;
        }
        int[] pantalla = tamanoPantalla();
        p.x = Geometria.limitar(x, 0, pantalla[0] - p.width);
        p.y = Geometria.limitar(y, 0, pantalla[1] - p.height);
        try {
            ventanas.updateViewLayout(vista, p);
        } catch (RuntimeException yaNoEstaba) {
            // Nada que hacer.
        }
    }

    private void ponerTocable(View vista, WindowManager.LayoutParams p, boolean tocable) {
        if (vista == null || p == null) {
            return;
        }
        int antes = p.flags;
        if (tocable) {
            p.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        } else {
            p.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        }
        if (p.flags != antes) {
            try {
                ventanas.updateViewLayout(vista, p);
            } catch (RuntimeException yaNoEstaba) {
                // Nada que hacer.
            }
        }
    }

    /**
     * Durante el recorrido nada nuestro se deja tocar (los toques pasan a la app de abajo).
     * Los botones de clic, además, no se dejan tocar mientras están dando clics.
     */
    private void actualizarTocables() {
        for (Marcador m : marcadores) {
            ponerTocable(m.vista, m.params, !enCiclo);
        }
        ponerTocable(asa, paramsAsa, !enCiclo);
        for (MarcadorClic c : marcadoresClic) {
            ponerTocable(c.vista, c.params, !enCiclo && !clics.activa());
        }
    }

    private void aplicarApariencia() {
        int lado = dp(Preferencias.tamano(this));
        int visibilidad = Preferencias.visibilidad(this);
        for (Marcador m : marcadores) {
            if (m.vista != null) {
                m.params.width = lado;
                m.params.height = lado;
                m.vista.ponerVisibilidad(visibilidad);
                moverVentana(m.vista, m.params, m.params.x, m.params.y);
            }
        }
        for (MarcadorClic c : marcadoresClic) {
            c.params.width = lado;
            c.params.height = lado;
            c.vista.ponerVisibilidad(visibilidad);
            moverVentana(c.vista, c.params, c.params.x, c.params.y);
        }
    }

    // ---------- Burbujas 1, 2 y 3 ----------

    private void mostrar(final Marcador m) {
        int lado = dp(Preferencias.tamano(this));
        int[] pantalla = tamanoPantalla();
        int[] inicial = posicionInicial(m.numero, pantalla, lado);
        WindowManager.LayoutParams p = nuevosParams(lado, lado,
                prefs.getInt(Preferencias.claveX(m.numero), inicial[0]),
                prefs.getInt(Preferencias.claveY(m.numero), inicial[1]));
        if (enCiclo) {
            p.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        }
        VistaBurbuja vista = new VistaBurbuja(this, m.numero);
        vista.ponerVisibilidad(Preferencias.visibilidad(this));
        vista.ponerEstado(m.numero == 3 ? estadoVisual() : VistaBurbuja.ESTADO_NADA);
        vista.setOnTouchListener(new Arrastrable() {
            @Override
            WindowManager.LayoutParams params() {
                return m.params;
            }

            @Override
            void moverA(int x, int y) {
                moverVentana(m.vista, m.params, x, y);
            }

            @Override
            void guardar() {
                prefs.edit()
                        .putInt(Preferencias.claveX(m.numero), m.params.x)
                        .putInt(Preferencias.claveY(m.numero), m.params.y)
                        .apply();
            }

            @Override
            void alTocar() {
                if (m.numero == 3) {
                    iniciarCiclo(false);
                } else if (m.numero == 1) {
                    avisar("1 · Abrir: ponla encima de «Agrega un comentario...»");
                } else {
                    avisar("2 · Escribir: ponla encima del campo de texto");
                }
            }
        });
        if (agregarVentana(vista, p)) {
            m.vista = vista;
            m.params = p;
        }
    }

    private int[] posicionInicial(int numero, int[] pantalla, int lado) {
        if (numero == 1) {
            return new int[] {pantalla[0] / 8, pantalla[1] * 3 / 4};
        }
        if (numero == 2) {
            return new int[] {pantalla[0] / 2 - lado / 2, pantalla[1] * 3 / 5};
        }
        return new int[] {pantalla[0] - lado - dp(8), pantalla[1] / 3};
    }

    private void quitar(Marcador m) {
        quitarVentana(m.vista);
        m.vista = null;
    }

    private int estadoVisual() {
        switch (repeticion.estado()) {
            case REPITIENDO:
                return VistaBurbuja.ESTADO_REPITIENDO;
            case PAUSADA:
                return VistaBurbuja.ESTADO_PAUSADA;
            default:
                return VistaBurbuja.ESTADO_NADA;
        }
    }

    private void actualizarEstadoVisual() {
        Marcador tres = marcadores[2];
        if (tres.vista != null) {
            tres.vista.ponerEstado(estadoVisual());
        }
        refrescarPanel();
    }

    /** Arrastrar mueve; tocar hace su acción. Pausa los clics mientras tocas. */
    private abstract class Arrastrable implements View.OnTouchListener {
        private final int umbral = ViewConfiguration.get(BurbujaService.this).getScaledTouchSlop();
        private float toqueX;
        private float toqueY;
        private int inicioX;
        private int inicioY;
        private boolean arrastrando;

        abstract WindowManager.LayoutParams params();

        abstract void moverA(int x, int y);

        abstract void guardar();

        abstract void alTocar();

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            // Mientras tocas algo nuestro, los clics esperan: si no, Android cortaría tu toque.
            clicsSuspendidosHasta = SystemClock.uptimeMillis() + SUSPENSION_POR_TOQUE_MS;
            WindowManager.LayoutParams p = params();
            if (p == null) {
                return false;
            }
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    toqueX = e.getRawX();
                    toqueY = e.getRawY();
                    inicioX = p.x;
                    inicioY = p.y;
                    arrastrando = false;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - toqueX;
                    float dy = e.getRawY() - toqueY;
                    if (!arrastrando && (Math.abs(dx) > umbral || Math.abs(dy) > umbral)) {
                        arrastrando = true;
                    }
                    if (arrastrando) {
                        moverA(inicioX + Math.round(dx), inicioY + Math.round(dy));
                    }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (arrastrando) {
                        guardar();
                    } else {
                        alTocar();
                    }
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    if (arrastrando) {
                        guardar();
                    }
                    return true;
                default:
                    return false;
            }
        }
    }

    // ---------- Botón ☰ y panel ----------

    private void mostrarAsa() {
        if (asa != null) {
            return;
        }
        int lado = dp(TAMANO_ASA_DP);
        int[] pantalla = tamanoPantalla();
        WindowManager.LayoutParams p = nuevosParams(lado, lado,
                prefs.getInt(Preferencias.CLAVE_ASA_X, dp(8)),
                prefs.getInt(Preferencias.CLAVE_ASA_Y, pantalla[1] / 5));
        if (enCiclo) {
            p.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        }
        final VistaAsa vista = new VistaAsa(this);
        vista.setOnTouchListener(new Arrastrable() {
            @Override
            WindowManager.LayoutParams params() {
                return paramsAsa;
            }

            @Override
            void moverA(int x, int y) {
                cerrarPanel();
                moverVentana(asa, paramsAsa, x, y);
            }

            @Override
            void guardar() {
                prefs.edit()
                        .putInt(Preferencias.CLAVE_ASA_X, paramsAsa.x)
                        .putInt(Preferencias.CLAVE_ASA_Y, paramsAsa.y)
                        .apply();
            }

            @Override
            void alTocar() {
                // Un toque abre el panel y otro lo cierra.
                vista.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                if (panelAbierto) {
                    cerrarPanel();
                } else {
                    abrirPanel();
                }
            }
        });
        if (agregarVentana(vista, p)) {
            asa = vista;
            paramsAsa = p;
        }
    }

    private void quitarAsa() {
        quitarVentana(asa);
        asa = null;
    }

    private void abrirPanel() {
        if (panel != null || asa == null || ventanas == null) {
            return;
        }
        LinearLayout lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);

        LinearLayout cabecera = new LinearLayout(this);
        cabecera.setOrientation(LinearLayout.HORIZONTAL);
        cabecera.setGravity(Gravity.CENTER_VERTICAL);
        TextView titulo = fila("Mensaje Rápido", 0xFF202124, 16, 1);
        titulo.setTypeface(Typeface.DEFAULT_BOLD);
        titulo.setBackground(null);
        cabecera.addView(titulo, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView cerrar = fila("✕", 0xFF5F6368, 18, 1);
        cerrar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cerrarPanel();
            }
        });
        cabecera.addView(cerrar);
        lista.addView(cabecera);
        lista.addView(separador());

        textoEstadoMensajes = filaTitulo("");
        lista.addView(textoEstadoMensajes);
        lista.addView(filaDeBotones(
                botonControl("▶ Play", 0xFF188038, new Runnable() {
                    @Override
                    public void run() {
                        reproducir();
                    }
                }),
                botonControl("⏸ Pausa", 0xFFE37400, new Runnable() {
                    @Override
                    public void run() {
                        pausar();
                    }
                }),
                botonControl("⏹ Stop", 0xFFB3261E, new Runnable() {
                    @Override
                    public void run() {
                        detener(true);
                    }
                })));
        lista.addView(separador());

        textoEstadoClics = filaTitulo("");
        lista.addView(textoEstadoClics);
        lista.addView(filaDeBotones(
                botonControl("▶ Play", 0xFF188038, new Runnable() {
                    @Override
                    public void run() {
                        reproducirClics();
                    }
                }),
                botonControl("⏸ Pausa", 0xFFE37400, new Runnable() {
                    @Override
                    public void run() {
                        pausarClics();
                    }
                }),
                botonControl("⏹ Stop", 0xFFB3261E, new Runnable() {
                    @Override
                    public void run() {
                        detenerClics(true);
                    }
                })));
        lista.addView(filaDeBotones(
                botonControl("+ Clic", 0xFF8E24AA, new Runnable() {
                    @Override
                    public void run() {
                        agregarClic();
                    }
                }),
                botonControl("− Clic", 0xFF8E24AA, new Runnable() {
                    @Override
                    public void run() {
                        quitarUltimoClic();
                    }
                })));
        lista.addView(separador());

        textoMensaje = fila("", 0xFF202124, 14, 1);
        textoMensaje.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cambiarMensaje();
            }
        });
        lista.addView(textoMensaje);
        textoAzar = filaAccion("", 0xFF6A1B9A, new Runnable() {
            @Override
            public void run() {
                Preferencias.ponerAlAzar(BurbujaService.this, !Preferencias.alAzar(BurbujaService.this));
            }
        });
        lista.addView(textoAzar);
        textoOcultar = filaAccion("", 0xFF5F6368, new Runnable() {
            @Override
            public void run() {
                Preferencias.ponerBurbujaVisible(BurbujaService.this, !Preferencias.burbujaVisible(BurbujaService.this));
            }
        });
        lista.addView(textoOcultar);
        lista.addView(filaAccion("Abrir Mensaje Rápido", 0xFF1565C0, new Runnable() {
            @Override
            public void run() {
                cerrarPanel();
                abrirApp();
            }
        }));
        lista.addView(filaAccion("Cerrar todo", 0xFFB3261E, new Runnable() {
            @Override
            public void run() {
                cerrarTodo();
            }
        }));

        ScrollView marco = new ScrollView(this);
        GradientDrawable fondo = new GradientDrawable();
        fondo.setColor(Color.WHITE);
        fondo.setCornerRadius(dp(16));
        fondo.setStroke(Math.max(1, dp(1)), 0xFFDADCE0);
        marco.setBackground(fondo);
        marco.setClipToOutline(true);
        marco.addView(lista);

        int[] pantalla = tamanoPantalla();
        int ancho = Math.min(pantalla[0] - dp(32), dp(300));
        panel = marco;
        refrescarPanel();
        marco.measure(View.MeasureSpec.makeMeasureSpec(ancho, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(pantalla[1] * 3 / 4, View.MeasureSpec.AT_MOST));
        int alto = marco.getMeasuredHeight();
        WindowManager.LayoutParams p = nuevosParams(ancho, alto,
                Geometria.xMenu(paramsAsa.x, paramsAsa.width, ancho, pantalla[0], dp(12)),
                Geometria.yMenu(paramsAsa.y, paramsAsa.height, alto, pantalla[1], dp(12)));
        if (agregarVentana(marco, p)) {
            panelAbierto = true;
            asa.ponerAbierto(true);
        } else {
            panel = null;
        }
    }

    private void cerrarPanel() {
        panelAbierto = false;
        if (asa != null) {
            asa.ponerAbierto(false);
        }
        quitarVentana(panel);
        panel = null;
        textoEstadoMensajes = null;
        textoEstadoClics = null;
        textoMensaje = null;
        textoOcultar = null;
        textoAzar = null;
    }

    private void refrescarPanel() {
        if (panel == null || textoEstadoMensajes == null) {
            return;
        }
        textoEstadoMensajes.setText("Mensajes · " + textoEstado());
        textoEstadoClics.setText("Clics · " + textoEstadoClics());
        String mensaje = Preferencias.mensajeActual(this);
        boolean azar = Preferencias.alAzar(this);
        int cuantos = Preferencias.mensajes(this).size();
        if (mensaje == null) {
            textoMensaje.setText("Sin mensajes guardados");
        } else if (azar && cuantos > 1) {
            textoMensaje.setText("✉ Al azar entre tus " + cuantos + " mensajes");
        } else if (azar) {
            textoMensaje.setText("✉ «" + mensaje + "»  · es tu único mensaje");
        } else {
            textoMensaje.setText("✉ «" + mensaje + "»  · toca para cambiar");
        }
        textoAzar.setText(azar ? "🎲 Al azar: sí · toca para apagar" : "🎲 Al azar: no · toca para prender");
        textoOcultar.setText(Preferencias.burbujaVisible(this) ? "Ocultar burbujas" : "Mostrar burbujas");
    }

    private void cambiarMensaje() {
        List<String> lista = Preferencias.mensajes(this);
        if (lista.isEmpty()) {
            avisar("Guarda tus mensajes en la app.");
            return;
        }
        if (Preferencias.alAzar(this)) {
            avisar("Apaga 🎲 Al azar para elegir uno.");
            return;
        }
        int actual = Geometria.limitar(Preferencias.indiceActual(this), 0, lista.size() - 1);
        Preferencias.ponerIndiceActual(this, (actual + 1) % lista.size());
        refrescarPanel();
    }

    private View filaDeBotones(TextView... botones) {
        LinearLayout fila = new LinearLayout(this);
        fila.setOrientation(LinearLayout.HORIZONTAL);
        for (TextView b : botones) {
            fila.addView(b, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
        return fila;
    }

    private TextView botonControl(String texto, int color, final Runnable accion) {
        TextView t = fila(texto, color, 15, 1);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(4), dp(12), dp(4), dp(12));
        t.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                accion.run();
                refrescarPanel();
            }
        });
        return t;
    }

    private TextView filaAccion(String texto, int color, final Runnable accion) {
        TextView t = fila(texto, color, 14, 1);
        t.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                accion.run();
                refrescarPanel();
            }
        });
        return t;
    }

    private TextView filaTitulo(String texto) {
        TextView t = fila(texto, 0xFF5F6368, 13, 1);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setBackground(null);
        return t;
    }

    private TextView fila(String texto, int color, int sp, int lineas) {
        TextView t = new TextView(this);
        t.setText(texto);
        t.setTextColor(color);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setMaxLines(lineas);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(dp(16), dp(10), dp(16), dp(10));
        t.setBackground(fondoPresionable());
        return t;
    }

    private View separador() {
        View v = new View(this);
        v.setBackgroundColor(0xFFEEEEEE);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(1))));
        return v;
    }

    private Drawable fondoPresionable() {
        StateListDrawable estados = new StateListDrawable();
        estados.addState(new int[] {android.R.attr.state_pressed}, new ColorDrawable(0x1F000000));
        estados.addState(new int[0], new ColorDrawable(Color.TRANSPARENT));
        return estados;
    }

    /** Detiene todo, quita lo que hay en pantalla y cierra la app por completo (también de recientes). */
    private void cerrarTodo() {
        detener(false);
        detenerClics(false);
        cerrarPanel();
        quitarAviso();
        quitarAsa();
        for (Marcador m : marcadores) {
            quitar(m);
        }
        sincronizarClics(false);
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                for (ActivityManager.AppTask tarea : am.getAppTasks()) {
                    tarea.finishAndRemoveTask();
                }
            }
        } catch (RuntimeException ignorada) {
            // Si no se pudo, al menos ya no hay nada en pantalla ni corriendo.
        }
    }

    // ---------- Mensajes: ▶ ⏸ ⏹ ----------

    private void reproducir() {
        if (Preferencias.mensajeActual(this) == null) {
            avisar("Primero guarda un mensaje en Mensaje Rápido.");
            return;
        }
        cerrarPanel();
        if (repeticion.reproducir()) {
            paqueteObjetivo = null;
            handler.removeCallbacks(cicloRepeticion);
            handler.post(cicloRepeticion);
        }
        avisar("▶ Mensajes cada " + Preferencias.intervalo(this) + " s");
        actualizarEstadoVisual();
    }

    private void pausar() {
        repeticion.pausar();
        handler.removeCallbacks(cicloRepeticion);
        avisar("⏸ Mensajes en pausa · " + repeticion.enviados() + " enviados");
        actualizarEstadoVisual();
    }

    private void detener(boolean conAviso) {
        int enviados = repeticion.enviados();
        repeticion.detener();
        handler.removeCallbacks(cicloRepeticion);
        paqueteObjetivo = null;
        if (conAviso) {
            avisar("⏹ Mensajes detenidos · " + enviados + " enviados");
        }
        actualizarEstadoVisual();
    }

    private String textoEstado() {
        switch (repeticion.estado()) {
            case REPITIENDO:
                return "▶ cada " + Preferencias.intervalo(this) + " s · " + repeticion.enviados() + " enviados";
            case PAUSADA:
                return "⏸ en pausa · " + repeticion.enviados() + " enviados";
            default:
                return "⏹ detenidos";
        }
    }

    // ---------- Clics: ▶ ⏸ ⏹ ----------

    private void reproducirClics() {
        if (Preferencias.puntosClic(this).isEmpty()) {
            avisar("Primero crea un botón de clic con «+ Clic».");
            return;
        }
        if (!puedeHacerGestos()) {
            avisar("Para los clics, apaga y vuelve a prender el permiso de Mensaje Rápido.");
            return;
        }
        cerrarPanel();
        clics.reproducir();
        handler.removeCallbacks(motorClics);
        handler.post(motorClics);
        actualizarTocables();
        marcarClicsActivos(true);
        avisar("▶ Clics cada " + Preferencias.intervaloClicMs(this) + " ms");
        toquesAlEmpezar = clics.enviados();
        ultimoToqueEn = SystemClock.uptimeMillis();
        ultimoTickMotor = ultimoToqueEn;
        motivoSinToques = "todavía no han empezado";
        handler.removeCallbacks(revisarClics);
        handler.postDelayed(revisarClics, 2000);
    }

    private void pausarClics() {
        clics.pausar();
        handler.removeCallbacks(motorClics);
        handler.removeCallbacks(revisarClics);
        actualizarTocables();
        marcarClicsActivos(false);
        avisar("⏸ Clics en pausa · " + clics.enviados() + " toques");
    }

    private void detenerClics(boolean conAviso) {
        int toques = clics.enviados();
        clics.detener();
        handler.removeCallbacks(motorClics);
        handler.removeCallbacks(revisarClics);
        actualizarTocables();
        marcarClicsActivos(false);
        if (conAviso) {
            avisar("⏹ Clics detenidos · " + toques + " toques");
        }
    }

    private String textoEstadoClics() {
        int botones = Preferencias.puntosClic(this).size();
        String cuantos = botones == 1 ? "1 botón" : botones + " botones";
        switch (clics.estado()) {
            case REPITIENDO:
                return "▶ cada " + Preferencias.intervaloClicMs(this) + " ms · " + cuantos + " · " + clics.enviados()
                        + " toques";
            case PAUSADA:
                return "⏸ en pausa · " + cuantos + " · " + clics.enviados() + " toques";
            default:
                return "⏹ detenidos · " + cuantos;
        }
    }

    private void marcarClicsActivos(boolean activos) {
        for (MarcadorClic c : marcadoresClic) {
            c.vista.ponerActivo(activos);
        }
    }

    private void agregarClic() {
        List<int[]> puntos = Preferencias.puntosClic(this);
        if (puntos.size() >= Clics.MAX_BOTONES) {
            avisar("Máximo " + Clics.MAX_BOTONES + " botones de clic.");
            return;
        }
        if (clics.activa()) {
            pausarClics();
        }
        int lado = dp(Preferencias.tamano(this));
        int[] pantalla = tamanoPantalla();
        int n = puntos.size();
        puntos.add(new int[] {pantalla[0] / 2 - lado / 2 + n * dp(16), pantalla[1] / 2 - lado / 2 + n * dp(16)});
        Preferencias.guardarPuntosClic(this, puntos);
        cerrarPanel();
        sincronizarClics(Preferencias.burbujaVisible(this));
        avisar("Arrastra el botón de clic " + (n + 1) + " a donde quieres que toque.");
    }

    private void quitarUltimoClic() {
        List<int[]> puntos = Preferencias.puntosClic(this);
        if (puntos.isEmpty()) {
            avisar("No hay botones de clic.");
            return;
        }
        puntos.remove(puntos.size() - 1);
        Preferencias.guardarPuntosClic(this, puntos);
        if (puntos.isEmpty()) {
            detenerClics(false);
        }
        sincronizarClics(Preferencias.burbujaVisible(this));
    }

    /** Deja en pantalla una ventana por cada botón de clic guardado (o ninguna si están ocultos). */
    private void sincronizarClics(boolean mostrar) {
        List<int[]> puntos = mostrar && ventanas != null ? Preferencias.puntosClic(this) : new ArrayList<int[]>();
        while (marcadoresClic.size() > puntos.size()) {
            quitarVentana(marcadoresClic.remove(marcadoresClic.size() - 1).vista);
        }
        for (int i = marcadoresClic.size(); i < puntos.size(); i++) {
            MarcadorClic c = mostrarClic(i, puntos.get(i));
            if (c == null) {
                break;
            }
            marcadoresClic.add(c);
        }
    }

    private MarcadorClic mostrarClic(final int indice, int[] posicion) {
        final MarcadorClic c = new MarcadorClic(indice);
        int lado = dp(Preferencias.tamano(this));
        c.params = nuevosParams(lado, lado, posicion[0], posicion[1]);
        if (enCiclo || clics.activa()) {
            c.params.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        }
        c.vista = new VistaClic(this, indice + 1);
        c.vista.ponerVisibilidad(Preferencias.visibilidad(this));
        c.vista.ponerActivo(clics.activa());
        c.vista.setOnTouchListener(new Arrastrable() {
            @Override
            WindowManager.LayoutParams params() {
                return c.params;
            }

            @Override
            void moverA(int x, int y) {
                moverVentana(c.vista, c.params, x, y);
            }

            @Override
            void guardar() {
                List<int[]> puntos = Preferencias.puntosClic(BurbujaService.this);
                if (c.indice < puntos.size()) {
                    puntos.set(c.indice, new int[] {c.params.x, c.params.y});
                    Preferencias.guardarPuntosClic(BurbujaService.this, puntos);
                }
            }

            @Override
            void alTocar() {
                avisar("Clic " + (c.indice + 1) + ": arrástralo a donde quieres que toque. Se prende con ▶ de Clics.");
            }
        });
        return agregarVentana(c.vista, c.params) ? c : null;
    }

    /**
     * El centro de cada botón de clic: donde de verdad está en pantalla si se ve,
     * o desde lo guardado si las burbujas están ocultas.
     */
    private List<int[]> centrosClic() {
        List<int[]> guardados = Preferencias.puntosClic(this);
        int mitad = dp(Preferencias.tamano(this)) / 2;
        List<int[]> centros = new ArrayList<int[]>();
        for (int i = 0; i < guardados.size(); i++) {
            MarcadorClic c = i < marcadoresClic.size() ? marcadoresClic.get(i) : null;
            if (c != null && c.vista != null && c.vista.getWidth() > 0) {
                centros.add(centro(c.vista, c.params));
            } else {
                int[] p = guardados.get(i);
                centros.add(new int[] {p[0] + mitad, p[1] + mitad});
            }
        }
        return centros;
    }

    /**
     * Los puntos que sí se pueden tocar: fuera del ☰, del panel y de las burbujas 1-3, y con una app
     * encima (nunca el teclado ni las barras del sistema). Si ninguno sirve, deja anotado por qué.
     */
    private List<int[]> puntosTocables() {
        List<int[]> centros = centrosClic();
        if (centros.isEmpty()) {
            motivoSinToques = "no hay botones de clic";
            return centros;
        }
        List<int[]> nuestras = new ArrayList<int[]>();
        agregarCaja(nuestras, asa);
        agregarCaja(nuestras, panel);
        for (Marcador m : marcadores) {
            agregarCaja(nuestras, m.vista);
        }
        List<int[]> fueraDeLoNuestro = Clics.puntosLibres(centros, nuestras);
        if (fueraDeLoNuestro.isEmpty()) {
            motivoSinToques = "el botón de clic está encima del ☰ o de una burbuja";
            return fueraDeLoNuestro;
        }
        leerVentanas();
        List<int[]> libres = new ArrayList<int[]>();
        for (int[] p : fueraDeLoNuestro) {
            int i = Recorrido.indiceArriba(ventanasTipos, ventanasCapas, ventanasCajas, p[0], p[1]);
            int tipo = i < 0 ? Recorrido.TIPO_OTRA : ventanasTipos[i];
            if (Recorrido.sePuedeTocar(tipo)) {
                libres.add(p);
            } else if (tipo == Recorrido.TIPO_TECLADO) {
                motivoSinToques = "el botón de clic quedó encima del teclado";
            } else if (tipo == Recorrido.TIPO_SISTEMA) {
                motivoSinToques = "el botón de clic quedó encima de una barra del sistema";
            } else {
                motivoSinToques = "debajo del botón de clic no hay una app";
            }
        }
        return libres;
    }

    /** Las ventanas en pantalla (tipo, capa y caja), leídas como mucho cada medio segundo. */
    private void leerVentanas() {
        long ahora = SystemClock.uptimeMillis();
        if (ahora - ventanasLeidasEn < ZONAS_CADA_MS) {
            return;
        }
        ventanasLeidasEn = ahora;
        try {
            List<AccessibilityWindowInfo> lista = getWindows();
            int[] tipos = new int[lista.size()];
            int[] capas = new int[lista.size()];
            List<int[]> cajas = new ArrayList<int[]>();
            for (int i = 0; i < lista.size(); i++) {
                AccessibilityWindowInfo w = lista.get(i);
                tipos[i] = tipoDe(w);
                capas[i] = w.getLayer();
                Rect r = new Rect();
                w.getBoundsInScreen(r);
                cajas.add(new int[] {r.left, r.top, r.right, r.bottom});
            }
            ventanasTipos = tipos;
            ventanasCapas = capas;
            ventanasCajas = cajas;
        } catch (RuntimeException ignorada) {
            // Se usa lo último que se supo.
        }
    }

    private static void agregarCaja(List<int[]> zonas, View vista) {
        if (vista == null || vista.getWidth() == 0) {
            return;
        }
        int[] pos = new int[2];
        vista.getLocationOnScreen(pos);
        zonas.add(new int[] {pos[0], pos[1], pos[0] + vista.getWidth(), pos[1] + vista.getHeight()});
    }

    // ---------- Gestos (toques de verdad, Android 7 o más) ----------

    private boolean puedeHacerGestos() {
        if (!prepararGestos()) {
            return false;
        }
        try {
            return (getServiceInfo().getCapabilities() & CAPACIDAD_GESTOS) != 0;
        } catch (RuntimeException e) {
            return true;
        }
    }

    private boolean prepararGestos() {
        if (estadoGestos != 0) {
            return estadoGestos > 0;
        }
        estadoGestos = -1;
        if (Build.VERSION.SDK_INT < 24) {
            return false;
        }
        try {
            Class<?> claseTrazo = Class.forName("android.accessibilityservice.GestureDescription$StrokeDescription");
            Class<?> claseConstructor = Class.forName("android.accessibilityservice.GestureDescription$Builder");
            Class<?> claseGesto = Class.forName("android.accessibilityservice.GestureDescription");
            Class<?> claseRespuesta =
                    Class.forName("android.accessibilityservice.AccessibilityService$GestureResultCallback");
            constructorTrazo = claseTrazo.getConstructor(Path.class, long.class, long.class);
            constructorGesto = claseConstructor.getConstructor();
            metodoAgregarTrazo = claseConstructor.getMethod("addStroke", claseTrazo);
            metodoConstruirGesto = claseConstructor.getMethod("build");
            metodoDespacharGesto = AccessibilityService.class.getMethod("dispatchGesture", claseGesto, claseRespuesta,
                    Handler.class);
            estadoGestos = 1;
        } catch (Exception e) {
            estadoGestos = -1;
        }
        return estadoGestos > 0;
    }

    /** Un solo gesto con los toques dados: cada uno es {x, y, inicio, duración} en milisegundos. */
    private boolean despacharTrazos(List<long[]> trazos) {
        if (trazos.isEmpty() || !prepararGestos()) {
            return false;
        }
        try {
            Object constructor = constructorGesto.newInstance();
            int agregados = 0;
            for (long[] t : trazos) {
                if (t[0] < 0 || t[1] < 0) {
                    continue;
                }
                Path camino = new Path();
                camino.moveTo(t[0], t[1]);
                metodoAgregarTrazo.invoke(constructor,
                        constructorTrazo.newInstance(camino, Math.max(0L, t[2]), Math.max(1L, t[3])));
                agregados++;
            }
            if (agregados == 0) {
                return false;
            }
            Object gesto = metodoConstruirGesto.invoke(constructor);
            return Boolean.TRUE.equals(metodoDespacharGesto.invoke(this, gesto, null, null));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean tocarPunto(int x, int y) {
        List<long[]> uno = new ArrayList<long[]>();
        uno.add(new long[] {x, y, 0, DURACION_TOQUE_MS});
        return despacharTrazos(uno);
    }

    // ---------- El recorrido: 1 Abrir → 2 Escribir → 3 Enviar ----------

    /** Con 🎲 Al azar, el que toca en el sorteo; si no, el ✓. Null si no hay mensajes. */
    private String mensajeParaEnviar(boolean alAzar) {
        return alAzar ? sorteo.siguiente(Preferencias.mensajes(this)) : Preferencias.mensajeActual(this);
    }

    private void iniciarCiclo(boolean repitiendo) {
        if (enCiclo) {
            return;
        }
        boolean delSorteo = Preferencias.alAzar(this);
        String mensaje = mensajeParaEnviar(delSorteo);
        if (mensaje == null) {
            avisar("Primero guarda un mensaje en Mensaje Rápido.");
            if (repitiendo) {
                pausar();
            } else {
                abrirApp();
            }
            return;
        }
        cerrarPanel();
        enCiclo = true;
        cicloActual++;
        cicloEmpezoEn = SystemClock.uptimeMillis();
        actualizarTocables();
        final Ciclo c = new Ciclo(mensaje, repitiendo, cicloActual, delSorteo);
        // Si hay un lote de clics en camino, se espera a que termine para que no cierre el comentario.
        long espera = Math.max(ANTES_DEL_RECORRIDO_MS, finDelLoteEn - SystemClock.uptimeMillis() + 50);
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                pasoAbrir(c);
            }
        }, espera);
    }

    private void pasoAbrir(final Ciclo c) {
        if (!vigente(c)) {
            return;
        }
        if (!Recorrido.necesitaTocar(Preferencias.pasoActivo(this, 1), campoListo() != null)) {
            pasoEscribir(c);
            return;
        }
        String problema = tocarDebajo(1);
        if (problema != null) {
            fallar(c, problema);
            return;
        }
        esperarCampo(c, INTENTOS_CAMPO, ESPERA_TRAS_ABRIR_MS);
    }

    /** Después de tocar el 1, espera a que se abra el campo (el teclado tarda un poco). */
    private void esperarCampo(final Ciclo c, final int intentos, long espera) {
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!vigente(c)) {
                    return;
                }
                if (campoListo() != null || intentos <= 1) {
                    pasoEscribir(c);
                } else {
                    esperarCampo(c, intentos - 1, REINTENTO_CAMPO_MS);
                }
            }
        }, espera);
    }

    private void pasoEscribir(final Ciclo c) {
        if (!vigente(c)) {
            return;
        }
        if (!Recorrido.necesitaTocar(Preferencias.pasoActivo(this, 2), campoListo() != null)) {
            escribirAhora(c);
            return;
        }
        String problema = tocarDebajo(2);
        if (problema != null) {
            fallar(c, problema);
            return;
        }
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                escribirAhora(c);
            }
        }, ESPERA_TRAS_TOCAR_CAMPO_MS);
    }

    private void escribirAhora(final Ciclo c) {
        if (!vigente(c)) {
            return;
        }
        AccessibilityNodeInfo campo = buscarCampo();
        if (campo == null) {
            fallar(c, "No encuentro el campo de texto. Revisa dónde están la 1 y la 2.");
            return;
        }
        String paquete = texto(campo.getPackageName());
        if (c.repitiendo && paquete != null) {
            if (paqueteObjetivo == null) {
                paqueteObjetivo = paquete;
            } else if (!paquete.equals(paqueteObjetivo)) {
                fallar(c, "Cambiaste de app.");
                return;
            }
        }
        if (!escribir(campo, c.mensaje)) {
            fallar(c, "No pude escribir en el campo.");
            return;
        }
        c.campo = campo;
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                pasoEnviar(c);
            }
        }, ESPERA_TRAS_ESCRIBIR_MS);
    }

    private void pasoEnviar(final Ciclo c) {
        if (!vigente(c)) {
            return;
        }
        String problema = tocarDebajo(3);
        if (problema != null) {
            // Plan B: buscar el botón de enviar por su nombre.
            AccessibilityNodeInfo boton = buscarBotonEnviar(c.campo);
            if (boton == null || !tocar(boton)) {
                fallar(c, problema);
                return;
            }
        }
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                verificar(c, true);
            }
        }, ESPERA_TRAS_ENVIAR_MS);
    }

    /** Si el mensaje sigue en el campo, no salió: se prueba una vez más antes de rendirse. */
    private void verificar(final Ciclo c, boolean primeraVez) {
        if (!vigente(c)) {
            return;
        }
        if (!quedoEscrito(c)) {
            exito(c);
            return;
        }
        if (primeraVez) {
            AccessibilityNodeInfo boton = buscarBotonEnviar(c.campo);
            if ((boton != null && tocar(boton)) || presionarEnter(c.campo)) {
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        verificar(c, false);
                    }
                }, ESPERA_TRAS_ENVIAR_MS);
                return;
            }
        }
        fallar(c, "Lo escribí, pero no salió. Revisa que la 3 esté encima de Enviar.");
    }

    private boolean quedoEscrito(Ciclo c) {
        if (c.campo == null) {
            return false;
        }
        boolean sigue;
        try {
            sigue = c.campo.refresh();
        } catch (RuntimeException e) {
            sigue = false;
        }
        if (!sigue || !c.campo.isVisibleToUser()) {
            return false; // El campo se cerró: el mensaje salió.
        }
        return Envio.quedoSinEnviar(texto(c.campo.getText()), c.mensaje);
    }

    private void exito(Ciclo c) {
        if (c.repitiendo) {
            repeticion.registrarEnvio();
        }
        terminarCiclo();
        if (c.repitiendo) {
            if (repeticion.activa()) {
                handler.postDelayed(cicloRepeticion, Preferencias.intervalo(this) * 1000L);
            }
        } else {
            avisar("Enviado ✓");
        }
        refrescarPanel();
    }

    private void fallar(Ciclo c, String motivo) {
        if (c.delSorteo) {
            sorteo.devolver(c.mensaje);
        }
        terminarCiclo();
        if (c.repitiendo && repeticion.activa()) {
            repeticion.sinCampo();
            handler.removeCallbacks(cicloRepeticion);
            avisar("⏸ Pausé los mensajes: " + motivo);
        } else {
            avisar(motivo);
        }
        actualizarEstadoVisual();
    }

    private void terminarCiclo() {
        enCiclo = false;
        actualizarTocables();
        ultimoToqueEn = SystemClock.uptimeMillis();
        if (clics.activa()) {
            handler.removeCallbacks(motorClics);
            handler.post(motorClics);
        }
    }

    /** El paso pertenece al envío en curso (no a uno que ya se soltó por trabado). */
    private boolean vigente(Ciclo c) {
        return enCiclo && c.id == cicloActual;
    }

    // ---------- Tocar debajo de una burbuja ----------

    /** Toca lo que hay debajo del centro de la burbuja. Devuelve null si tocó, o el motivo si no pudo. */
    private String tocarDebajo(int numero) {
        Marcador m = marcadores[numero - 1];
        if (m.vista == null) {
            return "La burbuja " + numero + " no está en pantalla.";
        }
        int[] punto = centro(m.vista, m.params);
        List<AccessibilityWindowInfo> lista;
        try {
            lista = getWindows();
        } catch (RuntimeException e) {
            lista = new ArrayList<AccessibilityWindowInfo>();
        }
        int n = lista.size();
        int[] tipos = new int[n];
        int[] capas = new int[n];
        List<int[]> cajas = new ArrayList<int[]>();
        for (int i = 0; i < n; i++) {
            AccessibilityWindowInfo w = lista.get(i);
            tipos[i] = tipoDe(w);
            capas[i] = w.getLayer();
            Rect r = new Rect();
            w.getBoundsInScreen(r);
            cajas.add(new int[] {r.left, r.top, r.right, r.bottom});
        }
        int i = Recorrido.indiceArriba(tipos, capas, cajas, punto[0], punto[1]);
        int tipo = i < 0 ? Recorrido.TIPO_OTRA : tipos[i];
        if (!Recorrido.sePuedeTocar(tipo)) {
            return tipo == Recorrido.TIPO_TECLADO
                    ? "La " + numero + " quedó encima del teclado; muévela."
                    : "Debajo de la " + numero + " no hay nada que tocar.";
        }
        // Primero un toque de verdad, como un dedo; si el celular no lo permite, un clic de accesibilidad.
        if (tocarPunto(punto[0], punto[1])) {
            return null;
        }
        AccessibilityNodeInfo nodo = nodoTocableEn(lista.get(i), punto[0], punto[1], numero == 3);
        if (nodo != null && tocar(nodo)) {
            return null;
        }
        return "No pude tocar debajo de la " + numero + ". Apaga y prende el permiso de Mensaje Rápido.";
    }

    private static int tipoDe(AccessibilityWindowInfo w) {
        switch (w.getType()) {
            case AccessibilityWindowInfo.TYPE_APPLICATION:
                return Recorrido.TIPO_APP;
            case AccessibilityWindowInfo.TYPE_INPUT_METHOD:
                return Recorrido.TIPO_TECLADO;
            case AccessibilityWindowInfo.TYPE_SYSTEM:
                return Recorrido.TIPO_SISTEMA;
            case AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY:
                return Recorrido.TIPO_NUESTRA;
            default:
                return Recorrido.TIPO_OTRA;
        }
    }

    private static int[] centro(View vista, WindowManager.LayoutParams p) {
        int[] pos = new int[2];
        vista.getLocationOnScreen(pos);
        int ancho = vista.getWidth() > 0 ? vista.getWidth() : p.width;
        int alto = vista.getHeight() > 0 ? vista.getHeight() : p.height;
        return new int[] {pos[0] + ancho / 2, pos[1] + alto / 2};
    }

    /** El elemento tocable más pequeño que tiene el punto (el botón, no la pantalla entera). */
    private static AccessibilityNodeInfo nodoTocableEn(AccessibilityWindowInfo ventana, int x, int y,
                                                       boolean sinCampos) {
        try {
            AccessibilityNodeInfo raiz = ventana.getRoot();
            if (raiz == null) {
                return null;
            }
            List<AccessibilityNodeInfo> nodos = new ArrayList<AccessibilityNodeInfo>();
            List<int[]> cajas = new ArrayList<int[]>();
            ArrayDeque<AccessibilityNodeInfo> pendientes = new ArrayDeque<AccessibilityNodeInfo>();
            pendientes.add(raiz);
            int vistos = 0;
            while (!pendientes.isEmpty() && vistos < MAX_NODOS) {
                AccessibilityNodeInfo n = pendientes.poll();
                vistos++;
                if (!n.isVisibleToUser()) {
                    continue;
                }
                for (int i = 0; i < n.getChildCount(); i++) {
                    AccessibilityNodeInfo hijo = n.getChild(i);
                    if (hijo != null) {
                        pendientes.add(hijo);
                    }
                }
                if (!n.isClickable() || !n.isEnabled() || (sinCampos && n.isEditable())) {
                    continue;
                }
                Rect r = new Rect();
                n.getBoundsInScreen(r);
                int[] caja = {r.left, r.top, r.right, r.bottom};
                if (Geometria.contiene(caja, x, y)) {
                    nodos.add(n);
                    cajas.add(caja);
                }
            }
            int i = Geometria.indiceMasPequenoQueContiene(cajas, x, y);
            return i < 0 ? null : nodos.get(i);
        } catch (RuntimeException e) {
            return null;
        }
    }

    // ---------- Campo de texto ----------

    /** El campo enfocado y visible, listo para escribir; null si no hay. */
    private AccessibilityNodeInfo campoListo() {
        AccessibilityNodeInfo enfocado = null;
        try {
            enfocado = findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        } catch (RuntimeException ignorada) {
            // No hay campo enfocado.
        }
        return sirveComoCampo(enfocado) ? enfocado : null;
    }

    private AccessibilityNodeInfo buscarCampo() {
        AccessibilityNodeInfo listo = campoListo();
        if (listo != null) {
            return listo;
        }
        AccessibilityNodeInfo ultimo = ultimoCampo;
        if (ultimo != null) {
            boolean sigueAhi = false;
            try {
                sigueAhi = ultimo.refresh();
            } catch (RuntimeException ignorada) {
                // Ya no existe.
            }
            if (sigueAhi && sirveComoCampo(ultimo)) {
                return ultimo;
            }
        }
        return null;
    }

    private static boolean sirveComoCampo(AccessibilityNodeInfo n) {
        return n != null && n.isEditable() && n.isVisibleToUser();
    }

    private boolean escribir(AccessibilityNodeInfo campo, String mensaje) {
        Bundle argumentos = new Bundle();
        argumentos.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, mensaje);
        boolean listo = false;
        try {
            listo = campo.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, argumentos);
        } catch (RuntimeException ignorada) {
            // Probamos pegando.
        }
        if (!listo) {
            listo = pegar(campo, mensaje);
        }
        if (listo) {
            seleccionar(campo, mensaje.length(), mensaje.length());
        }
        return listo;
    }

    /** Plan B para campos que no aceptan texto directo: copiar y pegar. */
    private boolean pegar(AccessibilityNodeInfo campo, String mensaje) {
        try {
            ClipboardManager portapapeles = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (portapapeles == null) {
                return false;
            }
            portapapeles.setPrimaryClip(ClipData.newPlainText("Mensaje Rápido", mensaje));
            CharSequence actual = campo.getText();
            if (actual != null && actual.length() > 0) {
                seleccionar(campo, 0, actual.length());
            }
            return campo.performAction(AccessibilityNodeInfo.ACTION_PASTE);
        } catch (RuntimeException e) {
            return false;
        }
    }

    private static void seleccionar(AccessibilityNodeInfo campo, int inicio, int fin) {
        Bundle argumentos = new Bundle();
        argumentos.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, inicio);
        argumentos.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, fin);
        try {
            campo.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, argumentos);
        } catch (RuntimeException ignorada) {
            // No es importante.
        }
    }

    // ---------- Plan B: buscar el botón de enviar por su nombre ----------

    private AccessibilityNodeInfo buscarBotonEnviar(AccessibilityNodeInfo campo) {
        if (campo == null) {
            return null;
        }
        try {
            campo.refresh();
            AccessibilityNodeInfo raiz = raizDe(campo);
            if (raiz == null) {
                return null;
            }
            Rect r = new Rect();
            campo.getBoundsInScreen(r);
            int[] cajaCampo = {r.left, r.top, r.right, r.bottom};

            AccessibilityNodeInfo mejor = null;
            long mejorPrioridad = Long.MIN_VALUE;
            ArrayDeque<AccessibilityNodeInfo> pendientes = new ArrayDeque<AccessibilityNodeInfo>();
            pendientes.add(raiz);
            int vistos = 0;
            while (!pendientes.isEmpty() && vistos < MAX_NODOS) {
                AccessibilityNodeInfo n = pendientes.poll();
                vistos++;
                if (!n.isVisibleToUser()) {
                    continue;
                }
                for (int i = 0; i < n.getChildCount(); i++) {
                    AccessibilityNodeInfo hijo = n.getChild(i);
                    if (hijo != null) {
                        pendientes.add(hijo);
                    }
                }
                if (n.isEditable() || !n.isEnabled()) {
                    continue;
                }
                String textoNodo = texto(n.getText());
                String descripcionNodo = texto(n.getContentDescription());
                String idNodo = n.getViewIdResourceName();
                int puntaje = BotonEnviar.puntaje(textoNodo, descripcionNodo, idNodo);
                if (puntaje <= 0) {
                    continue;
                }
                Rect b = new Rect();
                n.getBoundsInScreen(b);
                int[] cajaBoton = {b.left, b.top, b.right, b.bottom};
                if (!BotonEnviar.confiable(textoNodo, descripcionNodo, idNodo, texto(n.getClassName()),
                        cajaCampo, cajaBoton)) {
                    continue;
                }
                AccessibilityNodeInfo tocable = tocableDe(n);
                if (tocable == null) {
                    continue;
                }
                long prioridad = BotonEnviar.prioridad(puntaje, cajaCampo, cajaBoton);
                if (prioridad > mejorPrioridad) {
                    mejorPrioridad = prioridad;
                    mejor = tocable;
                }
            }
            return mejor;
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static AccessibilityNodeInfo raizDe(AccessibilityNodeInfo campo) {
        AccessibilityWindowInfo ventana = campo.getWindow();
        if (ventana != null) {
            AccessibilityNodeInfo raiz = ventana.getRoot();
            if (raiz != null) {
                return raiz;
            }
        }
        AccessibilityNodeInfo n = campo;
        for (int pasos = 0; pasos < 60; pasos++) {
            AccessibilityNodeInfo padre = n.getParent();
            if (padre == null) {
                break;
            }
            n = padre;
        }
        return n;
    }

    /** El propio elemento si se puede tocar; si no, su contenedor cercano, siempre que no sea enorme. */
    private static AccessibilityNodeInfo tocableDe(AccessibilityNodeInfo n) {
        if (n.isClickable()) {
            return n;
        }
        long area = areaDe(n);
        AccessibilityNodeInfo padre = n.getParent();
        for (int i = 0; i < 2 && padre != null; i++) {
            if (padre.isClickable() && padre.isEnabled()) {
                return BotonEnviar.ancestroAceptable(area, areaDe(padre)) ? padre : null;
            }
            padre = padre.getParent();
        }
        return null;
    }

    private static long areaDe(AccessibilityNodeInfo n) {
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        return (long) Math.max(0, r.width()) * Math.max(0, r.height());
    }

    private static boolean tocar(AccessibilityNodeInfo nodo) {
        try {
            return nodo.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Último recurso (Android 11 o más): Enter, solo en campos de una línea. */
    private static boolean presionarEnter(AccessibilityNodeInfo campo) {
        if (campo == null || Build.VERSION.SDK_INT < 30 || campo.isMultiLine()) {
            return false;
        }
        try {
            Object accion = AccessibilityNodeInfo.AccessibilityAction.class.getField("ACTION_IME_ENTER").get(null);
            return campo.performAction(((AccessibilityNodeInfo.AccessibilityAction) accion).getId());
        } catch (Exception e) {
            return false;
        }
    }

    // ---------- Avisos propios (se ven aunque las notificaciones estén apagadas) ----------

    private void avisar(String texto) {
        if (ventanas == null) {
            return;
        }
        handler.removeCallbacks(quitarAvisoTarea);
        int[] pantalla = tamanoPantalla();
        boolean nuevo = aviso == null;
        if (nuevo) {
            aviso = new TextView(this);
            aviso.setTextColor(Color.WHITE);
            aviso.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            aviso.setPadding(dp(14), dp(10), dp(14), dp(10));
            GradientDrawable fondo = new GradientDrawable();
            fondo.setColor(0xE6202124);
            fondo.setCornerRadius(dp(12));
            aviso.setBackground(fondo);
            paramsAviso = new WindowManager.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    FLAGS_VENTANA | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
            paramsAviso.gravity = Gravity.TOP | Gravity.START;
        }
        aviso.setMaxWidth(pantalla[0] - dp(32));
        aviso.setText(texto);
        aviso.measure(View.MeasureSpec.makeMeasureSpec(pantalla[0] - dp(32), View.MeasureSpec.AT_MOST),
                View.MeasureSpec.makeMeasureSpec(pantalla[1], View.MeasureSpec.AT_MOST));
        int ancho = aviso.getMeasuredWidth();
        int alto = aviso.getMeasuredHeight();
        WindowManager.LayoutParams ancla = marcadores[2].vista != null ? marcadores[2].params : paramsAsa;
        if (ancla != null) {
            paramsAviso.x = Geometria.xMenu(ancla.x, ancla.width, ancho, pantalla[0], dp(12));
            paramsAviso.y = Geometria.yMenu(ancla.y, ancla.height, alto, pantalla[1], dp(12));
        } else {
            paramsAviso.x = (pantalla[0] - ancho) / 2;
            paramsAviso.y = pantalla[1] * 3 / 4;
        }
        try {
            if (nuevo) {
                ventanas.addView(aviso, paramsAviso);
            } else {
                ventanas.updateViewLayout(aviso, paramsAviso);
            }
        } catch (RuntimeException e) {
            aviso = null;
            return;
        }
        handler.postDelayed(quitarAvisoTarea, DURACION_AVISO_MS);
    }

    private void quitarAviso() {
        quitarVentana(aviso);
        aviso = null;
    }

    // ---------- Utilidades ----------

    private void abrirApp() {
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(i);
        } catch (RuntimeException e) {
            avisar("Abre Mensaje Rápido desde tus apps.");
        }
    }

    private int[] tamanoPantalla() {
        DisplayMetrics m = new DisplayMetrics();
        ventanas.getDefaultDisplay().getRealMetrics(m);
        return new int[] {m.widthPixels, m.heightPixels};
    }

    private int dp(int valor) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, valor,
                getResources().getDisplayMetrics()));
    }

    private static String texto(CharSequence cs) {
        return cs == null ? null : cs.toString();
    }
}
