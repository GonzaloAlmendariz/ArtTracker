# ArtTracker en la web

Un Worker de Cloudflare que sirve la app y guarda sus datos. Así ArtTracker
funciona desde cualquier navegador (Mac, iPhone, iPad) sin que los archivos
vivan en una sola máquina.

- **La app**: el build web de `app/` (`npm run build:nube`), servido como
  archivos estáticos.
- **Los datos**: un solo JSON (`datos/arttracker-data.json`) en un Durable
  Object con SQLite (`src/almacen-do.js`; plan gratuito, sin tarjeta), que
  imita lo que se usaba de R2. Para pasar a R2 más adelante basta el binding
  `DATOS` (comentado en `wrangler.toml`) y volver a subir los datos. Guardar
  exige el etag de lo que se leyó: si otro dispositivo guardó antes, el guardado
  se rechaza y la app pide recargar. Nada se pisa en silencio.
- **Respaldos**: el primer guardado de cada hora (hora de Lima) deja una copia
  del estado anterior en `respaldos/`. El propio almacén borra los respaldos de
  más de 90 días (máximo 400) y el registro de actividad de más de 365 (máximo
  50 000 archivos; ver «Registro de actividad»).
- **Acceso (por defecto, sin tarjeta)**: enlaces personales
  (`src/enlaces.js`). El dueño abre `https://<dominio>/entrar#<token>` y queda
  una cookie de sesión firmada (HttpOnly, Secure, SameSite=Strict, 30 días).
  Del token del dueño solo se guarda el hash (secreto `ENLACE_DUENO_HASH`);
  `SESION_FIRMA` firma las cookies (cambiarlo cierra todas las sesiones). Los
  enlaces del equipo los crea un editor con `POST /api/enlaces`
  (`{ "nombre", "correo", "editor": false, "personaId"? }`; la dirección se ve
  una sola vez). Con `personaId` (una persona activa de Equipo) el enlace queda
  atado a esa persona: el correo y el nombre salen de ella si no vienen. Los
  enlaces se guardan como hash y se revocan con `POST /api/enlaces/<id>/revocar`.
  Máximo 10 intentos fallidos por hora por IP (sin tope global, para que nadie
  bloquee al dueño). `publicar.sh` crea el enlace del dueño y lo deja copiado.
  La app (sin datos) es pública; la API no.
  - **iPhone/iPad:** la app instalada en la pantalla de inicio no comparte la
    sesión con Safari. Orden: abrir la dirección en Safari › Compartir ›
    Agregar a inicio; abrir la app instalada y, en «Entrar», pegar el enlace.
  - **Si se pierde un aparato:** la sesión del dueño es una cookie firmada que
    no se consulta contra ninguna lista; solo se corta rotando `SESION_FIRMA`.
    Correr `bash servicios/web/publicar.sh` y responder que sí a «crear un enlace nuevo»
    (cambia el enlace del dueño y la firma). Se cierran todas las sesiones,
    también las del equipo, cuyos enlaces siguen sirviendo para volver a entrar.
    Un enlace del equipo perdido se revoca con `POST /api/enlaces/<id>/revocar`.
- **Acceso con tu correo (Cloudflare Access, recomendado)**: si están
  `ACCESS_EQUIPO` y `ACCESS_AUD`, se entra con el correo y un código que
  llega a ese correo; la sesión dura lo que diga la aplicación de Access (1
  mes). Los correos de `EDITORES` editan; cualquier otro correo que la
  política deje entrar solo consulta (`/api/consulta`). Con Access delante,
  `/entrar` lleva directo a la app y una sesión vencida recarga la página
  para pedir el código otra vez. `/api/v1` y `/mcp` van con política
  «Bypass» y se protegen con las claves de agente. Pasos en «Entrar con tu
  correo» más abajo. Zero Trust puede pedir tarjeta aunque se elija el plan
  Free.
- **Secretos**: los tokens del reporte del equipo y la dirección privada de
  Google Calendar nunca salen en `/api/exportar` ni en `/api/consulta`.

## Versión mínima para guardar

Cada escritura de la app (`PUT /api/datos`, `POST /api/cambios`, `POST /api/operaciones`) lleva su
versión (`version` de `app/package.json`) en la cabecera `x-arttracker-version`.
El Worker se publica junto con `dist-nube`, así que la versión mínima por
omisión es la de la app que sirve: una pestaña o una PWA abierta con una
versión anterior recibe `426` con
`{ "ok": false, "codigo": "version_vieja", "error": "Hay una versión nueva de ArtTracker. Recarga para seguir guardando." }`
y no guarda nada; la app muestra arriba un aviso fijo con «Recargar» y deja de
intentar. Las versiones se comparan por número (1.10.0 > 1.9.0).

- Solo frena si la versión sube: para que un cambio en la forma de los datos
  deje fuera a las copias viejas, subir `version` en `app/package.json`.
- `VERSION_MINIMA` (variable del Worker, opcional) fija otra mínima, por
  ejemplo más baja para dejar guardar a una versión anterior; si no es semver
  válido se ignora.
- No se bloquean las lecturas, ni `/api/v1` ni `/mcp` (los usan agentes, no la
  app), ni el resto de rutas de la API.

## App de escritorio

