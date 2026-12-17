# Mensaje Rápido (Android)

App de uso personal para el celular. Escribe un mensaje guardado en el campo de texto que elijas y lo envía sola. Está pensada para los comentarios de un LIVE de TikTok: puede repetir el mensaje cada cierto tiempo y tiene botones de clic automático que tocan un punto de la pantalla una y otra vez.

- **Versión:** 1.5 · Android 7.0 o más nuevo.
- **Descargar:** [MensajeRapido.apk](MensajeRapido.apk)
- No usa internet ni pide otros permisos: solo el servicio de accesibilidad, que es lo que le deja escribir y tocar la pantalla.

Esta carpeta es independiente de la web: no se usa en ninguna página de mi-web.

## Instalar

1. Descarga `MensajeRapido.apk` en el celular y ábrelo. Si Android lo pide, permite instalar apps de esa fuente.
2. Abre **Mensaje Rápido** y toca el botón para ir a los ajustes de accesibilidad. Activa **Mensaje Rápido**.
3. Si sale **«Configuración restringida»**: ve a **Ajustes → Aplicaciones → Mensaje Rápido → ⋮** (arriba a la derecha) → **Permitir configuración restringida**, y vuelve a activar el permiso. Si ahí no aparece **⋮**, desde un computador con ADB:

   ```
   adb shell appops set com.mensajerapido ACCESS_RESTRICTED_SETTINGS allow
   ```

4. **Al actualizar**, instala la versión nueva encima de la anterior. Si algo no responde, apaga y vuelve a prender el permiso de accesibilidad.

## Usar

- **Mensajes:** en la app guardas uno o varios; el que tiene ✓ es el que se envía. Ahí también eliges cada cuántos segundos se repite (de 2 a 3600).
- **🎲 Al azar:** con el interruptor «🎲 Enviar al azar» de la app, o «🎲 Al azar» en el panel ☰, cada envío saca uno de tus mensajes guardados. Salen todos en orden al azar antes de que se repita alguno, y nunca el mismo dos veces seguidas. Si un envío falla, ese mensaje sale primero en el siguiente. Con el azar apagado se envía el ✓.
- **Burbujas 1, 2 y 3:** arrástralas encima de «Agrega un comentario...» (1 · Abrir), del campo de texto (2 · Escribir) y del botón de enviar (3 · Enviar). Al enviar, la app toca la 1, luego la 2, escribe el mensaje y toca la 3. Si el campo ya está abierto, se salta la 1 y la 2. Tocar la burbuja 3 envía el mensaje una vez.
- **Botón ☰:** un toque abre el panel y otro lo cierra. En el panel están ▶ ⏸ ⏹ de los mensajes y de los clics, + Clic / − Clic, el cambio de mensaje, el interruptor 🎲 Al azar, ocultar o mostrar las burbujas, abrir la app y cerrar todo.
- **Botones de clic:** se crean con «+ Clic» y se arrastran a donde deben tocar. Todos tocan su centro a la vez, cada tantos milisegundos (mínimo 40; con menos de unos 80 ms muchas apps no cuentan los toques). Esperan mientras el panel está abierto, mientras tocas una burbuja y mientras se envía un mensaje; después siguen solos.
  - El aro del botón **parpadea en rojo** cada vez que salen toques.
  - Si se quedan quietos sin razón, en unos segundos sale un aviso que dice por qué.
- **Cerrar:** al quitar Mensaje Rápido de las apps recientes se apaga por completo (burbujas, mensajes y clics).

TikTok puede limitar o no contar los toques muy rápidos o automáticos.

## Compilar

Se compila sin Gradle, con las herramientas de Android que trae Ubuntu o Debian:

```
sudo apt install aapt dalvik-exchange zipalign apksigner libandroid-23-java junit4 openjdk-21-jdk-headless python3
```

1. **La llave de firma no está en el repositorio** (el repositorio es público). Copia tu carpeta `firma/` (con `mensaje-rapido.jks` y `clave.txt`) dentro de esta carpeta. Sin ella, `build.sh` crea una llave nueva y el APK nuevo no se instala encima del que ya tienes: habría que desinstalar el anterior primero.
2. Pruebas de la lógica: `./test.sh`
3. Compilar y firmar: `./build.sh` → queda en `build/MensajeRapido.apk`

`build/` y `firma/` están en el `.gitignore` de esta carpeta para que nunca se suban.

## Qué hay en la carpeta

| Archivo o carpeta | Qué es |
|---|---|
| `MensajeRapido.apk` | La app lista para instalar (versión 1.5) |
| `src/com/mensajerapido/` | El código: `BurbujaService` (burbujas, panel, envío y clics), `MainActivity` (pantalla de ajustes) y la lógica pura (`Sorteo`, `Clics`, `Recorrido`, `Repeticion`, `Ajustes`…) |
| `test/` | Pruebas JUnit de la lógica pura |
| `res/` | Íconos, textos y la configuración del servicio de accesibilidad |
| `AndroidManifest.xml` | Paquete `com.mensajerapido`, versión y servicio |
| `build.sh` | Compila, alinea, firma y revisa el APK |
| `test.sh` | Corre las pruebas |
| `parchear_gestos.py` | Agrega al APK el permiso para tocar la pantalla (`canPerformGestures`), que el `aapt` de Ubuntu no conoce |
| `herramientas/iconos.py` | Vuelve a dibujar los íconos: `python3 herramientas/iconos.py res vista.png` (necesita `cairocffi`) |
| `herramientas/mutaciones.py` | Comprueba que las pruebas atrapan cambios en la lógica: `python3 herramientas/mutaciones.py .` |

## Cambios de la 1.5

- 🎲 **Al azar:** interruptor en la app y en el panel ☰. Cada envío saca uno de tus mensajes guardados: todos antes de repetir y nunca el mismo dos veces seguidas.

## Cambios de la 1.4

- El panel ☰ se abre con un solo toque y se cierra con otro.
- Al terminar cada envío, los clics vuelven a arrancar de inmediato. Si el motor de clics se para, se vuelve a prender solo y lo avisa. Un envío que se traba más de 20 segundos se suelta.
- ▶ de Clics siempre los reinicia.
- El aro de los botones de clic parpadea en rojo al tocar, y sale un aviso si los clics se quedan en espera.
