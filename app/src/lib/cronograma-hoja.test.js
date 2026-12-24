import test from 'node:test';
import assert from 'node:assert/strict';
import { filasDeHoja, hojasDeCronograma, nombreDeArchivo } from './cronograma-hoja.js';
import { anchoDeTexto, crearPdf, enRenglones, textoDePdf } from './pdf-simple.js';

const HOY = '2026-12-23';
const proyecto = {
  id: 'p1', nombre: 'Encuesta (piloto) de satisfacción', etapas: [{ id: 'e1', nombre: 'Campo' }],
  entregables: [
    { id: 'd1', nombre: 'Informe final', clase: 'cliente', estado: 'pendiente', fecha: '2027-01-22', fechaComprometida: '2027-01-20', macroId: 'm1' },
    { id: 'd2', nombre: 'Control interno', clase: 'equipo', estado: 'pendiente', fecha: '2026-12-22', macroId: 'm1' },
    { id: 'd3', nombre: 'Por definir', clase: 'cliente', estado: 'pendiente', fecha: '2027-01-30', porDefinir: true },
  ],
};
const datos = {
  responsables: [{ id: 'r1', nombre: 'Ana' }], proyectos: [proyecto],
  macros: [
    { id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Trabajo de campo', inicio: '2026-12-21', fin: '2027-01-15', estado: 'en_curso', responsableId: 'r1' },
    { id: 'm2', proyectoId: 'p1', etapaId: 'e1', nombre: 'Orden interno', inicio: '2026-12-14', fin: '2026-12-18', estado: 'pendiente', responsableId: 'r1', oficial: false },
  ],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Piloto', fecha: '2026-12-21', dias: 2, estado: 'hecha', responsableId: 'r1' }],
};
datos.macros[0].oficial = true;
const textos = (hojas) => hojas.flatMap((h) => h.elementos).filter((e) => e.tipo === 'texto');

test('cada barra empieza en la columna de su semana y bajo su mes', () => {
  const [hoja] = hojasDeCronograma(datos, proyecto, { hoy: HOY });
  const t = textos([hoja]);
  const semana = (n) => t.find((e) => e.texto === n).x - 1;
  const barra = hoja.elementos.filter((e) => e.tipo === 'rect' && e.borde);
  const fila = (nombre) => t.find((e) => e.texto === nombre).y;
  const campo = barra.find((e) => Math.abs(e.y - fila('Trabajo de campo')) < 12 && e.alto === 9);
  assert.ok(Math.abs(campo.x - semana('21')) < 0.01, 'el 21 de diciembre está en la semana del 21');
  const enero = t.find((e) => e.texto.startsWith('Enero')).x;
  assert.ok(campo.x < enero && campo.x + campo.ancho > enero, 'cruza de diciembre a enero');
});

test('la del cliente no lleva responsables, atrasos, micros ni lo interno, y usa la fecha pactada', () => {
  const cliente = filasDeHoja(datos, proyecto, { para: 'cliente', hoy: HOY });
  assert.deepEqual(cliente.map((f) => f.nombre), ['Campo', 'Trabajo de campo', 'Informe final']);
  assert.equal(cliente[2].inicio, '2027-01-20');
  const escrito = textos(hojasDeCronograma(datos, proyecto, { para: 'cliente', hoy: HOY })).map((e) => e.texto).join(' ');
  assert.doesNotMatch(escrito, /Ana|Responsable|atrasada|terminada|interno/i);
  const equipo = filasDeHoja(datos, proyecto, { hoy: HOY });
  assert.deepEqual(equipo.map((f) => [f.nombre, f.estado ?? '']), [
    ['Campo', ''], ['Orden interno', 'atrasada'], ['Trabajo de campo', ''], ['Piloto', 'terminada'], ['Control interno', 'atrasada'], ['Informe final', ''],
  ]);
});

test('una micro sin macro sale en la hoja del equipo', () => {
  const sueltas = { ...datos, macros: [], micros: [{ ...datos.micros[0], macroId: null }] };
  const p = { ...proyecto, entregables: [] };
  assert.deepEqual(filasDeHoja(sueltas, p, { hoy: HOY }).map((f) => f.nombre), ['Piloto']);
  assert.deepEqual(filasDeHoja(sueltas, p, { hoy: HOY, incluirHechas: false }), []);
  assert.deepEqual(filasDeHoja(sueltas, p, { hoy: HOY, para: 'cliente' }), []);
});

test('un plan largo sigue en otra hoja, con su encabezado y sin salirse', () => {
  const macros = Array.from({ length: 70 }, (_, i) => ({ id: `x${i}`, proyectoId: 'p1', etapaId: 'e1', nombre: `Actividad ${i} con un nombre bastante largo que necesita dos renglones para leerse completo`, inicio: '2026-01-05', fin: '2027-11-30', estado: 'pendiente' }));
  const hojas = hojasDeCronograma({ ...datos, macros, micros: [] }, { ...proyecto, entregables: [] }, { hoy: HOY });
  assert.ok(hojas.length > 2);
  assert.equal(textos(hojas).filter((e) => e.texto.startsWith('Actividad')).length, 70);
  for (const hoja of hojas) {
    assert.ok(hoja.elementos.some((e) => e.texto === 'Cronograma'));
    for (const e of hoja.elementos) {
      if (e.tipo !== 'texto') continue;
      const ancho = anchoDeTexto(e.texto, e.tamano, e.negrita);
      const x = e.alinea === 'fin' ? e.x - ancho : e.x;
      assert.ok(x >= 31 && x + ancho <= 811 && e.y <= 580, `${e.texto} queda dentro de la hoja`);
    }
  }
});

test('el PDF tiene sus hojas y el índice apunta a cada objeto', () => {
  const pdf = Buffer.from(crearPdf(hojasDeCronograma(datos, proyecto, { hoy: HOY }), { titulo: 'Prueba' })).toString('latin1');
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /Encuesta \\\(piloto\\\) de satisfacción/);
  const lugares = [...pdf.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  lugares.forEach((lugar, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, lugar)));
  assert.equal(textoDePdf('“Ñandú” — ok 🎉'), '"Ñandú" - ok');
  assert.ok(enRenglones('x'.repeat(200), 100, 9).length > 3);
});

