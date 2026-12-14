# Web del concurso Team Nexus 🐉 — diseño (v2)

Sustituye al diseño v1 (web estática con `puntos.json`). Decidido con el dueño del repo en la conversación del 14/12/2026.

## Para qué
Comunidad de los directos de TikTok de **Kyonax 🐉 TNX (@is.kyonax)**, hecha en colaboración. Se ganan puntos en los directos (regalos sobre todo), jugando en la web e invitando gente. Al final de cada concurso gana quien más puntos tenga; el premio es sorpresa. Quien no tiene dinero para regalos debe poder subir mucho jugando: **sin límite de tiempo ni diario**.

## Objetivos
1. Web pública (GitHub Pages, `jacavoch.github.io/mi-web`), botón **ES/EN**, pestañas **Inicio · Ranking · Juegos · Invita**.
2. **Ranking** con buscador arriba (@ o nombre) que muestra puesto, puntos y desglose.
3. **4 minijuegos**: Atrapa los regalos, Memoria, Esquiva al dragón, Reflejos.
   - Puntos de partida = puntuación sin los dos últimos ceros (25.200 → 252; divisor 100 configurable).
   - Puntos por tiempo: 5 por minuto jugado de verdad (configurable).
   - Todo suma solo al @ del jugador, sin límites.
4. **Referidos** en la propia web: el nuevo pone su @ y el @ de quien le invitó; ambos +20 (configurable). Cada @ puede ser invitado una sola vez; nadie se invita a sí mismo.
5. **Concursos con fechas** elegidas por los administradores. Crear un concurso nuevo pone los puntos de todos a 0 (el anterior queda guardado). Cambiar las fechas del concurso en curso no borra puntos.
6. **Panel de administración** con usuarios y permisos: textos, diseño (colores e imágenes), puntos, moderar, concurso, usuarios.
7. **Modo edición** sobre la propia web (textos ES/EN, colores, imágenes, fechas) para quien tenga permiso.
8. Puntos de los directos: los conecta el socio → clave de integración + API; también a mano desde el panel.
9. Todo dato guardado en el **Google Drive** del dueño.
10. Logo de dragón propio, inspirado en el perfil (dragón blanco que rodea, cuernos dorados, ojo rojo, fondo negro).

## No objetivos
- Login de jugadores o verificación de que un @ de TikTok es real.
- Añadir pestañas o juegos desde el panel (eso es código, por GitHub).
- Panel en inglés (solo la web pública es bilingüe).
- Dominio propio (lo configura el socio más adelante).

## Anti-objetivos
- Que alguien sin permiso cambie textos, puntos o fechas.
- Que un cambio de fechas accidental borre los puntos de todos.
- Desvelar el premio.
- Que la web se rompa si el servidor de Google no responde (se ve con los textos por defecto y avisa).

## Restricciones
- Sin servidor propio ni pago: Google Apps Script (aplicación web) + Google Sheets + carpeta de Drive.
- El dueño debe publicar el script y autorizarlo una vez (Google lo exige). Cualquier cambio futuro del script requiere que el dueño publique una versión nueva.
- Apps Script V8 sin `?.` ni `??`; peticiones `POST` con `Content-Type: text/plain` (sin preflight CORS).
- Escala: comunidad pequeña (cientos de jugadores, decenas simultáneos).

## Enfoques considerados
1. **Apps Script + Sheets en Drive (elegido)**: único que guarda en Drive; gratis; sin tarjeta. Coste: latencia ~1 s por petición, el dueño publica el script.
2. Firebase: no guarda en Drive; las funciones de servidor piden tarjeta.
3. Supabase: no guarda en Drive; más configuración y mantenimiento.
4. Web estática + `puntos.json` (diseño v1): no puede guardar referidos, partidas ni permisos.

## Diseño

### Datos (hoja «Team Nexus – Base de datos», en la carpeta «Team Nexus – Concurso»)
Pestañas creadas por el script en la primera petición; todas las celdas en formato texto.
- `Rondas`: id, nombre, inicio, fin (ISO con -05:00), creada, creadaPor. La última fila es el concurso actual.
- `Puntos`: ronda, usuario, juegos, directos, referidos, ajustes, total, actualizado (una fila por ronda y usuario).
- `Jugadores`: usuario, nombre, creado, bloqueado, ultimaVez.
- `Sesiones`: una fila por sesión de juego (minutos activos, partidas, puntos, estado).
- `Referidos`: fecha, ronda, invitado, invitadoPor, estado, id.
- `Movimientos`: puntos sueltos (directos, ajustes, referidos), con autor y anulación.
- `Admins`: usuario, hash, sal, permisos, activo, propietario, intentos, bloqueadoHasta.
- `Ajustes`: valores de puntos, colores, imágenes, enlaces (JSON por clave).
- `Textos`: clave, es, en (solo los cambiados).
- `Registro`: quién cambió qué y cuándo.
- `Privado` / `Instalación`: código de instalación y hash de la clave del socio.

### Reglas de puntos
- Solo se suman puntos con el concurso **activo** (entre inicio y fin). Antes: «Empieza en…»; después: «Concurso terminado» con el ranking final.
- Juegos: el servidor mide el tiempo (no el navegador). Latido cada 30 s con número de interacciones; solo cuenta el tiempo con interacción (máx. 45 s por latido). Una sesión abierta por @ (abrir otra cierra la anterior).
- Partidas: `partida_inicio` → `partida_fin`. Se rechaza una puntuación imposible para el tiempo transcurrido o el máximo del juego.
- Jugadores bloqueados: no suman y no salen en el ranking público.

### Panel (`admin.html`)
Instalación (código de la hoja + usuario y contraseña del propietario), login con bloqueo tras 5 fallos.
Secciones según permisos:
- Resumen; Concurso (fechas, nuevo concurso, valores de puntos, clave del socio); Puntos (sumar/quitar a un @).
- Jugadores (detalle, anular sesiones/referidos/movimientos, bloquear); Ranking de cualquier concurso.
- Usuarios del panel; Textos; Diseño; Registro; Mi cuenta; botón «Editar la web».

### Modo edición (`index.html?editar=1` con sesión de admin)
Barra inferior: Textos (tocar y escribir, en el idioma activo), Colores (paleta con vista previa), Imágenes (subir → se reduce en el navegador → Drive), Fechas, Guardar, Salir. Cada herramienta solo aparece con su permiso; el servidor lo vuelve a comprobar.

### Permisos
`textos`, `diseno`, `puntos`, `moderar`, `concurso`, `usuarios`. El propietario los tiene todos y no se puede borrar ni degradar.

### Integración del socio
`integracion_puntos` con clave (se genera en el panel; se guarda solo su hash) y lista de eventos `{usuario, puntos, detalle, id}`; el `id` evita duplicados. Documentado en el README.

## Lo que queda al constructor
Mecánica fina de cada juego, textos exactos ES/EN, maquetación y el dibujo del logo.
