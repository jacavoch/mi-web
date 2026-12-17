package com.mensajerapido;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.view.View;

/**
 * Una burbuja numerada: 1 Abrir (verde), 2 Escribir (naranja), 3 Enviar (azul, con la flecha).
 * Con visibilidad 0 no se ve, pero sigue recibiendo toques.
 */
final class VistaBurbuja extends View {

    static final int ESTADO_NADA = 0;
    static final int ESTADO_REPITIENDO = 1;
    static final int ESTADO_PAUSADA = 2;

    private static final int[] COLORES = {0xFF43A047, 0xFFFB8C00, 0xFF1E88E5};

    private final int numero;
    private final float densidad;
    private final Paint sombra = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fondo = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borde = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint blanco = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint numeroPintura = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint punto = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path flecha = new Path();
    private int estado = ESTADO_NADA;

    VistaBurbuja(Context contexto, int numero) {
        super(contexto);
        this.numero = numero;
        densidad = contexto.getResources().getDisplayMetrics().density;
        sombra.setColor(0x40000000);
        fondo.setColor(COLORES[Math.max(0, Math.min(2, numero - 1))]);
        borde.setColor(0xFFFFFFFF);
        borde.setStyle(Paint.Style.STROKE);
        borde.setStrokeWidth(2f * densidad);
        blanco.setColor(0xFFFFFFFF);
        numeroPintura.setColor(0xFFFFFFFF);
        numeroPintura.setTypeface(Typeface.DEFAULT_BOLD);
        numeroPintura.setTextAlign(Paint.Align.CENTER);
        String[] nombres = {"Abrir", "Escribir", "Enviar"};
        setContentDescription("Mensaje Rápido, burbuja " + numero + ": " + nombres[Math.max(0, Math.min(2, numero - 1))]);
    }

    /** 0 = invisible (sigue funcionando), 100 = se ve completa. */
    void ponerVisibilidad(int porcentaje) {
        setAlpha(Ajustes.visibilidad(porcentaje) / 100f);
    }

    void ponerEstado(int nuevo) {
        if (estado != nuevo) {
            estado = nuevo;
            invalidate();
        }
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float cx = getWidth() / 2f;
        float cy = getHeight() / 2f;
        float radio = Math.min(getWidth(), getHeight()) / 2f - 3f * densidad;
        canvas.drawCircle(cx, cy + 1.5f * densidad, radio, sombra);
        canvas.drawCircle(cx, cy, radio, fondo);
        canvas.drawCircle(cx, cy, radio - borde.getStrokeWidth() / 2f, borde);

        if (numero == 3) {
            dibujarFlecha(canvas, cx, cy, radio);
            dibujarNumeroChico(canvas, radio);
        } else {
            numeroPintura.setTextSize(radio * 1.1f);
            float base = cy - (numeroPintura.descent() + numeroPintura.ascent()) / 2f;
            canvas.drawText(String.valueOf(numero), cx, base, numeroPintura);
        }

        if (estado != ESTADO_NADA) {
            punto.setColor(estado == ESTADO_REPITIENDO ? 0xFFE53935 : 0xFFFDD835);
            float r = Math.max(4f * densidad, radio * 0.22f);
            canvas.drawCircle(cx + radio * 0.72f, cy - radio * 0.72f, r, punto);
            canvas.drawCircle(cx + radio * 0.72f, cy - radio * 0.72f, r, borde);
        }
    }

    /** Ícono "enviar" de Material (caja de 24 unidades). */
    private void dibujarFlecha(Canvas canvas, float cx, float cy, float radio) {
        float lado = radio * 1.0f;
        float s = lado / 24f;
        float ox = cx - lado / 2f + 1.2f * s;
        float oy = cy - lado / 2f;
        flecha.reset();
        flecha.moveTo(ox + 2.01f * s, oy + 21f * s);
        flecha.lineTo(ox + 23f * s, oy + 12f * s);
        flecha.lineTo(ox + 2.01f * s, oy + 3f * s);
        flecha.lineTo(ox + 2f * s, oy + 10f * s);
        flecha.lineTo(ox + 17f * s, oy + 12f * s);
        flecha.lineTo(ox + 2f * s, oy + 14f * s);
        flecha.close();
        canvas.drawPath(flecha, blanco);
    }

    /** Un "3" pequeño abajo a la izquierda, para que se note el orden. */
    private void dibujarNumeroChico(Canvas canvas, float radio) {
        float cx = getWidth() / 2f - radio * 0.62f;
        float cy = getHeight() / 2f + radio * 0.62f;
        float r = Math.max(6f * densidad, radio * 0.3f);
        canvas.drawCircle(cx, cy, r, fondo);
        canvas.drawCircle(cx, cy, r, borde);
        numeroPintura.setTextSize(r * 1.3f);
        float base = cy - (numeroPintura.descent() + numeroPintura.ascent()) / 2f;
        canvas.drawText("3", cx, base, numeroPintura);
    }
}
