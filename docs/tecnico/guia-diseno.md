# Guía de diseño común

Versión 1, 12 de diciembre de 2026. Es la misma guía en ArtTracker y en
FlowTracker; solo la última sección cambia según la app.

## Para qué es esta guía

ArtTracker y FlowTracker son apps jóvenes y cambian rápido. Esta guía junta los
criterios de diseño que las dos comparten, para que cada cambio se vea del mismo
nivel sin tener que repetir las mismas correcciones.

Los criterios salen de Prosecnur, que es la app con el diseño más cuidado y con
el control estético más estricto. Prosecnur no se toca ni tiene que seguir esta
guía: es una app local de escritorio con otra lógica. De ella solo se toma cómo
diseña y cómo revisa lo que diseña.

La guía no unifica el estilo. Cada app conserva su identidad: ArtTracker en
petróleo, sobria y plana; FlowTracker cálida y con vidrio. ArtTracker usa vidrio
en dos lugares: la barra de abajo del teléfono y, sin desenfoque, el riel de
iPad y PC (decisiones del 13 de diciembre de 2026). Ese vidrio es minimalista y
el de FlowTracker es liquid glass, a propósito (sección 4). Lo común es la forma
de decidir y de revisar, no los colores.

Si esta guía choca con la identidad de una app (`identity.json` o sus tokens),
manda la identidad y la guía se corrige.

## 1. Cada valor sale de un token

- Colores, espacios, radios, sombras, tamaños de letra y duraciones salen de los
  tokens de la app. Si hace falta un valor nuevo, primero entra como token y
  después se usa.
- En el CSS de una vista no se escriben colores hex, tamaños de letra en px ni
  duraciones a mano.
- Un token que se usa tiene que existir. Un `var(--x)` sin definir no avisa: la
  regla se lee bien en el archivo y en pantalla no hace nada.

## 2. Botones

- Se usan los botones del kit de la app. Si hace falta uno distinto, se agrega
  al kit y después se usa; no se arma un botón nuevo dentro de una vista.
- Jerarquía clara: una acción principal por zona y las demás como secundarias o
  discretas. Dos botones principales juntos obligan a adivinar cuál importa.
- Una acción que borra va con contorno rojo e icono. Solo el botón final que
  confirma el borrado va relleno en rojo.
- Planos: sin degradado, sin brillo interior y sin sombras que inventen relieve.
  Al pasar el puntero cambia el tono, el botón no se levanta.
- Separados: entre botones va el espacio de la escala, nunca pegados ni
  montados uno sobre otro.
- El texto dice qué pasa, con verbo y objeto: "Registrar entrada", "Agregar
  gasto". Un botón que lleva a otra parte nombra el destino: "Ver cronograma".
- Un botón de solo icono no lleva caja en reposo, tiene nombre accesible y un
  globo de ayuda.

## 3. Tarjetas y filas que se aprietan

- Si un bloque lleva a alguna parte, el bloque entero es el botón, no solo el
  texto de adentro. La gente aprieta el bloque.
- Un control no va dentro de otro: nada de botón dentro de botón ni enlace
  dentro de una fila que ya es botón. Si la tarjeta tiene un menú, el menú va
  al lado, por encima de la tarjeta.
- Lo que no se puede apretar no lo parece: sin cambio de sombra o borde al
  pasar el puntero y sin cursor de mano.
- Todo lo que se aprieta con el mouse también se alcanza con el teclado.

## 4. Color

- El color señala, no decora. Un estado se dice con tono de fondo, icono y
  palabra.
- Ningún bloque lleva una franja de color a un lado (regla del 12 de diciembre
  de 2026).
- Ninguna caja lleva un brillo claro arriba (regla del 12 de diciembre de 2026).
  El vidrio es la excepción: su filo claro es parte del material.
