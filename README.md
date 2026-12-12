# ArtTracker

ArtTracker ordena el trabajo de una cartera de proyectos de investigación y
consultoría: qué toca hoy, cómo va cada proyecto, su cronograma (macros y
micros), sus entregables y las notas de cada reunión.

Funciona de dos formas con el mismo código:

- **En la web**, desde cualquier navegador, Mac, iPhone o iPad. Los datos viven
  en Cloudflare, no en tu computadora.
- **Como app de escritorio** (Electron), con los datos en tu Mac.

## Mapa del repositorio

| Carpeta | Qué hay |
| --- | --- |
| [`app/`](app/) | La aplicación: interfaz en React y Vite (`src/`), la parte de escritorio (`electron/`), scripts de QA y build (`scripts/`) e iconos |
| [`servicios/web/`](servicios/web/) | ArtTracker en la web: un Worker de Cloudflare que sirve la app, guarda los datos y ofrece la API y el MCP para agentes |
| [`servicios/reporte-equipo/`](servicios/reporte-equipo/) | El reporte diario del equipo: una página aparte donde cada persona cuenta cómo le fue |
| [`marca/`](marca/) | Identidad visual: logos, colores, tokens y el manual de marca |
| [`docs/`](docs/) | Documentación del producto y técnica, más los registros de los loops de mejora ([índice](docs/README.md)) |
| [`herramientas/`](herramientas/) | Lanzador de desarrollo para Mac y el sincronizador de skills para agentes |
| `.claude/`, `.agents/` | Skills para Claude Code y Codex (las de `.agents/` se generan, no se editan) |
| `.github/workflows/` | Gates de cada PR y publicación automática en Cloudflare |

`CLAUDE.md` y `AGENTS.md` son las reglas para agentes de código.

## Empezar

Requiere Node.js 22.

```bash
cd app
npm ci
npm run dev          # la app en el navegador, en http://localhost:5173
npm run app:dev      # la app de escritorio en modo desarrollo
```

Para ver datos de ejemplo sin tocar los tuyos, abre la app con `?demo`.

## Verificar antes de un PR

```bash
cd app && npm run build && cd ..
node --test app/src/lib/*.test.js
node --test app/electron/*.test.cjs
node --test servicios/web/test/*.test.mjs
node --test servicios/reporte-equipo/test/*.test.mjs
node --test herramientas/agentic/tests/*.test.mjs
node herramientas/agentic/sync-agentic-os.mjs --check
```

GitHub corre lo mismo en cada PR (`.github/workflows/gates.yml`).

## Publicar

La versión web se publica en Cloudflare. El primer despliegue y los secretos
se configuran una vez con `bash servicios/web/publicar.sh`; los pasos están en
[`servicios/web/LEEME.md`](servicios/web/LEEME.md). La app de escritorio se
empaqueta con `cd app && npm run empaquetar`.

## Datos y privacidad

El repositorio no guarda datos reales: ni proyectos, ni clientes, ni claves.
Las pruebas y la demo usan una cartera ficticia
(`app/src/lib/fixtures/cartera-ficticia.js`), y `npm run build` falla si el
bundle trae huellas de datos reales. Los secretos viven como secretos del
Worker en Cloudflare o de GitHub Actions. El `.gitignore` deja fuera
exportaciones, respaldos, `referencias/` y archivos `.env` o `.dev.vars`.
