// Lo que se mueve en el cronograma se explica en una nota: vale solo si lo
// escrito deja el plan como quedó en pantalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { addDays } from './domain.js';
import { aplicarLote } from './operaciones/index.js';
import { frasesDe, grisDelCambio, razonesDe } from './notas-plan/ayudas-del-cambio.js';
import { comoDice, conLoMovido, docDe, leerCambio, loMovido } from './notas-plan/cambio-del-cronograma.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller } from './notas-plan/nota.js';

const HOY = '2026-12-23';
const hoy = deIso(HOY);
const data = { ...demoDataset({ hoy: HOY }), feriados: [{ fecha: '2026-12-25', nombre: 'Navidad' }, { fecha: '2027-01-01', nombre: 'Año Nuevo' }] };
const taller = crearTaller(data, { hoy, yoId: data.ajustes?.miResponsableId ?? null });
const de = (lista, nombre) => data[lista].find((x) => x.nombre === nombre);
const campo = de('macros', 'Trabajo de campo');
const piloto = de('micros', 'Piloto de campo');
const mover = (kind, x, ahora) => loMovido(data, { kind, id: x.id, ahora }, taller);
const leer = (texto, ...movidas) => leerCambio({ data, taller, doc: docDe(texto), movidas, hoy });
const partes = (r) => r.filas.flatMap((f) => f.partes).map((p) => [p.campo, p.listo, p.dice]);
const guardar = (r) => { const lote = aplicarLote(data, r.pedidos, { canal: 'interfaz' }); assert.ok(lote.ok, lote.errores?.join()); return lote.datos; };

test('la nota vale cuando dice la fecha a la que se movió, y al guardarla el plan queda así', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  const r = leer('El trabajo de campo termina el 20 de enero porque faltan encuestas', m);
  assert.ok(r.escrito && r.porque);
  const datos = guardar(r);
  const queda = datos.macros.find((x) => x.id === campo.id);
  assert.equal(queda.fin, '2027-01-20');
  assert.equal(queda.inicio, campo.inicio);
  const nota = datos.bitacora.find((n) => !data.bitacora.some((x) => x.id === n.id));
  assert.equal(nota.tipo, 'decision');
  assert.ok(queda.historial.at(-1).motivo.includes('faltan encuestas'));
});

test('lo que no dice el cambio no se acepta', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  for (const texto of ['', 'Porque faltan encuestas', 'El trabajo de campo se atrasa', 'La supervisión de campo termina el 20 de enero', 'El trabajo de campo no termina el 20 de enero',
    'El trabajo de campo sigue. La supervisión de campo termina el 20 de enero', 'El trabajo de campo sigue y la supervisión de campo termina el 20 de enero']) {
    assert.equal(leer(texto, m).escrito, false, texto);
  }
});

test('se acepta dicho de otras formas', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  for (const texto of ['El 20 de enero termina el trabajo de campo', 'El trabajo de campo no termina el 15 sino el 20 de enero', 'El trabajo de campo termina el 20/01', 'El campo se atrasa tres días', 'El campo recién acaba el 20 de enero. No llegaron las encuestas']) {
    assert.ok(leer(texto, m).escrito, texto);
  }
});

test('si dice otra fecha, la muestra; mover la barra a esa fecha lo arregla', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  const r = leer('El trabajo de campo termina el 22 de enero por la lluvia', m);
  assert.deepEqual(partes(r), [['fin', false, '2027-01-22']]);
  const parte = r.filas[0].partes[0];
  assert.ok(leer('El trabajo de campo termina el 22 de enero por la lluvia', mover('macro', campo, comoDice(m, parte, taller))).escrito);
});

test('una micro sin macro se corre entera: si la nota dice otra fecha, se ve esa y no una más larga', () => {
  assert.equal(piloto.macroId ?? null, null);
  const m = mover('micro', piloto, { fecha: '2026-12-29' });
  const r = leer('El piloto de campo termina el 15 de enero porque llueve', m);
  assert.ok(!r.escrito);
  assert.deepEqual(partes(r).filter(([campoDe]) => campoDe === 'fin'), [['fin', false, '2027-01-15']]);
  assert.ok(!partes(r).some(([campoDe]) => campoDe === 'dias'));
  const queda = r.datos.micros.find((x) => x.id === piloto.id);
  assert.deepEqual([queda.fecha, queda.dias], ['2027-01-14', piloto.dias]);
});

test('sin nombre se entiende que habla de lo que se movió', () => {
  const r = leer('Pasa al 20 de enero por la lluvia', mover('macro', campo, { fin: '2027-01-20' }));
  assert.ok(r.escrito && r.porque);
});

test('los porqués: decir el cambio no es decir por qué', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  assert.equal(leer('El trabajo de campo pasa al 20 de enero', m).porque, false);
  for (const cola of ['porque llueve', 'por la limpieza', 'para completar las cuotas', 'a pedido del cliente']) assert.ok(leer(`El trabajo de campo pasa al 20 de enero ${cola}`, m).porque, cola);
});

test('un feriado en medio: la micro toma un día más y la nota lo dice igual', () => {
  const dias2 = { ...piloto, fecha: '2026-12-21', dias: 2 };
  const datos = { ...data, micros: data.micros.map((x) => (x.id === piloto.id ? dias2 : x)) };
  const suTaller = crearTaller(datos, { hoy, yoId: data.ajustes?.miResponsableId ?? null });
  const m = loMovido(datos, { kind: 'micro', id: piloto.id, ahora: { fecha: '2026-12-24' } }, suTaller);
  assert.deepEqual([m.ahora.fecha, m.ahora.dias, m.conFeriado], ['2026-12-24', 3, true]);
  const [frase] = frasesDe(m, { data: datos, taller: suTaller, hoy, cuantas: 1 });
  assert.match(frase.texto, /28 de diciembre/);
  const r = leerCambio({ data: datos, taller: suTaller, doc: docDe(frase.texto), movidas: [m], hoy });
  assert.ok(r.escrito);
  assert.deepEqual(r.filas[0].partes.map((p) => p.campo), ['fin']); // cuánto dura no se pregunta
});

