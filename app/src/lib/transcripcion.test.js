import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fechasDeTexto, leerMarcasDeResumen, lineasCandidatas, notaDeReunionParticular, notasPorProyecto,
  proyectosParaReunionParticular, tipoDeLinea,
} from './transcripcion.js';
import { lineasDeDecision, origenDeDecision, registroDeDecisiones } from './decisiones.js';
import { compromisosDeEntrada } from './compromisos.js';
import { actaComoTexto, nombreDeSesion, sesionesDeEstatus, sesionesDeReunion } from './reuniones.js';
import { addEntradasReunion, updEntrada } from './mutators.js';
import { DATOS_BANCO, FECHA_BANCO } from './ingreso-banco.js';
import { bloquesBitacora, referenciasDeTexto } from './bitacora-format.js';

// Viernes 25 de setiembre de 2026.
const FECHA = '2026-09-25';

const base = () => ({
  responsables: [
    { id: 'r-kam', nombre: 'Kamila Ruiz', estado: 'activo' },
    { id: 'r-ren', nombre: 'Renzo', estado: 'activo' },
    { id: 'r-ana1', nombre: 'Ana Pérez', estado: 'activo' },
    { id: 'r-ana2', nombre: 'Ana Soto', estado: 'activo' },
    { id: 'r-dia', nombre: 'Diana Rivas', estado: 'activo' },
    { id: 'r-rosa', nombre: 'Rosa', estado: 'activo' },
    { id: 'r-ret', nombre: 'Ulises', estado: 'retirado' },
  ],
  proyectos: [
    {
      id: 'p-sat', codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción ciudadana', estado: 'iniciado',
      fechaAprobacion: '2026-06-01', riesgos: [], controles: [], controlHistorial: [],
      entregables: [{ id: 'e-campo', nombre: 'Informe de trabajo de campo', estado: 'pendiente' }],
    },
    {
      id: 'p-cli', codigo: 'CLI-2026', nombre: 'Diagnóstico de clima laboral', estado: 'iniciado',
      riesgos: [], controles: [], controlHistorial: [],
      entregables: [{ id: 'e-base', nombre: 'Base de datos final', estado: 'pendiente' }],
    },
    { id: 'p-fin', codigo: 'FIN-2025', nombre: 'Estudio cerrado', estado: 'finalizado', entregables: [] },
  ],
  macros: [{ id: 'm-campo', proyectoId: 'p-sat', nombre: 'Trabajo de campo' }],
  micros: [],
  bitacora: [],
  eventos: [],
});

const candidatas = (texto, { proyectoIds = ['p-sat'], fechaReunion = FECHA, data = base() } = {}) =>
  lineasCandidatas(texto, data, { proyectoIds, fechaReunion });

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

test('lee fechas dichas en español contra el día de la reunión', () => {
  const valores = (texto) => fechasDeTexto(texto, FECHA).map((f) => f.valor);
  assert.deepEqual(valores('lo vemos el lunes'), ['2026-09-28']);
  // El día de la reunión no cuenta: el viernes dicho un viernes es el siguiente.
  assert.deepEqual(valores('para el viernes'), ['2026-10-02']);
  assert.deepEqual(valores('antes del 30/09'), ['2026-09-30']);
  assert.deepEqual(valores('el 25 de setiembre'), ['2026-09-25']);
  assert.deepEqual(valores('el 2 de octubre del 2026'), ['2026-10-02']);
  assert.deepEqual(valores('el 15 oct'), ['2026-10-15']);
  assert.deepEqual(valores('a fin de mes'), ['2026-09-30']);
  assert.deepEqual(valores('a fines de octubre'), ['2026-10-31']);
  assert.deepEqual(valores('en 3 días'), ['2026-09-28']);
  assert.deepEqual(valores('en dos semanas'), ['2026-10-09']);
  // Dichas un viernes, «pasado mañana» y «mañana» caen en fin de semana:
  // pasan al lunes (U23 del loop de ingreso).
  assert.deepEqual(valores('pasado mañana'), ['2026-09-28']);
  assert.deepEqual(valores('mañana temprano'), ['2026-09-28']);
  assert.deepEqual(fechasDeTexto('mañana', '2026-09-24').map((f) => f.valor), ['2026-09-25']);
  assert.deepEqual(valores('el martes de la próxima semana'), ['2026-09-29']);
  assert.deepEqual(valores('la próxima semana'), ['2026-09-28']);
  // Un día de enero dicho en setiembre es del año siguiente.
  assert.deepEqual(valores('el 10 de enero'), ['2027-01-10']);
});

test('una fecha relativa que cae sábado o domingo pasa al lunes y lo avisa', () => {
  // Viernes 2 oct 2026: «en dos días» es domingo 4.
  const [enDos] = fechasDeTexto('Envío el informe en dos días', '2026-10-02');
  assert.equal(enDos.valor, '2026-10-05');
  assert.equal(enDos.cae, 'domingo');
  assert.deepEqual(fechasDeTexto('Entrego en 8 días', '2026-10-02').map((f) => f.valor), ['2026-10-12']);
  assert.deepEqual(fechasDeTexto('Cierro en 3 días', '2026-10-01').map((f) => f.valor), ['2026-10-05']);
  // Un día de la semana dicho por su nombre no se mueve: se pidió ese día.
  assert.deepEqual(fechasDeTexto('lo vemos el sábado', '2026-10-01').map((f) => f.valor), ['2026-10-03']);
  // Una fecha escrita tampoco.
  assert.deepEqual(fechasDeTexto('el 4 de octubre', '2026-10-01').map((f) => f.valor), ['2026-10-04']);
  // En un día hábil no cambia nada.
  const [habil] = fechasDeTexto('en dos días', '2026-09-28');
  assert.equal(habil.valor, '2026-09-30');
  assert.equal(habil.cae, undefined);
  // La línea lo avisa.
  const [linea] = lineasCandidatas('Kamila envía el informe en dos días.', base(), { proyectoIds: ['p-sat'], fechaReunion: '2026-10-02' });
  assert.deepEqual(linea.fechas, ['2026-10-05']);
  assert.ok(linea.motivos.includes('"en dos días" cae domingo: pasa al lunes 5 oct 2026'), linea.motivos.join(' | '));
});