test('el nombre del archivo dice el proyecto y para quién es', () => {
  assert.equal(nombreDeArchivo([proyecto], 'cliente', HOY), 'cronograma-encuesta-piloto-de-satisfaccion-cliente-2026-12-23.pdf');
  assert.equal(nombreDeArchivo([proyecto, proyecto], 'equipo', HOY), 'cronograma-proyectos-2026-12-23.pdf');
  assert.deepEqual(hojasDeCronograma({ ...datos, macros: [], micros: [] }, { ...proyecto, entregables: [], etapas: [] }, { hoy: HOY }), []);
});

test('la hoja no llama atrasado a lo que espera a otra persona ni a lo que ya está en revisión', () => {
  const proyecto = {
    id: 'p', nombre: 'Estudio', etapas: [],
    entregables: [{ id: 'e', nombre: 'Informe', fecha: '2026-09-10', estado: 'en_revision', rondas: [{ n: 1, enviadaEn: '2026-09-09T15:00:00.000Z' }] }],
  };
  const datos = {
    responsables: [], proyectos: [proyecto], micros: [],
    macros: [{ id: 'm', proyectoId: 'p', nombre: 'Permisos', inicio: '2026-09-01', fin: '2026-09-05', estado: 'pendiente', espera: { de: 'Cliente', que: 'la carta' } }],
  };
  assert.deepEqual(filasDeHoja(datos, proyecto, { hoy: '2026-09-20' }).filter((f) => f.tipo !== 'fase').map((f) => [f.nombre, f.estado]), [['Permisos', null], ['Informe', null]]);
});
