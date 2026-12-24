# API y conector para agentes (opcional)

ArtTracker funciona igual sin esto. La API y el conector MCP existen para que
**cualquier** agente o herramienta (Claude, Codex, ChatGPT, Cursor, n8n, Atajos
de iOS, un script) pueda leer la cartera y proponer cambios, si su dueño lo
quiere. Nada depende de un proveedor en particular.

Todo vive en `app/src/lib/operaciones/` y es JavaScript puro (corre en la app,
en Node y en un Worker de Cloudflare). El frente web lo monta en el Worker.

## La idea: una sola puerta para cambiar datos

Cada cambio es una **operación con nombre** del catálogo
(`operaciones/catalogo.js`): `nota.registrar`, `actividad.mover`,
`entregable.cambiar_estado`… Cada una tiene:

- un **esquema de entrada** (JSON Schema) que se valida antes de tocar nada;
- una **vista previa** («esto voy a hacer»): las líneas en lenguaje claro y el
  cambio campo por campo, sin guardar;
- un **registro** al aplicarse: qué operación, con qué datos, quién (la clave)
  y por qué canal (`interfaz`, `api`, `mcp`, `anotador`, `sesion`). En el
  servidor, el autor sale de la sesión o de la clave, nunca de «Mi perfil».

Las operaciones usan los mutadores de siempre (`mutators.js`): mismas reglas
que la interfaz (fechas dentro de su fase, una macro con micros no recibe
entregables directos, etc.). Si una regla rechaza el cambio, la respuesta es
`sin_efecto`, nunca un cambio a medias.

### Lo que un agente puede y no puede hacer

| Puede (catálogo público) | No puede |
|---|---|
| Notas y reuniones, seguimiento de acuerdos | Eliminar nada |
| Crear macros y micros, moverlas, empezarlas, marcarlas hechas | Presupuesto, propuesta económica, riesgos, controles, indicadores, oportunidades, carga del equipo |
| Esperas de terceros e insumos por recibir | Ajustes, enlaces del equipo, calendario privado, respaldos |
| Entregables: crear, cambiar estado, mover fecha, ronda de revisión | Proyectos (crear, cerrar, ficha) |
| Agenda: crear y reprogramar eventos | |

Hay dos barreras: la lista blanca del catálogo y, después de calcular el
cambio, una revisión del diff que rechaza cualquier operación pública que toque
otra colección o elimine algo.

Las lecturas son **proyecciones** con lista blanca de campos: nunca el JSON
crudo, nunca secretos ni módulos opcionales.

Desde el 22 dic 2026 (pedido del dueño), una clave con alcance `leer` también
baja los **archivos entregados** con cada versión, de todos los proyectos. Es
solo lectura: con clave no se suben, cambian ni borran archivos, y cada
descarga queda en el registro de actividad con el nombre de la clave.

## Claves

Cada conexión usa una **clave personal revocable** (`at_…`) con alcance
`leer`, `leer` + `proponer` (solo `propuestas.crear`: deja propuestas en la
bandeja, que acepta la persona) o `leer` +
`escribir`. Se guarda solo su hash (SHA-256); la clave se
muestra una vez. Una clave de solo lectura puede pedir vistas previas y usar el
anotador, pero no guardar.

```js
import { generarClave } from './operaciones/servicio.js';
const { clave, hash } = await generarClave(); // mostrar `clave` una vez, guardar `hash`
```

## API REST (`/api/v1`)

`Authorization: Bearer at_…`. Respuestas JSON con `ETag` (versión del
documento). Contrato completo en `GET /api/v1/openapi.json` (público).