- El vidrio va solo donde vale la pena: en lo que flota sobre el contenido,
  como la barra de navegación, los menús, las hojas y los avisos. FlowTracker
  lo usa en todo lo que flota. ArtTracker solo en la barra de abajo del
  teléfono: la cápsula de pestañas y la burbuja de la pestaña activa, que se
  desliza de una a otra como en Apple Music (13 de diciembre de 2026). Un botón
  dentro del contenido nunca es de vidrio, y tampoco el buscador de arriba.
- Cada app tiene su vidrio, a propósito (13 de diciembre de 2026). FlowTracker
  usa liquid glass literal: brillos, canto en diagonal y el color de debajo
  realzado. ArtTracker usa un vidrio elegante y minimalista: superficie
  esmerilada pareja, sin brillos ni canto en diagonal, y la pestaña activa como
  una píldora plana con tinta de la marca. De FlowTracker se toma la lógica,
  no el estilo del vidrio.
- Excepción pedida por el dueño (13 de diciembre de 2026, «glossy pero
  elegante»): el riel lateral de ArtTracker en iPad y PC lleva un vidrio
  sobrio. Como no flota, no lleva desenfoque: un brillo que baja desde arriba,
  la pieza del módulo activo algo más clara arriba, un canto claro que se apaga
  hacia abajo y la misma burbuja de la barra del teléfono en la sección activa.
- Cuando algo se mueve entre dos lugares (la burbuja entre pestañas), la
  animación usa Motion (`motion/react`), la misma librería en las dos apps, y
  respeta «reducir movimiento» del sistema.
- Los valores del vidrio son tokens de la app (en ArtTracker,
  `--vidrio-barra-*` y `--vidrio-riel-*` en `theme.css` y `dark-theme.css`),
  con un juego para claro y otro para oscuro.
- Los colores de éxito, alerta y peligro no se cambian por el color de la marca
  o de la sección.
- El texto cumple contraste AA en modo claro y oscuro.

## 5. Letra

- Los tamaños se escriben por rol, con la escala de la app, no en px sueltos.
  Nada por debajo de 10 px.
- Fuente del sistema, salvo donde la identidad diga otra. Cifras tabulares en
  montos, fechas y conteos. La monoespaciada es solo para código.
- En la interfaz se cita con comillas dobles rectas: "así".

## 6. Espacio y orden

- Retícula de 4 y la escala de espacios de la app.
- Los elementos del mismo tipo tienen el mismo tamaño; lo que es par se ve par.
- Nada se corta, se sale ni se monta, en escritorio y en teléfono. Que el texto
  quepa no basta: tampoco puede pisar al vecino.
- Radios por nivel. Las cajas del mismo nivel llevan el mismo radio, sacado de
  la escala de la app. Una caja dentro de otra lleva un radio menor: el de
  afuera menos el espacio que las separa, para que las dos curvas corran
  paralelas. Las píldoras van redondas del todo; ningún radio queda a medio
  camino entre una caja y una píldora.
- Al final de una vista no queda espacio muerto. En el teléfono, el contenido
  pasa por debajo de la barra de abajo y lo último deja solo el aire justo para
  que la barra no lo tape.
- Cada vista resuelve su vacío dentro de su marco: dice qué falta y qué hacer.
- Una pantalla nueva copia la forma de la mejor pantalla de su app antes de
  mostrarse. El mínimo que funciona casi nunca basta.

## 7. Movimiento y foco

- Se anima solo `transform` y `opacity`. Animar ancho, alto o posición se siente
  pesado y mueve el resto de la página.
- Lo que entra animado sale animado.
- Se respeta el movimiento reducido del sistema.
- Un solo anillo de foco, el del kit. Nada de un halo encima de otro.

## 8. Texto en pantalla

- Las cosas se nombran como son, en sustantivo: "Entregables", "Próximos
  pagos". Nada de frases de folleto.
- La interfaz no explica lo que ya muestra. Una línea de ayuda va solo cuando
  un control tiene una consecuencia que no se ve.
- Sin punto medio (·) como separador en ningún texto: coma, dos puntos o cifras con
  rótulo (dueño, 22 dic 2026). Tampoco raya en títulos y rótulos.
