package com.mensajerapido;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.View;

/** Un botón de clic: una mira morada. Toca justo en su centro. */
final class VistaClic extends View {

    private final int numero;
    private final float densidad;
    private final Paint relleno = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint aro = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint mira = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint centro = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint texto = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint destello = new Paint(Paint.ANTI_ALIAS_FLAG);
    private boolean activo;
    private long ultimoPulso = -1000;

    VistaClic(Context contexto, int numero) {
        super(contexto);
        this.numero = numero;
        densidad = contexto.getResources().getDisplayMetrics().density;
        relleno.setColor(0x558E24AA);
        aro.setColor(0xFF8E24AA);
        aro.setStyle(Paint.Style.STROKE);
        aro.setStrokeWidth(3f * densidad);
        mira.setColor(0xFFFFFFFF);
        mira.setStrokeWidth(1.5f * densidad);
        centro.setColor(0xFF8E24AA);
        texto.setColor(0xFFFFFFFF);
        texto.setTypeface(Typeface.DEFAULT_BOLD);
        texto.setTextAlign(Paint.Align.CENTER);
        destello.setColor(0xFFE53935);
        destello.setStyle(Paint.Style.STROKE);
        destello.setStrokeWidth(5f * densidad);
        setContentDescription("Mensaje Rápido, botón de clic " + numero);
    }

    void ponerVisibilidad(int porcentaje) {
        setAlpha(Ajustes.visibilidad(porcentaje) / 100f);
    }

    /** Mientras da clics, el centro se pone rojo. */
    void ponerActivo(boolean nuevo) {
        if (activo != nuevo) {
            activo = nuevo;
            centro.setColor(activo ? 0xFFE53935 : 0xFF8E24AA);
            invalidate();
        }
    }

    /** Un destello rojo cada vez que salen toques: así se ve que está tocando. */
    void pulso() {
        ultimoPulso = SystemClock.uptimeMillis();
        invalidate();
        postInvalidateDelayed(90);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float cx = getWidth() / 2f;
        float cy = getHeight() / 2f;
        float radio = Math.min(getWidth(), getHeight()) / 2f - 3f * densidad;
        canvas.drawCircle(cx, cy, radio, relleno);
        canvas.drawCircle(cx, cy, radio, aro);
        if (SystemClock.uptimeMillis() - ultimoPulso < 90) {
            canvas.drawCircle(cx, cy, radio - destello.getStrokeWidth() / 2f, destello);
        }
        canvas.drawLine(cx - radio, cy, cx + radio, cy, mira);
        canvas.drawLine(cx, cy - radio, cx, cy + radio, mira);
        canvas.drawCircle(cx, cy, Math.max(3f * densidad, radio * 0.16f), centro);
        float r = Math.max(6f * densidad, radio * 0.32f);
        float bx = cx - radio * 0.62f;
        float by = cy - radio * 0.62f;
        canvas.drawCircle(bx, by, r, centro);
        texto.setTextSize(r * 1.3f);
        canvas.drawText(String.valueOf(numero), bx, by - (texto.descent() + texto.ascent()) / 2f, texto);
    }
}
