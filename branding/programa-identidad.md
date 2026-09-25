# Programa de identidad + app — Rumbo

> Registro histórico. Desde el 2026-09-25 el producto se llama **ArtTracker**
> (decisión D22); este documento conserva el nombre original.

Estado: PROGRAMA CERRADO — identidad v1.2.0 congelada; kit visual 1.2.0
compilado, implementado y auditado. El programa anterior cerró con identidad v1.0.3
frozen → compilación determinista
→ app Electron (5 oleadas + micro-tarea V2) → auditoría independiente:
FAIL v1.0.0 → reconciliación → **PASS_WITH_EXCEPTIONS** (re-verificación
estrecha sobre f1097cb). Excepciones vivas: EX1, EX2, EX3 — todas con dueño
y condición de revisión. Hallazgos V2 saldados (V2-02, V2-05 reparados y
verificados en runtime) o convertidos en unidades E6 del plan (V2-01→EX3,
V2-03, V2-04).
Cadena de hashes: e549a6f9 (v1.0.0) → 3a4ca9a2 (v1.0.1) → 79ea5ed7 (v1.0.2)
→ 74561fde (v1.0.3).
Reapertura: 2026-07-18 · contrato: `branding/harmony-contract.md` v1.2.0 ·
manifiesto congelado: v1.2.0, hash `b90b0d7d…e0a3366`.

## CONTRATO DE REAPERTURA v1.2.0

```text
PROGRAM
Outcome: completar create → compile → build → audit para identidad, branding y
  armonía visual de Rumbo, preservando la dirección aprobada y corrigiendo la
  deriva de schema/tokens/composición.
Product root: /Users/gonzaloalmendariz/Documents/Art_app
Canonical identity manifest: branding/identity.json
Target platforms: Electron macOS; contrato Windows-safe sin QA nativa Windows.
In-scope phases: create-app-identity, govern-visual-harmony A/B,
  compile-app-identity, build-branded-react-app, audit-app-identity.
Excluded work: dominio y persistencia no visual, datos del usuario, paquete,
  publicación, commit, push, tag y release.
Main risks: working tree preexistente sobre manifiesto/tokens/UI; schema
  canónico antes incompatible; censo inicial con drift sistémico.

SOURCES OF TRUTH
Product brief: branding/programa-identidad.md#brief + decisiones d1/d3.
Identity schema: App Identity OS identity.schema.json vía validador canónico.
Existing evidence: identity v1.1.0, decisiones d14–d16, app/src runtime source,
  Harmony Contract 1.2.0 y censo /tmp/rumbo-harmony-final.
Decision authority: Gonzalo Almendáriz.

HUMAN GATES
Brief approval: d1-brief (approved, 2026-07-16).
Territory selection: d2-territorio / T2 Rumbo (approved, 2026-07-16).
Identity freeze: d17-harmony-schema-reconciliation, d18-freeze-v1-2-0 y
  d19-cierre-kit-visual-v1-2-0 aprobadas; v1.2.0 frozen por aprobación
  explícita del 2026-07-18.

LANES
CREATE + shared contracts / lead: branding/identity.json,
  branding/direccion-creativa.md, branding/harmony-contract.md.
COMPILE / lead serial: branding/compile-identity.mjs y outputs declarados.
BUILD / lead serial por archivos solapados: app/src/app/tokens.css,
  app/src/app/theme.css y superficies confirmadas por gap audit.
AUDIT / read-only: manifiesto, outputs, source y runtime.

INTEGRATION
Dependency order: frozen identity → deterministic compile →
  gap audit → implementation slices → runtime QA → two formal audits.
Shared files owned by lead: manifest, compiler, generated token mirrors, theme.
External side effects reserved to lead: ninguna; todo local.
Program stopping rule: PASS o PASS_WITH_EXCEPTIONS gobernado en identidad y
  armonía; toda excepción con dueño, alcance, razón y revisión.
```

## AUDITORÍA Y RECONCILIACIÓN (fase 4)

Veredicto v1.0.0: **FAIL acotado** (auditor independiente, read-only, adversarial).
- A11Y-01 (mayor): anillo de foco invisible por cascada en CTAs primarias y
  estados activos. → Reparado: outline sólido 2px del acento del scope,
  offset 2 (outline no compite con box-shadow). Verificado en runtime con
  :focus-visible sostenido: outline solid 2px rgb(37,99,235) en la CTA.
- A11Y-02 (mayor): ring congelado α0.15 = 1.29:1 (<3:1 WCAG 1.4.11). →
  Reparado por el mismo cambio (color pleno: primario 9.5:1, módulos ≥4.9:1).
- REC-01/REC-02/MOT-01/MOT-02/TOK-01 (menores) y OBS-01..04: reparados o
  reconciliados en v1.0.1 (ver D5 en identity.json).
