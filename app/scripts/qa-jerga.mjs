// Barrido de lenguaje. ArtTracker gestiona proyectos de investigación: la
// interfaz habla como un equipo que planifica, asigna y entrega, sin jerga de
// consultoría, metáforas de producto ni frases de relleno.
//
// Recorre las mismas rutas que qa:choques (?demo, tema claro) y lee lo que la
// persona ve o escucha: texto visible, aria-label, title y placeholder, más
// las etiquetas de navigation.js. Luego:
//   - VETADAS: términos que ya se quitaron de la app; si vuelven, falla.
//   - REVISAR: términos sospechosos, con su propuesta; se listan como censo
//     (no fallan) hasta que su módulo se limpie y pasen a VETADAS.
//   - Cada ruta debe aportar un mínimo de textos medidos.
//
// Uso: con el servidor de desarrollo en marcha (npm run dev),
//   npm run qa:jerga -- [--url http://localhost:5199] [--ruta /panorama] [--json censo.json]
import process from 'node:process';
import fs from 'node:fs';
import { NAVIGATION_MODULES } from '../src/app/navigation.js';
import { abrirNavegador, opcion, prepararPagina, recorrer } from './qa-rutas.mjs';

const args = process.argv.slice(2);
const BASE = opcion(args, '--url', 'http://localhost:5199').replace(/\/$/, '');
const FILTRO = opcion(args, '--ruta', '');
const SALIDA = opcion(args, '--json', '');
const MIN_TEXTOS = 15;

