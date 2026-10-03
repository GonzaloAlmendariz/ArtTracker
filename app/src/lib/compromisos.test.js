import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compromisosDeCartera, compromisosDeEntrada, compromisosPorResponsable, compromisosSueltos,
  compromisosVencidos, ESTADO_COMPROMISO_LABEL, faltasDeCompromiso, tituloDeCompromiso,
} from './compromisos.js';
import { derivarEventosCalendario } from './domain.js';

const NOTA = [
  '**Estado:** el piloto cerró sin incidencias.',
  '',
  '- [ ] Enviar el informe — @[Kamila Ruiz](persona:r-2) — @[14 ago 2026](fecha:2026-08-14)',
  '- [x] Confirmar el presupuesto — @[Renzo Paz](persona:r-1)',
  '- [ ] Revisar la base sin responsable ni fecha',
].join('\n');

const entrada = (extra = {}) => ({
  id: 'e-1', tipo: 'reunion', fecha: '2026-08-10', proyectoId: 'p-1', texto: NOTA, ...extra,
});

const cartera = (extra = {}) => ({
  proyectos: [{ id: 'p-1', nombre: 'Encuesta', codigo: 'SAT', color: '#0ea5e9', estado: 'ejecucion' }],
  responsables: [{ id: 'r-1', nombre: 'Renzo Paz' }, { id: 'r-2', nombre: 'Kamila Ruiz' }],
  bitacora: [entrada()],
  macros: [], micros: [], eventos: [], ...extra,
});

test('un compromiso lee de su propia línea quién lo asume y para cuándo', () => {
  const [primero, segundo, tercero] = compromisosDeEntrada(entrada());

  assert.equal(primero.fecha, '2026-08-14');
  assert.deepEqual(primero.responsableIds, ['r-2']);
  assert.equal(primero.completada, false);
  // La etiqueta es lo que se muestra fuera de la nota: sin tokens a la vista.
  assert.equal(primero.etiqueta, 'Enviar el informe — Kamila Ruiz — 14 ago 2026');
  // El título es solo la acción: quién y cuándo se muestran aparte.
  assert.equal(primero.titulo, 'Enviar el informe');

  assert.equal(segundo.completada, true);
  assert.deepEqual(segundo.responsableIds, ['r-1']);
  assert.equal(segundo.fecha, null);

  assert.equal(tercero.fecha, null);
  assert.deepEqual(tercero.responsableIds, []);
});

test('el índice del compromiso es el mismo que usa la bitácora para marcarlo', () => {
  // `alternarCompromiso` cuenta las casillas a lo largo de todo el texto; si
  // esta numeración se separara, marcar desde el calendario tacharía otra línea.
  assert.deepEqual(compromisosDeEntrada(entrada()).map((item) => item.indice), [0, 1, 2]);
  assert.deepEqual(
    compromisosDeEntrada(entrada()).map((item) => item.id),
    ['compromiso:e-1:0', 'compromiso:e-1:1', 'compromiso:e-1:2'],
  );
});

test('una entrada sin casillas no produce compromisos', () => {
  assert.deepEqual(compromisosDeEntrada({ id: 'e-9', texto: '## Solo un título\n\n- una viñeta' }), []);
  assert.deepEqual(compromisosDeEntrada({ id: 'e-9', texto: '' }), []);
  assert.deepEqual(compromisosDeEntrada(null), []);
});

test('los filtros de cartera separan abiertos y anclados a un día', () => {
  const datos = cartera();
  assert.equal(compromisosDeCartera(datos).length, 3);
  assert.equal(compromisosDeCartera(datos, { soloAbiertos: true }).length, 2);
  assert.equal(compromisosDeCartera(datos, { conFecha: true }).length, 1);
  assert.deepEqual(compromisosDeCartera({}, { soloAbiertos: true }), []);
});

test('lo comprometido por persona se ordena por fecha y deja al final lo que no la tiene', () => {
  const datos = cartera({
    bitacora: [entrada(), entrada({
      id: 'e-2',
      texto: [
        '- [ ] Cerrar la muestra — @[Kamila Ruiz](persona:r-2) — @[12 ago 2026](fecha:2026-08-12)',
        '- [ ] Coordinar la capacitación — @[Kamila Ruiz](persona:r-2)',
      ].join('\n'),
    })],
  });
  const porPersona = compromisosPorResponsable(datos);

  assert.deepEqual(porPersona.get('r-2').map((item) => item.fecha), ['2026-08-12', '2026-08-14', null]);
  // Renzo solo tenía uno y estaba cumplido: no arrastra pendientes.
  assert.equal(porPersona.has('r-1'), false);
});