- Una oración por idea: sin punto y coma. Los rótulos y los campos no terminan en "…",
  que queda para un estado en curso ("Guardando…"). Lo mide `signos-en-textos.test.js`.
- Un rótulo nombra y no narra: "Movimientos" y no "Qué pasó", "Pendientes" y no "Lo que
  le toca". Una pregunta que la app sí hace lleva sus signos.
- Los conteos van como indicadores (cifra y rótulo, `components/Indicadores.jsx`), no
  en una frase que los cuente (dueño, 22 dic 2026).
- Una persona se muestra con el avatar que dibujó (`Avatar` de `components/ui.jsx`); sin
  dibujo, sus iniciales sobre su tono propio. En el calendario y el árbol van solo las
  iniciales (`dibujo={false}`). Donde hay sitio, el nombre va al lado (dueño, 22 dic 2026).
- El icono de un proyecto va sin caja, en el color del proyecto. Solo la cara de un
  canal del chat lleva fondo (dueño, 22 dic 2026).

## 9. Cómo se revisa

Esto es lo que hace que Prosecnur mantenga su nivel, y es lo más importante de
copiar:

1. **Lo que se repite se vuelve prueba.** La segunda vez que se corrige lo mismo
   a mano, la corrección viene con una revisión automática que lo impide.
2. **Las revisiones corren solas en cada PR.** Una revisión que solo se corre a
   mano se olvida y deja de pasar sin que nadie lo note.
3. **Línea base que solo baja.** Una revisión nueva cuenta lo que ya existe por
   archivo y lo deja pasar, pero la cuenta solo puede bajar. Un archivo nuevo
   empieza en cero.
4. **Verde por cumplir, no por no encontrar.** Una revisión nueva viene con el
   caso que la pone en rojo, para saber que de verdad mira algo.
5. **Verificar es mirar.** Un cambio visual se da por bueno después de ver la
   captura en escritorio y en teléfono, en claro y en oscuro, no solo con las
   pruebas en verde.

## 10. Criterios para cada cambio de diseño

Valen para cualquier cambio de diseño o de interfaz, en ArtTracker o en
FlowTracker, y en cualquier pantalla. Son la forma de trabajar, no una lista de
casos.

### Antes de tocar código

1. **Buscar cuándo empezó la falla.** El historial del repo dice qué cambio
   tocó esa parte. Si la falla empezó con un cambio, primero se evalúa
   deshacerlo, antes de poner otro arreglo encima.
2. **Mirar primero lo que ya funciona.** Si la app hermana, u otra pantalla de
   la misma app, resuelve lo mismo y se ve bien, se parte de esa solución, salvo
   que haya una razón concreta para no hacerlo. Se toma la lógica; el estilo
   sigue la identidad de cada app (por ejemplo, cada app tiene su vidrio).
3. **Quitar la causa antes que compensarla.** Un arreglo que mide algo en
   tiempo de ejecución para corregirlo suele esconder una causa en otra parte.
   Primero se intenta resolver con estructura y estilo (HTML y CSS).
4. **Acordar el concepto antes de construir.** Qué va en una barra, un panel,
   un botón flotante o unas pestañas, y qué se repite o no entre ellos, se le
   propone al dueño en un mensaje corto, con un modelo de referencia al lado.
   Se construye después de su respuesta. Lo mismo vale para agregar o quitar
   elementos que nadie pidió.
5. **Fijar el criterio antes que la pieza.** Si el cambio toca formas, radios,
   colores o materiales, primero se revisa qué dice esta guía y, si no dice
   nada, se acuerda la regla y se escribe aquí. Así no se corrige pieza por
   pieza en varios PR.

### Qué se puede comprobar en el entorno de trabajo y qué no

- **Se comprueba en el entorno de trabajo:** cálculos, estructura, textos,
  formas, radios, contraste, y cómo se ve en un navegador en teléfono, tablet y
  escritorio, en claro y en oscuro.
