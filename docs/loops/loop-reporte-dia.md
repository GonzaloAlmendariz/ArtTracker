# Loop del reporte del día

Estado vivo del loop indefinido abierto el 2026-10-05 a pedido del dueño,
después de pegar su reporte del lunes 5 oct en Gestión › Reporte del día:
«no detecta bien qué proyecto es cada uno, en el editor debería poder escoger
qué cosa para cada proyecto activo» y «el editor de texto es súper básico y
recién se pone decente cuando le doy a leer reporte». Pidió «un loop
indefinido de mejora precisamente tomando en cuenta cómo suelo redactar mis
apuntes del día».

Vara (aceptada por el dueño): «Pego mis apuntes tal como los escribo y cada
línea cae en su proyecto sin corregir nada; el editor es cómodo desde la
primera tecla, no recién al leer».

Cadencia: cada minuto (`sleep 60`), elegida por el dueño.

Estado: **cerrado el 2026-10-06** a pedido del dueño («Vamos cerrando»), con el
tablero vacío salvo las decisiones abiertas de abajo. Al cierre: lib 838/838,
electron 28/28, build PASS, visual-kit 39 preexistentes; banco del 5 oct 24/24
(sonda con nombres reales 23/23), dictado 24/24, reporte del 2 oct 108/109.
Commits locales en `main` desde `7bf2d68` hasta este, sin push.

## Cómo escribe el dueño sus apuntes (5 oct)

- Una sección por proyecto con un encabezado propio, casi siempre terminado en
  «:» («Convivencia UNIV-S:», «AGENCIA CBI:»), a veces sin él («Acredita
  Institucional»), con o sin línea en blanco después.
- El encabezado no es el nombre registrado: orden invertido («Convivencia
  UNIV-L» ↔ «UNIV-L HOSTIGAMIENTO»), palabras pegadas («PerfilCCSS» ↔ «Perfil de
  CCSS»), palabras de menos («AGENCIA CBI» ↔ «AGENCIA PDM CBI»), raíz parecida
  («Acredita» ↔ «Acreditación»). Dos proyectos comparten palabra
  («Convivencia»).
- Viñetas con «- »; una viñeta puede traer varias oraciones; el responsable a
  veces va suelto al final («… efectividad. Kamila») o como «Ulises y yo».
- Al final, «Adicionales:» con cosas que no son de ningún proyecto: van a una
  sección «Sin proyecto» (decisión del dueño, 5 oct).

## Reglas de cada vuelta

Una vuelta = una unidad del tablero: leer el encargo y `git status --short` →
primera unidad pendiente → `scope-lock` breve → medir antes con un número
(banco del 5 oct o ruta `?demo`) → corregir lo mínimo con tokens y
componentes existentes → mutante si el arreglo trae regla de prueba → gates →
QA visual si toca interfaz → commit atómico en español (sin push) → línea en
«Registro» → encargo → reloj.

Parar solo si el dueño lo pide, si un gate falla por algo que exige una
decisión suya, o si el tablero queda vacío y un diagnóstico completo no
encuentra nada pendiente.

## Límites que vienen del producto

- Nunca datos reales: el banco usa nombres ficticios con la misma forma que los
  del dueño; la interfaz se prueba en `http://localhost:5199/?demo`.
- Leer ≠ editar; sin segunda navegación; el reporte no es reunión (tipo
  «Reporte del día»).
- Sin «…», sin «·», sin franjas de color, sin notas de ayuda con punto; el
  dueño prefiere interruptores a casillas.
- El lector es local (`lib/transcripcion.js`), sin servicios externos.

## Línea de base (2026-10-05)

- Banco del 5 oct (sonda del scratchpad, nombres reales solo en la sonda local):
  ~8 de 23 viñetas en su proyecto; 7 viñetas perdidas o fundidas; «Convivencia
  UNIV-L:», «PerfilCCSS:», «AGENCIA CBI:» y «Adicionales:» no se reconocen como
  encabezado y sus líneas heredan el proyecto anterior.
- `node --test app/src/lib/*.test.js` → 821 pasan, 0 fallan.
- `node --test app/electron/*.test.cjs` → 28 pasan.
- `npm run build` → PASS (92 assets).
- `npm run check:visual-kit` → 39 fallas preexistentes.
- `npm run check:tokens` → 437 usados, todos definidos.

## Tablero