test('no confunde horas, costumbres ni mañanas con fechas', () => {
  assert.deepEqual(fechasDeTexto('nos vemos a las 10:30 en la mañana', FECHA), []);
  assert.deepEqual(fechasDeTexto('los lunes hacemos la reunión de estatus', FECHA), []);
  assert.deepEqual(fechasDeTexto('el 31/02 no existe', FECHA), []);
  const plazo = fechasDeTexto('lo cerramos esta semana', FECHA);
  assert.equal(plazo.length, 1);
  assert.equal(plazo[0].clase, 'plazo');
  assert.equal(plazo[0].valor, 'esta-semana');
});

test('«hoy» es el día del reporte y la hora límite viaja con la línea', () => {
  const [hoy] = fechasDeTexto('Kamila tiene hasta hoy al medio día', FECHA);
  assert.equal(hoy.valor, FECHA);
  assert.equal(hoy.dicho, 'hoy');
  // «hoy 25 de setiembre» no da dos fechas distintas.
  assert.deepEqual([...new Set(fechasDeTexto('hoy 25 de setiembre se envía', FECHA).map((f) => f.valor))], [FECHA]);
  const [linea] = lineasCandidatas('Kamila enviará la base corregida hoy al mediodía.', base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA });
  assert.deepEqual(linea.fechas, [FECHA]);
  assert.equal(linea.momento, 'mediodia');
});

test('un reporte dictado nombra el proyecto al inicio de la oración: «En X, …», «Para X, …», «X: …»', () => {
  // La dictación entrega un solo párrafo, sin títulos ni viñetas (U24 del loop de ingreso).
  const opciones = { proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO };
  const leer = (texto) => lineasCandidatas(texto, DATOS_BANCO, opciones).map((l) => [l.proyectoId, l.tipo, l.original]);
  assert.deepEqual(leer('En Ayuda Monetaria, terminar la codificación de Kamila. Kamila tiene hasta hoy al medio día para revisar el script.'), [
    ['p-ayuda', 'pendiente', 'Terminar la codificación de Kamila'],
    ['p-ayuda', 'pendiente', 'Kamila tiene hasta hoy al medio día para revisar el script'],
  ]);
  // El nombre puede venir aproximado, en minúsculas o tras «para» o «sobre».
  assert.equal(leer('Para perfil de egresados, redactar el correo a los estudiantes.')[0]?.[0], 'p-egre');
  assert.equal(leer('Sobre juventud hoy, preparar el material de campo para el lunes.')[0]?.[0], 'p-juv');
  // «Proyecto: …» en la misma línea es el proyecto, no alguien que habla.
  assert.deepEqual(leer('Ayuda Monetaria: terminar la codificación de Kamila.'), [['p-ayuda', 'pendiente', 'Terminar la codificación de Kamila']]);
  // Lo que no es un proyecto se lee como siempre.
  assert.equal(leer('En la reunión, Kamila envía la base el lunes.')[0]?.[2], 'En la reunión, Kamila envía la base el lunes');
  // El tema sigue hasta que se nombra otro.
  const dictado = leer('En Ayuda Monetaria, terminar la codificación de Kamila. Responder el correo de Tomás hoy. En Perfil de Egresados, preparar el html del correo para hoy.');
  assert.deepEqual(dictado.map(([proyecto]) => proyecto), ['p-ayuda', 'p-ayuda', 'p-egre']);
});

test('un dictado sin puntos se corta antes de lo que abre otra idea, no en medio de una', () => {
  const opciones = { proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO };
  const leer = (texto) => lineasCandidatas(texto, DATOS_BANCO, opciones).map((l) => [l.proyectoId, l.original]);
  const dictado = 'en ayuda monetaria terminar la codificación de Kamila Kamila tiene hasta hoy al medio día para revisar el script de limpieza con los ajustes solicitados responder el correo de Tomás en perfil de egresados esperar la respuesta de Lucía sobre el envío de correos pero en paralelo redactar el correo a los estudiantes';
  assert.deepEqual(leer(dictado), [
    ['p-ayuda', 'Terminar la codificación de Kamila'],
    ['p-ayuda', 'Kamila tiene hasta hoy al medio día para revisar el script de limpieza con los ajustes solicitados'],
    ['p-ayuda', 'Responder el correo de Tomás'],
    ['p-egre', 'Esperar la respuesta de Lucía sobre el envío de correos'],
    ['p-egre', 'Pero en paralelo redactar el correo a los estudiantes'],
  ]);
  // U27: tras una fecha sí se corta antes de alguien que hace algo; «hoy Renzo»
  // va junto; «Renzo hoy» al final queda en su línea; y un «para el lunes»
  // antes del tema no se traga al proyecto que viene.
  assert.deepEqual(leer('en juventud hoy la capacitación es el miércoles 7 de octubre Kamila va a realizar el PPT de capacitación para el lunes 5 de octubre en ayuda monetaria responder el correo de Tomás Renzo hoy en acreditación institucional hoy Renzo envía su informe sobre los costos'), [
    ['p-juv', 'La capacitación es el miércoles 7 de octubre'],
    ['p-juv', 'Kamila va a realizar el PPT de capacitación para el lunes 5 de octubre'],
    ['p-ayuda', 'Responder el correo de Tomás Renzo hoy'],
    ['p-acred', 'Hoy Renzo envía su informe sobre los costos'],
  ]);
  // Una línea corta o con puntos no se toca.
  assert.equal(leer('Kamila revisa la base y Renzo envía el informe hoy.').length, 1);
  assert.equal(leer('Revisamos los resultados en Juventud Hoy, que salieron bien y Kamila prepara el resumen para el lunes con las tablas.').length, 1);
});

