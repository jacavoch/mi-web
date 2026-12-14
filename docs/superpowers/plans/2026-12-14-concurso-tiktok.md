# Web del concurso TikTok — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir la página de ejemplo por la web del concurso mensual: reglas, cuenta atrás, ranking desde `puntos.json`, dos minijuegos con código de partida y una página para que el moderador verifique códigos.

**Architecture:** Web estática (GitHub Pages) con módulos ES en `js/`. La lógica pura (ordenar ranking, fin de mes, códigos) vive en módulos sin DOM, probados con `node --test`; las páginas solo pintan. Los datos están en `puntos.json`, editado a mano (y en el futuro por el bot del socio).

**Tech Stack:** HTML, CSS, JavaScript (módulos ES, sin dependencias), `node:test` para pruebas, Playwright (preinstalado) para la comprobación final.

**Spec:** `docs/superpowers/specs/2026-12-14-concurso-tiktok-design.md`

## Global Constraints
- Sin servidor ni dependencias npm; todo funciona en GitHub Pages con rutas relativas.
- Textos en español. Diseño pensado primero para móvil (ancho 360px sin scroll horizontal).
- El premio nunca se describe: solo "Premio sorpresa 🎁".
- Cierre del mes: último día del mes a las 23:59:59 hora de Colombia (UTC−5, sin horario de verano).
- Valores iniciales de `reglas`: regalo en el directo 10, comentario/interacción 1, partida de minijuego hasta 5, referido 20.
- Todo texto que venga de `puntos.json` o del jugador se inserta con `textContent`, nunca con `innerHTML`.

## Review Focus
1. `puntos.json` no carga o está mal escrito (coma de más) → la página muestra "No se pudo cargar el ranking" y el resto sigue funcionando (Task 4, prueba Playwright con JSON roto).
2. Ranking vacío al empezar el mes → mensaje "Aún no hay puntos este mes. ¡Participa en el directo!" (Task 1 `ordenarParticipantes([])`, Task 4).
3. Empates y puntos no numéricos → empate ordena por usuario A–Z y comparte puesto; puntos inválidos cuentan como 0 (Task 1).
4. Cambio de año: el 31 de diciembre a las 20:00 (Colombia) el cierre es ese mismo día 23:59:59, y el 1 de enero a la 00:30 (Colombia) es el 31 de enero (Task 2).
5. Usuario con caracteres raros (`<b>`, emojis, espacios) en el código de partida → el código se verifica igual y el nombre se muestra literal (Task 3, Task 4).

---

### Task 1: Datos y ranking

**Files:**
- Create: `puntos.json`, `js/ranking.js`, `tests/ranking.test.mjs`, `package.json` (solo `{"type":"module","scripts":{"test":"node --test tests/"}}`)
- Delete: `script.js`

**Interfaces:**
- Produces: `puntos.json` con forma `{ "mes": "2026-12", "actualizado": "2026-12-14", "reglas": [{ "accion": string, "puntos": string }], "participantes": [{ "usuario": string, "puntos": number }] }`. `reglas[].puntos` es texto ("10", "hasta 5").
- Produces: `ordenarParticipantes(lista) -> Array<{ usuario: string, puntos: number, puesto: number }>` en `js/ranking.js`.

- [ ] **Step 1: Escribir pruebas** en `tests/ranking.test.mjs`:
  - `[{usuario:'ana',puntos:5},{usuario:'beto',puntos:20}]` → beto puesto 1, ana puesto 2.
  - Empate: `[{usuario:'zoe',puntos:10},{usuario:'ana',puntos:10},{usuario:'luis',puntos:3}]` → ana(1), zoe(1), luis(3).
  - `puntos: "abc"`, `null` o ausente → 0. `puntos: "15"` → 15.
  - `[]` y `undefined` → `[]`.
- [ ] **Step 2:** `npm test` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `ordenarParticipantes` (no muta la entrada) y crear `puntos.json` con las 4 reglas de Global Constraints y 0 participantes.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit "Ranking y datos de puntos".