// Términos retirados de la interfaz. Se agregan a medida que cada módulo se
// limpia (unidades B3–B8 de docs/loops/loop-pulido.md).
const VETADAS = [
  // B3 · Panorama
  { patron: /\bradar\b/i, motivo: 'metáfora de producto', usar: 'Oportunidades' },
  { patron: /\bhogar\b/i, motivo: 'metáfora', usar: 'donde se edita, Abrir' },
  { patron: /\bse[ñn]al(es)?\b/i, motivo: 'abstracto', usar: 'alerta, aviso, dato' },
  { patron: /\btraza(s|do|da|ble|bles)?\b/i, motivo: 'jerga de calidad', usar: 'historial, se sigue' },
  { patron: /\bexpediente\b/i, motivo: 'jerga administrativa', usar: 'Oportunidad, detalle' },
  { patron: /\bverificables?\b/i, motivo: 'relleno', usar: '(quitar)' },
  { patron: /\bcola (priorizada|de atenci[oó]n|por proyecto)\b/i, motivo: 'jerga', usar: 'Alertas por prioridad' },
  { patron: /\bcorte operativo\b|\b(guardar|primer|actualizar) corte\b/i, motivo: 'jerga', usar: 'Datos al [fecha], Guardar registro de hoy' },
  { patron: /\blectura (transversal|esencial)\b/i, motivo: 'abstracto', usar: 'Solo lectura, Solo con datos' },
  { patron: /\b(estado|pdf|cronograma) ejecutivo\b/i, motivo: 'relleno', usar: 'Resumen, PDF' },
  { patron: /\bexplicable\b|\bsalud explicada\b/i, motivo: 'jerga', usar: 'Pronóstico, Salud por proyecto' },
  { patron: /\bvigilad[oa]s?\b|\bcomprometidos\b/i, motivo: 'nivel de salud ambiguo', usar: 'Bien / En observación / En riesgo / Críticos' },
  { patron: /\bdeadline\b/i, motivo: 'anglicismo', usar: 'Fecha final' },
  { patron: /\bWBS\b/, motivo: 'anglicismo', usar: 'Fases, macros, micros y entregables' },
  { patron: /\bpanor[aá]mica\b/i, motivo: 'choca con Panorama', usar: 'Alejada (escala), Línea de tiempo' },
  { patron: /\bplegar\b/i, motivo: 'inconsistente', usar: 'Contraer / Expandir' },
  { patron: /\bmacros\/micros\b/i, motivo: 'abreviatura con barra', usar: 'actividades, macros y micros' },
  // Giros que suenan a texto generado (dueño, 16 dic 2026).
  { patron: /\bqu[eé] dej[oó]\b/i, motivo: 'suena a texto generado', usar: 'Producto' },
  { patron: /\bde un vistazo\b/i, motivo: 'suena a texto generado', usar: '(quitar)' },
  { patron: /\besto voy a hacer\b/i, motivo: 'la app no habla en primera persona', usar: 'Cambios propuestos' },
  { patron: /\bno est[aá] seguro\b/i, motivo: 'la app no habla de sí misma', usar: 'dato por confirmar' },
  { patron: /\bproyectos (vivos|operativos)\b/i, motivo: 'inconsistente', usar: 'Proyectos activos' },
  { patron: /\bmapa de (ejecuci[oó]n|etapas)\b/i, motivo: 'metáfora', usar: 'Proyectos por etapa' },
  { patron: /\bmatriz completa\b|\bpreparaci[oó]n de datos\b|\bsegmentaci[oó]n prevista\b/i, motivo: 'abstracto', usar: 'Todos los indicadores, Datos completos, Desgloses previstos' },
  // B4 · Proyectos
  { patron: /\btrazab/i, motivo: 'jerga de calidad', usar: 'Historial, Cambios recientes' },
  { patron: /\bmacroproceso/i, motivo: 'jerga de metodología', usar: 'metodología Pulso' },
  { patron: /\bmatriz viva\b/i, motivo: 'metáfora', usar: 'Matriz de riesgos' },
  { patron: /\baseguramiento/i, motivo: 'jerga de calidad', usar: 'Metodología Pulso' },
  { patron: /\binferid[oa]s?\b/i, motivo: 'técnico', usar: 'Calculado con los datos, Deducida' },
  { patron: /\bcan[oó]nic[oa]s?\b/i, motivo: 'jerga técnica', usar: '(quitar)' },
  { patron: /\bortogonal/i, motivo: 'jerga técnica', usar: 'Pausar no cambia el estado del proyecto' },
  { patron: /\bcolapsar\b/i, motivo: 'inconsistente', usar: 'Contraer / Expandir' },
  { patron: /\bcero expl[ií]cito\b|\bsin c[aá]lculos manuales\b|\bsostener decisiones\b/i, motivo: 'relleno', usar: '(decir qué hacer)' },
  { patron: /\bobservatorio\b/i, motivo: 'nombre antiguo', usar: 'Indicadores' },
  { patron: /\bcompromisos? externos?\b|\bcompromisos de salida\b|\bdependencias de entrada\b/i, motivo: 'inconsistente', usar: 'Entregable, Insumo, Por entregar, Por recibir' },
  { patron: /P × I/, motivo: 'abreviatura', usar: 'Probabilidad × impacto, Nivel de riesgo' },
  { patron: /\b(Required|Optional)\b/, motivo: 'anglicismo', usar: 'obligatorio, opcional' },
  // B5 · Equipo y Proyección de carga
  { patron: /\bmedible\b/i, motivo: 'abstracto', usar: 'Equipo cuantitativo, carga medida' },
  { patron: /d[ií]as ponderados/i, motivo: 'jerga', usar: 'días de carga' },
  { patron: /d[ií]as-(persona|actividad)/i, motivo: 'jerga', usar: 'días de carga' },
  { patron: /unidad(es)? de esfuerzo/i, motivo: 'jerga', usar: 'actividades' },
  { patron: /lectura (seleccionada|de la proyecci[oó]n)/i, motivo: 'abstracto', usar: 'Día seleccionado, Modo' },
  { patron: /auditor[ií]a transversal/i, motivo: 'jerga', usar: 'Proyectos activos' },
  { patron: /estructura editable|directorio operativo|grupo operativo/i, motivo: 'jerga', usar: 'Grupos, Integrantes, Grupo' },
  { patron: /v[ií]nculos? (operativos?|por formalizar)/i, motivo: 'jerga', usar: 'asignaciones activas, sin función asignada' },
  { patron: /referencias hist[oó]ricas/i, motivo: 'jerga', usar: 'historial' },
  { patron: /(se|no se) persisten?\b/i, motivo: 'técnico', usar: 'no se guardan' },
  { patron: /ajustes? seguros?/i, motivo: 'abstracto', usar: 'ajustes sugeridos' },
  { patron: /reasignaci[oó]n segura|trabajo t[aá]ctico|pico previsto|presi[oó]n de capacidad/i, motivo: 'jerga', usar: 'pasar actividades a quien tenga días libres, la semana más cargada' },
  { patron: /capacidad (efectiva|declarada)/i, motivo: 'jerga', usar: 'capacidad' },
  { patron: /trayectoria semanal|resoluci[oó]n diaria|mapa de esfuerzo|serie categ[oó]rica/i, motivo: 'metáfora o jerga', usar: 'Carga por semana, Por día' },
  { patron: /actividades concurrentes|sin trabajo calendarizado|criterio de medici[oó]n/i, motivo: 'jerga', usar: 'Actividades del día, Cómo se calcula' },
  { patron: /c[oó]mo aliviar/i, motivo: 'abstracto', usar: 'Reducir sobrecarga' },
  { patron: /\bTable\b/, motivo: 'anglicismo', usar: 'Tabla' },
  // B6 · Calendario y comités
  { patron: /\bagenda (operativa|inmediata)\b/i, motivo: 'jerga', usar: 'Agenda, Próximos eventos' },
  { patron: /\blienzo\b/i, motivo: 'metáfora', usar: 'Calendario' },
  { patron: /\bcola de (conflictos|cruces)\b/i, motivo: 'jerga', usar: 'Cruces de agenda' },
  { patron: /\bocurrencias?\b/i, motivo: 'jerga', usar: 'evento, fecha de la serie' },
  { patron: /\balcance (actual|del diagn[oó]stico)\b/i, motivo: 'jerga', usar: 'Qué se revisa' },
  { patron: /\bresumen del [aá]rea\b/i, motivo: 'abstracto', usar: 'Resumen del periodo' },
  { patron: /\bentregables y cierres\b|\bcierre comprometido\b|^Cierre · /i, motivo: 'inconsistente', usar: 'Fecha final' },
  { patron: /\bcompromisos? (del periodo|del mes|este d[ií]a|m[aá]s del|sin t[ií]tulo)\b|\botro compromiso\b/i, motivo: 'compromiso usado para eventos', usar: 'evento' },
  // B7 · Gestión, Bitácora y Reuniones
  { patron: /\bcongela(da|do|das|dos|r)?\b|\bpor congelar\b/i, motivo: 'metáfora', usar: 'Agenda fija, Por fijar' },
  { patron: /\balistamiento\b|\bpor alistar\b/i, motivo: 'jerga administrativa', usar: 'Preparación, Reunión de estatus por preparar' },
  { patron: /\breconvocad[oa]s?\b/i, motivo: 'jerga', usar: 'Reprogramado' },
  { patron: /\bcontrato de medici[oó]n\b/i, motivo: 'jerga', usar: 'Fuente de datos' },
  { patron: /\bpor instrumentar\b|\binstrumentaci[oó]n\b/i, motivo: 'jerga', usar: 'Sin datos' },
  { patron: /\bmadurez de medici[oó]n\b|\bpreparaci[oó]n general\b|\bevidencia disponible\b/i, motivo: 'abstracto', usar: 'Datos completos, Datos disponibles' },
  { patron: /\blectura ejecutiva\b/i, motivo: 'relleno', usar: 'Resumen' },
  { patron: /\britual\b/i, motivo: 'metáfora', usar: 'reunión semanal' },
  { patron: /\bmemoria (del [aá]rea|de cierre|del proyecto)\b|\bla memoria vive\b|\bdeja memoria\b/i, motivo: 'metáfora', usar: 'Bitácora del área, acta de cierre' },
  { patron: /\blibro anual\b|\blibro de cierres\b|\bpreparaci[oó]n del libro\b/i, motivo: 'metáfora', usar: 'Actas de cierre' },
  { patron: /\bdiario cronol[oó]gico\b|\bdistribuci[oó]n hist[oó]rica\b|\bpulso de actividad\b/i, motivo: 'relleno o choca con Pulso', usar: 'Entradas por fecha, Entradas por tipo, Actividad' },
  { patron: /\bcontrol de asuntos\b|\bregistros? filtrados\b|\bregistro generado\b/i, motivo: 'inconsistente', usar: 'Seguimiento, entradas, Entrada automática' },
  { patron: /\bcartera activa cubierta\b|\bsin cubrir\b|\bl[ií]nea base de cobertura\b/i, motivo: 'jerga', usar: 'Revisados, No revisados' },
  // B8 · Avisos, confirmaciones y errores
  { patron: /\bborrador por prioridad\b/i, motivo: 'jerga', usar: 'Temas por prioridad' },
  { patron: /\bresoluci[oó]n (requerida|pendiente)\b/i, motivo: 'abstracto', usar: 'Qué hay que decidir, Decisión pendiente' },
  { patron: /\bdossier\b/i, motivo: 'jerga', usar: 'Informe de la reunión de estatus' },
  { patron: /\bpreimagen\b/i, motivo: 'técnico', usar: 'cronograma anterior' },
  { patron: /\brestauraci[oó]n controlada\b|\bcorte verificado\b/i, motivo: 'jerga', usar: 'Restaurar respaldo, Vuelve al cronograma anterior' },
  { patron: /\bsnapshot\b/i, motivo: 'anglicismo', usar: 'datos, respaldo' },
  { patron: /\bfactor principal\b/i, motivo: 'abstracto', usar: 'Problema principal' },
  { patron: /\breferencia (normal|vigente)\b|\bnueva referencia\b/i, motivo: 'abstracto', usar: 'Fechas actuales como referencia' },
  { patron: /\bcentro de atenci[oó]n\b/i, motivo: 'nombre antiguo', usar: 'Estado y alertas' },
  { patron: /\biCalendar\b/, motivo: 'técnico', usar: 'archivo de calendario (.ics)' },
  // Glosario aprobado por el dueño (etapa/fase, funciones/cargo, control, navegación)
  { patron: /\bcompuertas?\b/i, motivo: 'metáfora de gestión', usar: 'Control, Controles por etapa, Requisitos para cerrar' },
  { patron: /\bformaliz/i, motivo: 'jerga administrativa', usar: 'Registrar (actas), Asignar (funciones)' },
  { patron: /\bfases? del estudio\b/i, motivo: 'se confunde con las fases del plan', usar: 'Etapa del estudio' },
  { patron: /\broles\b/i, motivo: 'inconsistente', usar: 'Funciones del proyecto' },
  { patron: /\brol por (confirmar|definir)\b/i, motivo: 'inconsistente', usar: 'Cargo por confirmar' },
  { patron: /\bcobertura\b/i, motivo: 'abstracto', usar: 'Funciones por proyecto, Datos de indicadores, % con datos' },
  { patron: /\bcortes?\b|\bpunto de reversi[oó]n\b/i, motivo: 'jerga', usar: 'Datos al [fecha], Informe de cartera, Respaldo, Copia antes de restaurar' },
  { patron: /\bcontrol y riesgos\b|\bcierres del a[ñn]o\b/i, motivo: 'nombre anterior', usar: 'Controles y riesgos, Actas de cierre del año' },
  { patron: /\bsin etapa asignada\b|\b(contraer|expandir) etapa\b/i, motivo: 'en el plan se dice fase', usar: 'Sin fase asignada, Contraer fase' },
  // Reunión de estatus
  { patron: /\bcomit[eé]s?\b/i, motivo: 'no es el nombre que usa el equipo', usar: 'Reunión de estatus de proyectos' },
];