test('bajo un título o un tema dicho, las líneas no avisan «Sigue el tema anterior» y una tarea completa no pide revisión', () => {
  // U29 del loop de ingreso: el aviso y «Revisar» eran ruido en 8 y 6 de 8 líneas.
  const opciones = { proyectoIds: DATOS_BANCO.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO };
  const pegado = 'Perfil de Egresados\n* Kamila envía la base corregida hoy al mediodía.\n* Responder el correo del cliente.\nJuventud Hoy\n* Preparar el material de campo para el lunes.';
  const dictado = 'en perfil de egresados Kamila envía la base corregida hoy al mediodía responder el correo del cliente en juventud hoy preparar el material de campo para el lunes';
  for (const texto of [pegado, dictado]) {
    const lineas = lineasCandidatas(texto, DATOS_BANCO, opciones);
    assert.equal(lineas.at(-1).proyectoId, 'p-juv');
    assert.ok(lineas.every((l) => !l.motivos.some((m) => m.startsWith('Sigue el tema anterior'))), lineas.map((l) => l.motivos.join(' / ')).join(' | '));
  }
  const pegadas = lineasCandidatas(pegado, DATOS_BANCO, opciones);
  assert.deepEqual(pegadas.map((l) => l.proyectoId), ['p-egre', 'p-egre', 'p-juv']);
  assert.equal(pegadas[0].confianza, 'alta');
  // Sin quién ni cuándo, sí se revisa.
  assert.equal(pegadas[1].confianza, 'media');
});

test('alguien del equipo que termina, cierra o inicia algo en un día tiene una tarea; sin nadie, es un hito', () => {
  // U30 del loop de ingreso: «Ulises termina la codificación el martes» salía como hito.
  const opciones = { proyectoIds: ['p-juv'], fechaReunion: FECHA_BANCO };
  const leer = (texto) => lineasCandidatas(texto, DATOS_BANCO, opciones)[0];
  for (const [texto, persona, fecha] of [
    ['Ulises termina la codificación el martes.', 'r-u', '2026-10-06'],
    ['Kamila cierra la base el viernes.', 'r-k', '2026-10-09'],
    ['Renzo inicia el piloto el lunes.', 'r-r', '2026-10-05'],
  ]) {
    const linea = leer(texto);
    assert.equal(linea.tipo, 'pendiente', texto);
    assert.deepEqual(linea.personas, [persona], texto);
    assert.deepEqual(linea.fechas, [fecha], texto);
    assert.equal(linea.confianza, 'alta', texto);
  }
  assert.equal(leer('El campo termina el martes.').tipo, 'hito');
  assert.equal(leer('La capacitación inicia el miércoles 7.').tipo, 'hito');
});

test('un reporte del día escribe tareas en infinitivo, en presente con su día o con «tiene hasta»', () => {
  const tipos = (texto) => lineasCandidatas(texto, base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA }).map((c) => c.tipo);
  assert.deepEqual(tipos('Terminar la codificación de la base.'), ['pendiente']);
  assert.deepEqual(tipos('Pero en paralelo redactar y diseñar el correo a los estudiantes.'), ['pendiente']);
  assert.deepEqual(tipos('Hoy Renzo envía su informe sobre los costos.'), ['pendiente']);
  assert.deepEqual(tipos('Kamila tiene hasta el viernes para revisar el script.'), ['pendiente']);
  // Un sustantivo en -ar no es una tarea, y lo que se envió ayer tampoco.
  assert.deepEqual(tipos('Lugar de la capacitación sin confirmar todavía.'), []);
  assert.ok(!tipos('Ayer Renzo envió su informe sobre los costos.').includes('pendiente'));
  // Una cola con solo quién y cuándo completa la oración anterior.
  const [correo] = lineasCandidatas('Responder el correo del cliente. Renzo hoy', base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA });
  assert.equal(correo.tipo, 'pendiente');
  assert.deepEqual(correo.personas, ['r-ren']);
  assert.deepEqual(correo.fechas, [FECHA]);
});

test('un reporte de varios proyectos se reparte por títulos aproximados, aunque haya subtítulos', () => {
  const proyectos = [
    { id: 'p-a', codigo: '', nombre: 'UNIVA CLIMA', estado: 'ejecucion', entregables: [] },
    { id: 'p-b', codigo: '', nombre: 'Vida Adolescente', estado: 'ejecucion', entregables: [] },
    { id: 'p-c', codigo: '', nombre: 'AYUDA PDM CBX', estado: 'ejecucion', entregables: [] },
    { id: 'p-d', codigo: '', nombre: 'Perfil de EEGG', estado: 'ejecucion', entregables: [] },
    { id: 'p-e', codigo: '', nombre: 'Acreditación institucional', estado: 'ejecucion', entregables: [] },
  ];
  const data = { ...base(), proyectos };
  // Otro orden, errata, sigla incompleta, sigla con una letra cambiada y
  // palabra recortada; con «Próximos pasos:» debajo del título.
  const texto = [
    'Clima UNIVA', '* Kamila enviará la base corregida el lunes.', '',
    'Vida Adolecente', 'Próximos pasos:', '* Kamila enviará el PPT de capacitación el lunes.', '',
    'AYUDA CBX', '* Kamila enviará el script revisado el lunes.', '',
    'Perfil EGG', '* Kamila enviará el avance del informe el lunes.', '',
    '## Acredita Institucional', '**Próximos pasos:**', '* Kamila enviará los correos por perfil el lunes.',
  ].join('\n');
  const lineas = lineasCandidatas(texto, data, { proyectoIds: proyectos.map((p) => p.id), fechaReunion: FECHA });
  assert.deepEqual(lineas.map((l) => [l.proyectoId, l.revisarProyecto]), proyectos.map((p) => [p.id, false]));
  // Un título que calza con dos proyectos no elige ninguno.
  const dos = [...proyectos, { id: 'p-f', codigo: '', nombre: 'UNIVA CLIMAS', estado: 'ejecucion', entregables: [] }];
  const [ambigua] = lineasCandidatas('Clima UNIVA\n* Kamila enviará la base corregida el lunes.', { ...base(), proyectos: dos }, { proyectoIds: dos.map((p) => p.id), fechaReunion: FECHA });
  assert.equal(ambigua.revisarProyecto, true);
});

