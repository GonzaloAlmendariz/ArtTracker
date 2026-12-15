# ArtTracker — Dirección creativa (EL CONTRATO)

> **Identidad congelada.** Gemelo humano de `identity.json`
> (**v1.4.0**, hash
> `sha256:d9e3721f4a921dbc9faa1191c182a02adf1a48f4e6a46dba971ccd63d1d29d51`).
> Conserva la tesis, marca, color y voz aprobados; reconcilia el schema,
> d14–d19 y el `Harmony Contract 1.2.0`. Re-freeze aprobado explícitamente
> por el dueño el 2026-07-18; habilita compilación determinista. Refreeze 1.3
> («calma», D25) aprobado por el dueño el 2026-12-12: tres pesos, radios
> 6/8/12/16, dos sombras, primario plano, color de proyecto apagado al pintar
> y movimiento en tres duraciones.

## Tesis

Cada proyecto es una travesía: el deadline es el puerto, las etapas son
escalas, la bitácora es el cuaderno de a bordo. La app es la mesa de cartas
del analista: varios rumbos trazados a la vez, legibles de un vistazo.
**La metáfora vive en nombres de módulo y momentos de marca; los labels
operativos son literales** (deadline es deadline, etapa es etapa).

## Marca

- **Isotipo «Cascada»** (retícula 64, D24): squircle Petróleo `rx 15.36` (24%
  del lado); figura blanca = tres barras de cronograma de alto 8 y extremos
  redondos sobre la retícula de 4, escalonadas hacia arriba a la derecha: micro
  `(8,40)` ancho 20 al 55 %, macro `(16,28)` ancho 20 al 80 %, tramo en curso
  `(26,16)` ancho 16 pleno; hito: rombo de lado 8, radio 1.5, centrado en
  `(50,20)` y separado de la barra superior. La figura queda centrada
  ópticamente. Dos tintas máximo (los blancos translúcidos cuentan como una).
- **Wordmark** «ArtTracker»: stack del sistema, peso 800, tracking −0.01em, en
  Petróleo (blanco sobre fondos oscuros).
- **App icon**: gradiente vertical Petróleo Vivo → Petróleo — único uso del
  gradiente en toda la marca.
- Clearspace ¼ de la altura; toda reproducción parte de los SVG de
  `marca/logo/` (jamás redibujos).

## Color

| Token | Hex | Nombre | Uso |
| --- | --- | --- | --- |
| primary | `#134E4A` | Petróleo | Primario; texto AA 9.48:1 |
| primary-deep | `#0F766E` | Petróleo Vivo | Solo gradiente del app icon |
| signal | `#2D5F86` | Marea | Interactivo brillante; serie activa (6.79:1) |
| surface-* | `#FFFFFF · #FBFAF8 · #F5F3EF · #F3F1EC · #EAE7E0` | Papel de Bordo → Marea Baja | Superficies cálidas (papel, desde v1.4) |
| border / strong | `#E5E1D9 / #CDC7BC` | Borde Salino / Fuerte | |
| ink / -secondary / -tertiary | `#1D201F / #4D5250 / #686D6A` | Tinta de Bordo / Sonda / Vaho | |
| success | `#3D7A45` (bg `#E8F1E4`, fg `#2B5C31`) | | avance |
| warn | `#B27018` (bg `#FAEFD9`, fg `#7A4A0A`) | | dificultad |
| danger | `#B4412F` (bg `#FBEBE6`, fg `#8E2F21`) | | bloqueo/sobrecarga real |
| info | primario translúcido (bg α.04) | | observación |
| note-decision / note-report | `#6A4F9C` / `#2D5F86` | Violeta Acta / Azul Bitácora | tipos de nota Decisión y Reporte del día (v1.4) |
| data-sequential | `#DCEAE6 → #8DBDB2 → #3C8578 → #134E4A` | | intensidad del primario; nunca arcoíris |

**Espectro modular en reserva.** D14 fija todo el chrome en Petróleo y
`--module-accent` resuelve a `var(--primary)` en cada scope. Los tonos siguen
disponibles para datos de proyecto; nunca sustituyen semánticos:
Puerto = primario · Proyectos `#3A5E9E` Azul Carta · Equipo `#6A4F9C` Violeta
Tripulación · Bitácora `#906414` Ámbar Bitácora · Carga `#A9502E` Terracota
Estiba. Alphas: soft .12, border .30.

Reglas duras: 60/30/10 · semántico ≠ acento · sombras del rgb del primario
(jamás negro puro) · literales sancionados de los patrones maestros:
`rgba(248,250,253,.84)`, `rgba(246,248,252,.76)`, `inset rgba(0,0,0,.08)`
(pill activo), `color-mix(#000 14%)` (CTA) — cualquier otro hex es deriva.

## Tipografía — voz nativa