// Modo equipo (tanda 6): en las pantallas que lee el equipo, lenguaje llano.
// Se mide solo el cuerpo de la página (el menú es común a todos).
const RUTAS_EQUIPO = ['/equipo/tu-espacio', '/equipo/trabajo'];
const VETADAS_EQUIPO = [
  { patron: /\bmacros?\b/i, motivo: 'jerga del cronograma, hacia el equipo', usar: 'actividad' },
  { patron: /\bmicros?\b/i, motivo: 'jerga del cronograma, hacia el equipo', usar: 'actividad' },
  { patron: /\bentregables?\b/i, motivo: 'jerga, hacia el equipo', usar: 'producto' },
  { patron: /\bvenci[oó]\b|\bvencid[oa]s?\b|\bvence\b/i, motivo: 'alarma, hacia el equipo', usar: 'atraso, debía terminar' },
];

// Censo: patrón, por qué suena a jerga y qué usar.
const REVISAR = [
  { patron: /\bsuperficie/i, motivo: 'jerga de diseño', usar: 'el nombre de la vista' },
  { patron: /\bgobernad[oa]s?\b/i, motivo: 'adjetivo de relleno', usar: '(quitar)' },
  { patron: /\btransversal/i, motivo: 'adjetivo de relleno', usar: 'de toda la cartera, o quitar' },
  { patron: /\blectura\b/i, motivo: 'abstracto como rótulo («Lectura seleccionada», «Lectura transversal»)', usar: 'Detalle, Resumen, Día seleccionado' },
  { patron: /\bmedible\b/i, motivo: 'abstracto', usar: 'con capacidad registrada' },
  { patron: /\bauditor[ií]a\b/i, motivo: 'jerga de control', usar: 'Revisión, Historial' },
  { patron: /\bdominante\b/i, motivo: 'jerga de diseño', usar: '(quitar)' },
];