test('los vencidos son los que ya pasaron y siguen sin marcar', () => {
  const datos = cartera();
  assert.deepEqual(compromisosVencidos(datos, '2026-08-20').map((item) => item.fecha), ['2026-08-14']);
  assert.deepEqual(compromisosVencidos(datos, '2026-08-14'), [], 'el mismo día todavía no vence');
  assert.deepEqual(compromisosVencidos(datos, '2026-08-01'), []);
});

// --- Proyección al calendario ---------------------------------------------

const compromisosEnCalendario = (datos) =>
  derivarEventosCalendario(datos).filter((item) => item.sourceKind === 'compromiso');

test('un compromiso con fecha llega al calendario con su dueño y el color del proyecto', () => {
  const [item, ...resto] = compromisosEnCalendario(cartera());

  assert.equal(resto.length, 0, 'solo el que tiene fecha y sigue abierto');
  assert.equal(item.fechaInicio, '2026-08-14');
  assert.equal(item.fechaFin, '2026-08-14');
  assert.equal(item.todoElDia, true);
  assert.equal(item.proyectoId, 'p-1');
  assert.equal(item.color, '#0ea5e9');
  assert.deepEqual(item.responsableIds, ['r-2']);
  assert.equal(item.titulo, 'Enviar el informe');
  assert.equal(item.compromisoIndice, 0, 'para poder marcarlo desde el calendario');
});

test('marcar un compromiso lo retira del calendario, sin borrar nada', () => {
  const cumplido = cartera({
    bitacora: [entrada({ texto: NOTA.replace('- [ ] Enviar el informe', '- [x] Enviar el informe') })],
  });
  assert.deepEqual(compromisosEnCalendario(cumplido), []);
});

test('el calendario no inventa fechas para los compromisos que no la tienen', () => {
  const sinFecha = cartera({
    bitacora: [entrada({ texto: '- [ ] Algo pendiente — @[Kamila Ruiz](persona:r-2)' })],
  });
  assert.deepEqual(compromisosEnCalendario(sinFecha), []);
});

test('un proyecto finalizado deja de proyectar sus compromisos', () => {
  const finalizado = cartera({
    proyectos: [{ id: 'p-1', nombre: 'Encuesta', codigo: 'SAT', color: '#0ea5e9', estado: 'finalizado' }],
  });
  assert.deepEqual(compromisosEnCalendario(finalizado), []);
});

test('la agenda existente no se altera por la llegada de los compromisos', () => {
  // Sin compromisos con fecha, la proyección tiene que ser exactamente la misma
  // que antes: esta capa suma, no reescribe.
  const sinCompromisos = cartera({ bitacora: [] });
  const conCompromisos = cartera();
  const otros = (datos) => derivarEventosCalendario(datos)
    .filter((item) => item.sourceKind !== 'compromiso').map((item) => item.id);

  assert.deepEqual(otros(conCompromisos), otros(sinCompromisos));
});

// Así se escribe un acta real: la mitad de los plazos no son un día y a veces
// el dueño es el equipo entero. El cierre se anota en la misma línea.
const ACTA = [
  '- [ ] Testear el redireccionamiento final @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)',
  '- [ ] Verificar la fecha de los comunicados @[Listo · 25 ago](estado:listo@2026-08-25)',
  '- [ ] Revisar el instrumento @[Sin asignar](responsable:sin-asignar) @[Sin fecha](plazo:sin-fecha)',
  '- [ ] Cerrar la versión con el profesor @[Kamila Ruiz](persona:r-2) @[Tras la reunión](plazo:tras-reunion)',
  '- [ ] Enviar el cuestionario @[Esperando · 25 ago](estado:esperando@2026-08-25)',
].join('\n');

