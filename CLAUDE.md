# ArtTracker: guía de Claude y agentic OS

ArtTracker es una aplicación local-first de gestión profesional de proyectos de
investigación. Stack: Electron + React/Vite/JavaScript en `app/`. Las reglas
compartidas están en `AGENTS.md`; las reglas Astryx existentes se conservan en
`app/.claude/CLAUDE.md` y deben leerse cuando una tarea toque interfaz.
El mapa de carpetas está en `README.md` y el índice de documentos en
`docs/README.md`.

## ArtTracker para el equipo y decisiones del dueño

El trabajo de llevar ArtTracker al equipo (versiones 1 y 2) se guía por tres
documentos: el plan por tandas en `docs/producto/equipo-plan-v1.md`, la
propuesta de diseño y funciones en `docs/producto/equipo-propuesta.md` y las
decisiones del dueño en `docs/producto/decisiones.md`.

- Antes de empezar una tanda del plan o una unidad de un loop, leer
  `docs/producto/decisiones.md` y preguntar al dueño, todas juntas y antes de
  escribir código, las decisiones abiertas cuyo campo «Frena» la nombre.
- No construir sobre una sugerencia como si estuviera aprobada; avanzar solo
  en lo que no depende de la respuesta.
- Al recibir la respuesta, pasarla a «Decididas» con la fecha y sus palabras.
- La app es general y configurable: nada de nombres de personas, clientes ni
  herramientas en el código; roles y ajustes en su lugar.

## Enrutamiento

- Construir o corregir: `scope-lock` → implementación focalizada → gates →
  `cerrar-trabajo` únicamente si el usuario pide commitear o cerrar.
- Rediseñar o pulir UI: `revamp-visual` + `ver-ui` → build y QA visual, con los
  criterios de `docs/tecnico/guia-diseno.md` (comunes con FlowTracker).
- Operar el repositorio: `cerrar-trabajo`, `publicar`, `preparar-release`,
  `notas-parche` o `auditoria-deuda` según la solicitud.
- Mejora continua de usabilidad: una vuelta = una unidad de
  `docs/loops/loop-usabilidad.md`, con sus reglas, gates y registro.
- Loop indefinido («déjalo en loop», «sigue sin parar»): `preparar-loop-indefinido`
  arma el encargo y el reloj de fondo; cada vuelta sigue su `docs/loops/loop-<tema>.md`.
- Loop de estética y funcionalidad (cerrado el 2026-09-26): `docs/loops/loop-estetica.md`
  guarda sus medidas, el registro y las decisiones abiertas para retomarlo.
- Loop de funcionalidad y estética por flujos reales (reabierto el 2026-09-27;
  F5 pasó a notas en vivo con `/ @ $ #`): `docs/loops/loop-flujos.md` guarda el
  tablero y lo pendiente.
- Loop del Resumen operativo (abierto el 2026-09-28, en pausa desde el
  2026-09-29): pulir y endurecer Panorama › Resumen operativo;
  `docs/loops/loop-resumen-operativo.md` guarda el tablero y la lista de pendientes
  en «Pausa del 2026-09-29».
- Loop de movimiento, identidad e integraciones (2026-09-28, cerrado el
  2026-09-29 al terminar la lista de recorridos): animación, texto contenido,
  identidad de proyecto, cronograma y Google Calendar sin cuenta;
  `docs/loops/loop-movimiento.md` guarda el registro y las observaciones abiertas.
- Modelo de trabajo, reporte diario del equipo y revisión de productos
  (abierto el 2026-09-30): fases, macros, eventos, micros, actividades
  recurrentes, entregables y series periódicas; `docs/producto/plan-trabajo-y-revision.md`
  guarda el modelo, las unidades U1 a U10, los casos reales (§8), el
  cronograma oficial e interno (§9) y las series en una fila (§10). Loop
  cerrado el 2026-09-30: `docs/loops/loop-trabajo-y-revision.md` guarda el
  registro y lo abierto en «Cierre del loop».
- Loop de ingreso (abierto y cerrado el 2026-10-02): que registrar un reporte
  diario como el del 2 oct, pegado o dictado, sea intuitivo y rápido dentro de
  la app, sin scripts; `docs/loops/loop-ingreso.md` guarda la vara, el tablero U0 a
  U30, el registro y lo abierto en «Cierre del loop».
