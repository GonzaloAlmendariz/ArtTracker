import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agruparCanales, claveDeMensaje, conciliarMensajes, mensajeProvisional, mezclarMensajes, nombreDeAutor, quitarMensaje, totalNoLeidos,
} from './chat.js';

test('mezclar une por id, el borrado reemplaza y ordena por fecha', () => {
  const a = { id: 'm1', en: '2026-12-15T10:00:00.000Z', texto: 'Hola' };
  const b = { id: 'm2', en: '2026-12-15T09:00:00.000Z', texto: 'Antes' };
  const borrado = { ...a, texto: '', borradoEn: '2026-12-15T11:00:00.000Z' };
  assert.deepEqual(mezclarMensajes([a], [b, borrado]).map((m) => [m.id, m.texto]), [['m2', 'Antes'], ['m1', '']]);
});

test('los canales se agrupan sin grupos vacíos y los no leídos se suman', () => {
  const canales = [{ id: 'general', tipo: 'general', noLeidos: 2 }, { id: 'p:1', tipo: 'proyecto', noLeidos: 1 }];
  assert.deepEqual(agruparCanales(canales).map((g) => g.id), ['general', 'proyecto']);
  assert.equal(totalNoLeidos(canales), 3);
});

test('el autor sale de la persona, de la sesión o del nombre guardado', () => {
  const ctx = { yo: { personaId: 'r1', nombre: 'Ana' }, personas: [{ id: 'r2', nombre: 'Luis' }] };
  assert.equal(nombreDeAutor({ autorId: 'r1' }, ctx), 'Ana');
  assert.equal(nombreDeAutor({ autorId: 'r2' }, ctx), 'Luis');
  assert.equal(nombreDeAutor({ autorNombre: 'Coordinación' }, ctx), 'Coordinación');
});

test('iniciales y vista previa', async () => {
  const { iniciales, vistaPrevia } = await import('./chat.js');
  assert.equal(iniciales('Diana Rivas Soto'), 'DS');
  assert.equal(iniciales('equipo'), 'E');
  assert.equal(iniciales(''), '?');
  const estado = { yo: { personaId: 'p1', nombre: 'Ana' }, personas: [{ id: 'p2', nombre: 'Luis Pérez' }] };
  assert.equal(vistaPrevia({ tipo: 'general', ultimo: { autorId: 'p2', texto: 'Hola\n equipo' } }, estado), 'Luis: Hola equipo');
  assert.equal(vistaPrevia({ tipo: 'general', ultimo: { autorId: 'p1', texto: 'ok' } }, estado), 'Tú: ok');
  assert.equal(vistaPrevia({ tipo: 'directo', ultimo: { autorId: 'p2', texto: 'ok' } }, estado), 'ok');
  assert.equal(vistaPrevia({ tipo: 'directo' }, estado), 'Escribe el primer mensaje');
  assert.equal(vistaPrevia({ tipo: 'general', ultimo: { autorId: 'p2', texto: 'x', borradoEn: 'y' } }, estado), 'Mensaje borrado');
});

test('canales recientes y mensajes agrupados', async () => {
  const { canalesRecientes, agruparMensajes } = await import('./chat.js');
  const orden = canalesRecientes([
    { id: 'd:a+b', tipo: 'directo', nombre: 'B' },
    { id: 'p:1', tipo: 'proyecto', nombre: 'Uno', ultimo: { en: '2026-12-15T10:00:00Z' } },
    { id: 'general', tipo: 'general', nombre: 'General' },
  ]).map((c) => c.id);
  assert.deepEqual(orden, ['p:1', 'general', 'd:a+b']);
  const conUrgente = canalesRecientes([
    { id: 'p:1', tipo: 'proyecto', nombre: 'Uno', ultimo: { en: '2026-12-15T10:00:00Z' } },
    { id: 'd:a+b', tipo: 'directo', nombre: 'B', urgentes: 1, ultimo: { en: '2026-12-15T09:00:00Z' } },
  ]).map((c) => c.id);
  assert.deepEqual(conUrgente, ['d:a+b', 'p:1'], 'lo urgente sin leer va primero');
  const grupos = agruparMensajes([
    { id: '1', autorId: 'a', en: '2026-12-15T10:00:00Z' },
    { id: '2', autorId: 'a', en: '2026-12-15T10:03:00Z' },
    { id: '3', autorId: 'b', en: '2026-12-15T10:04:00Z' },
    { id: '4', autorId: 'b', en: '2026-12-15T10:20:00Z' },
  ]);
  assert.deepEqual(grupos.map((g) => g.mensajes.map((m) => m.id)), [['1', '2'], ['3'], ['4']]);
});

