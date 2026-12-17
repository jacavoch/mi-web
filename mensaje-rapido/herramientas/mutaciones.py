"""Chequeo de mutaciones: cada cambio realista en el código debe hacer fallar al menos una prueba."""
import pathlib, shutil, subprocess, sys, tempfile

PROYECTO = pathlib.Path(sys.argv[1])
CP = "/usr/share/java/junit4.jar:/usr/share/java/hamcrest-core.jar"
MUT = [
    ("sin lista de prohibidas", "BotonEnviar.java",
     "if (tieneProhibida(palabrasTexto) || tieneProhibida(palabrasDescripcion) || tieneProhibida(palabrasId)) {", "if (false) {"),
    ("ID por subcadena", "BotonEnviar.java", "if (VERBOS_ID.contains(w)) {", "if (w.contains(\"send\")) {"),
    ("texto largo con coincidencia parcial", "BotonEnviar.java",
     "puntajeEtiqueta(palabrasTexto, 3, false)", "puntajeEtiqueta(palabrasTexto, 6, true)"),
    ("parcial sin límite de palabras", "BotonEnviar.java", "if (permiteParcial && p.size() <= 4) {", "if (true) {"),
    ("ignora la fila", "BotonEnviar.java", "(mismaFila(campo, boton) ? 1_000_000_000L : 0L)", "0L"),
    ("ignora la distancia", "BotonEnviar.java", "- distancia;", ";"),
    ("tolerancia sin tope", "BotonEnviar.java", "Math.min(altoCampo / 2, 100)", "altoCampo / 2"),
    ("cualquier contenedor", "BotonEnviar.java", "areaAncestro <= areaNodo * 9", "true"),
    ("acepta área cero", "BotonEnviar.java", "areaNodo > 0 && ", ""),
    ("sin quitar tildes", "BotonEnviar.java", '.replaceAll("\\\\p{M}+", "")', ""),
    ("sin separar camelCase", "BotonEnviar.java", '.replaceAll("([\\\\p{Ll}\\\\p{N}])(\\\\p{Lu})", "$1 $2")', ""),
    ("exacta fuerte igual a parcial", "BotonEnviar.java", "return 100;", "return 50;"),
    ("lista: vacía si hay daño", "Lista.java", "                break;\n            }\n            res.add", "                return new ArrayList<String>();\n            }\n            res.add"),
    ("lista: sin largo", "Lista.java", "sb.append(t.length()).append(':').append(t);", "sb.append(t).append(':');"),
    ("menú siempre abajo", "Geometria.java",
     "(abajo + altoMenu <= altoPantalla - margen) ? abajo : yBurbuja - margen - altoMenu", "abajo"),
    ("menú sin centrar", "Geometria.java", "xBurbuja + anchoBurbuja / 2 - anchoMenu / 2", "xBurbuja"),
    ("limitar al revés", "Geometria.java", "if (max < min) {\n            return min;", "if (max < min) {\n            return max;"),
    ("texto suelto siempre confiable", "BotonEnviar.java", "return esBoton || mismaFila(campo, boton);", "return true;"),
    ("botones no cuentan", "BotonEnviar.java", 'boolean esBoton = clase != null && clase.endsWith("Button");', "boolean esBoton = false;"),
    ("descripción no cuenta", "BotonEnviar.java", "if (puntaje(null, descripcion, idRecurso) > 0) {", "if (false) {"),
    ("fila no cuenta en confiable", "BotonEnviar.java", "return esBoton || mismaFila(campo, boton);", "return esBoton;"),
    ("play doble", "Repeticion.java", "if (estado == Estado.REPITIENDO) {\n            return false;\n        }\n        estado = Estado.REPITIENDO;", "estado = Estado.REPITIENDO;"),
    ("pausa borra la cuenta", "Repeticion.java", "            estado = Estado.PAUSADA;\n", "            estado = Estado.PAUSADA;\n            enviados = 0;\n"),
    ("stop no reinicia", "Repeticion.java", "        estado = Estado.DETENIDA;\n        enviados = 0;", "        estado = Estado.DETENIDA;"),
    ("pausa desde detenida", "Repeticion.java", "    void pausar() {\n        if (estado == Estado.REPITIENDO) {", "    void pausar() {\n        if (true) {"),
    ("cuenta envíos sueltos", "Repeticion.java", "if (estado != Estado.DETENIDA) {\n            enviados++;", "if (true) {\n            enviados++;"),
    ("intervalo sin mínimo", "Ajustes.java", "if (valor < min) {\n            return min;\n        }", ""),
    ("intervalo sin máximo", "Ajustes.java", "valor > max ? max : (int) valor", "(int) valor"),
    ("intervalo sin recortar espacios", "Ajustes.java", "String t = texto.trim();", "String t = texto;"),
    ("intervalo inválido usa mínimo", "Ajustes.java", "? max : defecto;", "? max : min;"),
    ("tamaño sin límites", "Ajustes.java", "Geometria.limitar(dp, TAMANO_MIN, TAMANO_MAX)", "dp"),
    ("visibilidad sin límites", "Ajustes.java", "Geometria.limitar(porcentaje, 0, 100)", "porcentaje"),
    ("envío sin recortar", "Envio.java", "textoCampo.trim().equals(m)", "textoCampo.equals(m)"),
    ("contiene con borde derecho", "Geometria.java", "x < caja[2]", "x <= caja[2]"),
    ("elige la primera caja", "Geometria.java", "if (area < mejorArea) {", "if (mejor == -1) {"),
    ("toca con el campo abierto", "Recorrido.java", "return pasoActivo && !campoListo;", "return pasoActivo;"),
    ("ignora el paso apagado", "Recorrido.java", "return pasoActivo && !campoListo;", "return !campoListo;"),
    ("cuenta nuestras burbujas", "Recorrido.java", "tipos[i] == TIPO_NUESTRA || ", ""),
    ("primera ventana de la lista", "Recorrido.java", "if (capas[i] > capaMasAlta) {", "if (capaMasAlta == Integer.MIN_VALUE) {"),
    ("toca sobre el teclado", "Recorrido.java", "return tipoArriba == TIPO_APP;", "return tipoArriba != TIPO_OTRA;"),
    ("clic con límites de mensajes", "Ajustes.java", "numeroEntre(texto, CLIC_MIN_MS, CLIC_MAX_MS, CLIC_DEFECTO_MS)", "numeroEntre(texto, INTERVALO_MIN, INTERVALO_MAX, INTERVALO_DEFECTO)"),
    ("clics sin zonas prohibidas", "Clics.java", "if (Geometria.contiene(caja, p[0], p[1])) {", "if (false) {"),
    ("clics sin máximo de dedos", "Clics.java", "if (libres.size() >= MAX_BOTONES) {", "if (false) {"),
    ("clics durante el envío", "Clics.java", "!enCiclo && ", ""),
    ("clics con el panel abierto", "Clics.java", "!panelAbierto && ", ""),
    ("clics ignoran la pausa corta", "Clics.java", "ahora >= suspendidoHasta", "true"),
    ("clics en pausa", "Clics.java", "return repitiendo && ", "return "),
    ("puntos aceptan tres partes", "Puntos.java", "if (partes.length != 2) {", "if (partes.length < 2) {"),
    ("puntos sin recortar espacios", "Puntos.java", "Integer.parseInt(partes[0].trim()), Integer.parseInt(partes[1].trim())", "Integer.parseInt(partes[0]), Integer.parseInt(partes[1])"),
    ("puntos x e y cruzados", "Puntos.java", "textos.add(p[0] + \",\" + p[1]);", "textos.add(p[1] + \",\" + p[0]);"),
    ("toque sin tope de 20", "Clics.java", "Math.max(5, Math.min(20, intervaloMs / 4))", "Math.max(5, intervaloMs / 4)"),
    ("toque sin mínimo de 5", "Clics.java", "Math.max(5, Math.min(20, intervaloMs / 4))", "Math.min(20, intervaloMs / 4)"),
    ("toque de medio intervalo", "Clics.java", "Math.min(20, intervaloMs / 4)", "Math.min(20, intervaloMs / 2)"),
    ("lote sin límite de tiempo", "Clics.java", "int porTiempo = Math.max(1, LOTE_MAX_MS / Math.max(1, intervaloMs));", "int porTiempo = MAX_BOTONES;"),
    ("lote sin límite de dedos", "Clics.java", "int porDedos = Math.max(1, MAX_BOTONES / botones);", "int porDedos = MAX_BOTONES;"),
    ("lote con cero botones", "Clics.java", "if (botones <= 0) {", "if (false) {"),
    ("lote todo al mismo tiempo", "Clics.java", "(long) v * intervaloMs", "0L"),
    ("motor nunca parado", "Clics.java", "return activos && ahora - ultimoTick > intervaloMs + 2000L;", "return false;"),
    ("motor parado aunque apagado", "Clics.java", "return activos && ahora - ultimoTick > intervaloMs + 2000L;", "return ahora - ultimoTick > intervaloMs + 2000L;"),
    ("motor con espera larga", "Clics.java", "ahora - ultimoTick > intervaloMs + 2000L", "ahora - ultimoTick > intervaloMs + 5000L"),
    ("motor sin contar el intervalo", "Clics.java", "ahora - ultimoTick > intervaloMs + 2000L", "ahora - ultimoTick > 2000L"),
    ("motor con margen de más", "Clics.java", "ahora - ultimoTick > intervaloMs + 2000L", "ahora - ultimoTick > 2L * intervaloMs + 2000L"),
    ("aviso durante envío", "Clics.java", "return activos && !enCiclo && !panelAbierto && ahora >= suspendidoHasta", "return activos && !panelAbierto && ahora >= suspendidoHasta"),
    ("aviso con panel abierto", "Clics.java", "return activos && !enCiclo && !panelAbierto && ahora >= suspendidoHasta", "return activos && !enCiclo && ahora >= suspendidoHasta"),
    ("aviso con burbuja tocada", "Clics.java", "&& ahora >= suspendidoHasta\n                && ahora - ultimoToque", "\n                && ahora - ultimoToque"),
    ("aviso aunque tocaron hace poco", "Clics.java", "ahora - ultimoToque > intervaloMs + 3000L", "true"),
    ("aviso sin contar el intervalo", "Clics.java", "ahora - ultimoToque > intervaloMs + 3000L", "ahora - ultimoToque > 3000L"),
    ("aviso con margen de más", "Clics.java", "ahora - ultimoToque > intervaloMs + 3000L", "ahora - ultimoToque > intervaloMs + 6000L"),
    ("aviso repetido", "Clics.java", "ahora - ultimoAviso > 8000", "true"),
    ("aviso aunque apagados", "Clics.java", "return activos && !enCiclo && !panelAbierto", "return !enCiclo && !panelAbierto"),
    ("sorteo sin barajar", "Sorteo.java", "            Collections.shuffle(bolsa, azar);\n", ""),
    ("sorteo repite al cambiar de vuelta", "Sorteo.java", "if (bolsa.get(0).equals(ultimo)) {", "if (false) {"),
    ("sorteo no recuerda el último", "Sorteo.java", "ultimo = bolsa.remove(0);\n        return ultimo;", "return bolsa.remove(0);"),
    ("sorteo no ve cambios de lista", "Sorteo.java", "if (!mensajes.equals(barajadaDe)) {", "if (false) {"),
    ("sorteo sin cuidar la lista vacía", "Sorteo.java", "if (mensajes.isEmpty()) {\n            return null;\n        }\n", ""),
    ("devolver al final", "Sorteo.java", "bolsa.add(0, mensaje);", "bolsa.add(mensaje);"),
    ("devolver sin efecto", "Sorteo.java", "bolsa.add(0, mensaje);", ";"),
    ("envío nunca trabado", "Recorrido.java", "return enCiclo && ahora - empezoEn > 20000;", "return false;"),
    ("trabado sin estar enviando", "Recorrido.java", "return enCiclo && ahora - empezoEn > 20000;", "return ahora - empezoEn > 20000;"),
    ("trabado muy pronto", "Recorrido.java", "ahora - empezoEn > 20000", "ahora - empezoEn > 1000"),
]

