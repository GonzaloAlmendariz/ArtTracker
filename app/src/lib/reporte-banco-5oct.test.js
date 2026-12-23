import test from 'node:test';
import assert from 'node:assert/strict';
import { lineasCandidatas } from './transcripcion.js';
import { DATOS_BANCO_5OCT, FECHA_BANCO_5OCT, REPORTE_BANCO_5OCT, medirReporte } from './reporte-banco-5oct.js';

// Piso del loop del reporte del día: cada unidad lo sube, ninguna lo baja.
// Historia: U0 (5 oct) 10 de 24 en su proyecto, 2 perdidas; U1 20 (el
// título con «:» abre su sección; «PerfilCCEE» ya calza por prefijo); U4 22
// («Adicionales:» abre una sección sin proyecto); U5 24 de 24, 0 perdidas
// (lo que no tiene tipo entra como algo por hacer).
const PISO = 24;
const PERDIDAS_MAX = 0;

const leer = (texto = REPORTE_BANCO_5OCT) => lineasCandidatas(texto, DATOS_BANCO_5OCT, {
  proyectoIds: DATOS_BANCO_5OCT.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO_5OCT, reporte: true,
});

test('el reporte del 5 oct deja cada viñeta en su proyecto al menos como en la última unidad', () => {
  const { enSuProyecto, perdidas, total } = medirReporte(leer());
  assert.ok(enSuProyecto >= PISO, `bajó a ${enSuProyecto} de ${total} (piso ${PISO})`);
  assert.ok(perdidas <= PERDIDAS_MAX, `${perdidas} viñetas perdidas (máximo ${PERDIDAS_MAX})`);
});

// El mismo reporte con el encabezado escrito de otras formas (U2): solo el
// código, en minúsculas, o como título del editor («## …», «**…**»). Antes
// de U2 la forma con «##» dejaba 4 de 24: el proyecto del primer «##» se
// quedaba pegado a todo lo que seguía.
const VARIANTES = {
  codigos: [['Convivencia USUR:', 'USUR26:'], ['Convivencia UNORTE:', 'UNOR26'], ['Ser Joven:', 'SJOV26:'], ['PerfilCCEE:', 'CCEE26:'], ['AGORA CBT:', 'CBT26:'], ['Acredita Institucional', 'ACRED26']],
  minusculas: [['Convivencia USUR:', 'convivencia usur'], ['PerfilCCEE:', 'perfil ccee:'], ['AGORA CBT:', 'Agora:']],
  editor: [['Convivencia USUR:', '## Convivencia USUR'], ['Convivencia UNORTE:', '**Convivencia UNORTE**'], ['Ser Joven:', '**Ser Joven:**']],
};
for (const [nombre, cambios] of Object.entries(VARIANTES)) {
  test(`el reporte con encabezados en forma «${nombre}» se lee igual que el original`, () => {
    const texto = cambios.reduce((acc, [de, a]) => acc.replace(de, a), REPORTE_BANCO_5OCT);
    const { enSuProyecto, total } = medirReporte(leer(texto));
    assert.ok(enSuProyecto >= PISO, `${nombre}: ${enSuProyecto} de ${total} (piso ${PISO})`);
  });
}

// Un título que no es un proyecto, o que calza con dos («Convivencia:» con
// USUR y UNORTE), deja sus líneas sin proyecto con el título a la vista; no
// heredan el proyecto anterior (U3 y U4).
test('un título ambiguo o ajeno deja sus líneas sin proyecto, con el título', () => {
  const lineas = leer(REPORTE_BANCO_5OCT.replace('Convivencia UNORTE:', 'Convivencia:'));
  const motor = lineas.find((l) => l.original.includes('motor de generación'));
  assert.equal(motor.proyectoId, null);
  assert.equal(motor.seccionSinProyecto, 'Convivencia');
  const convocatoria = leer().find((l) => l.original.includes('nueva convocatoria'));
  assert.equal(convocatoria.proyectoId, null);
  assert.equal(convocatoria.seccionSinProyecto, 'Adicionales');
});