test('un plazo «esta semana» llega al calendario el viernes de la semana de la nota', () => {
  // Nota del lunes 17 de agosto: «esta semana» es el viernes 21.
  const [semana] = compromisosDeEntrada(entrada({ texto: ACTA, fecha: '2026-08-17' }));
  assert.equal(semana.plazo, 'esta-semana');
  assert.equal(semana.fecha, '2026-08-21');
  assert.equal(semana.responsableColectivo, 'equipo');
  assert.deepEqual(semana.responsableIds, []);
  assert.equal(semana.etiqueta, 'Testear el redireccionamiento final Equipo Esta semana');

  const eventos = derivarEventosCalendario(cartera({ bitacora: [entrada({ texto: ACTA, fecha: '2026-08-17' })] }));
  const enCalendario = eventos.find((evento) => evento.id === semana.id);
  assert.equal(enCalendario?.fechaInicio, '2026-08-21');
});

test('un cierre anotado en la línea cierra el compromiso aunque la casilla siga vacía', () => {
  const [, listo, , , esperando] = compromisosDeEntrada(entrada({ texto: ACTA, fecha: '2026-08-17' }));
  assert.equal(listo.completada, true);
  assert.deepEqual(listo.cierre, { valor: 'listo', fecha: '2026-08-25' });
  // «Esperando» matiza, no cierra.
  assert.equal(esperando.completada, false);
  assert.equal(esperando.cierre.valor, 'esperando');
  const abiertos = compromisosDeCartera(cartera({ bitacora: [entrada({ texto: ACTA, fecha: '2026-08-17' })] }), { soloAbiertos: true });
  assert.equal(abiertos.some((compromiso) => compromiso.id === listo.id), false);
});

test('los plazos sin día y los dueños declarados como faltantes no se inventan una fecha', () => {
  const [, , suelto, trasReunion] = compromisosDeEntrada(entrada({ texto: ACTA, fecha: '2026-08-17' }));
  assert.equal(suelto.fecha, null);
  assert.equal(suelto.plazo, 'sin-fecha');
  assert.equal(suelto.responsableColectivo, 'sin-asignar');
  assert.equal(trasReunion.fecha, null);
  assert.equal(trasReunion.plazo, 'tras-reunion');
  assert.deepEqual(trasReunion.responsableIds, ['r-2']);
});

test('lo que el acta deja sin dueño o sin cuándo queda a la vista, y nada más', () => {
  const [semana, listo, suelto, trasReunion, esperando] = compromisosDeEntrada(entrada({ texto: ACTA, fecha: '2026-08-17' }));
  // «Equipo» es un dueño y «esta semana» un cuándo: no están sueltos.
  assert.deepEqual(faltasDeCompromiso(semana), []);
  // Lo cumplido ya no espera nada.
  assert.deepEqual(faltasDeCompromiso(listo), []);
  // «Sin asignar» y «Sin fecha» se aceptan al escribir, pero siguen faltando.
  assert.deepEqual(faltasDeCompromiso(suelto), ['sin responsable', 'sin plazo']);
  // «Tras la reunión» es un cuándo real: depende de otra cosa, no de nadie.
  assert.deepEqual(faltasDeCompromiso(trasReunion), []);
  assert.deepEqual(faltasDeCompromiso(esperando), ['sin responsable', 'sin plazo']);

  const sueltos = compromisosSueltos([entrada({ texto: ACTA, fecha: '2026-08-17' })]);
  assert.deepEqual(sueltos.map((item) => item.id), [suelto.id, esperando.id]);
  assert.deepEqual(sueltos[0].faltas, ['sin responsable', 'sin plazo']);
});

test('«esta semana» anotado en fin de semana apunta al viernes que viene, no al que pasó', async () => {
  const { viernesDeLaSemana } = await import('./compromisos.js');
  assert.equal(viernesDeLaSemana('2026-09-27'), '2026-10-02'); // domingo
  assert.equal(viernesDeLaSemana('2026-09-26'), '2026-10-02'); // sábado
  assert.equal(viernesDeLaSemana('2026-09-25'), '2026-09-25'); // viernes: el mismo día
  assert.equal(viernesDeLaSemana('2026-09-21'), '2026-09-25'); // lunes
});