test('recomendaciones, lo que se mantiene y dos ideas en una oración', () => {
  const leer = (texto) => lineasCandidatas(texto, base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA }).map((c) => c.tipo);
  assert.deepEqual(leer('Se le va a recomendar al cliente mantener esos casos para no perder margen.'), ['acuerdo']);
  assert.deepEqual(leer('Las fechas definidas por el cronograma se mantienen al no haber retrasos.'), ['estado']);
  assert.deepEqual(leer('Dentro de los entregables mantener la entrega de la base completa de casos.'), ['decision']);
  assert.deepEqual(leer('Se tomó la decisión de retirar los casos críticos y queda pendiente dimensionar los casos que se pierden.'), ['decision', 'pendiente']);
  assert.deepEqual(leer('Los casos leves están sujetos a evaluación y hoy se envían los casos con su contexto.'), ['pendiente']);
  // «entre hoy y el lunes» es un rango, no dos ideas.
  assert.equal(lineasCandidatas('Preparar el material de campo entre hoy y el lunes.', base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA }).length, 1);
});

test('lo escrito a la carrera: erratas, viñetas dobles y un día que no calza con la fecha', () => {
  const leer = (texto) => lineasCandidatas(texto, base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA });
  // FECHA es viernes 25 de setiembre: el lunes es 28; el 29 es martes.
  assert.deepEqual(leer('Con respecto a los casos de burla de tomo la decisión de retirar los casos críticos.').map((l) => l.tipo), ['decision']);
  assert.deepEqual(leer('Pero en paralelo para redactar y diseñar el correo a los estudiantes.').map((l) => l.tipo), ['pendiente']);
  const [vineta] = leer('• ⁃ Hoy Renzo entrega los documentos con el cuerpo de los correos.');
  assert.match(vineta.original, /^Hoy Renzo entrega/);
  const [dia] = leer('Kamila va a realizar el PPT de capacitación para el lunes 29 de setiembre.');
  assert.ok(dia.motivos.includes('El 29 de setiembre es martes, no lunes: revisa la fecha'));
  assert.equal(dia.confianza, 'media');
  const [bien] = leer('Kamila va a realizar el PPT de capacitación para el lunes 28 de setiembre.');
  assert.ok(!bien.motivos.some((m) => m.includes('revisa la fecha')));
});

test('«Cuando X, Y»: primero la espera y después lo que destraba, que depende de ella', () => {
  const [espera, tarea] = lineasCandidatas('Una vez que Lucía confirme, enviar el correo a los estudiantes.', base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA });
  assert.equal(espera.linea.startsWith('- [ ] Esperar que Lucía confirme'), true);
  assert.deepEqual(espera.espera, { de: 'Lucía' });
  assert.equal(tarea.tipo, 'pendiente');
  assert.equal(tarea.dependeDe, espera.id);
  // Una coma que no es condición no se parte.
  assert.equal(lineasCandidatas('Kamila enviará la base, la tabla y el informe el lunes.', base(), { proyectoIds: ['p-sat'], fechaReunion: FECHA }).length, 1);
});

// ---------------------------------------------------------------------------
// Transcripción realista
// ---------------------------------------------------------------------------

const TRANSCRIPCION = `Transcripción — Reunión con el cliente (MINSA)
[00:00:05] Hablante 1: Buenos días, ¿me escuchan bien?
[00:00:09] Kamila Ruiz: Sí, perfecto.
[00:01:12] Hablante 1: Bueno, empecemos con la encuesta de satisfacción. Llevamos 60% de la muestra en campo.
[00:03:40] Renzo: Se decidió que la muestra se amplía a 1200 casos en Lima Norte.
[00:04:02] Kamila Ruiz: Yo me encargo de actualizar el cuestionario para el viernes.
[00:05:15] Hablante 1: Renzo enviará la base de datos final de clima laboral antes del 30/09.
[00:06:00] Diana Rivas: Ya se envió el informe de trabajo de campo al cliente el 22 de setiembre.
[00:07:30] Hablante 1: Ana debe revisar las tablas en 3 días.
[00:08:10] Hablante 2: Queda aprobado que el trabajo de campo cierra el 15 de octubre.
[00:09:00] Hablante 1: Nos reunimos de nuevo el lunes con el cliente para ver avances.
[00:09:45] Hablante 2: Eh, ¿alguien tiene la clave del drive?
[00:10:00] Hablante 1: Ok, gracias a todos.`;

test('una transcripción con ruido deja solo las líneas con datos clave', () => {
  const lista = candidatas(TRANSCRIPCION, { proyectoIds: ['p-sat', 'p-cli'] });
  const tipos = lista.map((c) => c.tipo);
  assert.deepEqual(tipos, ['estado', 'decision', 'pendiente', 'pendiente', 'enviado', 'pendiente', 'decision', 'reunion']);
  // Nada del ruido: saludos, preguntas, marcas de tiempo ni hablantes.
  for (const c of lista) {
    assert.doesNotMatch(c.linea, /\d{2}:\d{2}:\d{2}|Hablante|\?|gracias/i);
  }
});

test('la decisión se escribe como la escribe el «/» del editor y sin el disparador', () => {
  const [decision] = candidatas('Renzo: Se decidió que la muestra se amplía a 1200 casos en Lima Norte.')
    .filter((c) => c.tipo === 'decision');
  assert.equal(decision.linea, '**Decisión:** la muestra se amplía a 1200 casos en Lima Norte');
  assert.equal(decision.confianza, 'alta');
  // Y la lee el Registro de decisiones.
  assert.equal(lineasDeDecision(decision.linea)[0].texto, 'la muestra se amplía a 1200 casos en Lima Norte');
});