// Fuera del reporte (reuniones, transcripciones) «Cliente:» o «Adicionales:»
// no cambian nada: el proyecto sigue al anterior como antes.
test('sin la opción de reporte, un título ajeno no deja líneas sin proyecto', () => {
  const lineas = lineasCandidatas(REPORTE_BANCO_5OCT, DATOS_BANCO_5OCT, {
    proyectoIds: DATOS_BANCO_5OCT.proyectos.map((p) => p.id), fechaReunion: FECHA_BANCO_5OCT,
  });
  assert.ok(lineas.every((l) => l.proyectoId));
});

// Mientras se escribe, cada sección dice a dónde irá (U9): las siete del 5
// oct, en su orden, con «Adicionales» sin proyecto.
test('las secciones del reporte salen en orden y con su destino', async () => {
  const { seccionesDelReporte } = await import('./transcripcion.js');
  const secciones = seccionesDelReporte(leer());
  assert.deepEqual(secciones.map((s) => s.proyectoId ?? s.titulo), ['p-sur', 'p-norte', 'p-joven', 'p-ccee', 'p-cbt', 'p-acred', 'Adicionales']);
  assert.equal(secciones.reduce((suma, s) => suma + s.lineas, 0), leer().length);
});

// Una viñeta es una línea (U10): lo que sigue en la misma viñeta sin decir
// nada nuevo la detalla («Ulises inicia hoy el procesamiento. Revisión de…»
// salía en 3 líneas). Otra tarea en la misma viñeta («… Evaluar si
// mandamos…») sí abre su línea: 24 líneas, una de ellas con la segunda tarea
// de «Revisar y finalizar los materiales…» y sin la de «Ulises y yo» (U11).
test('cada viñeta del 5 oct es una línea, salvo una segunda tarea', () => {
  const lineas = leer();
  assert.equal(lineas.length, 24);
  assert.match(lineas.find((l) => l.original.includes('inicia hoy')).original, /script en R/);
});

// «Capacitación el miércoles 7. Ulises y yo.»: quienes se nombran solos al
// final de la viñeta son sus responsables; «yo» es quien usa la app (U11).
test('las personas sueltas al final de la viñeta son sus responsables', () => {
  const lineas = leer();
  const capacitacion = lineas.find((l) => l.original.includes('miércoles 7'));
  assert.deepEqual(capacitacion.personas, ['r-u', 'r-g']);
  assert.match(capacitacion.linea, /@\[Ulises\]\(persona:r-u\) @\[Gonzalo\]\(persona:r-g\)$/);
  assert.deepEqual(lineas.find((l) => l.original.includes('efectividad')).personas, ['r-k']);
});

// Fechas como las escribe el dueño un lunes (U12): «Hoy», «el martes»,
// «miércoles 7», «15 de octubre». Ya se leían bien: la prueba las fija.
test('las fechas del 5 oct caen en su día', () => {
  const lineas = leer();
  const fecha = (clave) => lineas.find((l) => l.original.includes(clave))?.fechas;
  assert.deepEqual(fecha('entrega de BBDD'), ['2026-10-05']);
  assert.deepEqual(fecha('15 de octubre'), ['2026-10-15']);
  assert.deepEqual(fecha('miércoles 7'), ['2026-10-07']);
  assert.deepEqual(fecha('Cerrar campo el martes'), ['2026-10-06']);
  assert.deepEqual(fecha('inicia hoy'), ['2026-10-05']);
});

// Esperas (U13): «Seguimos a la espera de la respuesta de la facultad» espera
// a la Facultad (antes sin de quién); «Esperar a la aprobación…» es espera.
test('las esperas del 5 oct dicen de quién cuando el texto lo dice', () => {
  const lineas = leer();
  assert.deepEqual(lineas.find((l) => l.original.includes('respuesta de la facultad')).espera, { de: 'Facultad' });
  assert.ok(lineas.find((l) => l.original.includes('aprobación definitiva')).espera);
});