Stack UI: `-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif`.
Datos: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` +
`tabular-nums` en toda métrica. Sin webfonts. Escala de 8 pasos:
28/1.2/680 display · 22/1.25/640 título · 17/1.3/600 sección · 15/1.55/400
cuerpo · 15/1.55/500 cuerpo medio · 13/1.45/400 nota · 12/1.35/500 pie ·
11/1.2/600 MAYÚSCULAS +0.06em micro. Peso de controles 500 (600 en Windows
vía `:root[data-platform="windows"]`).

## Geometría y espaciado

Base 4 (escala 4·8·12·16·20·24·32·40·48), expuesta como `--space-1..9`.
Radios: control 10 · tarjeta 14 · panel 16 · overlay 20 · pill 999. Alturas:
control 28 · toolbar/CTA 36. Switch 44×24 knob 18 (left 2→22). Sidebar 208,
colapsado 56; margen y gutter principales 12. Mínimos: workbench 360 · lista
260 · diálogo 240. Isotipo: radio 24% del lado. La composición completa está
en `marca/harmony-contract.md`.

## Elevación, materiales y foco

Sombra fría 6 niveles del rgb del primario (low .04 → high .14; raised/popover
en slate `rgba(15,23,42,…)`). Lo que empuja no flota. Materiales
(SOLO navegación y comando): base 82% / strong 92% / chrome 74% blanco, blur
10/14/18 + saturate(1.08); borde de material teñido por el primario.
**Foco (v1.0.1): outline sólido 2px del acento del scope, offset 2** —
contraste no-textual ≥3:1 garantizado; el ring α.15 queda para afordancias
no-foco. Hover soft α.08 · borde interactivo α.18 · selección α.12.

## Motion

press 120 · fast 160 · base 220 · panel 280 · slow 420 (ms); tope 420 salvo
excepción gobernada. Easings: **salida `cubic-bezier(.23,1,.32,1)` dominante**
· estándar `(.2,0,0,1)` · drawer `(.32,.72,0,1)` · productivo `(.16,1,.3,1)` ·
in-out `(.77,0,.175,1)`. Firma PageFrame: cuerpo 190 / header 150 / toolbar
160. Firma de arranque: stagger 60ms por elemento del isotipo (slow +
productivo). `prefers-reduced-motion` obligatorio. CSS puro; sin librerías JS.

## Recetas de dominio (firmas del producto)

- **KPI discreto**: 21px/900 tabular · etiqueta 9.5px/900 MAYÚSCULAS ·
  hairline 2px; hero ≤28 SOLO en Puerto (EX2). Semántico solo con brecha real.
- **Gantt doble densidad**: fila 32 · barra macro 16 r5 · micro anidada 8 ·
  columna-día 28 (20 densa) · finde en Bruma · deadline = rombo-puerto 10px
  (danger solo vencido) · línea de hoy discontinua del primario.
- **Entrada de bitácora**: tarjeta r14 con hairline izquierda 4px por tipo —
  avance=success · dificultad=warn · observación=info · decisión=signal.
- **Matriz de carga**: semana×responsable con el secuencial del primario;
  sobrecarga real (>5 días-persona/semana L–V) = triada danger.
- **Chips de rol**: Analista con anillo del primario; Practicante neutro;
  Consultor con borde fuerte.
- **Sidebar** 208/56 · módulo 34 · sección 29 · activo 3px. No hay command bar
  ni barra superior de secciones; pillbar/tabs se reserva a navegación local.

## Voz

Verbo + objeto («Registrar entrada»), nunca «Aceptar». Errores: qué pasó +
cómo seguir; código al final en mono. Glosario canónico: proyecto, etapa,
macro actividad, micro actividad, responsable (analista | practicante |
consultor), insumo, entregable, propuesta técnica, deadline, bitácora,
entrada (avance | dificultad | observación | decisión), carga, semana.
es-PE: miles con coma, 24h — igual en pantalla y export.

## Convivencia con Astryx (D6)

`@astryxdesign/core` entra **tematizado bajo ArtTracker** (layers
`reset < arttracker < astryx-base < astryx-theme`; `astryx-theme.js` mapea a los
tokens de ArtTracker). Astryx sirve la UI de contenido (diálogos, formularios,
tablas, toasts); **los patrones-firma de este contrato se implementan según
receta propia, nunca se sustituyen por componentes Astryx**.

## Gobernanza

- Decisiones d1–d19 aprobadas en `identity.json`. EX1 queda cerrada
  porque el validador canónico está disponible; siguen ex2 (KPI hero), ex3
  (i18n Astryx) y ex4 (pines geométricos) con dueño y expiración.
- El manual y este contrato se republican cuando cambian NORMAS, no píxeles.
- Cambios de significado ⇒ reabrir freeze: versión +1, hash recomputado
  (receta: sha256 del archivo con todos los campos `manifest_hash` en 64 ceros),
  doble corrida del compilador byte-idéntica, espejos re-sincronizados.