// Se ejecuta dentro de la página: textos que la persona ve o escucha.
function leerTextos() {
  const raiz = document.querySelector('.app-shell') ?? document.body;
  const visible = (n) => {
    for (let a = n; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    return true;
  };
  const textos = [];
  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (t.length > 1 && n.parentElement && visible(n.parentElement) && !n.parentElement.closest('script, style, .ProseMirror')) textos.push(t);
  }
  for (const n of raiz.querySelectorAll('[aria-label], [title], [placeholder]')) {
    for (const atributo of ['aria-label', 'title', 'placeholder']) {
      const t = n.getAttribute(atributo)?.trim();
      if (t) textos.push(t);
    }
  }
  return textos;
}

const etiquetasNavegacion = NAVIGATION_MODULES.flatMap((modulo) => [
  modulo.label,
  ...modulo.items.flatMap((item) => (item.kind === 'group' ? [item.label, ...item.items.map((s) => s.label)] : [item.label])),
]);

const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
const proyectoId = await prepararPagina(pagina, BASE);

const porRuta = [{ ruta: 'navigation.js', textos: etiquetasNavegacion }];
const porRutaEquipo = [];
let pocos = 0;
for await (const ruta of recorrer(pagina, proyectoId, FILTRO)) {
  const textos = [...new Set(await pagina.evaluate(leerTextos))];
  if (textos.length < MIN_TEXTOS) {
    pocos += 1;
    console.log(`✗ sin-medicion ${ruta}: ${textos.length} textos`);
  }
  porRuta.push({ ruta: ruta.replace(proyectoId, ':proyecto'), textos });
  if (RUTAS_EQUIPO.some((r) => ruta.startsWith(r))) {
    const cuerpo = await pagina.evaluate(() => [...document.querySelectorAll('.page-frame-body')].map((n) => n.innerText).join('\n').split('\n').map((t) => t.trim()).filter(Boolean));
    porRutaEquipo.push({ ruta, textos: cuerpo });
  }
}
await navegador.close();