### Task 2: Cuenta atrás

**Files:**
- Create: `js/cuenta-atras.js`, `tests/cuenta-atras.test.mjs`

**Interfaces:**
- Produces: `finDeMes(ahora: Date) -> Date` (instante del último día del mes en Colombia, 23:59:59.000 UTC−5).
- Produces: `tiempoRestante(ahora: Date, fin: Date) -> { dias, horas, minutos, segundos }` (enteros ≥ 0; todo 0 si ya pasó).

- [ ] **Step 1: Pruebas:**
  - `finDeMes(new Date('2026-12-14T12:00:00Z'))` → `2027-01-01T04:59:59.000Z`.
  - `finDeMes(new Date('2027-01-01T01:00:00Z'))` (= 31 dic 20:00 Colombia) → `2027-01-01T04:59:59.000Z`.
  - `finDeMes(new Date('2027-01-01T05:30:00Z'))` (= 1 ene 00:30 Colombia) → `2027-02-01T04:59:59.000Z`.
  - Febrero 2028 (bisiesto): `finDeMes(new Date('2028-02-10T12:00:00Z'))` → `2028-03-01T04:59:59.000Z`.
  - `tiempoRestante` con 1 día 2 h 3 min 4 s de diferencia → `{dias:1,horas:2,minutos:3,segundos:4}`; con fin pasado → todo 0.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar restando 5 h a `ahora` y trabajando en UTC.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit "Cuenta atrás hasta fin de mes".

### Task 3: Código de partida

**Files:**
- Create: `js/codigo.js`, `tests/codigo.test.mjs`

**Interfaces:**
- Produces: `generarCodigo(usuario: string, puntos: number, fecha: string /* 'AAAA-MM-DD' */) -> string` con formato `P<puntos>-<AAAAMMDD>-<4 caracteres A–Z0–9>`. Ejemplo de forma: `P5-20261214-K3Q9`.
- Produces: `verificarCodigo(usuario: string, codigo: string) -> { valido: boolean, puntos?: number, fecha?: string }`.
- Suma de control: hash FNV-1a de 32 bits sobre `usuario.trim().toLowerCase().replace(/^@/,'') + '|' + puntos + '|' + fecha + '|concurso'`, en base 36, mayúsculas, últimos 4 caracteres (rellenar con `0`).

- [ ] **Step 1: Pruebas:**
  - Ida y vuelta: `verificarCodigo('ana', generarCodigo('ana',5,'2026-12-14'))` → `{valido:true,puntos:5,fecha:'2026-12-14'}`.
  - `'@Ana '` y `'ana'` dan el mismo código.
  - Cambiar los puntos del código (`P5`→`P9`) → `valido:false`. Otro usuario → `valido:false`.
  - Usuario `'<b>😀 x</b>'` → ida y vuelta válida.
  - Basura (`''`, `'hola'`) → `valido:false`, sin excepción.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit "Código de partida verificable".

### Task 4: Página principal

**Files:**
- Modify: `index.html`, `style.css`
- Create: `js/inicio.js`, `tests/web.e2e.mjs`

**Interfaces:**
- Consumes: `ordenarParticipantes` (Task 1), `finDeMes`, `tiempoRestante` (Task 2), `puntos.json`.