La app de Mac (Electron) puede usar este servidor como única fuente, igual que
la web. En Ajustes › Servidor se pega el enlace personal
(`https://<dominio>/entrar#<token>`): el proceso principal lo canjea con
`POST /api/entrar` (con `origin` del mismo dominio) y guarda solo la cookie
`at_sesion`, cifrada con el llavero del sistema, en `servidor.json` de la
carpeta de datos de la app. El token no se guarda y la interfaz nunca ve la
cookie: pide por IPC solo `/api/datos`, `/api/cambios`, `/api/yo`,
`/api/version`, `/api/consulta` y `/api/respaldos*` de ese dominio
(`app/electron/servidor.cjs`).

- Conectar no cambia nada solo. Si `/api/datos` responde 404 (servidor vacío),
  la Mac sigue con su archivo local; pasar esos datos al servidor es un paso
  aparte. Si hay datos, la app pregunta antes de pasar a leer y guardar ahí; el
  archivo local queda como estaba.
- Cada estado que el servidor confirma se guarda como copia
  (`servidor-copia.json`). Sin conexión, la app abre esa copia en solo lectura
  con el aviso «Sin conexión. Datos de las 3:40 p. m.» y vuelve a probar cada
  30 s. La primera copia de cada día queda en `respaldos-servidor/AAAA-MM-DD.json`;
  los de más de 30 días se borran solos.
- Al abrir, la app lee `GET /api/version`: si su versión es menor que
  `minima`, abre en solo lectura con «Hay una versión nueva de ArtTracker» y un
  botón de descarga (`URL_DESCARGA_APP` en `app/src/lib/servidor-escritorio.js`,
  o `VITE_URL_DESCARGA_APP` al construir).
- La sesión dura lo que la cookie (30 días); al vencer, la app abre la copia y
  pide volver a pegar el enlace. «Olvidar conexión» borra la sesión.

## Instalarla como app

El build para la nube es una PWA: en el iPhone o el iPad, Safari › Compartir
› Agregar a inicio; en el Mac, Safari › Archivo › Agregar al Dock (o Chrome ›
Instalar). Abre a pantalla completa, con su icono. El service worker
(`app/pwa/plugin.js`) solo guarda la app (HTML, JS, CSS, iconos) para que abra
rápido; nunca guarda `/api` ni `/mcp`, así que los datos siempre son los del
servidor. Sin conexión abre la app y avisa que no pudo traer los datos.