const buscar = (lista, fuente = porRuta) => lista.map((termino) => {
  const hits = [];
  for (const { ruta, textos } of fuente) {
    for (const texto of textos) if (termino.patron.test(texto)) hits.push({ ruta, texto: texto.slice(0, 90) });
  }
  const unicos = [...new Map(hits.map((h) => [h.texto, h])).values()];
  return { ...termino, patron: String(termino.patron), hits: unicos };
});

const vetadas = [...buscar(VETADAS), ...buscar(VETADAS_EQUIPO, porRutaEquipo)].filter((t) => t.hits.length);
const censo = buscar(REVISAR).filter((t) => t.hits.length).sort((a, b) => b.hits.length - a.hits.length);
const medidos = porRuta.reduce((n, r) => n + r.textos.length, 0);

console.log(`Textos medidos: ${medidos} en ${porRuta.length - 1} rutas + navegación.\n`);
if (censo.length) {
  console.log('A revisar (censo, no falla):');
  for (const t of censo) {
    console.log(`  ${t.hits.length.toString().padStart(3)}  ${t.patron}  · ${t.motivo} → ${t.usar}`);
    for (const h of t.hits.slice(0, 3)) console.log(`         «${h.texto}»  (${h.ruta})`);
  }
}
for (const t of vetadas) {
  console.log(`\n✗ vetada ${t.patron} (${t.motivo} → ${t.usar}):`);
  for (const h of t.hits) console.log(`    «${h.texto}»  (${h.ruta})`);
}
if (errores.length) console.log('\nErrores de página:', [...new Set(errores)]);
if (SALIDA) fs.writeFileSync(SALIDA, JSON.stringify({ medidos, vetadas, censo, porRuta }, null, 2));
const falla = vetadas.length > 0 || pocos > 0 || errores.length > 0;
console.log(falla ? '\nJerga: hay términos vetados o rutas sin medir.' : '\nJerga: sin términos vetados.');
process.exit(falla ? 1 : 0);
