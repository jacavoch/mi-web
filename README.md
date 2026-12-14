# Team NEXUS · Concurso de los directos de Kyonax 🐉

Web del concurso de la comunidad de **Kyonax 🐉 TNX** ([@is.kyonax](https://www.tiktok.com/@is.kyonax) en TikTok), hecha en colaboración.

- **Web:** https://jacavoch.github.io/mi-web/ (pestañas Inicio, Ranking, Juegos e Invita, en español e inglés).
- **Panel de administración:** https://jacavoch.github.io/mi-web/admin.html
- **Modo edición:** desde el panel, botón «✏️ Editar la web».
- **Datos:** la hoja «Team Nexus – Base de datos», en la carpeta «Team Nexus – Concurso» del Google Drive del dueño. Ahí también está la carpeta «Imágenes» con lo que se sube desde el modo edición.

## Cómo se ganan puntos

| Cómo | Puntos (se cambian en el panel → Concurso) |
|---|---|
| Directos de TikTok (regalos, participación) | Los pone el sistema del socio o un administrador desde el panel |
| Cada partida de los juegos de la web | La puntuación sin los dos últimos ceros (25.200 → 252) |
| Cada minuto jugando en la web | 5 (solo cuenta el tiempo jugando de verdad) |
| Invitar a alguien (pestaña Invita) | 20 para quien invita y 20 para el invitado (cada @ se puede invitar una sola vez) |

Quien más puntos tenga al final del concurso gana el premio sorpresa. Al **empezar un concurso nuevo**, los puntos de todos empiezan de 0; cambiar las fechas del concurso actual no borra nada.

## Publicar el servidor (una sola vez, en un ordenador)

El servidor es un script de Google (Apps Script) que guarda todo en la hoja de cálculo.

1. Abre la hoja **«Team Nexus – Base de datos»** en Google Drive.
2. Menú **Extensiones → Apps Script**.
3. Arriba a la izquierda, cambia «Proyecto sin título» por **Team Nexus – Servidor**.
4. Borra todo lo que hay en `Código.gs` y pega el contenido de [`servidor/Codigo.gs`](servidor/Codigo.gs) (en GitHub, botón «Raw», selecciona todo y copia). Guarda con el disquete 💾.
5. **Implementar → Nueva implementación**. En el engranaje ⚙️ elige **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
6. **Implementar → Autorizar acceso**, elige tu cuenta. Si sale «Google no ha verificado esta aplicación»: **Configuración avanzada → Ir a Team Nexus – Servidor (no seguro) → Permitir**. (Es tu propio script: solo pide permiso para usar tu hoja y tu carpeta de imágenes.)
7. Copia la **URL de la aplicación web** (termina en `/exec`) y ponla en [`js/config.js`](js/config.js).
8. Abre el panel (`admin.html`): pedirá el **código de instalación**, que está en la pestaña **Instalación** de la hoja. Con él se crea el administrador principal.

**Si cambias `Codigo.gs` más adelante:** pega el código nuevo y luego **Implementar → Gestionar implementaciones → ✏️ Editar → Versión: Nueva versión → Implementar**. Así la URL no cambia.

## Para el socio: enviar los puntos de los directos

1. En el panel → **Usuarios → Generar clave nueva**. Cópiala: no se vuelve a mostrar (al generar otra, la anterior deja de valer).
2. Envía los puntos con una petición `POST` a la URL del servidor (la de `js/config.js`):

```http
POST https://script.google.com/macros/s/…/exec
Content-Type: text/plain;charset=utf-8

{
  "accion": "integracion_puntos",
  "clave": "tnx_…",
  "eventos": [
    { "usuario": "is.kyonax", "puntos": 150, "id": "evento-123", "detalle": "León", "nombre": "Kyonax" }
  ]
}
```

| Campo | Obligatorio | Qué es |
|---|---|---|
| `usuario` | sí | El @ de TikTok (con o sin @). Letras, números, puntos y guiones bajos, de 2 a 24. |
| `puntos` | sí | Número entero distinto de 0, hasta 1.000.000. En negativo, resta. |
| `id` | recomendado | Identificador único del evento. Si llega dos veces, la segunda se ignora: los reintentos son seguros. |
| `detalle` | no | Texto de hasta 100 caracteres (sale en el panel). |
| `nombre` | no | Nombre para mostrar en el ranking (hasta 30 caracteres). |

- Hasta 200 eventos por petición. Solo se aceptan mientras el concurso está activo.
- Respuesta: `{"ok":true,"aplicados":1,"repetidos":0,"rechazados":0}`. Si falla: `{"ok":false,"error":"…"}` con `clave_incorrecta`, `eventos_invalidos`, `demasiados_eventos`, `ronda_inactiva` u `ocupado` (reintenta en unos segundos).
- Google responde con una redirección (302): hay que seguirla. Con curl:

```bash
curl -L -H 'Content-Type: text/plain;charset=utf-8' -d '{"accion":"integracion_puntos","clave":"tnx_…","eventos":[{"usuario":"is.kyonax","puntos":150,"id":"evento-123"}]}' 'https://script.google.com/macros/s/…/exec'
```

## Para colaboradores

Solo pueden cambiar el código las personas que el dueño invita al repositorio. Cada cambio en la rama `main` se publica solo en un par de minutos.

- **Cambiar textos, colores, imágenes o fechas:** no hace falta tocar código; usa el modo edición desde el panel.
- **Cambiar código desde el navegador:** abre el repositorio en github.com y pulsa la tecla `.` (punto). Haz el cambio en una rama nueva y abre un *pull request* para que otro lo revise.
- **Probar en tu ordenador** (con [Node.js](https://nodejs.org) 20 o más):

```bash
npm test
```

```bash
npm run local -- --semilla
```

  Abre http://127.0.0.1:8123 (panel: usuario `dueno`, contraseña `dragon-blanco-1`). Usa un servidor de prueba con datos de ejemplo; no toca la hoja de verdad.

- **Pruebas en el navegador** (necesitan Playwright: `npm i -D playwright && npx playwright install chromium`):

```bash
npm run e2e
```

| Carpeta o archivo | Qué contiene |
|---|---|
| `index.html`, `js/inicio.js` | La web: pestañas, cuenta atrás, ranking con buscador e invitaciones |
| `juego.html`, `js/juego.js`, `js/juegos/` | Los cuatro juegos y las sesiones que suman puntos |
| `admin.html`, `js/admin.js` | El panel de administración |
| `js/editor.js` | El modo edición (`index.html?editar=1`) |
| `js/textos.js` | Todos los textos en español e inglés (los cambios del modo edición van a la hoja) |
| `js/config.js` | La URL del servidor |
| `css/estilo.css` | El diseño (negro, marfil, dorado y rojo) |
| `servidor/Codigo.gs` | El servidor de Google Apps Script |
| `tests/` | Pruebas y el servidor local de prueba |
| `img/` | Logo, icono e imagen para compartir |