| Método y ruta | Qué hace |
|---|---|
| `GET /manana` | Resumen de la mañana: agenda de hoy, atrasos, esperas vencidas, entregas de la semana, lo que espera conformidad, el campo que pide atención y acuerdos recientes, con `texto` en Markdown listo para mostrar |
| `GET /hoy?dias=7` | Atrasos, lo que vence, entregables, esperas, agenda y acuerdos abiertos |
| `GET /proyectos` | Proyectos en curso con avance y próximo entregable |
| `GET /proyectos/{id}` | Fases, macros con micros, entregables, insumos, notas recientes |
| `GET /agenda?desde&hasta` | Eventos e hitos |
| `GET /notas?proyecto&desde&limite` | Bitácora |
| `GET /buscar?q=` | Proyectos, actividades, entregables y notas |
| `GET /equipo` | Personas con su id |
| `GET /propuestas?proyecto=` | Bandeja: propuestas pendientes (de correos, agentes o notas) |
| `GET /conformidad?proyecto=` | Entregables entregados que esperan la conformidad del cliente (`entregadoEl`, `diasEsperando`) |
| `GET /campo?proyecto=` | Avance de campo: efectivas contra la meta, ritmo por día, días sin avance y proyección al cierre |
| `GET /vencidos?proyecto=` | Macros y micros vencidas sin cerrar, lo más atrasado primero, con sus entregables pendientes |
| `GET /entregas?proyecto=` | Versiones enviadas con archivos, la más reciente primero: quién, descripción, `resultado` (`null` = en revisión), `archivos` (`id`, `nombre`, `bytes`, `url`) y `zip` |
| `GET /archivos/{id}` | Un archivo entregado, como descarga |
| `GET /archivos/zip?ids=a,b&nombre=` | Varios archivos (hasta 12) en un `.zip` |
| `GET /operaciones` | Catálogo público con esquemas |
| `POST /operaciones/{nombre}` | `{ "args": {…}, "motivo": "…" }`; con `?vista_previa=1` no guarda |
| `POST /lote` | `{ "operaciones": [{ "op", "args" }] }`: todo o nada |
| `POST /anotador` | Texto pegado → operaciones propuestas (no guarda) |
| `POST /correo` | Un correo → propuestas para la bandeja (no guarda) |

`If-Match: "<versión>"` opcional: si los datos cambiaron, responde 412. Sin
él, el servidor reintenta solo sobre los datos nuevos (por eso se guardan
operaciones, no documentos).

Errores: `{ ok: false, codigo, errores: [...] }` con `invalida` (422),
`sin_efecto` (422), `no_encontrado` (404), `no_permitida` (403), `conflicto`
(409), `version_distinta` (412), `sin_clave` (401).

En un lote, `{ "$creado": 0 }` es el id que creó la operación 0 (por ejemplo,
crear una micro y su entregable en un solo paso).

```bash
curl -s https://<dominio>/api/v1/hoy -H "Authorization: Bearer $ARTTRACKER_CLAVE"

curl -s "https://<dominio>/api/v1/operaciones/actividad.mover?vista_previa=1" \
  -H "Authorization: Bearer $ARTTRACKER_CLAVE" -H 'content-type: application/json' \
  -d '{"args":{"tipo":"macro","id":"m-…","fin":"2026-08-21","motivo":"Acordado por correo con el cliente"}}'
```

### Bandeja de propuestas

Lo que llega de fuera no se aplica solo: queda en `datos.propuestas` hasta que
la persona lo acepta o lo descarta en la app.

- `propuestas.crear` (pública, requiere clave de escritura) recibe
  `{ origen: correo|agente|nota, tipo: operaciones|nuevo_proyecto, resumen,
  proyectoId?, operaciones: [{op, args}], evidencia: {asunto?, fecha?, de?,
  enlace?, extracto?} }`. Las operaciones se validan contra el catálogo
  público, pero no se aplican.
- `propuestas.aceptar` `{ id, elegidas? }` (solo desde la app) aplica sus
  operaciones, o las elegidas por posición, todo o nada. La vista previa trae
  `detalle` con una línea por operación.
- `propuestas.descartar` `{ id, motivo? }` (solo desde la app) la deja
  descartada, sin aplicar nada.
- `POST /correo` y la herramienta MCP `leer_correo` leen un correo que la
  persona pega o pasa a mano y devuelven propuestas listas para
  `propuestas.crear`. **La app no se conecta al correo ni lo lee por su
  cuenta** (decisión de Gonzalo, 12 dic 2026): los correos los maneja él, y
  un agente solo debe usar esto con el texto que él le dé, nunca recorriendo
  su buzón. Detectan entregas («les hacemos
  llegar el informe…»), conformidad del cliente y posibles proyectos nuevos
  (TDR, invitación, cotización), cada una con su evidencia. El proyecto se
  reconoce por su código, nombre o alias en el asunto.