- **Solo en el dispositivo real:** lo que depende del sistema operativo, del
  navegador o de cómo se instaló la app. Por ejemplo, la barra de estado, las
  zonas seguras, la altura real de la ventana, los efectos de desenfoque en
  Safari o el comportamiento de la app instalada.
- **Cómo pedir la prueba:** un mensaje que diga qué abrir, qué mirar y qué
  captura mandar. Si una prueba se repite, conviene una pantalla de diagnóstico
  en Ajustes que muestre los datos que hacen falta en una sola captura.
- **Cómo reportarlo:** decir qué se comprobó y qué falta ver en el
  dispositivo. Nunca dar por hecho algo que no se vio.

### Qué falla solo en Safari

La app se usa en Safari, y estas fallas no se ven en Chrome. `npm run ver` las
muestra con el motor de Safari, siempre sobre lo compilado: en desarrollo el
orden de las capas CSS es otro.

- **Filas que se enciman.** Una consulta `@container` que cambia el texto dentro
  de una fila con `subgrid` no vuelve a medir su alto. Se mide el grupo y no el
  texto, y las columnas llevan un ancho fijo en vez de `auto` (PR 435).
- **Renglones estirados.** En una rejilla, el alto se midió con la columna del
  nombre en cero y cada renglón quedó de cientos de píxeles. Ahí la fila va en
  `flex` (PR 413).
- **Algo fijo que no se pinta.** Una animación de opacidad sobre un elemento
  `sticky` recién mostrado lo deja invisible: va sin esa animación (PR 438).
- **Globos fuera de la pantalla.** Anclado a su botón, un globo no se voltea ni
  se achica. En el teléfono todo globo es una hoja inferior (PR 56).
- **La página se cierra.** `document.startViewTransition` la cerró en el motor de
  Safari para Linux; el cambio de tema solo lo usa en Chrome (PR 421).

### Cuántos intentos antes de parar

- **Un PR por síntoma.** Una falla que solo se ve en el dispositivo real va en
  su propio PR, sin mezclarla con otros cambios, y no se vuelve a tocar hasta
  que el dueño confirme cómo quedó.
- **Al segundo intento fallido, parar.** No se publica un tercer parche. Se
  busca la causa desde el principio, se compara con lo que ya funciona y se
  explica el nuevo plan antes de cambiar nada.
- **Si un arreglo trae una falla nueva, se deshace** antes de probar otro.

### Antes de unir un PR

- **Esperar la revisión automática de GitHub** y resolver lo que marque, o
  explicar por qué no.
- **Decir en el PR qué no se pudo comprobar**, para que el dueño sepa qué
  mirar y dónde.
- **Contrastar con esta guía:** formas, radios, color, vidrio y botones según
  los criterios acordados, y `npm run check:tokens` en verde.

## 11. Piezas comunes: lo visual de Notas

El dueño eligió la propuesta de Notas como referencia (22 dic 2026: «visual,
fluido y elegante»). Se siente así por cinco cosas, y cada una tiene su pieza en
`components/Piezas.jsx` con sus estilos en `app/piezas.css`:

| Qué la hace sentirse así | Pieza | Cuándo |
| --- | --- | --- |
| Un dato manda y se lee desde lejos | `Destacado` | La fecha o la cifra por la que se abre la vista; uno o dos por pantalla |
| Lo que cambió se ve al lado | `Cambio`, `CambioDeDias`, `AntesAhora` | "+3 días" junto a la fecha; "20 ene" tachado y "25 ene" |
| Cada cosa se reconoce por su forma | `Capsula` | Persona gris con su cara, fecha con contorno, cosa con el tinte de su proyecto |
| Lo que falta tiene su lugar | `Hueco` | Botón punteado: "Responsable", "Fecha" |
| Lo tocado se une con su color | clase `fila-tinte` | Lista donde se elige una fila: el tinte la recorre con `aria-pressed`, `aria-selected`, `aria-current` o `data-elegida` |

