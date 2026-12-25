import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { aplicarLote } from './operaciones/index.js';
import { notasDeActividad } from './plan-de-nota.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { aPosicion, aTexto, leerDocumento, textoDeLineas } from './notas-plan/documento.js';
import { corregirPalabra, crearTaller, leerNota, loLeido } from './notas-plan/nota.js';
import { conFecha, conQuien } from './notas-plan/completar.js';
import { loTocadoPrimero } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';

const HOY = '2026-12-22';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY });
const proyecto = (codigo) => data.proyectos.find((p) => p.codigo === codigo);
const taller = crearTaller(data, { hoy });

function guardar(codigo, texto, datos = data, obra = taller, anclas) {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const nota = leerNota(obra, documento.texto, { base: proyecto(codigo).id, anclas });
  const r = pedidosDeNota({ data: datos, taller: obra, doc, documento, nota, hoy });
  const hecho = aplicarLote(datos, r.pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return { ...r, despues: hecho.datos, nuevas: hecho.datos.bitacora.slice(datos.bitacora.length) };
}
const macro = (d, codigo, nombre) => d.macros.find((m) => m.proyectoId === proyecto(codigo).id && m.nombre === nombre);

test('cada letra del texto vuelve a su sitio en el documento', () => {
  const texto = '## DIG-2026\n\nHola **mundo** y @[Rosa Vega](persona:r1) el @[lunes](fecha:2026-12-28)\n\n- [x] hecho\n- [ ] falta algo\n\n- uno\n- dos';
  const doc = textoADocumento(texto);
  const lectura = leerDocumento(doc);
  assert.equal(lectura.texto, 'DIG-2026\nHola mundo y Rosa Vega el 28/12/2026\n-      \n- falta algo\n- uno\n- dos');
  for (const linea of lectura.lineas) {
    for (const parte of linea.partes) {
      assert.equal(aPosicion(lectura, parte.i), parte.pos);
      assert.equal(aTexto(lectura, parte.pos + parte.tam), parte.i + parte.l);
      if (!parte.fija) for (let k = 0; k <= parte.l; k += 1) assert.equal(aTexto(lectura, aPosicion(lectura, parte.i + k, true)), parte.i + k);
    }
  }
  assert.equal(textoDeLineas(doc, lectura, () => true), '## DIG-2026\n\nHola **mundo** y @[Rosa Vega](persona:r1) el @[lunes](fecha:2026-12-28)\n\n- [x] hecho\n- [ ] falta algo\n\n- uno\n- dos');
  assert.equal(textoDeLineas(doc, lectura, (n) => n === 3 || n === 5), '- [ ] falta algo\n\n- dos');
});

test('guardar mueve la actividad, lo que le sigue y deja la frase como motivo', () => {
  const frase = 'El diseño de instrumento termina el 12 de enero.';
  const { despues, nuevas } = guardar('DIG-2026', frase);
  const antes = macro(data, 'DIG-2026', 'Diseño de instrumento');
  const movida = macro(despues, 'DIG-2026', 'Diseño de instrumento');
  assert.equal(movida.fin, '2027-01-12');
  assert.equal(movida.inicio, antes.inicio);
  const siguiente = macro(despues, 'DIG-2026', 'Revisión de literatura');
  assert.equal(siguiente.inicio, '2027-01-13');
  const registro = JSON.stringify(movida.historial ?? despues.historial ?? movida);
  assert.match(registro, /El diseño de instrumento termina el 12 de enero/);
  assert.match(registro, new RegExp(nuevas[0].id));
  assert.equal(nuevas.length, 1);
  assert.equal(nuevas[0].texto, frase);
  assert.deepEqual(nuevas[0].plan.map(({ que, a, arrastre }) => [que, a, Boolean(arrastre)]), [['fecha', '2027-01-12', false], ['fecha', '2027-01-26', true]]);
  assert.equal(notasDeActividad(despues, 'macro', movida.id)[0].nota.id, nuevas[0].id);
});

test('la nota se reparte por proyecto y el renglón que lo nombra no se guarda', () => {
  const { notas, nuevas } = guardar('SAT-2026', 'Se decidió ampliar el piloto.\n\n## DIG-2026\n- La revisión de literatura la ve Carla\n- Sin novedades');
  assert.deepEqual(notas.map((n) => [n.proyectoId, n.texto, n.tipo]), [
    [proyecto('SAT-2026').id, 'Se decidió ampliar el piloto.', 'decision'],
    [proyecto('DIG-2026').id, '- La revisión de literatura la ve Carla\n- Sin novedades', 'avance'],
  ]);
  assert.equal(nuevas.length, 2);
});

test('esperas, llegadas y pendientes pasan a su sitio', () => {
  const { despues, nuevas } = guardar('SAT-2026', 'Falta la base de egresados de Lucía. Carla debe revisar los filtros para el 5 de enero. Llegó la autorización de Lucía. Hay que pedir el logo.');
  const p = despues.proyectos.find((x) => x.codigo === 'SAT-2026');
  const espera = p.insumos.find((i) => /base de egresados/i.test(i.nombre));
  assert.equal(espera.de, 'Lucía');
  const paso = despues.micros.find((m) => m.nombre === 'Revisar los filtros');
  assert.equal(paso.fecha, '2027-01-05');
  assert.equal(despues.responsables.find((r) => r.id === paso.responsableIds[0]).nombre.split(' ')[0], 'Carla');
  assert.equal(paso.origen.entradaId, nuevas[0].id);
  // Sin día no se inventa uno: la nota queda por atender.
  assert.equal(nuevas[0].seguimientoEstado, 'requiere_accion');
  assert.ok(!despues.micros.some((m) => /logo/.test(m.nombre)));
});

test('lo dicho con duda no mueve nada y "Solo texto" tampoco', () => {
  const duda = guardar('CLI-2026', 'Creo que el kickoff termina el 22 de enero.');
  assert.equal(macro(duda.despues, 'CLI-2026', 'Kickoff y plan de trabajo').fin, macro(data, 'CLI-2026', 'Kickoff y plan de trabajo').fin);
  assert.deepEqual(duda.nuevas[0].plan.map((c) => c.que), ['quizas']);
  const frase = 'El kickoff termina el 22 de enero.';
  const solo = guardar('CLI-2026', frase, data, taller, [{ k: 'solo', i: 3, o: 'fin' }]);
  assert.equal(solo.pedidos.length, 1);
});

test('lo que el plan no permite queda dicho y la nota se guarda', () => {
  const id = proyecto('DIG-2026').id;
  const m = macro(data, 'DIG-2026', 'Diseño de instrumento');
  const conEntregable = {
    ...data,
    proyectos: data.proyectos.map((p) => (p.id === id ? { ...p, entregables: [...(p.entregables ?? []), { id: 'e-1', nombre: 'Instrumento', clase: 'interno', macroId: m.id, fecha: m.fin, estado: 'pendiente' }] } : p)),
  };
  const r = guardar('DIG-2026', 'Terminamos el diseño de instrumento.', conEntregable, crearTaller(conEntregable, { hoy }));
  assert.equal(r.fuera.length, 1);
  assert.equal(r.fuera[0].op, 'actividad.marcar_hecha');
  assert.equal(macro(r.despues, 'DIG-2026', m.nombre).estado, m.estado);
  assert.equal(r.nuevas.length, 1);
});

test('lo que se envía al cliente queda entregado', () => {
  const { id } = proyecto('DIG-2026');
  const m = macro(data, 'DIG-2026', 'Diseño de instrumento');
  const conEnvio = {
    ...data,
    micros: [...data.micros, { id: 'mi-envio', proyectoId: id, macroId: m.id, nombre: 'Envío del instrumento al cliente', fecha: HOY, fechaFin: null, dias: 1, estado: 'pendiente', responsableId: m.responsableId ?? data.responsables[0].id, responsableIds: [m.responsableId ?? data.responsables[0].id], predecesoraClave: null }],
    proyectos: data.proyectos.map((p) => (p.id === id ? { ...p, entregables: [{ id: 'e-1', nombre: 'Instrumento', microId: 'mi-envio', macroId: null, fecha: HOY, estado: 'en_revision' }] } : p)),
  };
  const r = guardar('DIG-2026', 'Se envió el instrumento al cliente.', conEnvio, crearTaller(conEnvio, { hoy }));
  assert.deepEqual(r.fuera, []);
  assert.equal(r.despues.micros.find((x) => x.id === 'mi-envio').estado, 'hecha');
  assert.equal(r.despues.proyectos.find((p) => p.id === id).entregables.find((e) => e.id === 'e-1').estado, 'entregado');
});

test('la cápsula de una fecha dice el mismo día que se movió en el plan', () => {
  const base = proyecto('SAT-2026').id;
  const dia = (texto) => {
    const nota = leerNota(taller, texto, { base });
    const op = loLeido(nota.lecturas[0]);
    return [op.o, aIso(op.v), aIso(nota.capsulas.find((c) => c.k === 'fec').v)];
  };
  // Termina el 22 de enero y empieza el 25 de diciembre.
  assert.deepEqual(dia('La supervisión de campo termina el 28.'), ['fin', '2027-01-28', '2027-01-28']);
  assert.deepEqual(dia('La supervisión de campo ya no empieza el 25 sino el 28.'), ['ini', '2026-12-28', '2026-12-28']);
  // Lo que se espera sin fecha no tiene cápsula que corregir.
  assert.deepEqual(leerNota(taller, 'Patricia todavía no da señales.', { base }).lecturas.map((x) => [x.op.o, x.op.de]), [['espera', 'Patricia']]);
});

test('lo gris solo termina el nombre o la palabra que ya se empezó', () => {
  const { base, completar } = taller.de(proyecto('DIG-2026').id);
  const sigue = (texto) => completar.sigue(base, texto);
  assert.equal(sigue('El diseño de instru'), 'mento');
  assert.equal(sigue('Car'), 'la');
  assert.equal(sigue('El diseño de instrumento se atrasa 2 di'), 'as');
  assert.equal(sigue('El diseño de instrumento se atrasa una se'), 'mana');
  assert.equal(sigue('El diseño de instrumento termina el 15 de en'), 'ero');
  // Qué pasó, con qué, cuántos días y cuándo lo dice quien escribe.
  for (const texto of ['', 'Carla', 'Carla ', 'El diseño de instrumento', 'El diseño de instrumento ', 'El diseño de instrumento se atrasa ', 'El diseño de instrumento se atrasa porque ', 'Falta revisar el instrumento para el ', 'Terminamos ', 'Hay q']) {
    assert.equal(sigue(texto), '', texto);
  }
  // Una palabra a la vez; tras ponerla con Tab se ofrece la que sigue, con lo que las une.
  assert.equal(sigue('El dise'), 'ño');
  const tras = (texto) => completar.sigue(base, texto, true);
  assert.equal(tras('El diseño '), 'de instrumento');
  assert.equal(tras('El diseño de instrumento '), '');
  assert.equal(tras('El '), '');
  assert.ok(completar.rapidas(base).length > 0);
});

test('los errores de teclado se corrigen al terminar la palabra', () => {
  const obra = taller.de(proyecto('SAT-2026').id);
  assert.equal(corregirPalabra(obra, 'carla', ''), 'Carla');
  assert.equal(corregirPalabra(obra, 'miercoles', 'el '), 'miércoles');
  assert.equal(corregirPalabra(obra, 'mas', '2 dias '), 'más');
  assert.equal(corregirPalabra(obra, 'casa', ''), null);
  assert.equal(corregirPalabra(obra, 'Carla', ''), null);
});

test('elegir responsable o fecha en el plan completa la frase', () => {
  const texto = 'Hay que revisar los filtros.';
  const leer = (t) => leerNota(taller, t, { base: proyecto('SAT-2026').id }).lecturas[0];
  const pon = (t, [i, l, x]) => t.slice(0, i) + x + t.slice(i + l);
  const conNombre = pon(texto, conQuien(texto, leer(texto), 'Carla'));
  assert.equal(conNombre, 'Carla debe revisar los filtros.');
  const completa = pon(conNombre, conFecha(conNombre, leer(conNombre), deIso('2027-01-05')));
  const { op } = leer(completa);
  assert.equal(`${op.r} ${aIso(op.v)}`, 'Carla 2027-01-05');
});

test('sumar a alguien sin cambiar a quien ya estaba también se guarda', () => {
  const antes = macro(data, 'SAT-2026', 'Redacción del informe de campo');
  const { despues } = guardar('SAT-2026', 'La redacción del informe la hacen Bruno y Carla');
  const quienes = macro(despues, 'SAT-2026', 'Redacción del informe de campo').responsableIds
    .map((id) => despues.responsables.find((r) => r.id === id).nombre.split(' ')[0]);
  assert.deepEqual(quienes, ['Bruno', 'Carla']);
  assert.notDeepEqual(antes.responsableIds, macro(despues, 'SAT-2026', 'Redacción del informe de campo').responsableIds);
});

test('un encargo va en la macro que se elige a mano, y si no, en la que nombra (R26)', () => {
  const macros = data.macros.filter((m) => m.proyectoId === proyecto('SAT-2026').id && m.estado !== 'hecha');
  const texto = 'Bruno revisa la lista de zonas para el 8 de enero.';
  const donde = (anclas) => { const { despues } = guardar('SAT-2026', texto, data, taller, anclas); return despues.micros.find((m) => !data.micros.some((x) => x.id === m.id)).macroId; };
  const sola = donde();
  const otra = macros.find((m) => m.id !== sola && !m.horaInicio);
  const { lecturas } = leerNota(taller, texto, { base: proyecto('SAT-2026').id });
  assert.equal(donde([{ k: 'en', i: lecturas.find((x) => x.op.o === 'pend').ini, m: `macro:${otra.id}` }]), otra.id);
});

test('lo que la nota cambia va primero en una pantalla baja, con sus pasos y sin mover los pendientes', () => {
  const f = (id, tipo) => ({ id, tipo });
  const filas = [f('a', 'macro'), f('b', 'macro'), f('b1', 'paso'), f('p', 'pendiente')];
  const ids = (t) => loTocadoPrimero(filas, new Set(t)).map((x) => x.id).join();
  assert.equal(ids(['b1']), 'b,b1,a,p');
  assert.equal(ids(['p']), 'a,b,b1,p');
});
