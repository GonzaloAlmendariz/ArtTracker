import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lineasDeDecision, origenDeDecision, registroDeDecisiones, ultimasDecisionesDeProyecto,
} from './decisiones.js';

const base = () => ({
  proyectos: [{ id: 'p-1', codigo: 'A' }, { id: 'p-2', codigo: 'B' }],
  responsables: [{ id: 'r-1', nombre: 'Ana' }, { id: 'r-2', nombre: 'Kamila' }],
  eventos: [],
  bitacora: [],
});

test('lee las líneas «Decisión:» de una nota con sus personas y fechas', () => {
  const data = base();
  data.bitacora.push({
    id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-09-21', autorId: 'r-1', reunionId: 'reu-1',
    texto: [
      '**Estado:** en campo',
      '**Decisión:** ampliar la muestra, la lleva @[Kamila](persona:r-2) al @[2 oct 2026](fecha:2026-10-02)',
      '- **Decisión:** como viñeta también cuenta',
      '**Decisión:**',
      '**Acuerdo:** los informes van los viernes',
    ].join('\n'),
  });
  data.bitacora.push({ id: 'b-0', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-09-20', reunionId: 'reu-1', texto: 'Nota previa' });

  const registro = registroDeDecisiones(data);
  assert.equal(registro.length, 2, 'la línea vacía y el acuerdo no son decisiones');
  const [primera, segunda] = registro;
  assert.equal(primera.id, 'nota:b-1:1');
  assert.equal(primera.origen, 'nota');
  assert.equal(primera.texto, 'ampliar la muestra, la lleva Kamila al 2 oct 2026');
  assert.deepEqual(primera.responsableIds, ['r-2']);
  assert.deepEqual(primera.fechas, ['2026-10-02']);
  assert.equal(primera.autorId, 'r-1');
  assert.equal(primera.entradaId, 'b-1');
  // La sesión empieza en su nota más temprana, como la lee Reuniones.
  assert.deepEqual(primera.reunion, { tipo: 'sesion', id: 'reu-1', fecha: '2026-09-20' });
  assert.equal(segunda.texto, 'como viñeta también cuenta');
  assert.deepEqual(lineasDeDecision('sin decisiones'), []);
});

test('lee las entradas de tipo decisión; si traen líneas, cuentan las líneas', () => {
  const data = base();
  data.bitacora.push(
    { id: 'b-1', proyectoId: 'p-2', tipo: 'decision', fecha: '2026-07-18', autorId: 'r-1', texto: 'Se aprueba ampliar la muestra.' },
    { id: 'b-2', proyectoId: 'p-2', tipo: 'decision', fecha: '2026-07-19', autorId: 'r-1', texto: '**Decisión:** una\n**Decisión:** otra' },
  );
  const registro = registroDeDecisiones(data);
  assert.deepEqual(registro.map((item) => item.id), ['nota:b-2:0', 'nota:b-2:1', 'bitacora:b-1']);
  const suelta = registro.at(-1);
  assert.equal(suelta.origen, 'bitacora');
  assert.equal(suelta.texto, 'Se aprueba ampliar la muestra.');
  assert.deepEqual(suelta.responsableIds, [], 'quien anotó no es por eso quien la lleva');
  assert.equal(suelta.autorId, 'r-1');
  assert.equal(suelta.reunion, null);
});

test('lee las resoluciones de actas cerradas y no duplica su entrada en la bitácora', () => {
  const data = base();
  data.eventos.push(
    {
      id: 'ev-1', fecha: '2026-09-01', estado: 'completado',
      origenComite: {
        tipo: 'cartera',
        agenda: [
          { itemId: 'i-1', proyectoId: 'p-1', titulo: 'Retraso de campo' },
          { itemId: 'i-2', proyectoId: 'p-2', titulo: 'Presupuesto' },
        ],
        acta: {
          version: 1, cerradaEn: '2026-09-03',
          resoluciones: [
            { itemId: 'i-1', estado: 'aprobada', acuerdo: 'Se reprograma el campo', responsableId: 'r-1', seguimientoFecha: null },
            { itemId: 'i-2', estado: 'diferida', acuerdo: 'Se revisa con el cliente', responsableId: 'r-2', seguimientoFecha: '2026-09-15' },
          ],
        },
      },
    },
    // Una reunión programada sin acta no aporta decisiones.
    { id: 'ev-2', fecha: '2026-09-28', estado: 'pendiente', origenComite: { tipo: 'cartera', agenda: [{ itemId: 'i-9', proyectoId: 'p-1' }] } },
  );
  data.bitacora.push(
    {
      id: 'b-9', proyectoId: 'p-1', tipo: 'decision', fecha: '2026-09-03', autorId: 'r-1',
      texto: 'Reunión de estatus · Aprobada · Retraso de campo. Acuerdo: Se reprograma el campo',
      origenComite: { eventoId: 'ev-1', itemId: 'i-1', estado: 'aprobada' },
    },
    {
      id: 'b-10', proyectoId: 'p-2', tipo: 'decision', fecha: '2026-09-03', autorId: 'r-2',
      texto: 'Reunión de estatus · Diferida · Presupuesto. Acuerdo: Se revisa con el cliente',
      seguimientoEstado: 'en_seguimiento', seguimientoFecha: '2026-09-15', seguimientoResponsableId: 'r-2',
      origenComite: { eventoId: 'ev-1', itemId: 'i-2', estado: 'diferida' },
    },
  );

  const registro = registroDeDecisiones(data);
  assert.equal(registro.length, 2, 'cada resolución cuenta una sola vez');
  assert.ok(registro.every((item) => item.origen === 'acta'));
  const diferida = registro.find((item) => item.id === 'acta:ev-1:i-2');
  assert.equal(diferida.fecha, '2026-09-03');
  assert.equal(diferida.proyectoId, 'p-2');
  assert.equal(diferida.texto, 'Se revisa con el cliente');
  assert.equal(diferida.tema, 'Presupuesto');
  assert.deepEqual(diferida.responsableIds, ['r-2']);
  assert.equal(diferida.entradaId, 'b-10', 'abre la nota que el acta dejó en la bitácora');
  assert.deepEqual(diferida.reunion, { tipo: 'estatus', id: 'ev-1', fecha: '2026-09-01' });
  assert.deepEqual(diferida.seguimiento, { estado: 'diferida', estadoLabel: 'Diferida', fecha: '2026-09-15', responsableId: 'r-2' });
});

test('una entrada de acta cuyo evento ya no está se lee igual, una vez', () => {
  const data = base();
  data.bitacora.push({
    id: 'b-9', proyectoId: 'p-1', tipo: 'decision', fecha: '2026-09-03', autorId: 'r-1',
    texto: 'Acuerdo: seguir', seguimientoEstado: 'registrado',
    origenComite: { eventoId: 'ev-x', itemId: 'i-1', estado: 'aprobada' },
  });
  const [item, ...resto] = registroDeDecisiones(data);
  assert.equal(resto.length, 0);
  assert.equal(item.origen, 'bitacora');
  assert.equal(item.reunion.tipo, 'estatus');
  assert.equal(item.seguimiento.estadoLabel, 'Aprobada');
});

test('filtra por proyecto, responsable y fecha, y ordena de la más reciente a la más antigua', () => {
  const data = base();
  data.bitacora.push(
    { id: 'b-1', proyectoId: 'p-1', tipo: 'avance', fecha: '2026-08-01', texto: '**Decisión:** vieja @[Ana](persona:r-1)' },
    { id: 'b-2', proyectoId: 'p-1', tipo: 'avance', fecha: '2026-09-10', texto: '**Decisión:** nueva @[Kamila](persona:r-2)' },
    { id: 'b-3', proyectoId: 'p-2', tipo: 'avance', fecha: '2026-09-05', texto: '**Decisión:** de otro @[Ana](persona:r-1)' },
  );
  assert.deepEqual(registroDeDecisiones(data).map((item) => item.entradaId), ['b-2', 'b-3', 'b-1']);
  assert.deepEqual(registroDeDecisiones(data, { proyectoId: 'p-1' }).map((item) => item.entradaId), ['b-2', 'b-1']);
  assert.deepEqual(registroDeDecisiones(data, { responsableId: 'r-1' }).map((item) => item.entradaId), ['b-3', 'b-1']);
  assert.deepEqual(registroDeDecisiones(data, { desde: '2026-09-01' }).map((item) => item.entradaId), ['b-2', 'b-3']);
  assert.deepEqual(ultimasDecisionesDeProyecto(data, 'p-1', { limite: 1 }).map((item) => item.entradaId), ['b-2']);
  assert.deepEqual(registroDeDecisiones(null), []);
});

test('nombra el origen en lenguaje llano', () => {
  const fmt = (fecha) => fecha.slice(5);
  assert.equal(origenDeDecision({ origen: 'acta', fecha: '2026-09-03' }, fmt), 'Acta del 09-03');
  assert.equal(origenDeDecision({ origen: 'nota', fecha: '2026-09-29', reunion: { tipo: 'sesion', fecha: '2026-09-28' } }, fmt), 'Reunión de estatus del 09-28');
  assert.equal(origenDeDecision({ origen: 'nota', fecha: '2026-08-12', reunion: null }, fmt), 'Nota del 08-12');
});

test('cada ítem bajo «Decisiones» es una decisión del registro', () => {
  const nota = '### Decisiones\n\n- muestra a 400 casos\n- piloto una semana antes @[Ana](persona:r-1)\n\notra cosa';
  const lineas = lineasDeDecision(nota);
  assert.deepEqual(lineas.map((linea) => linea.texto), ['muestra a 400 casos', 'piloto una semana antes Ana']);
  assert.deepEqual(lineas[1].responsableIds, ['r-1']);
});

test('registroDeDecisiones: una entrada de decisión separa frase y puntos, sin casillas ni sus personas (D14)', () => {
  const data = {
    bitacora: [{
      id: 'b1', tipo: 'decision', fecha: '2026-09-26', proyectoId: 'p1', autorId: 'r1', seguimientoResponsableId: 'r1',
      texto: 'Funciones del proyecto actualizadas.\n- Asignada: Coordina, Gonzalo\n- Asignada: Ejecuta, Kamila\n\n- [ ] Enviar la base — @[Kamila](persona:r2) — @[1 oct 2026](fecha:2026-10-01)',
    }],
    eventos: [],
  };
  const [item] = registroDeDecisiones(data);
  assert.equal(item.texto, 'Funciones del proyecto actualizadas.');
  assert.deepEqual(item.puntos, ['Asignada: Coordina, Gonzalo', 'Asignada: Ejecuta, Kamila']);
  assert.equal(item.texto.includes('·'), false);
  assert.deepEqual(item.responsableIds, ['r1']);
  assert.deepEqual(item.fechas, []);
});

test('lineasDeDecision: «Decisión:» en texto libre, sin negrita, también cuenta', () => {
  const lineas = lineasDeDecision('Hablamos con el cliente.\nDecisión: el informe se entrega el 20 de diciembre');
  assert.equal(lineas.length, 1);
  assert.match(lineas[0].texto, /el informe se entrega/);
});

// L8: una decisión se liga a lo que cambia con una referencia en su línea.
test('L8: ligar y quitar una pieza del plan de una línea «Decisión:»', async () => {
  const { ligarPiezaADecision, registroDeDecisiones, decisionesQueCambian } = await import('./decisiones.js');
  const texto = 'Reunión con el cliente\n- **Decisión:** postergar el piloto una semana\n- Otro punto';
  const data = (t) => ({ bitacora: [{ id: 'b1', proyectoId: 'p', fecha: '2026-12-15', tipo: 'reunion', texto: t }], eventos: [] });
  const [item] = registroDeDecisiones(data(texto));
  assert.deepEqual(item.cambia, []);
  const ligado = ligarPiezaADecision(texto, item, { clase: 'micro', id: 'm1', nombre: 'Piloto en Lima Norte' });
  assert.match(ligado, /postergar el piloto una semana @\[Piloto en Lima Norte\]\(micro:m1\)\n- Otro punto$/);
  const [despues] = registroDeDecisiones(data(ligado));
  assert.equal(despues.texto, 'postergar el piloto una semana');
  assert.deepEqual(despues.cambia, [{ clase: 'micro', id: 'm1', nombre: 'Piloto en Lima Norte' }]);
  assert.equal(decisionesQueCambian(data(ligado), { clase: 'micro', id: 'm1' }).length, 1);
  assert.equal(decisionesQueCambian(data(ligado), { clase: 'micro', id: 'otra' }).length, 0);
  assert.equal(ligarPiezaADecision(ligado, despues, { clase: 'micro', id: 'm1' }), ligado, 'ligar dos veces no duplica');
  assert.equal(ligarPiezaADecision(ligado, despues, { clase: 'micro', id: 'm1' }, { quitar: true }), texto);
});

test('L8: una entrada de tipo decisión se liga al final de su frase', async () => {
  const { ligarPiezaADecision, registroDeDecisiones } = await import('./decisiones.js');
  const texto = 'Se amplía la muestra a 400\n- con dos distritos más';
  const data = (t) => ({ bitacora: [{ id: 'b2', proyectoId: 'p', fecha: '2026-12-15', tipo: 'decision', texto: t }], eventos: [] });
  const [item] = registroDeDecisiones(data(texto));
  const ligado = ligarPiezaADecision(texto, item, { clase: 'macro', id: 'M', nombre: 'Trabajo de campo' });
  assert.equal(ligado, 'Se amplía la muestra a 400 @[Trabajo de campo](macro:M)\n- con dos distritos más');
  const [despues] = registroDeDecisiones(data(ligado));
  assert.equal(despues.texto, 'Se amplía la muestra a 400');
  assert.deepEqual(despues.cambia.map((p) => p.id), ['M']);
});

test('L8: dos decisiones con el mismo texto en una nota se ligan cada una en su línea', async () => {
  const { ligarPiezaADecision, registroDeDecisiones } = await import('./decisiones.js');
  const texto = 'Decisión: revisar la muestra\nOtro tema\nDecisión: revisar la muestra';
  const data = (t) => ({ bitacora: [{ id: 'b3', proyectoId: 'p', fecha: '2026-12-15', tipo: 'nota', texto: t }], eventos: [] });
  const [, segunda] = registroDeDecisiones(data(texto));
  const ligado = ligarPiezaADecision(texto, segunda, { clase: 'macro', id: 'M', nombre: 'Campo' });
  assert.equal(ligado, 'Decisión: revisar la muestra\nOtro tema\nDecisión: revisar la muestra @[Campo](macro:M)');
  const [primera, otra] = registroDeDecisiones(data(ligado));
  assert.deepEqual(primera.cambia, []);
  assert.deepEqual(otra.cambia.map((p) => p.id), ['M']);
});

test('L8: una viñeta bajo «### Decisiones» se liga en su línea', async () => {
  const { ligarPiezaADecision, registroDeDecisiones } = await import('./decisiones.js');
  const texto = '### Decisiones\n- cerrar el instrumento\n- cerrar el instrumento';
  const data = (t) => ({ bitacora: [{ id: 'b5', proyectoId: 'p', fecha: '2026-12-15', tipo: 'nota', texto: t }], eventos: [] });
  const [, segunda] = registroDeDecisiones(data(texto));
  const ligado = ligarPiezaADecision(texto, segunda, { clase: 'entregable', id: 'E', nombre: 'Instrumento' });
  assert.equal(ligado, '### Decisiones\n- cerrar el instrumento\n- cerrar el instrumento @[Instrumento](entregable:E)');
});

test('L8: quitar una pieza de una entrada de decisión la saca de cualquier línea', async () => {
  const { ligarPiezaADecision, registroDeDecisiones } = await import('./decisiones.js');
  const texto = 'Se amplía la muestra\n- con dos distritos @[Campo](macro:M)';
  const data = (t) => ({ bitacora: [{ id: 'b4', proyectoId: 'p', fecha: '2026-12-15', tipo: 'decision', texto: t }], eventos: [] });
  const [item] = registroDeDecisiones(data(texto));
  assert.deepEqual(item.cambia.map((p) => p.id), ['M']);
  assert.equal(ligarPiezaADecision(texto, item, { clase: 'macro', id: 'M' }), texto, 'ya ligada: no se duplica');
  const sin = ligarPiezaADecision(texto, item, { clase: 'macro', id: 'M' }, { quitar: true });
  assert.equal(sin, 'Se amplía la muestra\n- con dos distritos');
  assert.deepEqual(registroDeDecisiones(data(sin))[0].cambia, []);
});