test('cuánto dura y quién la hace también se dicen', () => {
  const dura = mover('micro', piloto, { dias: 3 });
  assert.ok(leer('El piloto de campo dura 3 días porque falta gente', dura).escrito);
  assert.deepEqual(partes(leer('El piloto de campo dura 4 días', dura)).find(([c]) => c === 'dias'), ['dias', false, 4]);
  const otra = data.responsables.find((r) => r.activo !== false && !(campo.responsableIds ?? [campo.responsableId]).includes(r.id));
  const cambio = mover('macro', campo, { quienes: [otra.id] });
  const [frase] = frasesDe(cambio, { data, taller, hoy, cuantas: 1 });
  assert.ok(leer(frase.texto, cambio).escrito, frase.texto);
});

test('cambiar a quien la hace: vale con cualquier nombre de actividad, y solo si la nota nombra a esas personas', () => {
  const activas = data.responsables.filter((r) => r.activo !== false);
  for (const [kind, lista] of [['macro', 'macros'], ['micro', 'micros']]) {
    for (const x of data[lista].filter((y) => y.estado !== 'hecha')) {
      const m = activas.map((r) => mover(kind, x, { quienes: [r.id] })).find(Boolean);
      assert.ok(frasesDe(m, { data, taller, hoy, cuantas: 1 }).length, x.nombre);
    }
  }
  // Su nombre empieza por un verbo y no es un pendiente nuevo.
  const validar = data.micros.find((x) => x.nombre.startsWith('Validar'));
  const [una, dos] = activas;
  const nombre = (r) => r.nombre.split(' ')[0];
  const m = mover('micro', validar, { quienes: [una.id] });
  const r = leer(`${validar.nombre} pasa a ${nombre(una)} porque ${nombre(dos)} tiene otra entrega`, m);
  assert.ok(r.escrito && r.porque);
  assert.deepEqual(guardar(r).micros.find((x) => x.id === validar.id).responsableIds, [una.id]);
  for (const texto of [`${validar.nombre} pasa a ${nombre(dos)}`, `${validar.nombre} no pasa a ${nombre(una)}`, `${validar.nombre} pasa a ${nombre(una)} y ${nombre(dos)}`, `Hablé con ${nombre(una)} de ${validar.nombre.toLowerCase()}`]) {
    assert.ok(!leer(texto, m).escrito, texto);
  }
});

test('varias cosas movidas: la nota tiene que decir todas', () => {
  const a = mover('macro', campo, { fin: '2027-01-20' });
  const b = mover('micro', piloto, { fecha: '2026-12-29' });
  const sola = leer('El trabajo de campo termina el 20 de enero por la lluvia', a, b);
  assert.deepEqual([sola.escrito, sola.filas.map((f) => f.listo)], [false, [true, false]]);
  const fraseB = frasesDe(b, { data, taller, hoy, cuantas: 1 })[0].texto;
  assert.ok(leer(`El trabajo de campo termina el 20 de enero por la lluvia. ${fraseB}`, a, b).escrito);
});

test('cada frase y cada porqué que se ofrecen dejan el plan como quedó en pantalla', () => {
  let ofrecidas = 0;
  for (const [kind, lista] of [['macro', 'macros'], ['micro', 'micros']]) {
    for (const x of data[lista].filter((y) => y.proyectoId === campo.proyectoId && y.estado !== 'hecha')) {
      for (const k of [-3, 6, 21]) {
        const ahora = kind === 'macro' ? { inicio: addDays(x.inicio, k), fin: addDays(x.fin, k) } : { fecha: addDays(x.fecha, k) };
        const m = mover(kind, x, ahora);
        const frases = m ? frasesDe(m, { data, taller, hoy, cuantas: 2 }) : [];
        if (m && k > 0) assert.ok(frases.length, `${x.nombre} ${k}`);
        for (const f of frases) {
          const r = leer(f.texto, m);
          assert.ok(r.escrito, f.texto);
          const esperado = conLoMovido(data, [m])[lista].find((y) => y.id === x.id);
          const queda = r.datos[lista].find((y) => y.id === x.id);
          assert.deepEqual([queda.inicio, queda.fin, queda.fecha, queda.dias ?? 1], [esperado.inicio, esperado.fin, esperado.fecha, esperado.dias ?? 1], f.texto);
          ofrecidas += 1;
        }
        if (k === 6 && frases[0]) for (const q of razonesDe(m, frases[0], { data, taller, hoy })) assert.ok(leer(`${frases[0].texto} ${q.texto}`, m).porque, q.texto);
      }
    }
  }
  assert.ok(ofrecidas > 20);
});

test('en gris va la frase del cambio; el porqué, solo cuando ya se empezó', () => {
  const m = mover('macro', campo, { fin: '2027-01-20' });
  const frases = frasesDe(m, { data, taller, hoy });
  const razones = [{ texto: 'porque faltan encuestas por completar' }, { texto: 'porque se reprogramaron las visitas' }];
  const gris = (linea, con = {}) => grisDelCambio(linea, { frases, razones, escrito: false, porque: false, ...con });
  assert.equal(gris(''), frases[0].texto);
  assert.equal(gris('El trabajo'), frases[0].texto.slice('El trabajo'.length));
  assert.equal(gris(frases[0].texto, { escrito: true }), '');
  assert.equal(gris(`${frases[0].texto} porque fal`, { escrito: true }), 'tan encuestas por completar');
});
