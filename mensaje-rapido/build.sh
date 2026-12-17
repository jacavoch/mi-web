#!/bin/bash
# Compila Mensaje Rápido sin Gradle: aapt -> javac -> dx -> aapt -> zipalign -> apksigner.
set -euo pipefail
cd "$(dirname "$0")"

AJ=/usr/lib/android-sdk/platforms/android-23/android.jar
SALIDA=build/MensajeRapido.apk
FIRMA=firma/mensaje-rapido.jks

limpio() { grep -v '^Picked up' || true; }

rm -rf build/gen build/obj build/apk "$SALIDA"
mkdir -p build/gen build/obj build/apk firma

echo "1/6 Recursos (R.java)"
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$AJ"

echo "2/6 Java"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -Xlint:all,-options -Werror \
  -d build/obj $(find src build/gen -name '*.java') 2>&1 | limpio
test "${PIPESTATUS[0]}" -eq 0

echo "3/6 Dex"
dalvik-exchange --dex --output=build/apk/classes.dex build/obj 2>&1 | limpio

echo "4/6 Empaquetar"
# -0 arsc: resources.arsc sin comprimir (obligatorio desde Android 11 para apps con target 30+).
aapt package -f -0 arsc -M AndroidManifest.xml -S res -I "$AJ" -F build/apk/paquete.apk
# Permiso para tocar la pantalla (canPerformGestures), que este aapt no conoce: ver parchear_gestos.py.
python3 parchear_gestos.py build/apk/paquete.apk build/apk/sin-firmar.apk
(cd build/apk && aapt add sin-firmar.apk classes.dex > /dev/null)

echo "5/6 Alinear"
zipalign -f -p 4 build/apk/sin-firmar.apk build/apk/alineado.apk

echo "6/6 Firmar"
if [ ! -f "$FIRMA" ]; then
  # La misma llave debe firmar todas las versiones para poder actualizar la app encima.
  head -c 18 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' > firma/clave.txt
  keytool -genkeypair -keystore "$FIRMA" -storepass "$(cat firma/clave.txt)" -keypass "$(cat firma/clave.txt)" \
    -alias mensaje-rapido -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mensaje Rapido" 2>&1 | limpio
fi
apksigner sign --ks "$FIRMA" --ks-pass "file:firma/clave.txt" --out "$SALIDA" build/apk/alineado.apk 2>&1 | limpio
rm -f "$SALIDA.idsig"

# Comprobaciones: firma, alineación, resources.arsc sin comprimir y el permiso de gestos en su lugar.
apksigner verify "$SALIDA" 2>&1 | limpio
zipalign -c -p 4 "$SALIDA"
unzip -v "$SALIDA" resources.arsc | grep " Stored " > /dev/null
aapt dump xmltree "$SALIDA" res/xml/servicio_accesibilidad.xml | grep "(0x0101050d)=(type 0x12)0xffffffff" > /dev/null
echo "Listo: $SALIDA ($(du -h "$SALIDA" | cut -f1))"