- Loop de estética 2 (2026-10-03 y 2026-10-04, cerrado): «calma y profesional
  con especial énfasis en los nuevos visuales de esta semana»; U0–U32 hechos;
  `docs/loops/loop-estetica-2.md` guarda el registro, las excepciones y dos
  preguntas abiertas al dueño. Herramientas de medición y capturas en
  `app/scripts/estetica/`.
- Loop del reporte del día (2026-10-05 y 2026-10-06, cerrado):
  que Gestión › Reporte del día entienda cómo el dueño redacta sus apuntes
  (encabezado por proyecto, viñetas, «Adicionales» sin proyecto) y que el
  editor sea cómodo desde la primera tecla; `docs/loops/loop-reporte-dia.md` guarda
  la vara, el tablero, el registro y tres decisiones abiertas del dueño.
- Trabajo con dos o más líneas independientes: `orquestar-trabajo`; mantener
  serial lo trivial, destructivo, externo o con ownership solapado.

Las instrucciones canónicas de los skills están en `.claude/skills/`. Los
archivos de `.agents/skills/` son adaptadores generados para Codex. Validar la
sincronización con `node herramientas/agentic/sync-agentic-os.mjs --check` y no editar los
adaptadores.

## Reglas de producto

- Mantener macros y micros como vocabulario del cronograma.
- Separar lectura y edición: seleccionar muestra detalle; editar requiere una
  acción explícita.
- Usar lenguaje operativo claro y evitar abreviaturas ambiguas.
- Respetar la identidad y tokens existentes; no crear una segunda navegación.
- Preservar datos Pulso, trazabilidad, responsables históricos y bitácora.
- No probar acciones destructivas sobre datos reales; cancelar antes de
  confirmar cuando el objetivo sea solo validar la interfaz.

## Verificación

```bash
cd app && npm run build
node --test app/src/lib/*.test.js
node --test app/electron/*.test.cjs
node --test servicios/web/test/*.test.mjs
node herramientas/agentic/sync-agentic-os.mjs --check
```

ArtTracker en la web: `servicios/web/` es el Worker de Cloudflare (app + datos en un
Durable Object + enlaces personales); `cd app && npm run build:nube` genera la app que sirve. Ver
`servicios/web/LEEME.md`. CI corre estos gates en cada PR (`.github/workflows/gates.yml`).

Con el servidor de desarrollo en marcha (`?demo`), además de `qa:choques`,
`qa:estetica`, `qa:dialogos` y `qa:jerga`: `npm run qa:recorte` (nada queda fuera
de alcance en las vistas de trabajo), `npm run qa:bordes` (ningún texto toca el
borde inferior de su fila o tarjeta), `npm run qa:suelto -- --exigir` (todo texto
vive dentro de una caja: tarjeta, fila, barra o etiqueta), `npm run qa:truncados -- --exigir`
(ningún texto cortado con «…» salvo las píldoras del calendario por mes y el título
de un bloque de media hora; correrlo
también con `--ancho 1180 --alto 720`) y `npm run qa:llegada` (los enlaces a otra
sección dejan volver y señalan el elemento; ver `docs/producto/navegacion-ir-y-volver.md`).
`npm run qa:capas-movil`: a 390 y 430 px abre selectores, menús y diálogos y falla si alguna capa
se sale de la pantalla o si un globo no es hoja inferior (revisar también sobre un build, no solo dev).
`npm run qa:franjas`: ningún bloque, tarjeta o fila lleva una franja lateral de
acento (borde más grueso o de color a un lado); regla del dueño del 12 dic 2026:
el estado se dice con tono de fondo, icono y palabra.
`npm run qa:brillos`: en claro y oscuro, ninguna caja lleva un brillo claro
arriba (sombra interior `inset 0 1px` más clara que su fondo o borde superior
más claro que el inferior); regla del dueño del 12 dic 2026.
`?demo=reunion` carga la misma demo con una reunión de estatus reciente; los
`qa:*` que recorren rutas la visitan en un escenario del Resumen operativo.

Para empaquetar: `cd app && npm run empaquetar`. El ZIP macOS actual se genera
en `app/release/ArtTracker-<version>-arm64-mac.zip`; hoy no está firmado.