test('fechas del chat: hoy, ayer y fecha', async () => {
  const { etiquetaDeDia, cuandoEnLista } = await import('./chat.js');
  assert.equal(etiquetaDeDia('2026-12-15', '2026-12-15'), 'Hoy');
  assert.equal(etiquetaDeDia('2026-12-14', '2026-12-15'), 'Ayer');
  assert.match(etiquetaDeDia('2026-12-10', '2026-12-15'), /^Jueves 10/);
  const d = new Date(2026, 11, 14, 9, 30);
  assert.equal(cuandoEnLista(d.toISOString(), '2026-12-15'), 'Ayer');
  assert.match(cuandoEnLista(new Date(2026, 11, 15, 9, 30).toISOString(), '2026-12-15'), /9:30/);
});

test('aviso del riel: urgentes en su grupo y, en el chat, los no leídos', async () => {
  const { avisoDeGrupo, cifraDeAviso } = await import('./chat.js');
  assert.equal(avisoDeGrupo({ id: 'chat' }, { noLeidosChat: 0 }), null);
  assert.deepEqual(avisoDeGrupo({ id: 'chat' }, { noLeidosChat: 3 }), { total: 3, que: 'mensajes sin leer' });
  assert.equal(avisoDeGrupo({ id: 'chat' }, { noLeidosChat: 1 }).que, 'mensaje sin leer');
  assert.equal(avisoDeGrupo({ id: 'hoy', conAviso: true }, { urgentes: { total: 2 }, noLeidosChat: 5 }).total, 2);
  assert.equal(avisoDeGrupo({ id: 'notas' }, { urgentes: { total: 2 }, noLeidosChat: 5 }), null);
  assert.equal(cifraDeAviso(120), '99+');
  assert.equal(cifraDeAviso(7), '7');
});

test('el mensaje provisional se reemplaza por el del servidor con la misma clave', () => {
  const yo = { personaId: 'p1', nombre: 'Ana' };
  const previo = [{ id: 'a', canal: 'c', en: '2026-12-18T01:00:00.000Z', autorId: 'p2', texto: 'hola' }];
  const local = mensajeProvisional({ canal: 'c', texto: 'qué tal ', yo, marca: 'nota', ahora: new Date('2026-12-18T02:00:00Z') });
  assert.equal(local.provisional, true);
  assert.equal(local.marca, 'nota');
  const conLocal = conciliarMensajes(previo, [local]);
  assert.equal(conLocal.length, 2);
  const real = { id: 'srv-1', canal: 'c', en: '2026-12-18T02:00:01.000Z', autorId: 'p1', texto: 'qué tal' };
  const final = conciliarMensajes(conLocal, [real]);
  assert.equal(final.length, 2);
  assert.equal(final[1].id, 'srv-1');
  assert.equal(claveDeMensaje(final[1]), local.id);
  assert.equal(final[1].provisional, undefined);
  // Llega otra vez (respuesta del envío después del canal en vivo): no duplica y conserva la clave.
  const otraVez = conciliarMensajes(final, [real]);
  assert.equal(otraVez.length, 2);
  assert.equal(claveDeMensaje(otraVez[1]), local.id);
  // Un mensaje de otra persona no ocupa el lugar del provisional.
  const ajeno = conciliarMensajes(conLocal, [{ ...real, id: 'srv-2', autorId: 'p2' }]);
  assert.equal(ajeno.length, 3);
  assert.equal(quitarMensaje(conLocal, local.id).length, 1);
});

