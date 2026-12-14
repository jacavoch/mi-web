# Web del concurso mensual de la comunidad de TikTok — diseño

## Para qué
Motivar a la comunidad de los directos de TikTok a interactuar, jugar e invitar gente. Cada mes gana quien más puntos tenga; el premio es sorpresa (al ganador se le da a elegir entre el "awo" o una suscripción del mismo valor, p. ej. 150k).

## Objetivos
- Explicar las reglas: cómo se ganan puntos y que hay premio sorpresa a fin de mes.
- Mostrar el ranking del mes y una cuenta atrás hasta el cierre.
- Tener 2–3 minijuegos sencillos en la propia web.
- Que solo los colaboradores del repo puedan cambiar los puntos.

## No objetivos (por ahora)
- Conexión automática con TikTok: la hará el socio más adelante. El formato de `puntos.json` está pensado para que un bot pueda escribirlo.
- Cuentas de usuario, base de datos o puntos que se suman solos.

## Anti-objetivos
- Que alguien pueda sumarse puntos sin que un moderador lo revise.
- Desvelar el premio en la web.

## Restricciones
- Web estática en GitHub Pages (repo público `jacavoch/mi-web`), sin servidor.
- Todo en español, pensada sobre todo para móvil (llegan desde TikTok).

## Enfoques considerados
1. **Puntos a mano en un archivo del repo (elegido).** Sin servidor, gratis, encaja con "solo edita quien yo invite". Coste: alguien actualiza el archivo tras cada directo.
2. Base de datos + inicio de sesión (Firebase/Supabase): puntos automáticos de los juegos, pero más trabajo, más trampas posibles y algo que mantener.
3. Conexión directa a TikTok Live: queda para el socio; se apoyará en el enfoque 1 escribiendo el mismo archivo.

## Diseño
- **Inicio:** título del concurso, cuenta atrás hasta el último día del mes a las 23:59 (hora de Colombia), "Premio sorpresa 🎁".
- **Cómo ganar puntos:** tabla leída de `puntos.json` → `reglas` (valores iniciales, llamada mía: regalo en el directo 10, comentario/interacción 1, partida de minijuego hasta 5, referido 20).
- **Ranking:** lee `puntos.json` → `participantes` (`usuario` de TikTok, `puntos`), ordenado de mayor a menor, top 3 destacado.
- **Minijuegos:** al terminar muestran la puntuación, los puntos del concurso que vale y un código de partida (usuario + puntos + fecha + suma de control). El jugador lo envía al moderador, que lo suma a mano. El código solo frena trampas simples (el código de la web es público); la decisión final es del moderador.
- **Referidos:** se explica en la web que el nuevo dice quién le invitó; el moderador suma los puntos.
- **README:** cómo actualizar `puntos.json` desde el navegador y cómo empezar un mes nuevo.

## Lo que queda al constructor
Qué minijuegos exactamente (sencillos, táctiles, de menos de un minuto), colores y estilo visual.
