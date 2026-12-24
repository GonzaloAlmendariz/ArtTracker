// Lo que se mueve en el cronograma se explica en una nota: vale solo si lo
// escrito deja el plan como quedó en pantalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { addDays } from './domain.js';
import { aplicarLote } from './operaciones/index.js';
import { efectoDe, frasesDe, grisDelCambio, razonesDe } from './notas-plan/ayudas-del-cambio.js';
import { comoDice, conLoMovido, docDe, leerCambio, loMovido, pedidoDe } from './notas-plan/cambio-del-cronograma.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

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

test('fecha, duración y responsable a la vez también tienen su frase', () => {
  for (const [kind, lista] of [['macro', 'macros'], ['micro', 'micros']]) {
    for (const x of data[lista].filter((y) => y.proyectoId === campo.proyectoId && y.estado !== 'hecha')) {
      const otra = data.responsables.find((r) => r.activo !== false && !(x.responsableIds ?? [x.responsableId]).includes(r.id));
      const dias = ((x.dias ?? 1) % 4) + 1;
      const casos = kind === 'macro' ? [{ fin: addDays(x.fin, 6), quienes: [otra.id] }]
        : [{ fecha: addDays(x.fecha, 5), dias }, { fecha: addDays(x.fecha, 5), quienes: [otra.id] }, { fecha: addDays(x.fecha, 5), dias, quienes: [otra.id] }];
      for (const ahora of casos) {
        const m = mover(kind, x, ahora);
        const [frase] = frasesDe(m, { data, taller, hoy, cuantas: 1 });
        assert.ok(frase, `${x.nombre} ${JSON.stringify(ahora)}`);
        const queda = guardar(leer(frase.texto, m))[lista].find((y) => y.id === x.id);
        const esperado = conLoMovido(data, [m])[lista].find((y) => y.id === x.id);
        assert.deepEqual([queda.fin, queda.fecha, queda.dias, queda.responsableId], [esperado.fin, esperado.fecha, esperado.dias, esperado.responsableId], frase.texto);
      }
    }
  }
});

test('si además dice otra cosa de lo que se movió, no se acepta y se ve cuál', () => {
  const m = mover('micro', piloto, { fecha: '2026-12-29' }); // del 29 al 30
  for (const si of ['El piloto de campo pasa al 30 de diciembre', 'El piloto de campo pasa del 25 al 30 de diciembre', 'El piloto de campo dura 2 días y termina el 30', 'El piloto de campo terminaba el 25, ahora termina el 30',
    'El piloto de campo pasa al 30 porque el cliente viaja el 26', 'El piloto de campo pasa al 30 y Rosa manda el reporte el 4 de enero', 'Acordamos mover el piloto de campo al 30 porque el 25 es feriado']) assert.ok(leer(si, m).escrito, si);
  for (const no of ['El piloto de campo empieza el 29 y termina el 5 de enero', 'El piloto de campo empieza el 28 y termina el 30', 'El piloto de campo termina el 30 y dura 3 días', 'El piloto de campo se atrasa 4 días y termina el 30',
    'El piloto de campo pasa al 29', 'El piloto de campo se corre porque el cliente viaja el 30', 'El piloto de campo sigue el 25 y el 30 presentamos']) assert.ok(!leer(no, m).escrito, no);
  assert.deepEqual(partes(leer('El piloto de campo empieza el 28 y termina el 30', m)), [['fin', true, null], ['dias', false, 3]]);
  assert.deepEqual(partes(leer('El piloto de campo empieza el 4 de enero y termina el 30 de diciembre', m)), [['inicio', false, '2027-01-04'], ['fin', true, null]]);
  // Lo que no cabe en una micro no se ofrece.
  assert.equal(comoDice(m, { campo: 'inicio', dice: '2027-01-22' }, taller), null);
  assert.equal(comoDice(m, { campo: 'dias', dice: 9 }, taller), null);
});

test('una micro que empieza antes y termina el mismo día: hay que decir las dos cosas', () => {
  const m = mover('micro', piloto, { fecha: '2026-12-23', dias: 3 });
  assert.ok(leer('El piloto de campo empieza el 23 de diciembre y termina igual el 25', m).escrito);
  assert.ok(!leer('El piloto de campo dura 3 días', m).escrito);
});

test('correr una barra y luego estirarla suma los dos cambios', () => {
  const corrida = mover('micro', piloto, { fecha: '2026-12-29' });
  const las2 = mover('micro', piloto, { ...pedidoDe(corrida), dias: 3 });
  assert.deepEqual([las2.ahora.fecha, las2.ahora.dias], ['2026-12-29', 3]);
  assert.deepEqual(mover('micro', piloto, { ...pedidoDe(las2), fecha: '2026-12-28' }).ahora.dias, 3);
  assert.equal(mover('micro', piloto, { ...pedidoDe(corrida), fecha: piloto.fecha }), null);
});

// Cómo queda una micro al guardar esa nota en Notas, sin la ventana del cronograma.
const nota = (texto) => {
  const documento = leerDocumento(docDe(texto));
  const { pedidos } = pedidosDeNota({ data, taller, doc: docDe(texto), documento, nota: leerNota(taller, texto, { base: piloto.proyectoId }), hoy, tipo: 'decision' });
  const queda = guardar({ pedidos }).micros;
  return (x) => { const y = queda.find((z) => z.id === x.id); return [y.fecha, y.dias ?? 1]; };
};

test('Notas: "pasa al 28" termina el 28 aunque haya un feriado en medio', () => {
  const norte = de('micros', 'Piloto en Lima Norte');
  assert.equal(norte.dias, 2);
  for (const dice of ['pasa al lunes 28', 'pasa al 28 de diciembre', 'termina el 28']) assert.deepEqual(nota(`El piloto en Lima Norte ${dice}`)(norte), ['2026-12-24', 3], dice);
  assert.deepEqual(nota('El piloto en Lima Norte pasa al 4 de enero')(norte), ['2026-12-31', 3]);
});

test('Notas entiende lo mismo: uno de sus días y cuánto dura', () => {
  assert.deepEqual(nota('El piloto de campo pasa al 31 y dura 3 días')(piloto), ['2026-12-29', 3]);
  assert.deepEqual(nota('El piloto de campo empieza el 29 y dura tres días')(piloto), ['2026-12-29', 3]);
  // Una de un día que pasa a durar varios.
  const unDia = de('micros', 'Capacitación de encuestadores');
  assert.equal(unDia.dias ?? 1, 1);
  assert.deepEqual(nota('La capacitación de encuestadores va del 28 al 30 de diciembre')(unDia), ['2026-12-28', 3]);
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

test('mientras se arrastra ya se sabe qué más se mueve, igual que al guardar', () => {
  const m = mover('macro', campo, { inicio: addDays(campo.inicio, 7), fin: addDays(campo.fin, 7) });
  const t0 = performance.now();
  const { datos, tambien } = efectoDe([m], { data, taller, hoy });
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, `${ms} ms`);
  assert.ok(tambien.length > 1);
  const guardado = guardar(leer(frasesDe(m, { data, taller, hoy })[0].texto, m));
  for (const x of tambien) {
    const lista = x.kind === 'macro' ? 'macros' : 'micros';
    const fechas = (d) => { const { inicio, fin, fecha, dias } = d[lista].find((y) => y.id === x.id); return { inicio, fin, fecha, dias }; };
    assert.deepEqual(fechas(datos), fechas(guardado), x.nombre);
  }
});