test('un compromiso con responsable y fecha sale como casilla con sus piezas', () => {
  const [c] = candidatas('Renzo enviará la base de datos final antes del 30/09.', { proyectoIds: ['p-cli'] });
  assert.equal(c.tipo, 'pendiente');
  assert.equal(c.confianza, 'alta');
  assert.equal(
    c.linea,
    '- [ ] @[Renzo](persona:r-ren) enviará la @[Base de datos final](entregable:e-base) antes del @[30 set 2026](fecha:2026-09-30)',
  );
  assert.deepEqual(c.personas, ['r-ren']);
  assert.deepEqual(c.fechas, ['2026-09-30']);
  assert.deepEqual(c.entregables, ['e-base']);
  // El calendario y la carga lo leen igual que un compromiso escrito a mano.
  const [compromiso] = compromisosDeEntrada({ id: 'b', proyectoId: 'p-cli', fecha: FECHA, texto: c.linea });
  assert.equal(compromiso.fecha, '2026-09-30');
  assert.deepEqual(compromiso.responsableIds, ['r-ren']);
});

test('«yo me encargo» se asigna a quien habla, en tercera persona, y la fecha relativa queda anotada', () => {
  const [c] = candidatas('Kamila Ruiz: Yo me encargo de actualizar el cuestionario para el viernes.');
  assert.equal(c.tipo, 'pendiente');
  assert.equal(
    c.linea,
    '- [ ] @[Kamila Ruiz](persona:r-kam) se encarga de actualizar el cuestionario para el viernes @[2 oct 2026](fecha:2026-10-02)',
  );
  assert.ok(c.motivos.some((m) => /Kamila Ruiz en primera persona/.test(m)));
  assert.ok(c.motivos.some((m) => /"viernes" se leyó como 2 oct 2026/.test(m)));
  // Otra forma en primera persona: la pieza va al final.
  const [otra] = candidatas('Renzo: Yo lo mando el lunes sin falta.');
  assert.equal(otra.linea, '- [ ] Yo lo mando el lunes @[28 set 2026](fecha:2026-09-28) sin falta @[Renzo](persona:r-ren)');
});

test('dos personas con el mismo nombre no se asignan y la línea queda en media', () => {
  const [c] = candidatas('Ana debe revisar las tablas en 3 días.');
  assert.equal(c.tipo, 'pendiente');
  assert.deepEqual(c.personas, []);
  assert.doesNotMatch(c.linea, /persona:/);
  assert.equal(c.confianza, 'media');
  assert.ok(c.motivos.some((m) => m.includes('Ana Pérez o Ana Soto')));
  // Con el apellido ya no hay duda.
  const [conApellido] = candidatas('Ana Soto debe revisar las tablas en 3 días.');
  assert.deepEqual(conApellido.personas, ['r-ana2']);
});

test('un nombre en minúscula es una palabra, y una persona retirada no se asigna', () => {
  const [color] = candidatas('Hay que pintar la portada de color rosa para el lunes.');
  assert.deepEqual(color.personas, []);
  const [retirado] = candidatas('Ulises va a revisar el informe para el lunes.');
  assert.deepEqual(retirado.personas, []);
});

test('un envío pasado nombra el entregable del proyecto', () => {
  const [c] = candidatas('Ya se envió el informe de trabajo de campo al cliente el 22 de setiembre.');
  assert.equal(c.tipo, 'enviado');
  assert.equal(c.confianza, 'alta');
  assert.equal(c.linea, '**Enviado:** ya se envió el @[Informe de trabajo de campo](entregable:e-campo) al cliente el @[22 set 2026](fecha:2026-09-22)');
});

test('un envío futuro es un compromiso, no un envío', () => {
  const [c] = candidatas('Diana va a enviar el informe de trabajo de campo el lunes.');
  assert.equal(c.tipo, 'pendiente');
});

test('la reunión acordada lleva su fecha y la lee «Reuniones por agendar»', () => {
  const [c] = candidatas('Nos reunimos de nuevo el lunes con el cliente para ver avances.');
  assert.equal(c.tipo, 'reunion');
  assert.equal(c.confianza, 'alta');
  assert.equal(c.linea, '**Reunión acordada:** nos reunimos de nuevo el lunes @[28 set 2026](fecha:2026-09-28) con el cliente para ver avances');
});

test('un hito nombra la macro del cronograma cuando se dice con su nombre', () => {
  const [c] = candidatas('El trabajo de campo termina el 15 de octubre.');
  assert.equal(c.tipo, 'hito');
  assert.equal(c.linea, '**Hito:** el @[Trabajo de campo](macro:m-campo) termina el @[15 oct 2026](fecha:2026-10-15)');
});

test('«acordamos que» con quién, qué y cuándo es un compromiso; sin eso, una decisión', () => {
  const [compromiso] = candidatas('Acordamos que Renzo enviará la propuesta el 2 de octubre.');
  assert.equal(compromiso.tipo, 'pendiente');
  const [decision] = candidatas('Acordamos que la muestra final será de 1200 casos.');
  assert.equal(decision.tipo, 'decision');
  assert.equal(decision.linea, '**Decisión:** la muestra final será de 1200 casos');
});

test('el estado de avance se propone con confianza media', () => {
  const [c] = candidatas('Llevamos 60% de la muestra en campo y vamos bien.');
  assert.equal(c.tipo, 'estado');
  assert.equal(c.confianza, 'media');
  assert.equal(c.linea, '**Estado:** llevamos 60% de la muestra en campo y vamos bien');
});

test('un compromiso sin dueño o sin fecha se ofrece, pero en media y diciendo qué falta', () => {
  const [c] = candidatas('Hay que actualizar el cuestionario con los cambios del cliente.');
  assert.equal(c.tipo, 'pendiente');
  assert.equal(c.confianza, 'media');
  assert.ok(c.motivos.includes('Falta quién'));
  assert.ok(c.motivos.includes('Falta cuándo'));
  const [equipo] = candidatas('El equipo va a preparar la presentación para mañana.');
  assert.match(equipo.linea, /@\[Equipo\]\(responsable:equipo\)/);
});