En verde desde v1.0.0: hash y determinismo, espejos byte-idénticos, geometría
del isotipo recomputada (delta 0.00), cero hex fuera de whitelist en JSX,
12 contrastes AA, motion ≤420ms, voz es-PE, gobernanza completa.

Re-freeze v1.0.1 (D5, ratificado por el dueño):
hash sha256:3a4ca9a238bdfcb350b9b1a0f1364be77fe0f4f4cb55b6bcfe64ea003dc65a56,
doble corrida byte-idéntica, espejos re-sincronizados.

## ASTRYX (D6, decisión del dueño)

El dueño integró @astryxdesign/core v0.1.6 tematizado bajo Rumbo (commit
d8e9964; layers reset < rumbo < astryx-base < astryx-theme; Rumbo sigue siendo
la fuente de verdad). Regla D6: Astryx para UI de contenido (diálogos,
formularios, tablas, toasts); los patrones-firma del manifiesto permanecen
según receta propia. Oleada W5: los 4 diálogos migrados a
Dialog/DialogHeader/TextInput/Selector/DateInput/Button, placeholders es-PE,
flujo E2E verificado (fecha canónica ISO, persistencia).

## REGISTRO DE DECISIONES (gates humanos, 2026-07-16)

- D1 Brief: aprobado por Gonzalo (AskUserQuestion).
- D2 Territorio: T2 «Rumbo» seleccionado entre Telar / Rumbo / Cuaderno de
  Campo (AskUserQuestion).
- D3 Runtime: Electron desde el inicio (ajuste al contrato: Electron entra
  al alcance; persistencia = archivo JSON en userData + export/import).
- D4 Freeze: Rumbo v1.0.0 congelado tras vista previa visual
  (manifest_hash sha256:e549a6f9467399c9973e244aa002ef8bfef4aba6c82054cf9e22b4e5924fa663).

## EVIDENCIA POR FASE

### Compilación (determinista)
- Generador rumbo-identity-compiler v1.0.0; doble corrida byte-idéntica
  (diff -r de dos staging limpios: sin diferencias).
- 6 artefactos con digest en branding/identity/generation-manifest.json.

### Compilación v1.2.0 (2026-07-18)
- Generador `rumbo-identity-compiler` v1.2.0; dos output roots limpios,
  inventario y bytes idénticos (`diff -ru` sin diferencias).
- 18 artefactos declarados con digest y tamaño verificados; 14 SVG válidos,
  referencia compilada, contact sheet y dos salidas de tokens.
- `app/src/app/tokens.css` byte-idéntico a `branding/identity/tokens.css`;
  suite `app/public/brand/` byte-idéntica a la suite canónica compartida.
- Tokens de armonía emitidos: `--space-1..9`, `--text-*`, sidebar 208/56,
  margen/gutter 12 y pines 34/29/3; aliases `--sp-*` permanecen una migración.

### Build (oleadas W1–W4, un commit atómico por oleada)
- W0+W1 3590a4c · W2 7fcf518 · W3 6026cf8 · W4 eed7cac
- Cada oleada verificada en runtime (navegador embebido, proyecto semilla
  verosímil con totales que cuadran) + npm run build en verde.

### QA runtime (2026-07-16, dev server Vite, datos semilla reales)
- Paridad manifiesto↔runtime computada: --primary #134E4A, --signal #0E7490,
  --dur-base 220ms, ease-out cubic-bezier(.23,1,.32,1), radius-card 14px,
  KPI 21px/900 tabular-nums, pill 32px 12.5px/720.
- Foco por teclado: :focus-visible con anillo 4px al 15% del acento del
  módulo activo (verificado en Carga: rgb terracota).
- prefers-reduced-motion presente en CSSOM (anula animaciones/transiciones).
- Sin botones sin nombre accesible en Puerto/Proyectos/Carga.
- Viewports: 1440 y 1280 (grids), 1024 (feed apila según breakpoint 1180).
- Flujo E2E: registrar entrada de bitácora → visible con hairline de tipo y
  persistida (11 entradas; luego revertida la de prueba).
- Aritmética verificada a mano: sobrecarga semanal (GA 9d, DP 6d > 5),
  progreso EPC 38% (12 actividades ponderadas), carga 24d/120%/7 sobrecargas,
  bitácora 3+2+3+2=10.
- Trampa registrada: los clics sintéticos del driver se degradan en tabs con
  historia (workaround: JS click + captura; tabs frescos).

### NO-HACER (fuera de alcance de este programa, con porqué)
- Manual de marca interactivo (Artifact): no solicitado; el identity.json +
  identity-reference.md cubren la autoridad normativa (supuesto A4).
- Empaquetado/distribución de Electron (dmg/instalador): el pedido fue la app
  funcionando; empaquetar es programa aparte.
