# ArtTracker en la web

Un Worker de Cloudflare que sirve la app y guarda sus datos. Así ArtTracker
funciona desde cualquier navegador (Mac, iPhone, iPad) sin que los archivos
vivan en una sola máquina.

- **La app**: el build web de `app/` (`npm run build:nube`), servido como
  archivos estáticos.
- **Los datos**: un solo JSON en R2 (`datos/arttracker-data.json`). Guardar
  exige el etag de lo que se leyó: si otro dispositivo guardó antes, el guardado
  se rechaza y la app pide recargar. Nada se pisa en silencio.
- **Respaldos**: el primer guardado de cada hora (hora de Lima) deja una copia
  del estado anterior en `respaldos/`. Conviene una regla de ciclo de vida en
  R2 que borre los de más de 90 días.
- **Acceso**: Cloudflare Access delante de todo. Sin login por correo no se ve
  ni la app ni la API. Los correos de `EDITORES` editan; cualquier otro correo
  que Access deje pasar solo consulta (`/api/consulta`, versión recortada).
- **Secretos**: los tokens del reporte del equipo y la dirección privada de
  Google Calendar nunca salen en `/api/exportar` ni en `/api/consulta`.

## API

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /api/yo` | cualquier login | correo y si puede editar |
| `GET /api/datos` | editores | datos completos con `ETag` |
| `PUT /api/datos` | editores | guarda con `If-Match: <etag>` o `If-None-Match: *` la primera vez |
| `GET /api/consulta` | cualquier login | cronograma de solo lectura, sin secretos |
| `GET /api/exportar` | editores | descarga sin secretos |
| `GET /api/respaldos` y `/api/respaldos/<id>` | editores | respaldos por hora |
| `GET /api/claves` | editores | claves de API (sin el hash) |
| `POST /api/claves` | editores | `{ "nombre", "alcance": ["leer"] \| ["leer","escribir"] }`; devuelve la clave `at_…` una sola vez |
| `POST /api/claves/<id>/revocar` | editores | la clave deja de servir al instante |
| `/api/v1/*` | clave de API | API abierta (ver `docs/api.md`); `openapi.json` es público |
| `/mcp` | clave de API | servidor MCP (Streamable HTTP) con las mismas operaciones |

## Conectar un agente

1. Crear una clave desde la app web (o con `POST /api/claves` desde la
   consola del navegador, logueado como editor). Se ve una sola vez.
2. En Claude, Codex u otro cliente MCP: servidor `https://<dominio>/mcp` con
   cabecera `Authorization: Bearer at_…`. Para REST, la misma cabecera contra
   `https://<dominio>/api/v1`.
3. Cada escritura queda registrada en R2 (`operaciones/<fecha>/…`): quién
   (la clave), qué operación y cuándo.

## Desplegar (cuando exista la cuenta; no se ha hecho)

1. `npx wrangler login` con la cuenta de Cloudflare que ya usa el servicio del
   reporte.
2. `npx wrangler r2 bucket create arttracker-datos`.
3. `npm run desplegar` desde esta carpeta. Queda en
   `arttracker.<cuenta>.workers.dev`.
4. En Zero Trust › Access › Applications, crear una aplicación *self-hosted*
   para ese dominio con una política «Allow» por correo. Copiar el **AUD tag**
   y el nombre del equipo a `ACCESS_AUD` y `ACCESS_EQUIPO` en `wrangler.toml`,
   poner los correos editores en `EDITORES` y volver a desplegar. Si se usa
   la API abierta o el MCP, añadir una política «Bypass» para `/api/v1/*` y
   `/mcp`: los agentes no inician sesión y se autentican con claves propias.
5. Cerrar la puerta lateral: en el Worker › Settings › Domains & Routes,
   activar Cloudflare Access también para `*.workers.dev`, o apagar
   `workers_dev` en `wrangler.toml` si se usa un dominio propio. Sin eso, la
   app (sin datos) se ve sin login; la API igual exige el JWT de Access.
   `ACCESO_LOCAL` es solo para `npm run local`: nunca va en `[vars]` ni en
   los secretos de producción (y aun así solo actúa en `http://localhost`).
6. Subir los datos actuales: abrir la app web y usar Más opciones › Importar
   datos con el archivo exportado desde la app de escritorio.

## Probar en local

```bash
npm test                 # pruebas con un R2 en memoria y JWT de prueba
npm run local            # build + wrangler dev sin Access, solo en localhost
```
