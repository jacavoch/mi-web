"""Activa android:canPerformGestures (API 24) en la configuración del servicio de accesibilidad.

El aapt de los paquetes de Ubuntu solo conoce los atributos de Android 6 (API 23). Por eso el XML usa
android:canRequestFilterKeyEvents (0x010103d9) como marcador de posición y aquí se cambia su ID por el de
android:canPerformGestures (0x0101050d, de frameworks/base/core/res/res/values/public.xml en AOSP 7.0).
Android lee estos atributos por su ID. El nuevo ID sigue siendo el mayor del elemento, así que el orden
(que Android exige ordenado) se conserva.

Uso: python3 parchear_gestos.py entrada.apk salida.apk
"""
import struct
import sys
import zipfile

ENTRADA = "res/xml/servicio_accesibilidad.xml"
MARCADOR = 0x010103D9  # android:canRequestFilterKeyEvents
GESTOS = 0x0101050D    # android:canPerformGestures
TIPO_XML = 0x0003
TIPO_MAPA_DE_RECURSOS = 0x0180


def parchear(datos: bytes) -> bytes:
    tipo, tam_cabecera, tam_total = struct.unpack_from("<HHI", datos, 0)
    if tipo != TIPO_XML or tam_total != len(datos):
        raise SystemExit("no es un XML binario de Android")
    pos = tam_cabecera
    while pos < len(datos):
        tipo, cabecera, tam = struct.unpack_from("<HHI", datos, pos)
        if tipo == TIPO_MAPA_DE_RECURSOS:
            cuantos = (tam - cabecera) // 4
            ids = list(struct.unpack_from("<%dI" % cuantos, datos, pos + cabecera))
            if ids.count(MARCADOR) != 1:
                raise SystemExit("el marcador de posición debe aparecer exactamente una vez")
            if any(i >= GESTOS for i in ids if i != MARCADOR):
                raise SystemExit("hay un atributo con ID mayor: el orden se dañaría")
            ids[ids.index(MARCADOR)] = GESTOS
            nuevo = bytearray(datos)
            struct.pack_into("<%dI" % cuantos, nuevo, pos + cabecera, *ids)
            return bytes(nuevo)
        pos += tam
    raise SystemExit("no encontré el mapa de recursos")


def main(apk_entrada: str, apk_salida: str) -> None:
    with zipfile.ZipFile(apk_entrada) as zin, zipfile.ZipFile(apk_salida, "w") as zout:
        encontrado = False
        for info in zin.infolist():
            datos = zin.read(info.filename)
            if info.filename == ENTRADA:
                datos = parchear(datos)
                encontrado = True
            # Se respeta si cada archivo iba comprimido o no (resources.arsc debe ir sin comprimir).
            zout.writestr(info, datos, compress_type=info.compress_type)
    if not encontrado:
        raise SystemExit("no encontré " + ENTRADA)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