Secciones, en este orden: cabecera (título "Concurso del mes", subtítulo "Juega, participa en los directos e invita a tus amigos. Quien más puntos tenga a fin de mes gana."), tarjeta "Premio sorpresa 🎁" con la cuenta atrás (actualiza cada segundo), "Cómo ganar puntos" (tabla de `reglas`), "Ranking" (top 3 destacado con 🥇🥈🥉, fecha `actualizado`), "Minijuegos" (enlaces a los dos juegos), "Invita a tus amigos" (el nuevo dice en el directo o por mensaje quién le invitó; +20 al que invitó). Estilo oscuro con acentos rosa/cian tipo TikTok (#fe2c55, #25f4ee).

- [ ] **Step 1: Prueba Playwright** en `tests/web.e2e.mjs` (servidor `python3 -m http.server` en el repo, viewport 360×740): carga `index.html`; la cuenta atrás muestra números; con un `puntos.json` interceptado de 3 participantes el primero es el de más puntos; con participantes `[]` aparece "Aún no hay puntos este mes"; con JSON roto aparece "No se pudo cargar el ranking" y la cuenta atrás sigue; un usuario `<b>x</b>` se ve literal; `scrollWidth <= 360`; 0 errores de página. Se ejecuta con `node tests/web.e2e.mjs` (no dentro de `npm test`).
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar `index.html`, `style.css`, `js/inicio.js`.
- [ ] **Step 4:** `npm test` y `node tests/web.e2e.mjs` → PASS.
- [ ] **Step 5:** Commit "Página principal del concurso".

### Task 5: Minijuegos

**Files:**
- Create: `juegos/regalos.html`, `juegos/memoria.html`, `js/juego-comun.js`, `js/regalos.js`, `js/memoria.js`, `tests/juegos.test.mjs`
- Modify: `tests/web.e2e.mjs`, `style.css`

**Interfaces:**
- Consumes: `generarCodigo` (Task 3).
- Produces: `puntosConcurso(puntuacion: number, umbrales: number[]) -> number` en `js/juego-comun.js` (0–5 = cuántos umbrales supera; nunca más de 5). `mostrarResultado(contenedor, { puntuacion, puntosConcurso })` pide el usuario de TikTok, genera y muestra el código con botón "Copiar".

Juegos:
- **Atrapa los regalos** (`regalos`): 30 s, caen 🎁 (+1) y 💣 (−3, mínimo 0) que se tocan. Umbrales `[5,10,20,30,40]`.
- **Memoria** (`memoria`): 12 cartas (6 parejas de emojis). Puntuación = 100 − 5 × fallos (mínimo 0). Umbrales `[20,40,60,75,90]`.

- [ ] **Step 1: Pruebas** `puntosConcurso`: `(0,[5,10,20,30,40])`→0, `(10,…)`→2, `(999,…)`→5, `(-3,…)`→0.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar `juego-comun.js` y los dos juegos (táctiles, botón "Jugar otra vez", enlace "Volver").
- [ ] **Step 4:** Añadir a `web.e2e.mjs`: abrir cada juego, iniciarlo, forzar el final (exponer `window.__terminar()` en ambos), escribir usuario, ver código que pasa `verificarCodigo`. `npm test` y `node tests/web.e2e.mjs` → PASS.
- [ ] **Step 5:** Commit "Minijuegos con código de partida".

### Task 6: Página del moderador y README

**Files:**
- Create: `verificar.html`, `js/verificar.js`
- Modify: `README.md`, `tests/web.e2e.mjs`

**Interfaces:**
- Consumes: `verificarCodigo` (Task 3).

`verificar.html` (no enlazada desde el inicio): campos usuario y código → "✅ Válido: N puntos, partida del DD/MM/AAAA" o "❌ Código no válido". Aviso de que el código frena trampas simples, no todas.
README: cómo sumar puntos editando `puntos.json` desde el navegador (con ejemplo), cómo verificar un código, cómo empezar un mes nuevo (vaciar `participantes`, cambiar `mes`), y una sección "Para conectar TikTok" que describe el formato de `puntos.json` para el bot del socio.

- [ ] **Step 1:** Añadir a `web.e2e.mjs`: código válido → "Válido"; código alterado → "no válido".
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar y actualizar README.
- [ ] **Step 4:** `npm test` y `node tests/web.e2e.mjs` → PASS.
- [ ] **Step 5:** Commit "Verificador de códigos y guía para moderadores"; push a `main` y comprobar la web publicada.