- `POST /correo` acepta además `proyectoId` (el proyecto, si quien pega ya
  lo sabe; manda sobre el asunto), `nuevo: true` (posible proyecto nuevo) e
  `idExterno` (un id del mensaje, opcional), que viaja en
  `evidencia.idExterno`. `propuestas.crear` rechaza con `sin_efecto` la misma
  propuesta (tipo y operaciones) del mismo `idExterno`, aunque ya se haya
  aceptado o descartado: pegar dos veces el mismo correo no duplica nada.

### Conformidad del cliente

En los proyectos reales, la conformidad del cliente es la compuerta final. Un
entregable `entregado` sin `conformidad` está «entregado, esperando
conformidad» (en `GET /conformidad`, en `resumen_hoy` y en el resumen de la
mañana).

- `entregable.marcar_al_cliente` `{ proyectoId, entregableIds }` dice, una vez por
  proyecto, cuáles van al cliente. Los demás que siguen abiertos quedan internos.
- `entregable.registrar_conformidad` `{ proyectoId, entregableId, fecha?, nota? }`
  guarda `conformidad: { en, nota? }`. Solo vale si el entregable ya está
  entregado; la fecha por omisión es hoy en Lima.
- `entregable.quitar_conformidad` la deshace.
- Si el entregable vuelve a otro estado, la conformidad se borra.
- Nunca se registra sola: el anotador la propone sin marcar cuando una nota
  dice que el cliente dio conformidad.

### Conversación de un entregable

- `entregable.comentar` `{ proyectoId, entregableId, texto }` deja un mensaje
  en `entregable.conversacion` con la persona del contexto como autora (nunca
  «Mi perfil» fuera de la app) y la versión que corre. No hay operación para
  borrar: se borra desde la app, que deja «Mensaje borrado» en su lugar.

### Avance de campo

Cada proyecto puede llevar su campo: una meta (`campo: { meta, unidad?, inicio?, fin? }`,
solo desde la app con `campo.definir_meta`) y los partes del día
(`campoRegistros`).

- `campo.registrar_avance` `{ proyectoId, fecha?, efectivas? | acumulado?, segmento?, nota? }`
  anota lo hecho ese día. Con `acumulado` (el total a la fecha, del segmento si
  se indica) la app resta lo ya registrado; el acumulado no puede bajar. Es
  pública: la pueden usar la API, el MCP y la bandeja.
- `GET /campo` y la herramienta MCP `avance_campo` devuelven por proyecto:
  `total`, `meta`, `porcentaje`, `porDia` (desde el inicio), `porDiaReciente`
  (últimos 7 días), `diasSinAvance`, `proyeccion` (día en que se llegaría a la
  meta a ese ritmo), `necesarioPorDia` para llegar al `fin`, `llegaAlFin` y
  `estado`: `detenido` (3 días o más sin avance), `atrasado`, `a_tiempo`,
  `sin_meta`, `sin_registros` o `completo`. Inicio y fin, si no se fijan, son
  los de la macro de campo del plan.
- Un correo o una nota con una cifra («Lima Sur: 320 de 400 encuestas») se
  propone como registro, sin marcar, solo si el proyecto ya lleva su campo en
  la app. Un porcentaje solo no se registra.
- Quitar un registro (`campo.quitar_registro`) es solo desde la app.

### Poner el plan al día

Cuando el plan queda viejo (decenas de actividades vencidas sin cerrar), se
resuelve de una vez con `vencidos.resolver`:

```json
{ "args": { "items": [
  { "tipo": "macro", "id": "m-…", "accion": "hecha" },
  { "tipo": "macro", "id": "m-…", "accion": "mover", "dias": 14, "motivo": "Acordado por correo" },
  { "tipo": "micro", "id": "mi-…", "accion": "mover", "desde": "2026-12-15" },
  { "tipo": "micro", "id": "mi-…", "accion": "no_aplica", "motivo": "El cliente lo retiró" }
], "cerrarEntregables": false } }
```

- `hecha`: se hizo; con quiénes, si se dan `responsableIds` (si no, sus responsables).
- `mover`: corre la actividad `dias` días o la hace empezar en `desde`, con la
  misma duración. Una macro arrastra sus micros abiertas.
