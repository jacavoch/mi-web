package com.mensajerapido;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

/** Pantalla principal: permiso, mensajes, prueba y ajustes de las burbujas. */
public class MainActivity extends Activity {

    private TextView estadoPermiso;
    private Button botonPermiso;
    private LinearLayout listaMensajes;
    private EditText campoPrueba;
    private TextView resultadoPrueba;
    private Switch interruptorBurbujas;
    private Switch interruptorAbrir;
    private Switch interruptorEscribir;
    private Switch interruptorAzar;
    private TextView notaMensajes;
    private SeekBar barraTamano;
    private TextView etiquetaTamano;
    private SeekBar barraVisibilidad;
    private TextView etiquetaVisibilidad;
    private EditText campoIntervalo;
    private EditText campoClicMs;
    private TextView textoCuantosClics;
    private boolean cargando;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                | WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN);

        LinearLayout raiz = vertical();
        raiz.setPadding(dp(16), dp(8), dp(16), dp(32));
        raiz.addView(parrafo("Tres burbujas hacen el recorrido por ti, en orden: "
                + "1 abre el comentario, 2 toca el campo y escribe tu mensaje, 3 pulsa Enviar."));

        construirPermiso(raiz);
        construirMensajes(raiz);
        construirBurbujas(raiz);
        construirClics(raiz);
        construirPrueba(raiz);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xFFF1F3F4);
        scroll.addView(raiz);
        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        refrescar();
    }

    private void refrescar() {
        cargando = true;
        boolean activo = servicioActivo();
        estadoPermiso.setText(activo
                ? "✅ Permiso activado."
                : "⚠️ Falta activarlo. Sin este permiso las burbujas no aparecen.");
        estadoPermiso.setTextColor(activo ? 0xFF188038 : 0xFFB3261E);
        botonPermiso.setText(activo ? "Abrir ajustes de accesibilidad" : "Activar permiso");
        interruptorBurbujas.setChecked(Preferencias.burbujaVisible(this));
        interruptorAbrir.setChecked(Preferencias.pasoActivo(this, 1));
        interruptorEscribir.setChecked(Preferencias.pasoActivo(this, 2));
        boolean azar = Preferencias.alAzar(this);
        interruptorAzar.setChecked(azar);
        pintarNotaMensajes(azar);
        int tamano = Preferencias.tamano(this);
        barraTamano.setProgress(tamano - Ajustes.TAMANO_MIN);
        etiquetaTamano.setText("Tamaño: " + tamano);
        int visibilidad = Preferencias.visibilidad(this);
        barraVisibilidad.setProgress(visibilidad);
        etiquetaVisibilidad.setText(textoVisibilidad(visibilidad));
        campoIntervalo.setText(String.valueOf(Preferencias.intervalo(this)));
        campoClicMs.setText(String.valueOf(Preferencias.intervaloClicMs(this)));
        int clics = Preferencias.puntosClic(this).size();
        textoCuantosClics.setText(clics == 0 ? "Aún no tienes botones de clic."
                : clics == 1 ? "Tienes 1 botón de clic." : "Tienes " + clics + " botones de clic.");
        pintarMensajes();
        cargando = false;
    }

    // ---------- 1. Permiso ----------

    private void construirPermiso(LinearLayout raiz) {
        LinearLayout permiso = tarjeta(raiz, "1. Activa el permiso");
        estadoPermiso = parrafo("");
        permiso.addView(estadoPermiso);
        botonPermiso = botonPrincipal("Activar permiso", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                abrir(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
            }
        });
        permiso.addView(botonPermiso);
        permiso.addView(nota("En Ajustes → Accesibilidad → Aplicaciones descargadas, activa «Mensaje Rápido».\n\n"
                + "Si sale «Configuración restringida»: entra por Ajustes → Aplicaciones → Mensaje Rápido, "
                + "toca ⋮ y elige «Permitir configuración restringida».\n\n"
                + "Si actualizaste la app y las burbujas no aparecen, apaga el permiso y vuelve a prenderlo."));
    }

    private boolean servicioActivo() {
        String activos = Settings.Secure.getString(getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (activos == null) {
            return false;
        }
        ComponentName yo = new ComponentName(this, BurbujaService.class);
        for (String nombre : activos.split(":")) {
            if (yo.equals(ComponentName.unflattenFromString(nombre))) {
                return true;
            }
        }
        return false;
    }

    // ---------- 2. Mensajes ----------

    private void construirMensajes(LinearLayout raiz) {
        LinearLayout mensajes = tarjeta(raiz, "2. Tus mensajes");
        interruptorAzar = interruptor(mensajes, "🎲 Enviar al azar", new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton b, boolean marcado) {
                if (!cargando) {
                    Preferencias.ponerAlAzar(MainActivity.this, marcado);
                }
                pintarNotaMensajes(marcado);
            }
        });
        notaMensajes = nota("");
        mensajes.addView(notaMensajes);
        listaMensajes = vertical();
        mensajes.addView(listaMensajes);
        mensajes.addView(botonPrincipal("+ Agregar mensaje", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                editarMensaje(-1);
            }
        }));
    }

    private void pintarNotaMensajes(boolean azar) {
        notaMensajes.setText(azar
                ? "Salen todos tus mensajes en orden al azar, sin repetir hasta que salgan todos. "
                        + "El ✓ se usa cuando apagas el azar."
                : "Toca un mensaje para elegirlo: ese es el que se envía (✓).");
    }

    private void pintarMensajes() {
        listaMensajes.removeAllViews();
        List<String> mensajes = Preferencias.mensajes(this);
        if (mensajes.isEmpty()) {
            listaMensajes.addView(nota("Aún no tienes mensajes. Agrega el primero."));
            return;
        }
        int actual = Geometria.limitar(Preferencias.indiceActual(this), 0, mensajes.size() - 1);
        for (int i = 0; i < mensajes.size(); i++) {
            final int indice = i;
            if (i > 0) {
                listaMensajes.addView(separador());
            }
            LinearLayout fila = new LinearLayout(this);
            fila.setOrientation(LinearLayout.HORIZONTAL);
            fila.setGravity(Gravity.CENTER_VERTICAL);
            fila.setPadding(0, dp(4), 0, dp(4));
            TextView texto = new TextView(this);
            texto.setText((i == actual ? "✓  " : "") + mensajes.get(i));
            texto.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            texto.setTextColor(i == actual ? 0xFF1565C0 : 0xFF202124);
            texto.setTypeface(i == actual ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            texto.setMaxLines(3);
            texto.setEllipsize(TextUtils.TruncateAt.END);
            texto.setPadding(0, dp(8), 0, dp(8));
            texto.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    Preferencias.ponerIndiceActual(MainActivity.this, indice);
                    pintarMensajes();
                }
            });
            fila.addView(texto, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            fila.addView(botonChico("Editar", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    editarMensaje(indice);
                }
            }));
            fila.addView(botonChico("Borrar", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    confirmarBorrar(indice);
                }
            }));
            listaMensajes.addView(fila);
        }
    }

    /** indice = -1 para uno nuevo. */
    private void editarMensaje(final int indice) {
        final List<String> mensajes = new ArrayList<String>(Preferencias.mensajes(this));
        final EditText campo = new EditText(this);
        campo.setHint("Escribe tu mensaje");
        campo.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        campo.setMinLines(2);
        campo.setMaxLines(8);
        if (indice >= 0 && indice < mensajes.size()) {
            campo.setText(mensajes.get(indice));
            campo.setSelection(campo.length());
        }
        FrameLayout marco = new FrameLayout(this);
        marco.setPadding(dp(20), dp(8), dp(20), 0);
        marco.addView(campo);

        AlertDialog dialogo = new AlertDialog.Builder(this)
                .setTitle(indice >= 0 ? "Editar mensaje" : "Nuevo mensaje")
                .setView(marco)
                .setPositiveButton("Guardar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int cual) {
                        String texto = campo.getText().toString().trim();
                        if (texto.isEmpty()) {
                            Toast.makeText(MainActivity.this, "El mensaje está vacío; no lo guardé.",
                                    Toast.LENGTH_SHORT).show();
                            return;
                        }
                        if (indice >= 0 && indice < mensajes.size()) {
                            mensajes.set(indice, texto);
                        } else {
                            mensajes.add(texto);
                            if (mensajes.size() == 1) {
                                Preferencias.ponerIndiceActual(MainActivity.this, 0);
                            }
                        }
                        Preferencias.guardarMensajes(MainActivity.this, mensajes);
                        pintarMensajes();
                    }
                })
                .setNegativeButton("Cancelar", null)
                .create();
        dialogo.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        dialogo.show();
        campo.requestFocus();
    }

    private void confirmarBorrar(final int indice) {
        final List<String> mensajes = new ArrayList<String>(Preferencias.mensajes(this));
        if (indice < 0 || indice >= mensajes.size()) {
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("¿Borrar este mensaje?")
                .setMessage(mensajes.get(indice))
                .setPositiveButton("Borrar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int cual) {
                        int actual = Preferencias.indiceActual(MainActivity.this);
                        mensajes.remove(indice);
                        if (indice < actual) {
                            Preferencias.ponerIndiceActual(MainActivity.this, actual - 1);
                        } else if (indice == actual) {
                            Preferencias.ponerIndiceActual(MainActivity.this, 0);
                        }
                        Preferencias.guardarMensajes(MainActivity.this, mensajes);
                        pintarMensajes();
                    }
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    // ---------- 3. Burbujas ----------

    private void construirBurbujas(LinearLayout raiz) {
        LinearLayout tarjeta = tarjeta(raiz, "3. Las burbujas");
        tarjeta.addView(nota("Arrastra cada una a su lugar en TikTok:\n"
                + "1 · Abrir → encima de «Agrega un comentario...»\n"
                + "2 · Escribir → encima del campo de texto\n"
                + "3 · Enviar → encima del botón Enviar\n\n"
                + "Toca la 3 para hacer el recorrido una vez. Si el campo ya está abierto, se salta la 1 y la 2.\n\n"
                + "Toca el botón ☰ para abrir el panel: ▶ ⏸ ⏹ de mensajes y de clics, "
                + "+ Clic / − Clic, cambiar mensaje, ocultar o cerrar todo. Toca ☰ otra vez para cerrarlo.\n\n"
                + "Si quitas Mensaje Rápido de recientes, todo se cierra."));

        interruptorBurbujas = interruptor(tarjeta, "Mostrar burbujas", new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton b, boolean marcado) {
                if (!cargando) {
                    Preferencias.ponerBurbujaVisible(MainActivity.this, marcado);
                }
            }
        });
        interruptorAbrir = interruptor(tarjeta, "Usar la 1 · Abrir", new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton b, boolean marcado) {
                if (!cargando) {
                    Preferencias.ponerPasoActivo(MainActivity.this, 1, marcado);
                }
            }
        });
        interruptorEscribir = interruptor(tarjeta, "Usar la 2 · Escribir",
                new CompoundButton.OnCheckedChangeListener() {
                    @Override
                    public void onCheckedChanged(CompoundButton b, boolean marcado) {
                        if (!cargando) {
                            Preferencias.ponerPasoActivo(MainActivity.this, 2, marcado);
                        }
                    }
                });

        etiquetaTamano = parrafo("Tamaño");
        tarjeta.addView(etiquetaTamano);
        barraTamano = new SeekBar(this);
        barraTamano.setMax(Ajustes.TAMANO_MAX - Ajustes.TAMANO_MIN);
        barraTamano.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar barra, int progreso, boolean delUsuario) {
                int tamano = Ajustes.TAMANO_MIN + progreso;
                etiquetaTamano.setText("Tamaño: " + tamano);
                if (delUsuario) {
                    Preferencias.ponerTamano(MainActivity.this, tamano);
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar barra) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar barra) {
            }
        });
        tarjeta.addView(barraTamano);

        etiquetaVisibilidad = parrafo("Visibilidad");
        tarjeta.addView(etiquetaVisibilidad);
        barraVisibilidad = new SeekBar(this);
        barraVisibilidad.setMax(100);
        barraVisibilidad.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar barra, int progreso, boolean delUsuario) {
                etiquetaVisibilidad.setText(textoVisibilidad(progreso));
                if (delUsuario) {
                    Preferencias.ponerVisibilidad(MainActivity.this, progreso);
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar barra) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar barra) {
            }
        });
        tarjeta.addView(barraVisibilidad);

        LinearLayout filaIntervalo = new LinearLayout(this);
        filaIntervalo.setOrientation(LinearLayout.HORIZONTAL);
        filaIntervalo.setGravity(Gravity.CENTER_VERTICAL);
        filaIntervalo.addView(parrafo("Enviar cada"));
        campoIntervalo = new EditText(this);
        campoIntervalo.setInputType(InputType.TYPE_CLASS_NUMBER);
        campoIntervalo.setEms(4);
        campoIntervalo.setGravity(Gravity.CENTER);
        campoIntervalo.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                if (!cargando) {
                    Preferencias.ponerIntervalo(MainActivity.this, s.toString());
                }
            }
        });
        campoIntervalo.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            @Override
            public void onFocusChange(View v, boolean conFoco) {
                if (!conFoco) {
                    cargando = true;
                    campoIntervalo.setText(String.valueOf(Preferencias.intervalo(MainActivity.this)));
                    cargando = false;
                }
            }
        });
        filaIntervalo.addView(campoIntervalo);
        filaIntervalo.addView(parrafo("segundos"));
        tarjeta.addView(filaIntervalo);
        tarjeta.addView(nota("Entre " + Ajustes.INTERVALO_MIN + " y " + Ajustes.INTERVALO_MAX + " segundos. "
                + "TikTok puede limitar comentarios repetidos si van muy seguido."));
    }

    // ---------- Clics ----------

    private void construirClics(LinearLayout raiz) {
        LinearLayout tarjeta = tarjeta(raiz, "4. Botones de clic");
        tarjeta.addView(nota("Créalos con «+ Clic» en el panel ☰ y arrástralos a donde quieres que toque. "
                + "Todos tocan a la vez. Mientras el panel está abierto, mientras tocas una burbuja o mientras "
                + "se envía un mensaje, esperan; después siguen solos. Mientras dan clics, Android corta los "
                + "toques que hagas en otras partes de la pantalla.\n\n"
                + "El aro del botón parpadea en rojo cada vez que salen toques. Si deja de parpadear, en "
                + "unos segundos sale un aviso que dice por qué están en espera."));
        textoCuantosClics = parrafo("");
        tarjeta.addView(textoCuantosClics);
        LinearLayout fila = new LinearLayout(this);
        fila.setOrientation(LinearLayout.HORIZONTAL);
        fila.setGravity(Gravity.CENTER_VERTICAL);
        fila.addView(parrafo("Clic cada"));
        campoClicMs = new EditText(this);
        campoClicMs.setInputType(InputType.TYPE_CLASS_NUMBER);
        campoClicMs.setEms(5);
        campoClicMs.setGravity(Gravity.CENTER);
        campoClicMs.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                if (!cargando) {
                    Preferencias.ponerIntervaloClicMs(MainActivity.this, s.toString());
                }
            }
        });
        campoClicMs.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            @Override
            public void onFocusChange(View v, boolean conFoco) {
                if (!conFoco) {
                    cargando = true;
                    campoClicMs.setText(String.valueOf(Preferencias.intervaloClicMs(MainActivity.this)));
                    cargando = false;
                }
            }
        });
        fila.addView(campoClicMs);
        fila.addView(parrafo("ms"));
        tarjeta.addView(fila);
        tarjeta.addView(nota("Mínimo " + Ajustes.CLIC_MIN_MS + " ms (unos " + (1000 / Ajustes.CLIC_MIN_MS)
                + " toques por segundo). Por debajo de unos 80 ms muchas apps juntan los toques y no los "
                + "cuentan: si TikTok no te los cuenta, pon 80 ms o más. TikTok también puede notar toques "
                + "tan rápidos y limitarlos."));
        tarjeta.addView(botonChico("Quitar todos los botones de clic", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Preferencias.guardarPuntosClic(MainActivity.this, new ArrayList<int[]>());
                refrescar();
            }
        }));
    }

    private static String textoVisibilidad(int porcentaje) {
        return porcentaje == 0 ? "Visibilidad: 0 % (invisible, sigue funcionando)" : "Visibilidad: " + porcentaje + " %";
    }

    // ---------- 4. Prueba ----------

    private void construirPrueba(LinearLayout raiz) {
        LinearLayout prueba = tarjeta(raiz, "5. Pruébala aquí");
        prueba.addView(nota("No le llega a nadie. Pon la 3 encima del botón «Enviar» de abajo, "
                + "toca el campo de prueba y luego toca la 3."));
        LinearLayout filaPrueba = new LinearLayout(this);
        filaPrueba.setOrientation(LinearLayout.HORIZONTAL);
        filaPrueba.setGravity(Gravity.CENTER_VERTICAL);
        campoPrueba = new EditText(this);
        campoPrueba.setHint("Campo de prueba");
        campoPrueba.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        campoPrueba.setMaxLines(4);
        filaPrueba.addView(campoPrueba, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button enviarPrueba = new Button(this);
        enviarPrueba.setText("Enviar");
        enviarPrueba.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                recibirPrueba();
            }
        });
        filaPrueba.addView(enviarPrueba);
        prueba.addView(filaPrueba);
        resultadoPrueba = nota("Aquí verás lo que se envíe.");
        prueba.addView(resultadoPrueba);
    }

    private void recibirPrueba() {
        String texto = campoPrueba.getText().toString().trim();
        if (texto.isEmpty()) {
            return;
        }
        resultadoPrueba.setText("✅ Llegó: «" + texto + "»");
        resultadoPrueba.setTextColor(0xFF188038);
        campoPrueba.setText("");
    }

    // ---------- Piezas de la pantalla ----------

    private Switch interruptor(LinearLayout padre, String texto, CompoundButton.OnCheckedChangeListener oyente) {
        Switch s = new Switch(this);
        s.setText(texto);
        s.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        s.setPadding(0, dp(8), 0, dp(8));
        s.setOnCheckedChangeListener(oyente);
        padre.addView(s);
        return s;
    }

    private LinearLayout vertical() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private LinearLayout tarjeta(LinearLayout padre, String titulo) {
        LinearLayout t = vertical();
        GradientDrawable fondo = new GradientDrawable();
        fondo.setColor(Color.WHITE);
        fondo.setCornerRadius(dp(12));
        t.setBackground(fondo);
        t.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        padre.addView(t, lp);
        TextView encabezado = new TextView(this);
        encabezado.setText(titulo);
        encabezado.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        encabezado.setTypeface(Typeface.DEFAULT_BOLD);
        encabezado.setTextColor(0xFF202124);
        encabezado.setPadding(0, 0, 0, dp(6));
        t.addView(encabezado);
        return t;
    }

    private TextView parrafo(String s) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        t.setTextColor(0xFF3C4043);
        t.setPadding(0, dp(4), 0, dp(4));
        return t;
    }

    private TextView nota(String s) {
        TextView t = parrafo(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        t.setTextColor(0xFF5F6368);
        return t;
    }

    private Button botonPrincipal(String s, View.OnClickListener accion) {
        Button b = new Button(this, null, 0, android.R.style.Widget_Material_Button_Colored);
        b.setText(s);
        b.setOnClickListener(accion);
        return b;
    }

    private Button botonChico(String s, View.OnClickListener accion) {
        Button b = new Button(this, null, android.R.attr.borderlessButtonStyle);
        b.setText(s);
        b.setTextColor(0xFF1565C0);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(8), 0, dp(8), 0);
        b.setOnClickListener(accion);
        return b;
    }

    private View separador() {
        View v = new View(this);
        v.setBackgroundColor(0xFFE8EAED);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(1))));
        return v;
    }

    private void abrir(Intent intent) {
        try {
            startActivity(intent);
        } catch (RuntimeException e) {
            Toast.makeText(this, "No pude abrir los ajustes.", Toast.LENGTH_SHORT).show();
        }
    }

    private int dp(int valor) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, valor,
                getResources().getDisplayMetrics()));
    }
}
