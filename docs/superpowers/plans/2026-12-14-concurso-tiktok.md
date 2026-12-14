# Team Nexus 🐉 — plan de implementación (v2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web del concurso con servidor en Apps Script + Sheets (Drive), panel de administración con permisos, modo edición, 4 juegos, referidos y ranking con buscador.

**Architecture:** Front estático en GitHub Pages (módulos ES sin dependencias) que habla con una aplicación web de Apps Script (`servidor/Codigo.gs`, un solo archivo para poder pegarlo). La lógica del servidor se prueba en Node cargando `Codigo.gs` en un `vm` con imitaciones de SpreadsheetApp, CacheService, LockService, Utilities, DriveApp y ContentService. Un servidor local (`tests/servidor-local.mjs`) sirve los archivos y la API imitada para las pruebas Playwright.

**Tech Stack:** HTML/CSS/JS, Google Apps Script V8, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-concurso-tiktok-design.md`

## Global Constraints
- Apps Script: sin `?.`, `??`, módulos ni campos de clase. Toda escritura en hoja: formato texto `@`, valores `String()`.
- Peticiones: `POST` con cuerpo JSON y `Content-Type: text/plain;charset=utf-8`; respuesta `{ok:true,...}` o `{ok:false,error:'codigo'}`.
- Hora de Colombia (UTC−5) para mostrar fechas; las fechas viajan como ISO.
- Texto de usuarios y de la hoja siempre con `textContent`; colores validados `#rrggbb`; imágenes solo `https:`.
- Valores por defecto: divisor 100, 5 puntos/minuto, referido 20 + 20.
- Móvil primero: 360 px sin scroll horizontal.

## Contrato de la API (`accion`)
Público:
- `contenido` → `{ajustes:{puntos,colores,imagenes,enlaces}, textos:{clave:{es,en}}, ronda:{id,nombre,inicio,fin,estado}|null}`
- `ranking` → `{ronda, jugadores:[{puesto,usuario,nombre,total,juegos,directos,referidos,ajustes,invitados}]}`
- `referido {invitado, invitadoPor, nombre?}` → `{puntosInvitado, puntosInvitador}` | errores `ronda_inactiva, usuario_invalido, mismo_usuario, ya_invitado, bloqueado`
- `sesion_inicio {usuario, nombre?, juego}` → `{sid|null, motivo?, puntos:{porMinuto,divisor}}`
- `partida_inicio {sid}` → `{pid}`; `partida_fin {sid,pid,puntuacion}` → `{puntos, sesion}` | `puntuacion_imposible`
- `sesion_latido {sid, interacciones}` → `{sesion:{minutos,partidas,puntos}}` | `sesion_cerrada`; `sesion_fin {sid}`
- `admin_estado` → `{instalado}`; `integracion_puntos {clave, eventos:[{usuario,puntos,detalle,id}]}` → `{aplicados, repetidos, rechazados}`

Administración (con `token`):
- Acceso: `admin_instalar {codigo,usuario,clave}`, `admin_login {usuario,clave}` → `{token,usuario,permisos,propietario}`, `admin_yo`, `admin_logout`, `admin_cambiar_clave`.
- `admin_usuarios`, `admin_usuario_guardar {usuario,clave?,permisos,activo}`, `admin_usuario_eliminar` *(usuarios)*.
- `admin_puntos {usuario,puntos,tipo:'directo'|'ajuste',detalle}` *(puntos)*.
- `admin_rondas`, `admin_ronda_nueva {nombre,inicio,fin}`, `admin_ronda_editar {nombre,inicio,fin}`, `admin_ajustes_guardar {puntos}`, `admin_integracion_clave` *(concurso)*.
- `admin_jugador {usuario}`, `admin_bloquear {usuario,bloqueado}`, `admin_anular {tipo,id}` *(moderar)*; `admin_ranking {ronda}` *(cualquier admin)*.
- `admin_textos_guardar {cambios}` *(textos)*; `admin_estilo_guardar {colores?,imagenes?,enlaces?}`, `admin_imagen_subir {nombre,tipo,datos}` *(diseno)*; `admin_registro`.

## Tasks
- [ ] **1. Servidor** — `servidor/Codigo.gs`, `tests/apps-script-falso.mjs`, `tests/servidor.test.mjs`. Pruebas: instalación con código; login y bloqueo tras 5 fallos; permisos rechazados; referido (válido, repetido, mismo usuario, ronda inactiva); sesión (latido acredita 5/min solo con interacción, una sesión por @); partida (÷100, imposible rechazada); concurso nuevo pone 0 y editar fechas no; bloqueado fuera del ranking; anular resta; integración con id repetido; textos/estilo guardados y devueltos en `contenido`.
- [ ] **2. Base del front** — `js/config.js`, `js/api.js`, `js/i18n.js`, `js/contenido.js`, `js/util.js` (normalizar @, ronda, formato), `css/base.css`. Pruebas unitarias de `util.js`.
- [ ] **3. Web pública** — `index.html`, `js/inicio.js`: pestañas por `#hash`, cuenta atrás según estado, reglas con valores del servidor, ranking + buscador, Invita (formulario + enlace `?ref=`).
- [ ] **4. Juegos** — `js/juego-base.js`, `juegos/{regalos,memoria,dragon,reflejos}.html` + `js/juegos/*.js`. Máximos coherentes con `JUEGOS` del servidor.
- [ ] **5. Panel** — `admin.html`, `js/admin.js`, `js/admin-sesion.js`.
- [ ] **6. Modo edición** — `js/editor.js` cargado en `index.html` solo con `?editar=1` y sesión.
- [ ] **7. Logo** — `img/logo.svg`, `img/favicon.svg`.
- [ ] **8. E2E** — `tests/servidor-local.mjs`, `tests/e2e.mjs`: público, juego completo, referido, panel (instalar, crear usuario con permisos, sumar puntos, concurso nuevo), modo edición (texto y color guardados), móvil 360 px, sin errores de consola.
- [ ] **9. Drive y publicación** — carpeta, hoja, carpeta de imágenes, script; rama empujada; pasos de publicación para el dueño; tras recibir la URL, `js/config.js` y fusión a `main`.

## Review Focus
1. Hoja editada a mano por un admin (filas ordenadas o borradas) → el servidor vuelve a localizar filas por id y no corrompe otras.
2. Dos peticiones a la vez sobre el mismo @ → `LockService`, sin puntos perdidos ni duplicados.
3. Servidor caído o sin URL → la web se ve con textos por defecto, juegos jugables sin puntos y aviso claro.
4. @ con mayúsculas, espacios, `@` delante o caracteres no válidos → normalizado igual en cliente y servidor; inválidos rechazados.
5. Concurso nuevo creado mientras otro está activo → el anterior queda consultable en el panel y el público ve el nuevo.