- `no_aplica`: ya no se hará. No se borra: queda cerrada con
  `noAplica: { en, motivo }`, que la saca de vencidos, atención y avance
  pendiente. `actividad.reabrir` la devuelve y quita la marca.
- Con entregables sin entregar, ambas piden `cerrarEntregables: true`. Con
  `hecha` se dan por entregados. Con `no_aplica` llevan la misma marca
  `noAplica` y conservan su estado: no cuentan como pendientes ni como
  entregas hechas (nunca se da por entregado lo que no se entregó).
- Todo o nada. La vista previa trae `detalle`: una línea por actividad.

Solo desde la app (no desde agentes): `cronograma.reimportar` aplica una
versión nueva del Excel sobre un proyecto sin duplicar, y
`migrarRumbo(destino, rumbo)` suma la cartera de Rumbo (la app antes de
cambiar de nombre). Ver `app/src/lib/operaciones/reimportar.js` y
`migrar-rumbo.js`. `migrarRumbo` acepta `excluir: [idRumbo]`,
`equivalencias: { idRumbo: idArtTracker }` (ya migrado con otro nombre),
`personas: { 'nombre en Rumbo': idPersona }` (alias) y `archivado: true` o
`[idRumbo]`. Con esta última opción, los proyectos llegan finalizados, sin
`estadoFuente` y con `archivadoAlMigrar`, así que no aparecen en Hoy ni en
vencidos. El informe lista además los proyectos y personas que se parecen a
algo de ArtTracker (`posibles`) y los `errores` de las opciones.

## Conector MCP (`/mcp`)

Streamable HTTP sin estado, respuestas JSON. Habla la versión `2026-07-28`
(`server/discover`, sin handshake) y las anteriores (`initialize`) para los
clientes que aún no se actualizan. Misma clave en `Authorization`.

Herramientas: `resumen_manana` (el brief del día en texto), `resumen_hoy`, `listar_proyectos`, `ver_proyecto`, `agenda`,
`notas`, `buscar`, `equipo`, `avance_campo`, una por cada operación pública
(`nota_registrar`, `actividad_mover`, … con `vista_previa: true` opcional),
`aplicar_lote` y `anotar`. Recursos: `arttracker://proyecto/<id>` en Markdown.

Conectar, según el cliente (todo opcional):

- **Claude** (web, escritorio, Claude Code): agregar un conector personalizado
  con la URL `https://<dominio>/mcp` y la cabecera `Authorization`. En Claude
  Code: `claude mcp add --transport http arttracker https://<dominio>/mcp --header "Authorization: Bearer $ARTTRACKER_CLAVE"`.
- **Codex** y otros clientes MCP: un servidor HTTP con esa URL y esa cabecera
  en su archivo de configuración.
- **Sin MCP**: cualquier agente que sepa usar OpenAPI lee
  `/api/v1/openapi.json`.

Las instrucciones del servidor piden al agente usar `vista_previa: true`,
mostrar las líneas y aplicar solo con el visto bueno de la persona.

## Anotador

`anotar(datos, { texto, tipo, proyectoId?, fecha?, titulo? })` en
`operaciones/anotador.js`. `tipo`: `reunion`, `reporte` o `correo`. Devuelve
`propuestas` (cada una con `op`, `args`, `resumen`, `lineas`, `confianza`,
`razon` y si viene `marcada`), `descartadas` (con el motivo), `senales` y las
líneas `sinProyecto`. `operacionesMarcadas(propuestas, ids?)` las deja listas
para `aplicarLote` o `POST /lote`.

Por omisión usa las reglas de la app (`transcripcion.js` y `acordado.js`), sin
IA. Además:

- **Correo**: quita cabeceras, saludo, firma y lo citado; el asunto sugiere el
  proyecto y titula la nota; el texto original queda como fuente.
- **Fecha renegociada** de una actividad citada («el campo termina el 21 de
  agosto») → `actividad.mover` con el motivo.
- **Conformidad del cliente** → la línea pasa a decisión y se propone el
  entregable nombrado como entregado.
- **«Quedamos en esperar X del cliente»** sin actividad → insumo por recibir.
- **Avance de campo por cuotas** («Lima Sur: 320 de 400 encuestas», «NSE C
  vamos 85 %», «cuota de mujeres cubierta») → señal `avance_campo` con
  segmento, lo hecho, la meta y el porcentaje. No cambia el plan.