test('Equipo no cuenta los compromisos abiertos de un proyecto finalizado', () => {
  const data = {
    proyectos: [{ id: 'p-1', estado: 'activo' }, { id: 'p-2', estado: 'finalizado' }],
    bitacora: [
      { id: 'b-1', proyectoId: 'p-1', fecha: '2026-09-21', texto: '- [ ] Revisar @[Ana](persona:r-1)' },
      { id: 'b-2', proyectoId: 'p-2', fecha: '2026-09-21', texto: '- [ ] Cerrar @[Ana](persona:r-1)' },
    ],
  };
  assert.deepEqual(compromisosPorResponsable(data).get('r-1').map((c) => c.proyectoId), ['p-1']);
});

test('el título conserva las referencias que van dentro de la frase', () => {
  assert.equal(
    tituloDeCompromiso('Para el @[30 set 2026](fecha:2026-09-30) a @[Kamila](persona:r-2) queda pendiente tener la codificación'),
    'Para el 30 set 2026 a Kamila queda pendiente tener la codificación',
  );
  assert.equal(
    tituloDeCompromiso('Preguntarle a @[Renzo Paz](persona:r-1) por cómo va el campo'),
    'Preguntarle a Renzo Paz por cómo va el campo',
  );
  // Aparte, al final o entre rayas, se siguen quitando.
  assert.equal(tituloDeCompromiso('Enviar el informe @[Kamila](persona:r-2) @[14 ago](fecha:2026-08-14)'), 'Enviar el informe');
});

test('una referencia que cierra la frase pero la pide la palabra anterior se queda', () => {
  // El caso real: sin la fecha quedaba «…, para el — .».
  assert.equal(
    tituloDeCompromiso('@[Gonzalo](persona:r-1) Enviar a CCSS el correo con el cambio de metodología, para el @[30 set](fecha:2026-09-30).'),
    'Enviar a CCSS el correo con el cambio de metodología, para el 30 set.',
  );
  assert.equal(tituloDeCompromiso('Mandar la base a @[Kamila](persona:r-2)'), 'Mandar la base a Kamila');
  assert.equal(tituloDeCompromiso('Llamar a @[Renzo](persona:r-1) @[2 oct](fecha:2026-10-02)'), 'Llamar a Renzo');
  // Si no la pide, se quita sin dejar la raya colgando antes del punto.
  assert.equal(tituloDeCompromiso('Revisar el informe @[30 set](fecha:2026-09-30).'), 'Revisar el informe.');
  assert.equal(tituloDeCompromiso('Revisar el informe @[30 set](fecha:2026-09-30), luego enviarlo'), 'Revisar el informe, luego enviarlo');
  assert.equal(tituloDeCompromiso('Enviar el informe (@[Kamila](persona:r-2))'), 'Enviar el informe');
});

test('una persona que abre una oración o un paréntesis a media línea se queda', () => {
  assert.equal(
    tituloDeCompromiso('Stefano está en otro proyecto. @[Ulises](persona:r-3) va a encargarse de las aulas'),
    'Stefano está en otro proyecto. Ulises va a encargarse de las aulas',
  );
  assert.equal(
    tituloDeCompromiso('Reunirse con el ingeniero para que podamos ( @[Kamila](persona:r-2) y @[Gonzalo](persona:r-1) ) aclararle los puntos'),
    'Reunirse con el ingeniero para que podamos (Kamila y Gonzalo) aclararle los puntos',
  );
  // El espacio escrito antes del punto no se arrastra al título.
  assert.equal(
    tituloDeCompromiso('Tener la versión final para el @[2 oct](fecha:2026-10-02) . Luego la aprobación'),
    'Tener la versión final para el 2 oct. Luego la aprobación',
  );
});

test('una persona nombrada dos veces en la misma línea cuenta una sola vez', () => {
  const data = {
    proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion' }],
    bitacora: [{ id: 'b1', proyectoId: 'p1', fecha: '2026-09-29', texto: '- [ ] @[Kamila](persona:r-2) revisa la base y luego @[Kamila](persona:r-2) coordina con el ingeniero' }],
  };
  const [compromiso] = compromisosDeCartera(data);
  assert.deepEqual(compromiso.responsableIds, ['r-2']);
  assert.equal(compromisosPorResponsable(data).get('r-2').length, 1);
});