test('un resumen con secciones usa la sección como tipo', () => {
  const resumen = `## Resumen de la reunión con MINSA
**Acuerdos:**
- Se aprueba el cuestionario v3.
- Ampliar la muestra a 1200 casos.
**Próximos pasos:**
- Kamila: enviar la base limpia (30/09)
- Ana Pérez revisará las tablas esta semana.
- Próxima reunión: jueves 8 de octubre.`;
  const lista = candidatas(resumen);
  assert.deepEqual(lista.map((c) => c.tipo), ['decision', 'decision', 'pendiente', 'pendiente', 'reunion']);
  assert.equal(lista[1].linea, '**Decisión:** ampliar la muestra a 1200 casos');
  assert.equal(lista[2].linea, '- [ ] Enviar la base limpia (@[30 set 2026](fecha:2026-09-30)) @[Kamila Ruiz](persona:r-kam)');
  // Lo relativo que no es un día se aclara con «al».
  const [relativa] = candidatas('Ana Soto debe revisar las tablas en 3 días.');
  assert.equal(relativa.linea, '- [ ] @[Ana Soto](persona:r-ana2) debe revisar las tablas en 3 días, al @[28 set 2026](fecha:2026-09-28)');
  assert.equal(lista[3].linea, '- [ ] @[Ana Pérez](persona:r-ana1) revisará las tablas @[Esta semana](plazo:esta-semana)');
  assert.equal(lista[4].linea, '**Reunión acordada:** jueves @[8 oct 2026](fecha:2026-10-08)');
});

// ---------------------------------------------------------------------------
// Proyecto destino
// ---------------------------------------------------------------------------

test('con un solo proyecto no se pide revisar el destino', () => {
  const lista = candidatas(TRANSCRIPCION, { proyectoIds: ['p-sat'] });
  assert.ok(lista.every((c) => c.proyectoId === 'p-sat' && !c.revisarProyecto));
});

test('con varios proyectos, el que se nombra; si no, el del contexto o el primero, por revisar', () => {
  const lista = candidatas([
    'Renzo enviará la base de datos final de clima laboral antes del 30/09.',
    'Sobre la encuesta de satisfacción: Diana va a coordinar con el cliente a fin de mes.',
    'Kamila va a revisar la bitácora el lunes.',
  ].join('\n'), { proyectoIds: ['p-sat', 'p-cli'] });
  assert.equal(lista[0].proyectoId, 'p-cli');
  assert.equal(lista[0].revisarProyecto, false);
  assert.equal(lista[1].proyectoId, 'p-sat');
  assert.equal(lista[1].revisarProyecto, false);
  // Sin nombrarlo, sigue el tema anterior y el motivo lo dice.
  assert.equal(lista[2].proyectoId, 'p-sat');
  assert.equal(lista[2].revisarProyecto, false);
  assert.ok(lista[2].motivos.includes('Sigue el tema anterior (SAT-2026)'));
});

test('sin pista, el primero de los seleccionados y marcado para revisar', () => {
  const [c] = candidatas('Kamila va a revisar la bitácora el lunes.', { proyectoIds: ['p-cli', 'p-sat'] });
  assert.equal(c.proyectoId, 'p-cli');
  assert.equal(c.revisarProyecto, true);
});

test('el código del proyecto también lo nombra', () => {
  const [c] = candidatas('Para CLI, Renzo va a cerrar la base el lunes.', { proyectoIds: ['p-sat', 'p-cli'] });
  assert.equal(c.proyectoId, 'p-cli');
  assert.equal(c.revisarProyecto, false);
});

test('texto vacío, solo ruido o sin fecha de reunión', () => {
  assert.deepEqual(candidatas(''), []);
  assert.deepEqual(candidatas('[00:00:01] Hablante 1: Hola.\n[00:00:03] Hablante 2: ¿Me escuchan?\nOk.'), []);
  assert.throws(() => lineasCandidatas('algo', base(), { proyectoIds: ['p-sat'] }), /fechaReunion/);
});

test('el texto pegado no puede inyectar marcas del formato', () => {
  const [c] = candidatas('Renzo va a enviar **todo** el @[informe](persona:r-kam) el lunes.');
  assert.doesNotMatch(c.linea, /\*\*todo\*\*/);
  assert.deepEqual(referenciasDeTexto(c.linea).map((r) => r.valor), ['r-ren', '2026-09-28']);
});

// ---------------------------------------------------------------------------
// Tipo de una línea editada y nota final
// ---------------------------------------------------------------------------

test('el tipo de una línea ya escrita sigue a su etiqueta', () => {
  assert.equal(tipoDeLinea('**Decisión:** algo'), 'decision');
  assert.equal(tipoDeLinea('- [ ] algo'), 'pendiente');
  assert.equal(tipoDeLinea('**Reunión acordada:** algo'), 'reunion');
  assert.equal(tipoDeLinea('**Enviado (viernes 14):** algo'), 'enviado');
  assert.equal(tipoDeLinea('**Estado:** algo'), 'estado');
  assert.equal(tipoDeLinea('texto suelto'), null);
});

test('la nota lleva el título, las líneas tipadas y los compromisos juntos al final', () => {
  const texto = notaDeReunionParticular('Muestra con el cliente', [
    '- [ ] Kamila revisa el cuestionario',
    '**Decisión:** ampliar la muestra',
    '**Estado:** en campo',
    '- [ ] Renzo envía la base',
  ]);
  assert.equal(texto, [
    '### Muestra con el cliente',
    '**Estado:** en campo',
    '**Decisión:** ampliar la muestra',
    '- [ ] Kamila revisa el cuestionario\n- [ ] Renzo envía la base',
  ].join('\n\n'));
  const bloques = bloquesBitacora(texto);
  assert.equal(bloques[0].tipo, 'titulo');
  assert.equal(bloques.at(-1).tipo, 'tareas');
  assert.equal(bloques.at(-1).items.length, 2);
  assert.equal(notaDeReunionParticular('Algo', []), '');
});

test('las notas se agrupan por proyecto destino', () => {
  const notas = notasPorProyecto('Reunión', [
    { proyectoId: 'p-sat', linea: '**Decisión:** uno' },
    { proyectoId: 'p-cli', linea: '- [ ] dos' },
    { proyectoId: 'p-sat', linea: '- [ ] tres' },
    { proyectoId: null, linea: '**Estado:** sin destino' },
  ]);
  assert.deepEqual(notas.map((n) => n.proyectoId), ['p-sat', 'p-cli']);
  assert.match(notas[0].texto, /uno[\s\S]*tres/);
});

