package com.mensajerapido;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;

/** El botón del panel: ☰ cuando está cerrado, ✕ cuando está abierto. Siempre se ve. */
final class VistaAsa extends View {

    private final float densidad;
    private final Paint fondo = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borde = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint linea = new Paint(Paint.ANTI_ALIAS_FLAG);
    private boolean abierto;

    VistaAsa(Context contexto) {
        super(contexto);
        densidad = contexto.getResources().getDisplayMetrics().density;
        fondo.setColor(0xE6323232);
        borde.setColor(0xFFFFFFFF);
        borde.setStyle(Paint.Style.STROKE);
        borde.setStrokeWidth(1.5f * densidad);
        linea.setColor(0xFFFFFFFF);
        linea.setStrokeWidth(2.5f * densidad);
        linea.setStrokeCap(Paint.Cap.ROUND);
        setContentDescription("Panel de Mensaje Rápido");
    }

    void ponerAbierto(boolean nuevo) {
        if (abierto != nuevo) {
            abierto = nuevo;
            invalidate();
        }
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float cx = getWidth() / 2f;
        float cy = getHeight() / 2f;
        float radio = Math.min(getWidth(), getHeight()) / 2f - 2f * densidad;
        canvas.drawCircle(cx, cy, radio, fondo);
        canvas.drawCircle(cx, cy, radio - borde.getStrokeWidth() / 2f, borde);
        float m = radio * 0.42f;
        if (abierto) {
            canvas.drawLine(cx - m, cy - m, cx + m, cy + m, linea);
            canvas.drawLine(cx - m, cy + m, cx + m, cy - m, linea);
        } else {
            float sep = radio * 0.3f;
            canvas.drawLine(cx - m, cy - sep, cx + m, cy - sep, linea);
            canvas.drawLine(cx - m, cy, cx + m, cy, linea);
            canvas.drawLine(cx - m, cy + sep, cx + m, cy + sep, linea);
        }
    }
}