// Una viñeta corta del reporte no se pierde (U17): «Revisar la base» tiene 3
// palabras y el mínimo de una conversación es 4.
test('una viñeta corta del reporte no se pierde', () => {
  const lineas = leer('Ser Joven:\n- Revisar la base\n- Cerrar campo el martes');
  assert.ok(lineas.some((l) => l.original === 'Revisar la base' && l.proyectoId === 'p-joven'));
});

// El reporte del 5 oct dictado en un solo párrafo (U21): «En Convivencia
// USUR, coordinar…» por proyecto y «En adicionales, …» o «Adicionales, …»
// para lo que no es de ninguno. Antes de U21: 21 de 24 (lo adicional caía en
// Acreditación).
function dictado(conEn = true) {
  const secciones = [];
  for (const linea of REPORTE_BANCO_5OCT.split('\n')) {
    const t = linea.trim();
    if (!t) continue;
    if (!t.startsWith('-')) secciones.push({ nombre: t.replace(/:$/, ''), partes: [] });
    else secciones.at(-1).partes.push(t.replace(/^-\s*/, '').replace(/([^.!?])$/, '$1.'));
  }
  const bajar = (x) => x.charAt(0).toLocaleLowerCase('es') + x.slice(1);
  return secciones.map((s) => `${conEn || s.nombre !== 'Adicionales' ? `En ${s.nombre}` : s.nombre}, ${bajar(s.partes.join(' '))}`).join(' ');
}
test('el reporte del 5 oct dictado en un párrafo deja cada parte en su proyecto', () => {
  for (const conEn of [true, false]) {
    const { enSuProyecto, perdidas, total } = medirReporte(leer(dictado(conEn)));
    assert.equal(perdidas, 0);
    assert.ok(enSuProyecto >= 24, `dictado${conEn ? '' : ' sin «En» en Adicionales'}: ${enSuProyecto} de ${total}`);
  }
});

// Bajo un título, la viñeta que menciona otro proyecto se queda con su título
// y lo avisa; la siguiente no cambia de tema (U26). Antes las dos se iban a
// Convivencia USUR sin aviso.
test('una viñeta que menciona otro proyecto se queda bajo su título', () => {
  const [mencion, siguiente] = leer('Ser Joven:\n- Revisar con Kamila lo de Convivencia USUR\n- Cerrar campo');
  assert.equal(mencion.proyectoId, 'p-joven');
  assert.ok(mencion.motivos.some((m) => m.startsWith('También nombra USUR26')));
  assert.equal(siguiente.proyectoId, 'p-joven');
});

// «el martes» escrito un martes se lee como el de la semana siguiente (regla de
// reuniones) y la línea pide revisar la fecha por si era hoy (U38).
test('el mismo día de la semana que el reporte pide revisar la fecha', () => {
  const [linea] = lineasCandidatas('Ser Joven:\n- Cerrar campo el martes', DATOS_BANCO_5OCT, {
    proyectoIds: DATOS_BANCO_5OCT.proyectos.map((p) => p.id), fechaReunion: '2026-10-06', reporte: true,
  });
  assert.deepEqual(linea.fechas, ['2026-10-13']);
  assert.ok(linea.motivos.some((m) => m.endsWith('Si es hoy, revisa la fecha')));
});

// Elegir el proyecto (U39) escribe su nombre exacto como título «### …»: cada
// sección cae en su proyecto sin adivinar, y «### Adicionales» queda sin
// proyecto.
test('las secciones con el título que escribe «Proyectos activos» caen en su proyecto', () => {
  const texto = DATOS_BANCO_5OCT.proyectos.map((p) => `### ${p.nombre}\n\n- Revisar el avance de ${p.codigo}`).join('\n\n')
    + '\n\n### Adicionales\n\n- Preparar la nueva convocatoria';
  const lineas = leer(texto);
  for (const proyecto of DATOS_BANCO_5OCT.proyectos) {
    assert.equal(lineas.find((l) => l.original.includes(proyecto.codigo))?.proyectoId, proyecto.id, proyecto.nombre);
  }
  assert.equal(lineas.find((l) => l.original.includes('convocatoria')).proyectoId, null);
});