test('una reacción o un borrado conservan la clave del mensaje que fue provisional', () => {
  const lista = [{ id: 'srv-1', claveLocal: 'local-1', canal: 'c', en: '2026-12-18T02:00:00.000Z', texto: 'hola' }];
  const conReaccion = mezclarMensajes(lista, [{ id: 'srv-1', canal: 'c', en: '2026-12-18T02:00:00.000Z', texto: 'hola', reacciones: [{ emoji: '👍' }] }]);
  assert.equal(conReaccion[0].claveLocal, 'local-1');
  assert.equal(conReaccion[0].reacciones.length, 1);
});

test('si una recarga trajo el mensaje real antes que la respuesta del envío, el provisional se quita igual', () => {
  const yo = { personaId: 'p1', nombre: 'Ana' };
  const local = mensajeProvisional({ canal: 'c', texto: 'hola', yo, ahora: new Date('2026-12-18T02:00:00Z') });
  const real = { id: 'srv-9', canal: 'c', en: '2026-12-18T02:00:01.000Z', autorId: 'p1', texto: 'hola' };
  // La recarga concilia: el provisional ya cede su lugar.
  const recargada = conciliarMensajes([local], [real]);
  assert.equal(recargada.length, 1);
  // Aunque la recarga hubiera mezclado sin conciliar, la respuesta con deId lo quita.
  const mezclada = mezclarMensajes([local], [real]);
  assert.equal(mezclada.length, 2);
  const final = conciliarMensajes(mezclada, [real], { deId: local.id });
  assert.equal(final.length, 1);
  assert.equal(claveDeMensaje(final[0]), local.id);
});

test('un mensaje viejo con el mismo texto no ocupa el lugar del provisional', () => {
  const yo = { personaId: 'p1', nombre: 'Ana' };
  const local = mensajeProvisional({ canal: 'c', texto: 'ok', yo, ahora: new Date('2026-12-18T02:00:00Z') });
  const viejo = { id: 'srv-1', canal: 'c', en: '2026-12-17T10:00:00.000Z', autorId: 'p1', texto: 'ok' };
  assert.equal(conciliarMensajes([local], [viejo]).length, 2);
  // Y uno que ya estaba en la lista tampoco.
  assert.equal(conciliarMensajes([viejo, local], [{ ...viejo, en: '2026-12-18T02:00:00.000Z' }]).length, 2);
});

test('lo que no se había leído: el primero de otras personas, contando desde el final', async () => {
  const { primeroSinLeer, agruparMensajes: agrupar } = await import('./chat.js');
  const m = (id, autorId, min) => ({ id, autorId, texto: id, en: `2026-12-23T10:0${min}:00.000Z` });
  const lista = [m('a', 'u1', 0), m('b', 'u1', 1), m('c', 'yo', 2), m('d', 'u2', 3)];
  const propio = (x) => x.autorId === 'yo';
  assert.equal(primeroSinLeer(lista, 0, propio), null);
  assert.equal(primeroSinLeer(lista, 2, propio), 'b');
  assert.equal(primeroSinLeer(lista, 9, propio), 'a');
  assert.deepEqual(agrupar(lista, { corte: 'b' }).map((g) => g.mensajes.map((x) => x.id)), [['a'], ['b'], ['c'], ['d']]);
});

test('buscar en la lista: conversaciones y personas a las que aún no se escribe', async () => {
  const { buscarConversaciones } = await import('./chat.js');
  const canales = [{ id: 'general', nombre: 'General' }, { id: 'd:1', nombre: 'Andrés Díaz' }];
  const personas = [{ id: '1', nombre: 'Andrés Díaz', canal: 'd:1' }, { id: '2', nombre: 'Andrea Torres', canal: 'd:2' }];
  const r = buscarConversaciones('andre', { canales, personas });
  assert.deepEqual([r.canales.map((c) => c.id), r.personas.map((p) => p.id)], [['d:1'], ['2']]);
  assert.equal(buscarConversaciones('', { canales, personas }).canales.length, 2);
  assert.equal(buscarConversaciones('z', { canales, personas }).canales.length, 0);
});