def correr(src_dir, out_dir):
    fuentes = [str(src_dir / f"{n}.java") for n in ("BotonEnviar", "Lista", "Geometria", "Repeticion", "Ajustes", "Recorrido", "Envio", "Clics", "Puntos", "Sorteo")]
    pruebas = [str(p) for p in (PROYECTO / "test/com/mensajerapido").glob("*.java")]
    c = subprocess.run(["javac", "-encoding", "UTF-8", "-d", str(out_dir), "-cp", CP, *fuentes, *pruebas],
                       capture_output=True, text=True)
    if c.returncode != 0:
        return "NO COMPILA"
    clases = sorted("com.mensajerapido." + t.stem for t in (PROYECTO / "test/com/mensajerapido").glob("*Test.java"))
    r = subprocess.run(["java", "-cp", f"{out_dir}:{CP}", "org.junit.runner.JUnitCore", *clases],
                       capture_output=True, text=True)
    for linea in r.stdout.splitlines():
        if linea.startswith("Tests run:"):
            return linea.strip()
        if linea.startswith("OK ("):
            return "TODAS PASAN"
    return "?"

base = PROYECTO / "src/com/mensajerapido"
for nombre, archivo, viejo, nuevo in MUT:
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        src = tmp / "src"; shutil.copytree(base, src)
        texto = (src / archivo).read_text(encoding="utf-8")
        if viejo not in texto:
            print(f"[patrón no encontrado] {nombre}"); continue
        (src / archivo).write_text(texto.replace(viejo, nuevo, 1), encoding="utf-8")
        (tmp / "out").mkdir()
        res = correr(src, tmp / "out")
        marca = "ATRAPADA" if res.startswith("Tests run") else "NO ATRAPADA"
        print(f"{marca:12} {nombre}: {res}")
