#!/bin/bash
# Corre las pruebas de la lógica en Java puro (no necesitan Android).
set -e
cd "$(dirname "$0")"
PUROS="BotonEnviar Lista Geometria Repeticion Ajustes Recorrido Envio Clics Puntos Sorteo"
rm -rf build/test && mkdir -p build/test
CP=/usr/share/java/junit4.jar:/usr/share/java/hamcrest-core.jar
FUENTES=""; PRUEBAS=""
for c in $PUROS; do FUENTES="$FUENTES src/com/mensajerapido/$c.java"; done
for t in test/com/mensajerapido/*Test.java; do PRUEBAS="$PRUEBAS com.mensajerapido.$(basename "$t" .java)"; done
javac -encoding UTF-8 -Xlint:all -d build/test -cp "$CP" $FUENTES test/com/mensajerapido/*.java 2>&1 | grep -v '^Picked up' || true
java -cp "build/test:$CP" org.junit.runner.JUnitCore $PRUEBAS 2>&1 | grep -v '^Picked up'