- Backend multiusuario/auth: contrario al supuesto A1 aprobado.
- Vista Windows real: tokens y peso 600 listos vía data-platform; QA en
  Windows requiere esa máquina.

## CONTRATO DE PROGRAMA

```text
PROGRAM
Outcome: App React estilo macOS para seguimiento y gestión de proyectos de
  investigación cuantitativa en paralelo (etapas, macro/micro actividades,
  Gantt, responsables, bitácora viva, carga paralela y planificación futura).
Product root: /Users/gonzaloalmendariz/Documents/Art_app
Canonical identity manifest: branding/identity.json
Target platforms: web local (React + Vite), desktop-first, estilo macOS,
  Windows-safe según baseline.
In-scope phases: create-app-identity → compile-app-identity →
  build-branded-react-app → audit-app-identity
Excluded work: backend/servidor multiusuario, autenticación, Electron
  (posible programa futuro), manual de marca interactivo (Artifact) salvo
  pedido explícito, integraciones externas (Sheets/Kobo).
Main risks: alcance funcional amplio (Gantt + carga + bitácora) en un solo
  programa; persistencia local (localStorage + export/import JSON) como
  decisión reversible.

SOURCES OF TRUTH
Product brief: sección BRIEF de este documento (baseline al aprobarse).
Identity schema: ~/.claude/skills/schema/identity.schema.json vía
  validate-identity.mjs (no se copia al proyecto).
Existing evidence: descripción del usuario (2026-07-16, este programa) +
  baseline de taste macOS-like del ecosistema (constantes no negociables).
Decision authority: Gonzalo Almendáriz (analista, dueño del producto).

HUMAN GATES
Brief approval: Gonzalo — pendiente (gate 1).
Territory selection: Gonzalo — pendiente (gate 2).
Identity freeze: Gonzalo — pendiente (gate 3).

LANES (se instancian por fase; un solo escritor por path)
- Lead (esta sesión): branding/*, contratos, integración, decisiones.
- Fase build: writers por oleada con globs disjuntos bajo app/src/*.
- Auditor independiente: read-only, veredicto formal.

INTEGRATION
Dependency order: brief → territorio → identity.json frozen → tokens
  compilados → app React por oleadas → QA runtime → auditoría.
Shared files owned by lead: branding/identity.json, tokens compilados,
  theme global de la app, este documento.
External side effects reserved to lead: ninguno previsto (todo local).
Final audit: skill audit-app-identity, read-only, veredicto formal.
Program stopping rule: auditoría PASS o PASS_WITH_EXCEPTIONS con registro
  completo; toda fase con su evidencia.
```

## BRIEF (gate 1 — pendiente de aprobación)

**Propósito.** Dar al analista una vista de mando única sobre múltiples
proyectos de investigación cuantitativa en paralelo: qué está pasando en cada
proyecto, quién debe qué, cómo se distribuye la carga del equipo hoy y en las
próximas semanas, y qué se observó en el camino (bitácora viva).

**Audiencia.** Primaria: el analista (Gonzalo) — planifica, asigna, registra y
reporta. Secundaria: practicantes y consultores del equipo cuanti — consultan
sus tareas y avances. Contexto es-PE.

**Jobs.**
- Funcionales: crear proyectos con etapas, deadline, responsables, insumos y
  propuesta técnica (entregables); planificar macro actividades (varios días,
  dentro de etapas) y micro actividades (1–2 días, anidables en macros);
  ver cronograma Gantt por proyecto; seguir tareas por responsable con
  distinción analista vs equipo; registrar bitácora viva (avances,
  dificultades, observaciones); ver carga paralela entre proyectos; planificar
  carga futura.
- Emocionales: sensación de control sereno sobre el paralelismo; nada se cae
  por olvido; la dificultad registrada no se pierde.
- Sociales: rendición de cuentas clara por responsable sin microgestión.

**Promesa.** «Todo el paralelismo del equipo, legible en una pantalla.»

**Personalidad.** Serena, precisa, instrumental, con memoria. Anti-atributos:
gamificada, corporativa genérica, ruidosa, decorativa.

**Diferenciación.** No es un clon de Jira/Asana: modela el dominio real del
equipo cuanti (etapas de estudio, macro/micro actividades, bitácora viva como
ciudadana de primera clase, carga paralela como vista central).

**Restricciones.** Baseline de taste macOS-like del ecosistema (constantes no
negociables); desktop-first; sin webfonts ni librerías JS de animación;
accesibilidad AA; es-PE (miles con coma, 24h); datos locales.

**Criterios de éxito.** (1) El estado de N proyectos paralelos se lee en <10s
desde la vista principal; (2) registrar una entrada de bitácora toma <30s;
(3) la carga por responsable de las próximas 2 semanas es visible sin cálculo
mental; (4) auditoría de identidad PASS.