| # | Unidad | Prioridad | Medida antes | Estado |
|---|---|---|---|---|
| U0 | Banco del 5 oct en `lib/reporte-banco-5oct.js` (nombres ficticios, misma forma) + `medirReporte` + prueba con piso | alta | ~8/23 | hecha 7bf2d68: 10/24, 2 perdidas |
| U1 | Encabezado con «:» al final es título de sección | alta | 10/24 | hecha: 20/24 |
| U2 | Encabezado con palabras pegadas o código («PerfilCCSS», «CCSS26») | alta | 0/4 viñetas | hecha: código, minúsculas y títulos del editor («##», «**») leen 20/24 (antes «##» dejaba 4) |
| U3 | Palabras compartidas y orden invertido («Convivencia UNIV-L» vs «Convivencia UNIV-S») | alta | 0/4 viñetas | hecha: orden invertido cae bien desde U1; «Convivencia:» con dos candidatos queda sin proyecto (antes heredaba) |
| U4 | Encabezado no reconocido abre «Sin proyecto», no hereda el anterior | alta | 2 viñetas a Acreditación | hecha en el lector (opción `reporte`): 22/24; la interfaz aún no la usa (U7) |
| U5 | Ninguna viñeta se pierde ni se funde con otra | alta | 2 perdidas en el banco | hecha: 24/24, 0 perdidas (con `reporte`, lo que no tiene tipo entra como pendiente) |
| U6 | Vista leída: selector de proyecto por sección (reasignar la sección entera) y mover una línea a otra sección | alta | no existe | hecha: selector por sección (b7f6aa4) y, en «Reporte pegado», el destino de cada línea la mueve de nota (una sección sin proyecto vacía se va) |
| U7 | «Sin proyecto» al registrar: elegir proyecto o guardar como nota del área | media | no existe | ◐ sección «Sin proyecto» con selector; registrar se bloquea hasta asignarla o borrarla; falta «nota del área» |
| U8 | Editor cómodo desde la primera tecla: el campo de pegado pasa a `EditorRico` (listas, negrita, / @ $ #) | alta | `textarea` plano, 0 herramientas | hecha: EditorRico con barra; pegar texto plano da viñetas al instante (todas las notas) |
| U9 | Mientras se escribe, cada encabezado muestra a qué proyecto irá (sin pulsar «Leer el reporte») | media | no existe | hecha: fila bajo el editor con código, nombre y líneas por sección (`seccionesDelReporte`) |
| U10 | Viñeta con dos oraciones: decidir si se parte y cómo se muestra | media | viñeta de Ulises en 3 líneas | hecha: lo que sigue en la misma viñeta sin tipo propio la detalla; otra tarea («Evaluar…») abre línea; 2 oct con `reporte` sigue en 108 |
| U11 | Responsable suelto al final («… efectividad. Kamila») y «Ulises y yo» | media | «Ulises y yo» perdido | hecha: las personas solas al final de la viñeta pasan a responsables de la línea («yo» = quien usa la app) |
| U12 | Fechas del dueño: «Hoy», «el martes», «miércoles 7», «15 de octubre» | baja | 5/5 | hecha: ya se leían; prueba que las fija |
| U13 | Esperas: «Seguimos a la espera de…», «Esperar a la aprobación…» | baja | 2/2 esperas, 0/1 con de quién | hecha: «la facultad» y otras instituciones cuentan como de quién |
| U14 | Lista de proyectos relacionados: interruptores, orden y conteo | media | 6 casillas | hecha: en el reporte, sin casillas; «Agrega otro proyecto al reporte» + quitar por sección (lo escrito vuelve al agregarlo) |
| U15 | Volver al texto desde la vista leída sin perder correcciones | media | «Volver a leer» leía distinto (sin `reporte`) y avisaba «desactualizada» al mover secciones | hecha: relee igual que «Leer el reporte», con Deshacer; mover o quitar secciones ya no avisa |
| U16 | QA visual 1440×900 y 1180×720 + `qa:jerga`, `qa:truncados`, `qa:bordes`, `qa:suelto` | media | ruta sin escenario escrito ni leído | hecha: escenario en qa-rutas (escrito y leído); truncados 0 fuera a 1440 y 1180 (había 1: «Elige un proyecto»), bordes, suelto y choques limpios en la ruta |
| U17 | Viñetas pegadas: cada una queda en su propia lista (texto con línea en blanco entre viñetas); espacio entre viñetas mayor que al escribirlas | media | 6 listas para 6 viñetas | hecha: el pegado de varias líneas se lee como texto ligero (2 listas para 6 viñetas; una frase suelta se pega en la línea); de paso, una viñeta corta («Revisar la base») ya no se pierde |
| U18 | Comprobar con la sonda local de nombres reales (fuera del repo) que el reporte del 5 oct queda 23/23 | alta | ~8/23 | hecha: 23/23 en su proyecto (3 de Adicionales sin proyecto); las 2 «MAL» de la sonda son de su emparejado por texto |
| U19 | Registrar el reporte leído en ?demo de punta a punta (notas por proyecto, lo acordado al plan) sin errores | alta | sin medir | hecha: Leer → línea de Adicionales a SOC-2026 → Revisar lo acordado (3) → «Reporte registrado: 4 notas en la bitácora» → Deshacer; la página sigue en pie tras recargar |
| U20 | Pegar desde Notas de Apple o Word (portapapeles con HTML: <ul>, <b>, <div>) y que se lea igual que el texto plano | alta | Notas bien; Word dejaba «·» en párrafos sueltos | hecha: lo de Word (y «•»/«·» en texto plano) entra como viñetas; Notas sigue por su lista |
| U21 | El reporte del 5 oct dictado en un solo párrafo («En Convivencia UNIV-S, coordinar…») | media | 21/24 (adicionales → Acreditación) | hecha: «En adicionales, …» o «Adicionales, …» abre la parte sin proyecto: 24/24 |
| U22 | Al abrir Reporte del día el cursor ya está en el editor (el textarea lo tenía; el editor de U8 puede haberlo perdido) | alta | foco en BODY | hecha: `autoFocus` en EditorRico (solo en la página): foco en el editor; mutante vuelve a BODY |
| U23 | Escribir a mano en el editor: «Ser Joven:» Enter «- » viñeta, Enter otra, Enter doble sale de la lista; la fila de destinos acompaña | alta | sin medir | hecha sin cambios: tecla a tecla «- » abre viñeta; lo insertado de una vez (dictado) queda «- …» hasta salir del campo, pero la fila de destinos ya lo lee bien (SAT 2 + Adicionales 1) |
| U24 | En la vista leída, «Reporte pegado» vuelve a ser un campo de texto plano: pasarlo al mismo editor | media | textarea plano | hecha: mismo editor con formato; la transcripción de reunión particular sigue en su campo |
| U25 | Cómo se ve lo registrado: la nota «Reporte del día» de cada proyecto en su Bitácora (título, viñetas, @personas, fechas, esperas) | media | sin medir | hecha sin cambios: «Reporte del día», título del reporte, casillas, @Ulises @Gonzalo, fecha y «esperando»; sin texto crudo |
| U26 | Una viñeta bajo el título de un proyecto que nombra a otro («Ser Joven:» … «Revisar con Convivencia USUR…»): ¿a cuál va y se avisa? | media | 2 viñetas se iban a USUR sin aviso | hecha: el título manda, la línea dice «También nombra USUR26: va con su título» y la siguiente no cambia de tema |
| U27 | Los avisos de una línea («También nombra…», «Nombra más de un proyecto») ¿se ven sin abrir «Reporte pegado»? Medir dónde aparecen y si la sección afectada lo señala | media | aviso a 1182 px con pantalla de 768; la sección no decía nada | hecha: «Revisar 1 línea» en el encabezado de la sección lleva a la línea con el foco en su destino |
| U28 | En la lista del reporte casi todas las líneas dicen «Revisar» (por «Falta quién» o «Falta cuándo»): ruido que tapa lo que sí hay que mirar | media | 3 de 3 en ?demo; 22 de 24 en el banco | hecha: en el reporte «Revisar» solo con destino, persona o fecha dudosos: 1 de 3 en ?demo (la que nombra otro proyecto), 0 de 24 en el banco |
| U29 | «Revisar lo acordado» con un reporte largo (como el del 5 oct en ?demo): cuántas propuestas salen, si se recorren rápido y si «Registrar» sin marcar nada es obvio | media | 6 propuestas, 2223 px, todas abiertas | hecha: en el reporte la tarjeta sin marcar muestra solo su línea; marcarla abre su editor (700 px; 959 con una marcada). Reuniones sin cambio |
| U30 | Nombre propuesto para el plan desde una línea con fecha entre paréntesis: «… (debería estar lista para el 15 de octubre)» queda «… (debería estar lista )» | media | 1 en ?demo | hecha: el paréntesis con fecha sale entero de `nombreLimpio`; «(3 PPTs)» se queda |
| U31 | Barrido de regresión tras U17–U30: qa:truncados (1440 y 1180), qa:bordes, qa:suelto, qa:choques, qa:dialogos y qa:estetica | media | estética: 8 exigidas (barra del editor compacto 1.91:1, chips de destinos 4.37:1) | hecha: barra tenue a .75 (≥3:1, también en reuniones), destinos con ícono del proyecto y chip neutro: estética 0 exigidas; truncados, suelto, bordes y diálogos limpios; choques 2 preexistentes en Indicadores; «sin-medicion» de la ruta vacía (9 textos) no exigida |
| U32 | «Descartar» del pie de la página vs «Descartar borrador» del aviso: ¿el del pie borra lo escrito o solo recarga y vuelve con «Se recuperó…»? | media | no descartaba: volvía con «Se recuperó…» | hecha: en la página descarta de verdad (vuelve a escribir, título por defecto) con «Deshacer», que restaura también lo leído |
| U33 | En la página, el aviso «Se recuperó…» trae su propio «Descartar borrador», que ahora repite al «Descartar» del pie (el dueño pidió evitar repeticiones) | baja | 2 botones que hacen lo mismo | hecha: en la página el aviso va solo; los diálogos conservan su botón |
| U34 | Costo de leer mientras se escribe (U9): tiempo de `lineasCandidatas` con un reporte largo, para que escribir no se sienta lento | media | sin medir | hecha sin cambios: banco 1.5 ms (×4: 5.0 ms); con la demo 2.9 ms (×4: 10.5 ms), bajo 16 ms y además diferido |
| U35 | Solo con teclado: del editor a «Leer el reporte» (⌘↵ o Tab), y en lo leído Tab por selector de sección → editor → quitar; nombres accesibles de los controles nuevos | media | Tab se queda en el editor; sin atajo | hecha: ⌘↵ (Ctrl+↵) lee el reporte desde el editor; el botón lo dice en su título; quitar y selectores con nombre |
| U36 | Diagnóstico completo con el reporte largo (escribir → leer → secciones → lo acordado → registrar → Bitácora) | media | — | hecha: salieron U37 y U38; el resto sin hallazgos (4 notas, 1 actividad al plan con nombre limpio, la página vuelve vacía) |
| U37 | Con un reporte largo, la fila de destinos y «Leer el reporte» quedaban bajo el pliegue (814 y 954 px con 768 de alto) | alta | 954 px | hecha: el editor del paso de escribir se desplaza por dentro (máx. 38 % del alto): acciones a 761 px; recorte, bordes y truncados limpios |
| U38 | «Cerrar campo el martes» escrito un martes se lee como el martes siguiente sin aviso | media | 13 oct sin aviso | hecha: se mantiene la regla de reuniones y la línea pide «si es hoy, revisa la fecha»; la sección lo cuenta en «Revisar N líneas» |

## Decisiones abiertas

> 15 dic 2026: las preguntas de este documento que pasaron a la lista única (L1 a L17, P1 a P6) se decidieron; ver «Decididas» en `docs/producto/decisiones.md`.

- U7b: «guardar como nota del área» las líneas sin proyecto. Pregunta al dueño: ¿existe una nota general de Gestión del área o esas líneas siempre van a un proyecto?

- U29: ¿llevar a las reuniones (estatus y particular) que la tarjeta sin marcar en «Revisar lo acordado» muestre solo la línea? Hoy solo el reporte lo hace.
- U38: ¿en el reporte del día, «el martes» escrito un martes es hoy? Hoy se lee como el siguiente y se pide revisar.

## Registro

| Fecha | Unidad | Commit | Evidencia |
|---|---|---|---|
| 2026-10-05 | U0 | 7bf2d68 | banco 10/24 en su proyecto, 2 perdidas |
| 2026-10-05 | U1 | 3e5e063 | 20/24; mutante sin el cambio vuelve a 10 y el test falla; lib 822/822 |
| 2026-10-05 | U2 | 4524ec5 | 3 variantes de encabezado en 20/24; mutante: «editor» cae a 4 y falla |
| 2026-10-05 | U3+U4 | bb69d71 | 22/24 con `reporte: true`; mutante: 5 de 6 pruebas fallan; lib 828 |
| 2026-10-05 | U5 | 387acf0 | 24/24, 0 perdidas; mutante: 4 pruebas fallan |
| 2026-10-05 | U6+U7 | b7f6aa4 | ?demo: 4 secciones en orden del texto, «Adicionales» → Programa social y Clima → Hábitos (3 notas); build PASS, lib 827, visual-kit 39, jerga ok |
| 2026-10-05 | U8 | 066cbd1 | ?demo: pegar 4 secciones da 6 viñetas reales y leer reparte 4 secciones igual; build PASS, lib 827, visual-kit 39 |
| 2026-10-05 | U9 | 7b3c0bb | banco: 7 secciones en orden; ?demo: 4 destinos (3 proyectos + Adicionales); lib 828 |
| 2026-10-05 | U10 | 54aba2b | banco 24/24 en 24 líneas (antes 27); 2 oct con reporte 108/109; mutante: 1 prueba falla; lib 830 |
| 2026-10-05 | U11 | 200a160 | capacitación con @Ulises @Gonzalo; 2 oct con reporte 108; mutante: 1 prueba falla; lib 831 |
| 2026-10-05 | U12+U13 | da1aa3c | fechas 5/5; espera de Facultad; mutante: 1 prueba falla; lib 833; 2 oct 108 |
| 2026-10-05 | U14 | 5498a38 | ?demo: 0 casillas, 3 botones quitar; quitar y volver a agregar conserva el texto; build PASS, visual-kit 39 |
| 2026-10-05 | U15 | d25de16 | ?demo: quitar sección sin aviso; releer 3→4 secciones; Deshacer vuelve a 3 |
| 2026-10-05 | U16+U6b | 35748ae | truncados 1180: 1→0 fuera de lo permitido; mover «consultas de estudio» a SOC-2026 en ?demo; choques: 2 preexistentes en /panorama/indicadores |
| 2026-10-05 | U18+U19 | feffeed | sonda real 23/23; registro en ?demo con 4 notas y Deshacer; consola: solo un «useStore fuera de StoreProvider» de un cambio en caliente anterior (store.jsx?t=…), sin repetirse en el flujo |
| 2026-10-05 | U17 | dbaa592 | ?demo: 2 <ul> y 6 <li>; banco 24/24 en 24 líneas; 2 oct con reporte 108 en 27 líneas; lib 834 |
| 2026-10-05 | U20 | 87421c3 | ?demo: Notas 3 secciones; Word 2 <ul> y texto con «- », sin «·» |
| 2026-10-05 | U21 | e3e8a4a | dictado 24/24 con y sin «En»; mutante: 1 prueba falla; 2 oct 108; lib 835 |
| 2026-10-05 | U22 | 1c2876f | ?demo con el panel visible: activeElement = editor; sin el cambio, BODY |
| 2026-10-05 | U23 | (este commit) | escrito a mano en ?demo: viñetas y destinos correctos; sin cambios de código |
| 2026-10-05 | U24 | 8ae2346 | ?demo: 0 textarea en el reporte leído; pegar una sección en el editor, aviso de releer y «Volver a leer» la suma |
| 2026-10-05 | U25 | (este commit) | ?demo: 2 notas «Reporte del día» en Bitácora, limpias; recarga deja 0 |
| 2026-10-06 | U26 | 76791dd | mutante: 1 prueba falla; banco 24/24, dictado 24/24, 2 oct 108; lib 836 |
| 2026-10-06 | U27 | fcc0fd6 | ?demo: chip en la sección a 294 px; clic lleva la línea a la vista (foco antes del desplazamiento) |
| 2026-10-06 | U28 | a8c5f0c | ?demo 3→1 «Revisar»; banco 22→0; reunión particular sin cambio |
| 2026-10-06 | U29 | ac30fee | ?demo: 2223 → 700 px; marcar abre el editor; build PASS |
| 2026-10-06 | U30 | 9eeaeb2 | mutante: 1 prueba falla; lib 837 |
| 2026-10-06 | U31 | b78e567 | qa:estetica 8 → 0 exigidas |
| 2026-10-06 | U32 | 80068d7 | ?demo: leído → Descartar → 0 secciones y editor vacío, sin aviso de recuperado → Deshacer → 1 sección |
| 2026-10-06 | U33 | 76b408a | ?demo: botones «Descartar…» 2 → 1 |
| 2026-10-06 | U34 | 9722fb8 | node, 20 corridas: 1.5/5.0 ms banco, 2.9/10.5 ms demo |
| 2026-10-06 | U35 | efdef48 | ?demo: ⌘↵ con foco en el editor → 1 sección leída |
| 2026-10-06 | U37 | b95083b | ?demo 768 de alto: acciones 954 → 761 px; qa:recorte ok |
| 2026-10-06 | U38 | 460237e | ?demo: Clima laboral con «Revisar 1 línea»; lib 838 |
| 2026-10-06 | U36 | (este commit) | diagnóstico sin más hallazgos; tablero vacío salvo decisiones del dueño |