- Una lista larga dentro de una tarjeta se desliza por dentro (`GrupoDeLineas` con
  `desliza`): abrir más no empuja lo que está debajo.
- Una ventana pequeña que sale por algo que se tocó no lo tapa: va encima o
  debajo, crece hacia el lado contrario y en el teléfono la vista se corre hasta
  dejarlo a la vista (`ExplicarCambio.jsx`).
- Un botón apagado dice al lado qué falta, con la palabra "Falta".
- Un icono de opción, de ajuste o de pantalla vacía va en `MarcaTono`.
- Un bloque que aparece se arma con la clase `se-arma`: sus hijos suben uno tras
  otro. Solo al abrir, no al filtrar.
- Lo que cambia de lugar o de largo usa `--dur-asienta` y `--ease-asienta`.
- El color es el del proyecto (`proyecto={p}` o `--p-color` heredado); el ámbar
  y el rojo quedan para lo tarde y lo vencido.
- El icono de un proyecto sigue sin caja: `MarcaTono` no es para él.
- Se ven juntas en `/kit`, Datos, D05.

## En ArtTracker

**Dónde vive la identidad.** `marca/identity.json` (identidad 1.3, "calma") y
los tokens en `app/src/app/tokens.css` y `app/src/app/theme.css`. Las reglas de
espaciado y jerarquía están en el
[contrato de armonía visual](contrato-armonia-visual.md).

**Botones del kit.** `.btn-cta` para la acción principal, `.btn-ghost` para la
secundaria y `.btn-quiet` para la discreta, más `Button` e `IconButton` de
Astryx. Ya son planos: la identidad 1.3 dejó el primario sin degradado ni
brillo.

**Lleno, tono y texto** (22 dic 2026). El principal va lleno; el secundario va
en tono de marca, sin contorno ni sombra (`--boton-tono`); el que lleva a otra
parte es solo texto. El contorno queda para los campos. Un círculo vacío es
"marcar como hecha" y una casilla cuadrada es "seleccionar": ningún icono que
no se toque usa esas formas. Casillas y opciones en `app/casillas.css`. En un
menú, todas las opciones llevan icono o ninguna.

**El teléfono es para consultar y lo rápido** (dueño, 13 dic 2026). En el
iPhone el toque es delicado: ahí se mira y se hacen acciones rápidas con
toques cómodos; lo pesado (arrastrar en la grilla, filtros densos, importar,
exportar, recuperar copias, conectar calendarios) queda para el iPad y el
computador, sin apretarlo en 390 px. En concreto:

- La barra de abajo lleva los grupos; las pestañas de arriba, sus secciones.
  El panel lateral no repite ninguna de las dos: lleva solo lo que no tiene
  otro camino (los proyectos para saltar de uno a otro y el modo oscuro),
  como el cajón de FlowTracker.
- Lo que cambia todos los proyectos a la vez no está a un toque (dueño, 13
  dic 2026). Catálogos (categorías y estados) vive dentro de Ajustes, detrás
  de un botón, y solo en iPad y computador; en el iPhone Ajustes dice dónde
  se edita. En la fila, el color es una sola muestra que abre la paleta.
- La barra de abajo no lleva «+» (dueño, 13 dic 2026): cada pantalla crea
  con su propio botón, como en escritorio (Nuevo evento en el Calendario,
  Escribir nota en Bitácora). Una sola forma de crear por pantalla.
- El Calendario en el teléfono tiene Agenda y Día; los filtros van juntos en
  un botón.
- El buscador ocupa la pantalla, encima del teclado, con el foco tranquilo.

**La forma sale de lo que hace cada cosa** (dueño, 13 dic 2026). En el
teléfono la forma no se elige pieza por pieza: la decide la función, y los
radios tienen que encajar entre sí. Es armonía geométrica, no gusto.

- Lo que se toca es píldora: botones, pestañas, selectores de vista, filtros,
  el buscador y los grupos de flechas. Si solo lleva un icono, es un círculo.
  En una misma fila no conviven botones rectos y
  ovalados.