test('los proyectos para relacionar son los operativos, aprobados primero', () => {
  const lista = proyectosParaReunionParticular(base());
  assert.deepEqual(lista.map((p) => p.id), ['p-sat', 'p-cli']);
  assert.equal(lista[0].aprobado, true);
  assert.equal(lista[1].aprobado, false);
});

// ---------------------------------------------------------------------------
// Guardado y lectura: bitácora, Reuniones y Registro de decisiones
// ---------------------------------------------------------------------------

const registrarParticular = (data) => addEntradasReunion({
  fecha: FECHA,
  autorId: 'r-kam',
  titulo: '  Muestra   con el cliente ',
  fuente: TRANSCRIPCION,
  notas: notasPorProyecto('Muestra con el cliente', [
    { proyectoId: 'p-sat', linea: '**Decisión:** ampliar la muestra a 1200 casos' },
    { proyectoId: 'p-sat', linea: '- [ ] @[Renzo](persona:r-ren) envía la base @[30 set 2026](fecha:2026-09-30)' },
    { proyectoId: 'p-cli', linea: '**Estado:** en análisis' },
  ]),
})(data);

test('registrar crea una entrada tipo reunión por proyecto con título y fuente compartidos', () => {
  const estado = registrarParticular(base());
  assert.equal(estado.bitacora.length, 2);
  const [a, b] = estado.bitacora;
  assert.equal(a.tipo, 'reunion');
  assert.equal(a.reunionId, b.reunionId);
  assert.equal(a.titulo, 'Muestra con el cliente');
  assert.equal(a.fuente, TRANSCRIPCION.trim());
  assert.match(a.texto, /^### Muestra con el cliente/);
  // Sin título es una reunión de estatus como siempre: nada nuevo se guarda.
  const estatus = addEntradasReunion({ fecha: FECHA, autorId: 'r-kam', notas: [{ proyectoId: 'p-sat', texto: 'Nota' }] })(base());
  assert.equal(Object.hasOwn(estatus.bitacora[0], 'titulo'), false);
  assert.equal(Object.hasOwn(estatus.bitacora[0], 'fuente'), false);
});

test('editar la nota desde la bitácora conserva el título y la fuente', () => {
  const estado = registrarParticular(base());
  const nota = estado.bitacora[0];
  const editado = updEntrada(nota.id, { texto: `${nota.texto}\n\n**Estado:** corregido` })(estado);
  const despues = editado.bitacora.find((e) => e.id === nota.id);
  assert.equal(despues.titulo, 'Muestra con el cliente');
  assert.equal(despues.fuente, nota.fuente);
  // El título no se cambia editando la nota.
  assert.equal(updEntrada(nota.id, { titulo: 'Otro' })(estado), estado);
});

test('Reuniones distingue la reunión particular y no la cuenta como de estatus', () => {
  let estado = addEntradasReunion({
    fecha: '2026-09-21', autorId: 'r-kam', notas: [{ proyectoId: 'p-sat', texto: 'Nota de estatus' }],
  })(base());
  estado = registrarParticular(estado);
  const sesiones = sesionesDeReunion(estado);
  assert.deepEqual(sesiones.map((s) => s.tipo), ['particular', 'estatus']);
  assert.equal(sesiones[0].titulo, 'Muestra con el cliente');
  assert.equal(sesiones[0].fuente, TRANSCRIPCION.trim());
  assert.equal(nombreDeSesion(sesiones[0]), 'Reunión particular: Muestra con el cliente');
  assert.equal(nombreDeSesion(sesiones[1]), 'Reunión de estatus');

  // La reunión siguiente retoma lo último de estatus, no la particular.
  assert.deepEqual(sesionesDeEstatus(estado).map((s) => s.id), [sesiones[1].id]);
  assert.match(actaComoTexto(sesiones[0], estado), /^Reunión particular: Muestra con el cliente, 25 set 2026/);
});

test('la decisión de una reunión particular llega al Registro con su origen', () => {
  const estado = registrarParticular(base());
  const [decision] = registroDeDecisiones(estado);
  assert.equal(decision.texto, 'ampliar la muestra a 1200 casos');
  assert.equal(decision.reunion.tipo, 'sesion');
  assert.equal(decision.reunion.titulo, 'Muestra con el cliente');
  assert.equal(origenDeDecision(decision), 'Reunión particular "Muestra con el cliente" del 2026-09-25');
  const fmt = (iso) => iso.split('-').reverse().slice(0, 2).join('/');
  assert.equal(origenDeDecision(decision, fmt), 'Reunión particular "Muestra con el cliente" del 25/09');
});

test('leerMarcasDeResumen: las teclas del editor escritas a mano se leen como pistas', async () => {
  const { leerMarcasDeResumen } = await import('./transcripcion.js');
  assert.equal(leerMarcasDeResumen('/revisar instrumento @Kamila $viernes #Trabajo de campo'), 'Pendiente: revisar instrumento Kamila viernes Trabajo de campo');
  assert.equal(leerMarcasDeResumen('/decision se amplía la muestra'), 'Decisión: se amplía la muestra');
  // Sin marcas, la línea no cambia: una transcripción se lee como siempre.
  assert.equal(leerMarcasDeResumen('Kamila: el 30/09 vemos https://x.org/a'), 'Kamila: el 30/09 vemos https://x.org/a');
  // Una barra que no es acción ni tipo se queda.
  assert.equal(leerMarcasDeResumen('ver /otracosa @Ana'), 'ver /otracosa Ana');
});

test('«el lunes 22» es el 22 de este mes o del siguiente, no el próximo lunes 22 del año', () => {
  const valor = (t, hoy = '2026-12-18') => fechasDeTexto(t, hoy).filter((f) => f.clase === 'fecha').map((f) => f.valor);
  // El 22 dic 2026 es martes: manda el número y se avisa al revisar.
  assert.deepEqual(valor('el lunes 22'), ['2026-12-22']);
  assert.deepEqual(valor('el lunes 21'), ['2026-12-21']);
  // El lunes 4 que sí calza en el mes siguiente.
  assert.deepEqual(valor('el lunes 4'), ['2027-01-04']);
  // El mismo día cuenta.
  assert.deepEqual(valor('el viernes 18'), ['2026-12-18']);
  // «martes» dicho un martes es el de la semana próxima.
  assert.deepEqual(valor('el martes', '2026-12-15'), ['2026-12-22']);
  const [linea] = lineasCandidatas('Ana envía el informe el lunes 22.', {}, { fechaReunion: '2026-12-18' });
  assert.ok(linea.motivos.includes('El 22 de diciembre es martes, no lunes: revisa la fecha'));
  assert.equal(linea.confianza, 'media');
});

test('un día del mes con preposición y «fin de año»', () => {
  const valor = (t) => fechasDeTexto(t, '2026-12-18').filter((f) => f.clase === 'fecha').map((f) => f.valor);
  assert.deepEqual(valor('la base limpia para el 5'), ['2027-01-05']);
  assert.deepEqual(valor('hasta el 31'), ['2026-12-31']);
  assert.deepEqual(valor('antes del 22'), ['2026-12-22']);
  assert.deepEqual(valor('el día 3'), ['2027-01-03']);
  assert.deepEqual(valor('a fin de año'), ['2026-12-31']);
  // Conteos, porcentajes y horas no son fechas.
  assert.deepEqual(valor('para el 22 de los casos'), []);
  assert.deepEqual(valor('hasta el 30%'), []);
  assert.deepEqual(valor('hasta el 12 horas'), []);
  assert.deepEqual(valor('el 22'), []);
  // Con mes dicho, manda la fecha completa.
  assert.deepEqual(valor('para el 8 de enero'), ['2027-01-08']);
});

test('más formas de decir una fecha: pasado, mediados, principios, fin de la próxima semana, dentro de', () => {
  const valor = (t, hoy = '2026-12-18') => fechasDeTexto(t, hoy).filter((f) => f.clase === 'fecha').map((f) => f.valor);
  assert.deepEqual(valor('el martes pasado'), ['2026-12-15']);
  assert.deepEqual(valor('ayer'), ['2026-12-17']);
  assert.deepEqual(valor('a mediados de enero'), ['2027-01-15']);
  // El 1 de enero no es hábil y el 2 cae sábado: lunes 4.
  assert.deepEqual(valor('a principios de enero'), ['2027-01-04']);
  assert.deepEqual(valor('a inicios de febrero'), ['2027-02-01']);
  assert.deepEqual(valor('a fines de la próxima semana'), ['2026-12-25']);
  assert.deepEqual(valor('a fin de esta semana', '2026-12-15'), ['2026-12-18']);
  assert.deepEqual(valor('dentro de 2 semanas'), ['2027-01-01']);
  assert.deepEqual(valor('en un mes'), ['2027-01-18']);
  assert.deepEqual(valor('el miércoles de la otra semana', '2026-12-14'), ['2026-12-23']);
});

test('"esta mañana" no es mañana, "anteayer" es dos días antes y una fecha en cifras se lee', () => {
  const dia = (t) => fechasDeTexto(t, '2026-12-24').map((f) => f.valor);
  assert.deepEqual(dia('Esta mañana se envió el informe'), []);
  assert.deepEqual(dia('Lo vemos mañana en la mañana'), ['2026-12-25']);
  assert.deepEqual(dia('Anteayer llamó el cliente'), ['2026-12-22']);
  assert.deepEqual(dia('El informe sale el 2027-01-15, no el 20-01-2027'), ['2027-01-15', '2027-01-20']);
  assert.deepEqual(dia('El campo empieza el 1.º de marzo'), ['2027-03-01']);
  assert.deepEqual(dia('Lo ve @[Ana](persona:r-1) el @[14 ago](fecha:2026-08-14)'.replace('14 ago', 'catorce')), []);
});

test('un monto conserva su signo y un decimal al inicio no se lee como viñeta', () => {
  assert.equal(leerMarcasDeResumen('Pagar $1,200 de viáticos el $22 dic'), 'Pagar $1,200 de viáticos el 22 dic');
  assert.equal(leerMarcasDeResumen('Pagar $500 a Ana'), 'Pagar $500 a Ana');
  const [linea] = lineasCandidatas('Acuerdos:\n2.5 puntos más de muestra para la zona sur', { responsables: [], proyectos: [{ id: 'p', nombre: 'Estudio' }] }, { proyectoIds: ['p'], fechaReunion: '2026-12-24' });
  assert.match(linea.linea, /2\.5 puntos/);
});

test('una tabla se lee por filas y una casilla marcada no vuelve como pendiente', () => {
  const data = { responsables: [{ id: 'a', nombre: 'Ana Pérez' }], proyectos: [{ id: 'p', nombre: 'Estudio' }] };
  const texto = '| N | Responsable | Tarea | Fecha |\n|---|:---|---|---|\n| 1 | Ana | Enviar la base limpia. | 2027-01-15 |\n\n- [x] Contrato firmado y enviado al cliente';
  const lineas = lineasCandidatas(texto, data, { proyectoIds: ['p'], fechaReunion: '2026-12-24' });
  assert.deepEqual(lineas.map((l) => l.linea), [
    '- [ ] Enviar la base limpia, @[Ana Pérez](persona:a), @[15 ene 2027](fecha:2027-01-15)',
    '- [x] Contrato firmado y enviado al cliente',
  ]);
  assert.deepEqual(lineas.map((l) => l.motivos), [[], []]);
});

test('"Muestra: ..." dice de qué se trata, no quién habla', () => {
  const de = (texto) => lineasCandidatas(texto, { ...base(), micros: [] }, { proyectoIds: ['p-sat'], fechaReunion: FECHA }).map((c) => c.original);
  assert.deepEqual(de('Muestra: hay que ampliarla a 450 encuestas para el 2 de octubre'), ['Muestra: hay que ampliarla a 450 encuestas para el 2 de octubre']);
  assert.deepEqual(de('Cliente: enviar la lista de contactos el 2 de octubre'), ['enviar la lista de contactos el 2 de octubre']);
});