## API

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /api/version` | cualquier login | `{ ok, minima, servida }`: versión mínima de la app para guardar y versión de la app que sirve este despliegue (ver «Versión mínima para guardar») |
| `GET /api/yo` | cualquier login | correo y si puede editar; `personaId` y `nombre` si la sesión se une a una persona del equipo |
| `GET /api/datos` | editores | datos completos con `ETag`; con `If-None-Match: <etag>` responde `304` si no cambió (la app pregunta así al volver a la pestaña y cada 60 s) |
| `PUT /api/datos` | editores | guarda el archivo completo con `If-Match: <etag>` o `If-None-Match: *` la primera vez; la app solo lo usa para la primera subida y para cambios de más de 3,5 MB (una importación); deja una entrada `guardado_completo` en el registro |
| `POST /api/cambios` | editores, solo la propia app | guardado normal de la app web: `{ "base": "<etag leído>", "cambios": [...] }` (formato en `app/src/lib/cambios.js`; tope 4 MB). Si lo vigente es `base`, aplica directo; si otro guardó en medio, aplica sobre lo vigente (fusión) y reintenta hasta 3 veces si alguien guarda entre la lectura y la escritura. Lo que ya no existe (otro lo borró) se descarta. Responde `{ ok, version, fusionado, descartados }` + `ETag`, y `datos` solo si `fusionado`. No migra: guarda lo aplicado. Deja una entrada `cambios` (canal `guardado`) con un resumen («3 cambios en proyectos, 1 en bitacora») y el primer elemento tocado. `409` si no hay datos todavía o si no pudo tras los reintentos |
| `POST /api/operaciones` | editores, solo la propia app | `{ "operaciones": [{ "op", "args", "motivo" }], "vistaPrevia"?, "version"? }` (o `If-Match`); aplica con `crearServicio` y firma con la persona de la sesión (canal `sesion`). Responde como `POST /api/v1/lote` (`{ ok, vista_previa, resultados, lineas, version }` + `ETag`; errores `{ ok: false, codigo, errores }`) |
| `GET /api/actividad?desde=AAAA-MM-DD&hasta=…&limite=…` | editores | registro de actividad, de lo más nuevo a lo más viejo (por omisión, los últimos 7 días de Lima y 200 entradas; máximo 366 días y 1000) |
| `GET /api/consulta` | cualquier login | cronograma de solo lectura, sin secretos |
| `GET /api/exportar` | editores | descarga sin secretos |
| `GET /api/respaldos` y `/api/respaldos/<id>` | editores | respaldos por hora |
| `GET /api/claves` | editores | claves de API (sin el hash) |
| `POST /api/claves` | editores | `{ "nombre", "alcance": ["leer"] \| ["leer","proponer"] \| ["leer","escribir"] }` («proponer»: solo `propuestas.crear`); devuelve la clave `at_…` una sola vez |
| `POST /api/claves/<id>/revocar` | editores | la clave deja de servir al instante |
| `GET /api/enlaces`, `POST /api/enlaces`, `POST /api/enlaces/<id>/revocar` | editores | enlaces personales (ver «Acceso») |
| `/api/v1/*` | clave de API | API abierta (ver `docs/tecnico/api.md`); `openapi.json` es público |
| `/mcp` | clave de API | servidor MCP (Streamable HTTP) con las mismas operaciones |

## Conectar un agente

1. Crear una clave desde la app web (o con `POST /api/claves` desde la
   consola del navegador, logueado como editor). Se ve una sola vez.
2. En Claude, Codex u otro cliente MCP: servidor `https://<dominio>/mcp` con
   cabecera `Authorization: Bearer at_…`. Para REST, la misma cabecera contra
   `https://<dominio>/api/v1`.
3. Cada escritura queda en el registro de actividad: quién (el nombre de la
   clave), qué operación, sobre qué y cuándo.

## Quién hizo cada cambio y registro de actividad

- **Quién llama**: la sesión (enlace personal, Access o modo local) da un
  correo; el Worker lo une en cada petición con la persona activa de
  `datos.responsables` cuyo `correo` coincide (recortado, sin mayúsculas), o
  con la persona del enlace si se creó con `personaId`
  (`app/src/lib/identidad.js`). Un cambio de correo en Equipo se nota en la
  siguiente petición. Con acceso abierto no se une a nadie.
- **Autoría**: lo que se aplica en el servidor (`/api/operaciones`, API v1,
  MCP) firma solo con la persona de la sesión (`autorId`); si no hay, queda sin
  autor. La app web firma el historial con la persona que le da `GET /api/yo`
  (`fijarAutorSesion` en `mutators.js`). «Mi perfil» (`ajustes.miResponsableId`) es un ajuste compartido del
  documento y solo firma en la app local.
- **Registro de actividad**: uno solo, lo escribe el Worker en
  `actividad/<día de Lima>/<instante>-<aleatorio>.json`. Cada entrada:
  `{ en, quien: { correo, personaId, nombre }, canal, accion, objetivo, resumen }`,
  con canal `sesion`, `api`, `mcp`, `guardado` (PUT `/api/datos` y POST `/api/cambios`) o `acceso`
  (crear y revocar enlaces y claves; nunca guarda la clave ni el token). Si
  escribirlo falla, se avisa en consola y el guardado sigue. Los registros
  viejos de `operaciones/<fecha>/…` ya no se escriben, pero `/api/actividad`
  los sigue mostrando hasta que la retención los borre.

## Cómo entras con el acceso cerrado

Desde el 15 dic, publicar deja el acceso **cerrado**: sin sesión, la app manda
a «Entrar» y la API responde «Necesitas iniciar sesión». Tú entras con tu
enlace personal de dueño, `https://<dominio>/entrar#<token>`. Hay tres formas
de tenerlo; basta una.

1. **Desde GitHub, sin la Mac (recomendada).** Inventa un token de 40 a 64
   letras y números, sin espacios ni símbolos (un gestor de contraseñas lo
   genera; en la Mac: `openssl rand -hex 24`). Guárdalo donde guardas tus
   contraseñas. En GitHub › el repositorio › Settings › Secrets and variables
   › Actions › **New repository secret**: nombre `ENLACE_DUENO`, valor el
   token. En cada publicación el flujo pone su huella SHA-256 en el Worker
   (el token nunca se guarda allí) y, si falta, una `SESION_FIRMA` nueva. Tu
   enlace queda así:
   `https://arttracker.flowtracker-gonzalo.workers.dev/entrar#<token>`.
   Si ya tenías un enlace de `publicar.sh`, este lo reemplaza.
2. **Desde la Mac:** `bash servicios/web/publicar.sh` crea el enlace y lo deja
   copiado (ver más abajo). Sirve si no creas `ENLACE_DUENO`; si lo creas,
   la siguiente publicación pone su huella en lugar de la de este enlace.
3. **Con tu correo:** Cloudflare Access, en «Entrar con tu correo».

Ábrelo una vez en cada aparato (Mac, iPhone, iPad); la sesión dura 30 días y
se renueva abriéndolo de nuevo. En el iPhone, la app instalada en la pantalla
de inicio guarda su propia sesión: ábrela y pega el enlace en «Entrar».

**Nadie queda afuera por error.** Si al publicar no hay ninguna forma de
entrar (ni `ENLACE_DUENO`, ni un enlace previo, ni Access), el flujo no
publica, lo dice en el resumen de la ejecución, y la versión anterior sigue
en línea sin cambios.

### Abierto mientras se construye (desde el 15 dic 2026)

Pedido del dueño: mientras se construye la app, el acceso queda **abierto**
al publicar, para entrar desde el teléfono sin buscar el enlace. Cualquiera
con la dirección ve y edita, y la app muestra «Acceso abierto». La dirección
`*.workers.dev` aparece en registros públicos de certificados: **cerrarlo
antes de cargar datos de clientes o de abrir la app al equipo.**

Para cerrarlo, una de estas dos cosas y volver a publicar:

- variable del repositorio `ACCESO_ABIERTO` = `no` (Settings › Secrets and
  variables › Actions › Variables); o
- en `.github/workflows/publicar.yml`, cambiar la línea `ACCESO_ABIERTO` por
  la que está comentada encima (vuelve a «cerrado salvo pedido explícito»:
  casilla «Abrir el acceso» al lanzarlo a mano o variable en `si`).

`/api/v1` y `/mcp` piden clave siempre, abierto o cerrado.

## Entrar con Google

Desde la tanda 2 (decisión C3 del 15 dic 2026), la página `/entrar` muestra
el botón «Entrar con Google» y el propio Worker comprueba el comprobante que
entrega Google (`src/google.js`): la firma con las llaves públicas de Google,
que sea para esta app, que esté vigente, que traiga el número de un solo uso
que recibió la página y que el correo esté verificado. Después mira la lista:

- **Coordinación:** los correos de `EDITORES`. Edita todo, como hoy.
- **Equipo:** una persona activa del equipo con ese correo (Equipo ›
  Integrantes › Correo). Solo consulta. Apagado hasta la tanda 7: se enciende
  con la variable del repositorio `GOOGLE_EQUIPO` = `si`.

La lista se vuelve a mirar en cada petición: retirar a alguien del equipo, o
borrar su correo, corta su acceso en el siguiente clic. En Ajustes › Sesiones
con Google se ven las sesiones abiertas de cada persona y se cierran todas de
una vez (por ejemplo, si pierde el celular). Tu enlace de dueño sigue
funcionando igual, como entrada de respaldo.

### Crear el proyecto de Google Cloud (una vez, paso C2)

Al pedir solo correo y nombre, Google no exige verificar la app.

1. En [console.cloud.google.com](https://console.cloud.google.com), crear un
   proyecto (por ejemplo, «ArtTracker»).
2. **APIs y servicios › Pantalla de consentimiento de OAuth** (o «Google Auth
   Platform › Marca»): tipo **Externo**, nombre «ArtTracker», tu correo de
   asistencia. Permisos: solo `openid`, `email` y `profile`. Publicar la app
   («En producción»), para que la sesión no venza a los 7 días.
3. **Credenciales › Crear credenciales › ID de cliente de OAuth**, tipo
   **Aplicación web**. En **Orígenes de JavaScript autorizados**, la dirección
   de la web (`https://arttracker.<cuenta>.workers.dev`) y la del servidor de
   prueba (`https://arttracker-prueba.<cuenta>.workers.dev`). Para «Entrar con
   Google» no hacen falta URI de redirección; para «Conectar Drive» (abajo),
   en **URI de redireccionamiento autorizados**, las mismas dos direcciones
   terminadas en `/api/drive/conectar/vuelta`.
4. Copiar el **ID de cliente** (termina en `.apps.googleusercontent.com`; no es
   un secreto) y crear en GitHub › Settings › Secrets and variables › Actions ›
   **Variables**:
   - `GOOGLE_CLIENT_ID` = ese ID.
   - `EDITORES` = tu correo de Google (varios, separados por comas).
5. Volver a publicar (Actions › Publicar › Run workflow, o el siguiente merge).
   Abrir `/entrar`: aparece el botón. Entrar y comprobar en `/api/yo` que dice
   `"rol":"coordinacion"`.

## Drive

Desde la tanda 5 el servidor lee la carpeta de Drive de cada proyecto (el
enlace de su ficha) y arma su mapa de carpetas (`src/drive.js` y
`app/src/lib/drive-mapa.js`). Solo pide `drive.metadata.readonly`: nombres,
carpetas, fechas y enlaces, nunca el contenido de los archivos.

- Las carpetas del mapa se reconocen por el número del inicio («4. …») y,
  desde la primera lectura, por su identificador de Drive: renombrar una
  carpeta no rompe el mapa.
- El mapa esperado (números y etiquetas) va en `datos.ajustes.drive.mapa`
  (`[{ numero, nombre }]`). Sin mapa, vale cualquier carpeta numerada.
- Lo que no cae en una carpeta del mapa sale en «fuera del mapa».
- La lectura se guarda en `drive/proyectos/<id>.json` y se vuelve a pedir a
  Drive si tiene más de 5 minutos. `POST /api/drive/proyectos/<id>/actualizar`
  es el botón «Actualizar ahora». Si Drive falla, se devuelve la última
  lectura junto con el error.

Rutas (solo coordinación): `GET /api/drive` (conexión), `GET /api/drive/proyectos/<id>`
y `POST /api/drive/proyectos/<id>/actualizar`.

### Conectar Drive desde la app (la manera simple; decisión C1 del 18 dic 2026)

Con el mismo cliente web de «Entrar con Google»:

1. En el proyecto de Google Cloud: APIs y servicios › Biblioteca ›
   **Google Drive API** › Habilitar. En la pantalla de consentimiento
   (Acceso a los datos), agregar el permiso `.../auth/drive.metadata.readonly`.
2. En el cliente web, agregar las URI de redirección de arriba
   (`…/api/drive/conectar/vuelta`) y copiar su **Secreto del cliente**.
3. GitHub › Settings › Secrets and variables › Actions › **Secrets**:
   `GOOGLE_CLIENT_SECRET` = ese secreto. Volver a publicar.
4. En la app: Ajustes › Accesos › Google Drive › **Conectar Drive**. Google
   pide el permiso de ver la información de tus archivos (marca la casilla) y
   vuelve a la app. El servidor guarda el permiso en su almacén
   (`accesos/drive-dueno.json`, nunca sale por la API); «Desconectar» lo
   revoca en Google. Código: `src/drive-conexion.js`.

La app tiene que estar «En producción» (paso 2 de arriba): en modo de prueba
el permiso vence a los 7 días. Sin verificar, Google muestra «Google no
verificó esta app»: en tu propia cuenta, «Avanzado» › «Ir a ArtTracker».

Si `DRIVE_MODO` está puesto, esa conexión por variables manda y el botón no
aparece.

### Conectar Drive por variables (dos maneras más)

Se elige con la variable del repositorio `DRIVE_MODO`. Las credenciales van
como **secretos** del repositorio, y Publicar los pasa al Worker.

**1. Cuenta de servicio (sugerida).** Necesita que la unidad compartida
acepte un miembro de fuera del dominio (pregunta a TI).
1. En el proyecto de Google Cloud de «Entrar con Google»: APIs y servicios ›
   Biblioteca › **Google Drive API** › Habilitar.
2. IAM › Cuentas de servicio › Crear (por ejemplo, «arttracker-lector»), sin roles.
   En Claves › Agregar clave › JSON: se descarga un archivo.
3. En Drive, agregar el correo de la cuenta (`…@….iam.gserviceaccount.com`)
   como **Lector** de la unidad compartida. `GET /api/drive` muestra ese correo.
4. GitHub › Settings › Secrets and variables › Actions: secreto
   `DRIVE_CUENTA_SERVICIO` = el contenido completo del JSON; variable
   `DRIVE_MODO` = `cuenta_servicio`. Volver a publicar.

**2. Tu cuenta, solo nombres y carpetas.** Si TI no acepta la cuenta de servicio.
1. Habilitar la Google Drive API, como arriba.
2. Credenciales › Crear › ID de cliente de OAuth › **Aplicación de escritorio**.
   Agregar el permiso `drive.metadata.readonly` en la pantalla de consentimiento.
3. Conseguir un token de refresco con ese cliente y ese permiso (por ejemplo, con
   el OAuth Playground de Google: «Use your own OAuth credentials»).
4. Secretos `DRIVE_CLIENT_ID`, `DRIVE_CLIENT_SECRET` y `DRIVE_REFRESH_TOKEN`;
   variable `DRIVE_MODO` = `dueno`. Volver a publicar.
   La app de Google tiene que estar «En producción»: en modo de prueba, el
   token de refresco vence a los 7 días. Sin verificar, Google muestra un
   aviso al dar el permiso, pero para tu propia cuenta basta con aceptarlo.

## Archivos que se entregan por la app (21 dic 2026)

Al enviar una versión («Enviar versión» en el producto o «Entregar» en Mi
día), quien la tiene a cargo sube desde su computadora los archivos que
entrega (base, script, archivo de codificación…), hasta 12 por versión y
20 MB cada uno, con una nota opcional. Se guardan en el almacén del servidor
(`archivos/<id>/datos` y `archivos/<id>/contenido`, en base64) y la versión
lleva la lista en `ronda.adjuntos`. Coordinación los descarga desde Por
revisar, el detalle del producto y el historial de versiones.

- `POST /api/archivos?proyecto=<id>&entregable=<id>`: cuerpo = los bytes;
  cabeceras `content-type` y `x-nombre` (con `encodeURIComponent`).
- `GET /api/archivos/<id>`: siempre como descarga (`application/octet-stream`
  y `content-disposition: attachment`), nunca se abre dentro de la app.
- `GET /api/archivos/zip?ids=<id>,<id>&nombre=<nombre>`: varios (hasta 12) en
  un `.zip`; es el «Descargar todo» de cada entrega. Pide el mismo permiso por
  cada archivo y se arma de a uno, sin comprimir (`app/src/lib/zip.js`).
- Con clave de API: `GET /api/v1/entregas` y `/api/v1/archivos/…`, solo
  lectura (ver `docs/tecnico/api.md`).
- Coordinación puede siempre; el equipo, con la app abierta al equipo y solo
  en proyectos en que participa. No pide Drive ni ninguna conexión.
- Lo que pase de 20 MB se sube a Drive y se elige de la lista de abajo.

## Google Calendar y Meet (invitaciones de reuniones, 18 dic 2026)

Al agendar una reunión (Reuniones › Otra reunión › Agendar reunión, o un
evento del Calendario), la app puede crear el evento en Google Calendar con
su enlace de Meet; Google envía la invitación a las personas elegidas (las del
equipo con correo en Equipo y los correos escritos en «Otros invitados»).
Cambiar fecha u hora avisa a los invitados; quitar el evento lo cancela.
Código: `src/calendario-google.js`; en la app, `app/src/components/InvitacionGoogle.jsx`.

Para activarlo (usa el mismo cliente web de Entrar con Google y Drive):

1. Google Cloud › APIs y servicios › Biblioteca › **Google Calendar API** › Habilitar.
2. Google Auth Platform › Acceso a los datos › Agregar o quitar permisos:
   sumar `https://www.googleapis.com/auth/calendar.events`.
3. Clientes › el cliente web › URI de redireccionamiento autorizados: sumar
   `https://<web>/api/calendario/conectar/vuelta`.
4. En la app: Ajustes › Accesos › Google Calendar y Meet › **Conectar Google Calendar**.

Sin conectar (o en la app de escritorio), el bloque «Invitación» ofrece
**Abrir en Google Calendar**: abre el evento ya lleno con los invitados y, al
guardarlo allá, Google pregunta si envía las invitaciones.

## Recordatorios por correo desde Gmail (21 dic 2026)

Cada `/recordar` que envía coordinación también llega por correo a las personas
nombradas (con el correo que tienen en Equipo), desde el Gmail conectado. Los que
manda el equipo quedan solo en la app, porque el correo sale a nombre de esa cuenta.
Si un correo no sale, el recordatorio igual queda en el chat y se avisa a quien lo
mandó. No usa `correo.js` (resumen diario, apagado) ni necesita dominio.
Código: `src/gmail.js`; el texto, `correoDeRecordatorio` en `app/src/lib/chat-recordar.js`.

Devolver una entrega con observaciones también manda un correo corto, con
el plazo (que se puede agregar al calendario), en qué paso va la entrega y dos botones:
ver las observaciones y enviar la versión corregida. Va a quien la envió y a quienes tienen el producto a cargo
(menos a quien devuelve). La app lo pide a `POST /api/devoluciones/correo` después
de guardar y dice si salió; si falla, el aviso queda en pantalla con "Reintentar".
Dar el visto bueno manda otro igual de corto (`tipo: 'visto_bueno'`): dice que su
parte ya terminó. Sale al cerrarse el aviso con "Deshacer".
Cuando alguien del equipo envía una versión, coordinación recibe otro (`avisarEntrega`):
quién envió, cuántas observaciones corrigió, cuántos archivos y lo que escribió de su
entrega. Lo manda el servidor después de guardar, sin que coordinación tenga la app
abierta; va al correo de su persona en Equipo o, si no tiene, a la cuenta de Gmail
conectada, y responderlo le escribe a quien envió. Si no sale, el envío queda igual y
el aviso está en Novedades, en el chat y en pantalla.
Lo que va al equipo (recordatorios, devoluciones y vistos buenos) fuera del horario de
trabajo sale a las 8:00 a. m. del siguiente día de trabajo: es horario de 8:00 a. m. a
6:30 p. m., en los días del espacio y sin feriados (`app/src/lib/horario-correo.js`). Espera en
`correos/pendientes.json` y lo manda la tarea de cada 10 minutos
(`src/correos-programados.js`), solo si todavía corresponde. Lo que Gmail no acepta se
reintenta cada media hora, hasta 7 días, y coordinación lo ve en Novedades.
Deshacer una devolución no retira el correo ya enviado. Código: `src/devoluciones.js`
y `app/src/lib/correo-devolucion.js`.

Un pedido de más plazo del equipo también manda un correo a coordinación (`avisarPedido`, en el
mismo archivo). Fuera de horario espera a las 8:00 a. m., y no sale si ya se resolvió.

Para activarlo (mismo cliente web de Drive y Calendar):

1. Google Cloud › APIs y servicios › Biblioteca › **Gmail API** › Habilitar.
2. Google Auth Platform › Acceso a los datos › Agregar o quitar permisos:
   sumar `https://www.googleapis.com/auth/gmail.send`.
3. Clientes › el cliente web › URI de redireccionamiento autorizados: sumar
   `https://<web>/api/gmail/conectar/vuelta`.
4. En la app: Ajustes › Accesos › Gmail › **Conectar Gmail**.

## Chat del equipo

El chat (versión 2) vive en otro Durable Object, `CHAT` (`src/chat-do.js`),
aparte del que guarda los datos: si el chat falla, el plan sigue
funcionando. Tiene un canal «General», uno por proyecto sin cerrar y mensajes
directos entre 2 y 6 personas. En la web los mensajes llegan al instante por
WebSocket (`/api/chat/vivo`); la app de escritorio pregunta cada 5 segundos.

- Coordinación entra siempre. El equipo entra cuando se enciende «Abrir la
  app al equipo» y si su sesión corresponde a una persona del equipo.
- Un mensaje directo lo leen solo sus miembros, coordinación incluida
  (decisión C7 del 15 dic 2026).
- La primera publicación con este cambio crea la clase con la migración `v2`
  de `wrangler.toml`; no hay que hacer nada a mano.

## Novedades y resumen diario por correo

La bandeja de novedades (versión 2, tanda 10; `src/novedades.js`) se llena
sola: cada guardado compara lo que había con lo nuevo y deja una frase a quien
le importa (le asignaron algo, volvió con observaciones, tiene visto bueno,
cambió su plazo, le escribieron en la conversación de un producto). A
coordinación le llegan las versiones para revisar, los mensajes del equipo y
las propuestas nuevas. Nunca se avisa a quien hizo el cambio. En la app está
en Hoy › Novedades, con el número de no leídas en el riel.

Cada 10 minutos (cron de `wrangler.toml`, `src/programado.js`) el servidor:

- Mira Drive por turnos: un proyecto en marcha por vez, el que lleva más de
  una hora sin leerse, y avisa los archivos nuevos o cambiados por carpeta
  («Ana agregó 3 archivos a 3. Trabajo de campo»). La primera lectura de un
  proyecto no avisa nada. Sin Drive conectado no hace nada.
- Manda el resumen diario a quien le toque: en sus días de trabajo, desde la
  hora en que empieza su jornada, una vez al día, si lo tiene encendido y si
  tiene algo pendiente o novedades sin leer. El equipo, solo con la app
  abierta al equipo.

### Envío del resumen (apagado por decisión C9)

El dueño decidió el 15 dic 2026 no mandar correos: cada persona ve lo suyo al
entrar a la app. El cron no envía nada mientras no haya un servicio de correo
configurado, y la app no muestra el interruptor ni la vista previa. Si algún
día se quiere, esto es lo que hace falta:


Cualquiera de las dos maneras pide un dominio propio desde el que enviar:

1. **Cloudflare Email Service**: sumar el dominio a Email Service en el
   panel de Cloudflare, descomentar el bloque `[[send_email]]` (binding
   `CORREO`) de `wrangler.toml` y crear la variable del repositorio
   `CORREO_DESDE` (p. ej. `avisos@tu-dominio`).
2. **Resend** (u otro servicio por HTTP): verificar el dominio allí, crear el
   secreto del repositorio `CORREO_CLAVE` y las variables `CORREO_PROVEEDOR`
   = `resend` y `CORREO_DESDE`.

La variable `URL_APP` (la dirección de la app) pone el botón «Abrir la app» y
los enlaces de cada línea. El servidor de prueba nunca manda correos.

## Servidor de prueba con la demo

Un segundo Worker, `arttracker-prueba`, con su propio almacén y los datos de
la demo (`app/src/lib/demo-dataset.js`). Cada tanda se prueba ahí antes de
llegar a tus datos reales. Mismo código y mismo acceso cerrado, con el mismo
enlace de dueño; no tiene el reporte del equipo, para que nunca publique hojas
reales.

- **Publicarlo:** Actions › Publicar › Run workflow › elegir la rama ›
  destino «prueba». Sirve desde cualquier rama, así se prueba un PR antes del
  merge. El servidor real solo se publica desde `main`.
- **Dirección:** `https://arttracker-prueba.flowtracker-gonzalo.workers.dev`
  (sale en el resumen de la ejecución). Entras con
  `https://arttracker-prueba.flowtracker-gonzalo.workers.dev/entrar#<tu token>`.
- **La demo:** la primera publicación la carga sola (necesita `ENLACE_DUENO`).
  Las siguientes dejan los datos como están; la casilla «reemplazar los datos
  por la demo de hoy» la recarga con fechas de hoy. A mano:
  `ARTTRACKER_ENLACE='<enlace>' node servicios/web/scripts/sembrar-demo.mjs <dirección de prueba> [--reiniciar]`.
  El guion se niega a escribir en cualquier dirección que no sea la de prueba
  o `localhost`.

## Entrar con tu correo (Cloudflare Access)

Todo en el panel de Cloudflare (dash.cloudflare.com); sirve desde el
teléfono. Orden importante: primero Access, al final los secretos.

1. **Zero Trust** (menú izquierdo). La primera vez pide un nombre de equipo
   (p. ej. `arttracker`; es `ACCESS_EQUIPO`) y un plan: elegir **Free**.
2. **Access › Applications › Add an application › Self-hosted**:
   - Nombre `ArtTracker`; Session duration **1 month**.
   - Dominio: `arttracker.flowtracker-gonzalo.workers.dev`, sin ruta.
   - Política: Action **Allow**, Include › **Emails** › tu correo (y los del
     equipo que solo consultan).
   - Login methods: **One-time PIN** (viene activado).
   - Guardar y copiar el **Application Audience (AUD) Tag** (en la
     aplicación › Overview / Basic information).
3. **Segunda aplicación, para agentes** (solo si se usa la API o el MCP):
   Self-hosted, mismo dominio con rutas `api/v1` y `mcp`; política Action
   **Bypass**, Include › **Everyone**.
4. **Workers & Pages › arttracker › Settings › Variables and Secrets** ›
   Add, tipo **Secret**: `ACCESS_EQUIPO` (el nombre del paso 1, sin
   `.cloudflareaccess.com`), `ACCESS_AUD` (el tag del paso 2) y `EDITORES`
   (tu correo). Deploy.
5. Abrir la dirección: pide el correo, llega un código, y entra.
   Comprobar `https://<dominio>/api/yo` → `"editor": true`.

En iPhone/iPad la app instalada en la pantalla de inicio guarda su propia
sesión: si al abrirla pide el correo, se hace una vez dentro de ella.

## Publicación automática desde GitHub

Cada vez que algo entra a `main` y los gates pasan, el flujo
`.github/workflows/publicar.yml` compila la app para la nube, despliega el
Worker con wrangler y corre la prueba de humo. También se lanza a mano en
GitHub › Actions › Publicar › Run workflow (destino «real» o «prueba»).

- Necesita dos secretos del repositorio (Settings › Secrets and variables ›
  Actions): `CLOUDFLARE_API_TOKEN` (token propio con **Account › Workers
  Scripts › Edit**, solo en esta cuenta) y `CLOUDFLARE_ACCOUNT_ID`. Sin ellos
  el flujo avisa y no publica nada.
- Publica con el acceso cerrado (ver «Cómo entras con el acceso cerrado»).
  La prueba de humo comprueba que sin sesión no se entregan datos y, con el
  secreto `ENLACE_DUENO`, entra con tu enlace y revisa la API (solo lee).
- No toca los datos del Durable Object. De los secretos del Worker solo pone
  `ENLACE_DUENO_HASH` (si existe `ENLACE_DUENO`) y `SESION_FIRMA` (si falta);
  `EDITORES`, `REPORTE_CLAVE` y los de Access no los toca.
- `publicar.sh` sigue sirviendo para crear el enlace desde la Mac y poner los
  demás secretos; con `ENLACE_DUENO` ya no hace falta para entrar.
- Para cortar el acceso de GitHub a Cloudflare: revocar el token en
  dash.cloudflare.com › My Profile › API Tokens.

## Desplegar: guion paso a paso (desde la Mac; no se ha hecho)

Desde la nube no se llega a la API de Cloudflare: esto se corre en la Mac de
Gonzalo, en la carpeta del repositorio actualizado (`git pull`). Los valores
entre `<>` se completan en el camino. Nada de esto toca los datos locales.

**Atajo:** `bash servicios/web/publicar.sh` hace los pasos 0 a 6 en orden, reutiliza lo
que ya exista y solo se detiene para lo manual (login, Access, valores de los
secretos, cloudflared). Lo de abajo es el detalle de lo que corre.

```bash
# 0. Dependencias y build de la app para la nube
cd app && npm ci && npm run build:nube && cd ../servicios/web

# 1. Entrar a Cloudflare con la cuenta del servicio del reporte (abre el navegador)
npx wrangler@4 login
npx wrangler@4 whoami                       # confirma la cuenta

# 2. Lugar de los datos: nada que hacer; el Durable Object se crea al desplegar.
#    (Solo si se activa R2: crear el bucket arttracker-datos y descomentar DATOS.)

# 3. Primer despliegue (queda en https://arttracker.<cuenta>.workers.dev)
npx wrangler@4 deploy
```

4. **Access (en el navegador, una vez):** dash.cloudflare.com › Zero Trust
   (si pide nombre de equipo, elegir uno corto, p. ej. `arttracker`; es el
   `<equipo>`) › Access › Applications › Add an application › Self-hosted:
   - Application name: `ArtTracker`; Session duration: 1 month.
   - Public hostname: `arttracker.<cuenta>.workers.dev` (el del paso 3).
   - Policy «Editores»: Action **Allow**, Include › Emails › tu correo (y los
     de quien deba entrar).
   - Si se usarán agentes, agregar una segunda aplicación igual para las
     rutas `/api/v1` y `/mcp` con política **Bypass** (Include › Everyone).
   - Guardar y copiar el **Application Audience (AUD) Tag** (en Overview).
   - Además, en Workers & Pages › arttracker › Settings › Domains & Routes,
     en `workers.dev`, activar «Cloudflare Access» si se ofrece.

```bash
# 5. Configuración como secretos (cada comando pide el valor)
npx wrangler@4 secret put ACCESS_EQUIPO     # <equipo>, sin .cloudflareaccess.com
npx wrangler@4 secret put ACCESS_AUD        # el AUD Tag del paso 4
npx wrangler@4 secret put EDITORES          # tu correo (varios: separados por comas)
npx wrangler@4 secret put REPORTE_CLAVE     # la misma clave que usa hoy la app de escritorio para el reporte

# 6. Comprobar: en el navegador, https://arttracker.<cuenta>.workers.dev/api/yo
#    debe responder {"ok":true,"correo":"…","editor":true}. Y la prueba de humo
#    (solo lee; con cloudflared para el token de tu sesión de Access):
brew install cloudflared                  # si no está
cloudflared access login https://arttracker.<cuenta>.workers.dev
node scripts/humo.mjs https://arttracker.<cuenta>.workers.dev \
  --token "$(cloudflared access token -app=https://arttracker.<cuenta>.workers.dev)"
#    Repetirla después del paso 7 y, si se usan agentes, con --clave at_…
#    (o --agentes) para exigir también las políticas Bypass de /api/v1 y /mcp.
```

7. **Subir los datos (una sola vez).** Cerrar la app de escritorio. En la app
   web, Más opciones › Importar datos, y elegir
   `~/Library/Application Support/ArtTracker/arttracker-data.json` (en
   Finder: Ir › Ir a la carpeta…). Ese archivo, a diferencia de «Exportar
   datos», conserva los enlaces del reporte del equipo y la dirección del
   calendario. Mientras no haya datos subidos, la API abierta y el MCP no
   escriben (409), para que un agente no cree una cartera vacía.

8. **Actualizar después:** `cd app && npm run build:nube && cd ../servicios/web && npx wrangler@4 deploy`.

## Lista para el día del despliegue

- [ ] Cuenta de Cloudflare elegida (la del servicio del reporte sirve).
- [ ] `npm run desplegar` sin errores; la app abre en `*.workers.dev`.
- [ ] Access: aplicación con política por correo; secretos `ACCESS_EQUIPO`,
      `ACCESS_AUD`, `EDITORES` y `REPORTE_CLAVE` cargados; `workers.dev`
      protegido.
- [ ] `GET /api/yo` responde con tu correo y `editor: true`.
- [ ] Datos subidos (paso 6) y revisados en la web: proyectos, cronograma,
      bitácora y Ajustes.
- [ ] Un guardado desde el iPhone y otro desde la Mac: el segundo, si
      chocan, pide recargar en vez de pisar.
- [ ] Si se usarán agentes: política «Bypass» para `/api/v1/*` y `/mcp`,
      una clave creada y `tools/list` probado desde el cliente.
- [ ] Decidir si la app de escritorio sigue: si sigue, solo como
      consulta o apuntando a la nube (fase del Durable Object).

- [ ] Cierre del día en la web: el reporte del equipo aparece conectado y
      trae los envíos de hoy.

Reporte del equipo: en la web, el Worker publica las hojas y trae los
reportes con `REPORTE_CLAVE` por el binding `REPORTE`; el navegador nunca ve
la clave. Conectar u olvidar el servicio se hace con los secretos, no desde
la app. Si la app web y la de escritorio quedan abiertas a la vez, las dos
publican las mismas hojas: no se pisan reportes, pero conviene usar una.

## Probar en local

```bash
npm test                 # pruebas con R2 en memoria, el almacén sobre SQLite y JWT de prueba
npm run local            # build + wrangler dev sin Access, solo en localhost
```