- **Rondas**: «arrancó la ronda 2» pasa a en curso la macro de esa ronda;
  «terminó la ronda 2» la propone como hecha (desmarcada). Sin una macro para
  la ronda, queda la señal `ronda`.
- **Cierre de campo** («cerramos el campo») → propone como hecha la macro de
  campo abierta (desmarcada).
- Cada acuerdo que va al plan nace ligado a su nota (`origen`), así deja de
  contarse como acuerdo abierto, y con su entregable, como en «Revisar lo
  acordado».

Un **proveedor de IA** es opcional: `anotarConProveedor(datos, entrada, {
proveedor })`, donde `proveedor({ texto, catalogo, contexto })` devuelve `{
operaciones }`. Sus propuestas pasan por la misma validación y lista blanca,
llegan desmarcadas y, si el proveedor falla, quedan las reglas.

### Al guardar una nota

`anotarAlGuardar(datos, { texto, fecha?, proyectoId?, tipo? })` en
`operaciones/nota-al-guardar.js`. Corre una sola vez, cuando se guarda la nota.
Es tolerante: no pide sintaxis y nunca reescribe el texto.

- **Varios proyectos en una nota**: la nota se parte por los encabezados que
  nombran un proyecto por código, nombre o alias («## SAT-2026»,
  «**Encuesta ciudadana**», «Proyecto SAT:», «SAT: …»). Sale una nota por
  proyecto, cada una con sus líneas tal cual. Lo que va antes del primer
  encabezado es del `proyectoId` dado; si no se da ninguno, queda en
  `sinProyecto`.
- **Tareas**: casillas «[ ]», con o sin viñeta, y frases que juntan una
  persona del equipo, un compromiso («va a», «tiene que», «revisará») y una
  fecha. Se proponen como una micro con la persona y la fecha. Las fechas
  relativas («el viernes», «15/10», «la próxima semana») se calculan desde el
  día de la nota, en hora de Lima.
  - La casilla se propone marcada; la frase, sin marcar.
  - Sin fecha no se inventa una: queda como compromiso de la nota, con la señal
    `tarea_sin_fecha`.
  - Un nombre de pila repetido en el equipo no asigna a nadie.
  - Una macro que tiene su propio entregable no recibe micros.
- **«Decisión:», «Acordado:», «Acuerdo:», «Quedamos en…»** se devuelven en
  `lecturas`. Solo generan una operación si nombran una actividad con una
  fecha nueva (`actividad.mover`) o dan conformidad a un entregable.
- Las notas van primero en `propuestas` y siempre marcadas. Cada tarea apunta
  a su nota y a su línea (`origen`), así la casilla deja de contarse como
  acuerdo abierto.

### Historial aparte de lo automático

`bitacora.separar_automaticas` (solo desde la app) saca de la bitácora lo que
la app escribió sola: la importación del cronograma y las funciones del equipo.
Lo guarda en `historialSistema`, sin borrar nada, con `separadaEn`. La vista
previa cuenta por origen. Con `{ devolver: true }` vuelve a la bitácora.

## Para el anfitrión (Worker)

```js
import { crearManejadorApi } from './lib/operaciones/http.js';
import { crearManejadorMcp } from './lib/operaciones/mcp.js';
import { autenticadorPorClaves } from './lib/operaciones/servicio.js';

const almacen = {
  leer: async () => ({ datos, version }),          // datos ya pasados por migrarDatos
  escribir: async ({ datos, versionAnterior, registros }) => ({ version }),
  // si versionAnterior no es la vigente: throw Object.assign(new Error(), { codigo: 'conflicto_version' })
};
const autenticar = autenticadorPorClaves(async () => clavesGuardadas);
const api = crearManejadorApi({ almacen, autenticar });
const mcp = crearManejadorMcp({ almacen, autenticar });
```

Empaquetado para Worker (`esbuild --platform=neutral`, `lucide-react`
externo): ~155 KB, ~52 KB gzip. Los `registros` van al registro de actividad del
servidor (`actividad/` en el almacén, `GET /api/actividad`; ver
`servicios/web/LEEME.md`): quién, qué, sobre qué, cuándo y por qué canal.