test('un acuerdo que pasó al plan como micro deja de estar abierto', () => {
  const texto = [
    '**Acuerdos:**',
    '- [ ] @[Ulises](persona:r-uli) finalizar PPT de casos de burla',
    '- [ ] @[Ulises](persona:r-uli) finalizar bitácora de campo',
  ].join('\n');
  const data = {
    proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion' }],
    bitacora: [{ id: 'b1', proyectoId: 'p1', fecha: '2026-09-29', texto }],
    micros: [{ id: 'mi1', proyectoId: 'p1', nombre: 'Finalizar PPT de casos de burla', origen: { entradaId: 'b1', linea: 1 } }],
    macros: [],
  };
  const todos = compromisosDeCartera(data);
  assert.deepEqual(todos.map((c) => c.linea), [1, 2]);
  assert.deepEqual(todos[0].enPlan, { kind: 'micro', id: 'mi1', nombre: 'Finalizar PPT de casos de burla' });
  assert.deepEqual(compromisosDeCartera(data, { soloAbiertos: true }).map((c) => c.linea), [2]);
  assert.equal(compromisosPorResponsable(data).get('r-uli').length, 1);
});

test('una fecha escrita a mano da su día al compromiso: calendario, vencidos y ya no falta el plazo', () => {
  const texto = [
    '- [ ] @[Gonzalo](persona:r-1) Enviar el correo a CCSS 30sept',
    '- [ ] Revisar la base con @[Kamila](persona:r-2) el viernes',
    '- [ ] Llamar a Sabina @[2 oct](fecha:2026-10-02), no el 30 set',
    '- [ ] Ordenar la carpeta del proyecto',
  ].join('\n');
  const entrada = { id: 'b1', proyectoId: 'p1', fecha: '2026-09-29', texto };
  const [correo, base, llamada, carpeta] = compromisosDeEntrada(entrada);
  assert.deepEqual([correo.fecha, correo.fechaEscrita], ['2026-09-30', '30sept']);
  assert.equal(base.fecha, '2026-10-02', 'el viernes de la semana de la nota');
  assert.deepEqual([llamada.fecha, llamada.fechaEscrita], ['2026-10-02', undefined], 'la ficha manda');
  assert.equal(carpeta.fecha, null);
  assert.deepEqual(faltasDeCompromiso(correo), []);
  const data = { proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion' }], bitacora: [entrada], macros: [], micros: [], responsables: [], eventos: [] };
  assert.deepEqual(compromisosVencidos(data, '2026-10-01').map((c) => c.fechaEscrita), ['30sept']);
  assert.ok(derivarEventosCalendario(data).some((e) => e.sourceKind === 'compromiso' && e.fechaInicio === '2026-09-30'));
});

test('un compromiso dice su estado como una micro: pendiente, en curso, en espera o hecho', () => {
  const texto = [
    '- [ ] Llamar a Sabina',
    '- [ ] Codificar la base @[En curso 1 oct](estado:en-curso@2026-10-01)',
    '- [ ] Respuesta de la municipalidad @[Esperando 1 oct](estado:esperando@2026-10-01)',
    '- [ ] Subir el informe @[Bloqueado 1 oct](estado:bloqueado@2026-10-01)',
    '- [ ] Revisar tablas @[Listo 1 oct](estado:listo@2026-10-01)',
    '- [x] Enviar el acta',
  ].join('\n');
  const estados = compromisosDeEntrada({ id: 'b1', fecha: '2026-10-01', texto }).map((c) => c.estado);
  assert.deepEqual(estados, ['pendiente', 'en_curso', 'en_espera', 'en_espera', 'hecha', 'hecha']);
  assert.deepEqual(estados.map((e) => ESTADO_COMPROMISO_LABEL[e]), ['Pendiente', 'En curso', 'En espera', 'En espera', 'Hecho', 'Hecho']);
  assert.equal(compromisosDeEntrada({ id: 'b1', fecha: '2026-10-01', texto })[2].etiquetaSinEstado, 'Respuesta de la municipalidad', 'sin repetir el estado');
  const data = { proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion' }], bitacora: [{ id: 'b2', proyectoId: 'p1', fecha: '2026-10-01', texto: '- [ ] Subir el informe @[2 oct](fecha:2026-10-02) @[Esperando 1 oct](estado:esperando@2026-10-01)' }], macros: [], micros: [], responsables: [], eventos: [] };
  assert.equal(derivarEventosCalendario(data).find((e) => e.sourceKind === 'compromiso').estado, 'en_espera', 'el calendario dice lo mismo');
});