**Supuestos marcados (reversibles).**
- A1: persistencia local (localStorage + export/import JSON), sin backend.
- A2: los "responsables" son un catálogo pequeño (~3–10 personas) gestionado
  dentro de la app.
- A3: la semana laboral es L–V para el cálculo de carga.
- A4: sin manual de marca interactivo en este programa (solo identity.json +
  tokens + app).

## TERRITORIOS (gate 2 — pendiente de selección)

Los tres comparten TODAS las constantes de taste macOS-like (retícula 4px,
tipografía del sistema 8 pasos, sombra fría de 6 niveles, materiales 82/92/74,
motion ≤420ms con easing de salida, cinco capas de navegación, KPI 21/900).
Varían las variables de marca: hue, acento, espectro modular, isotipo, nombres
de paleta y vocabulario.

### T1 — «Telar»
- **Tesis:** los proyectos paralelos son hilos; la carga del equipo es la
  trama donde los hilos se cruzan con las semanas. El Gantt y la vista de
  carga son literalmente el telar del estudio.
- **Marca:** primario Índigo Urdimbre (índigo muy profundo, ~#312E81);
  acento señal índigo encendido; superficies frías derivadas del índigo.
- **Isotipo:** cuatro hilos verticales entrelazados por una trama horizontal,
  en squircle índigo (dos tintas).
- **Espectro modular:** hues bien separados para Proyectos / Cronograma /
  Equipo / Bitácora / Carga.
- **Voz:** hilos, trama, tejer la semana. Paleta citable: Urdimbre, Trama,
  Lino, Hilo Claro.
- **Momentos:** (1) vista Carga como trama semanal de hilos por responsable;
  (2) Gantt con hilos de macro actividades y nudos de micros; (3) bitácora
  como hilo continuo del proyecto.
- **Riesgos:** metáfora textil puede volverse decorativa si se ilustra de más;
  el índigo debe alejarse del violeta Editor del ecosistema (resuelto por
  profundidad y saturación).

### T2 — «Rumbo»
- **Tesis:** cada proyecto es una travesía con puerto (deadline), escalas
  (etapas) y cuaderno de a bordo (bitácora). El analista es quien traza el
  rumbo de varias naves a la vez.
- **Marca:** primario Petróleo Profundo (verde azulado muy oscuro, ~#134E4A);
  acento señal teal encendido; superficies frías con frío verdoso.
- **Isotipo:** polilínea de ruta con nodos (etapas) que termina en punta de
  aguja de compás, en squircle petróleo (dos tintas).
- **Voz:** rumbo, escala, puerto, a bordo. Paleta citable: Petróleo, Marea,
  Espuma, Salitre.
- **Momentos:** (1) Gantt como carta de ruta con puertos-deadline; (2)
  bitácora de a bordo con entradas fechadas por tipo (avance/dificultad/
  observación); (3) carga paralela como flotilla en travesía.
- **Riesgos:** metáfora náutica es frecuente en herramientas PM (anclas,
  harbors) — se mitiga manteniéndola en vocabulario y geometría, nunca en
  ilustración; el teal encendido exige ajuste fino para AA sobre blanco.

### T3 — «Cuaderno de Campo»
- **Tesis:** la investigación cuanti vive del campo; gestionar el proyecto es
  llevar el cuaderno de campo del estudio: medir, registrar, observar. La
  bitácora es el corazón y el resto de la app son sus instrumentos.
- **Marca:** primario Arcilla Profunda (terracota muy oscura, ~#7C2D12);
  acento señal ámbar tierra; superficies frías levemente cálidas (receta
  aplicada a hue cálido).
- **Isotipo:** cuaderno abierto trazado con regla de ticks de medición, en
  squircle arcilla (dos tintas).
- **Voz:** registro, medición, observación, terreno. Paleta citable: Arcilla,
  Tierra, Duna, Papel de Campo.
- **Momentos:** (1) bitácora como página de cuaderno con tipos de entrada;
  (2) Gantt con regla de días estilo instrumento de medición; (3) carga como
  planilla de campo por responsable.
- **Riesgos:** la vecindad del hue cálido con los semánticos warn/danger exige
  auditoría explícita (regla: el acento es chrome, el semántico es
  significado); superficies cálidas se apartan del frío habitual del
  ecosistema — es su diferenciación y su riesgo.

### Rúbrica (mismos criterios para los tres)
Fit estratégico · claridad para la audiencia · distintividad · legibilidad de
datos · accesibilidad · resiliencia de plataforma · costo de implementación ·
capacidad de evolución. Los tres son viables bajo el baseline; difieren en
metáfora, hue y vecindad semántica (T3 el más riesgoso, el más cálido; T1 el
más abstracto; T2 el de mejor fit con "bitácora viva" como concepto).