- Lo que contiene es caja, con el radio de su nivel en la escala: hoja y
  diálogo 16, tarjeta y panel 12. Lo que va dentro de una caja lleva el radio
  de afuera menos el aire que los separa, para que las dos curvas corran
  paralelas.
- Los campos de un formulario (texto, fecha, persona) se quedan con el radio
  de control, 8: se leen como parte del formulario y no como botones. El
  buscador es la excepción porque es un control, no un campo.
- Las marcas dentro de una fila de lista (confirmar realizado, vincular) y
  los encabezados de tabla que ordenan
  conservan el radio de control, como una casilla.
- Una píldora no va pegada a la esquina de una caja: deja hacia la esquina al
  menos el mismo aire que hacia los lados, para que su curva no choque con la
  de la caja.
- No hay radios fuera de la escala ni a medio camino entre caja y píldora.
- El icono de un proyecto va sin caja en cualquier tamaño, en el color del
  proyecto (dueño, 22 dic 2026; reemplaza la caja desde 24 px del 13 dic). Sin
  icono elegido, un punto redondo.
- El pie de una tarjeta («Abrir bitácora del proyecto») corre de borde a
  borde con su filete arriba, nunca a medio ancho.
- En escritorio, por ahora, los botones conservan el radio de control.

**Revisiones que corren sin abrir la app.**

| Comando | Qué revisa | En cada PR |
| --- | --- | --- |
| `npm run check:tokens` | Que cada token usado exista y que la presión use `--press-*` | Sí, desde esta guía |
| `npm run check:visual-kit` | Valores sueltos de geometría, letra y movimiento | No: marca 753 hallazgos (23 dic 2026) |

**Revisiones con la app abierta.** Diez corren en cada PR que cambia la app, con
`herramientas/comprobar.sh visual`; ahí está la lista, y cada script explica en sus
primeras líneas qué mide. Quedan fuera `qa:choques`, `qa:dialogos` y `qa:estetica`,
que hoy salen en rojo.

**Lo que falta, según la sección 9.**

- Poner en cada PR `check:visual-kit`, `qa:choques`, `qa:dialogos` y `qa:estetica`
  con una línea base que solo baja, como hace Prosecnur. Sin nadie que lo mire,
  `check:visual-kit` pasó de 82 hallazgos el 13 de diciembre a 753 el 23.
- Hay unos 400 `<button>` escritos a mano frente a unos 220 botones de Astryx.
  No es un error en sí, pero vale revisar que cada uno use las clases del kit.
- No hay una revisión para el punto 3 (controles dentro de otros y bloques que
  parecen botones sin serlo).

## Preguntas abiertas

Ninguna. La de los botones con vidrio de FlowTracker se decidió el 12 de
diciembre de 2026: se aplanan, y el vidrio queda para lo que flota.

### Buscador, Ajustes y pantallas vacías

- El buscador (⌘K) muestra al abrir lo que se puede hacer y a dónde ir; el plan,
  los entregables y las notas salen al escribir. Toda opción lleva su marca:
  icono, proyecto o avatar. La búsqueda vive en `lib/buscar.js`.
- Ajustes se arma con filas: marca, nombre, detalle corto y un control a la
  derecha. Una fila que lleva a otra pantalla es un botón entero con flecha.
- Un grupo del menú que no cabe en la barra del iPhone sale en su panel
  (`gruposFueraDeBarra`), nunca solo en el buscador.
- `EmptyState` pone el icono en `MarcaTono`. La carga dibuja filas, no tarjetas.

### Equipo: las mismas piezas en sus tres vistas

Personas, Carga y Funciones nombran a la gente con `modules/equipo/piezas-equipo.jsx`:
`QuienEs` (cara, nombre y cargo; tocarla abre su ficha), `MedidorDias` ("2 de 5 días"
con la barra `MedidorCarga`) y `CabezaGrupo`. La ruta de una ficha es `rutaPersona(id)`.
