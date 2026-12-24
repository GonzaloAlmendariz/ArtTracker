import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agruparCanales, claveDeMensaje, conPendientes, mensajeProvisional, mezclarMensajes, nombreDeAutor,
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

test('aviso del riel: urgentes en su grupo y, en el chat, lo dirigido a uno', async () => {
  const { avisoDeGrupo, cifraDeAviso } = await import('./chat.js');
  assert.equal(avisoDeGrupo({ id: 'chat' }, { paraMiChat: 0 }), null);
  assert.deepEqual(avisoDeGrupo({ id: 'chat' }, { paraMiChat: 3 }), { total: 3, que: 'mensajes para ti' });
  assert.equal(avisoDeGrupo({ id: 'chat' }, { paraMiChat: 1 }).que, 'mensaje para ti');
  assert.equal(avisoDeGrupo({ id: 'hoy', conAviso: true }, { urgentes: { total: 2 }, paraMiChat: 5 }).total, 2);
  assert.equal(avisoDeGrupo({ id: 'notas' }, { urgentes: { total: 2 }, paraMiChat: 5 }), null);
  assert.equal(cifraDeAviso(120), '99+');
  assert.equal(cifraDeAviso(7), '7');
});

test('el mensaje provisional cede su lugar al del servidor con la misma clave', () => {
  const yo = { personaId: 'p1', nombre: 'Ana' };
  const previo = [{ id: 'a', canal: 'c', en: '2026-12-18T01:00:00.000Z', autorId: 'p2', texto: 'hola' }];
  const local = mensajeProvisional({ canal: 'c', texto: 'ok', yo, marca: 'nota', ahora: new Date('2026-12-18T02:00:00Z') });
  assert.equal(local.provisional, true);
  assert.equal(local.marca, 'nota');
  assert.equal(conPendientes(previo, [local]).length, 2);
  const real = { id: 'srv-1', envio: local.id, canal: 'c', en: '2026-12-18T02:00:01.000Z', autorId: 'p1', texto: 'ok' };
  const final = conPendientes(mezclarMensajes(previo, [real]), [local]);
  assert.deepEqual(final.map((m) => m.id), ['a', 'srv-1']);
  assert.equal(claveDeMensaje(final[1]), claveDeMensaje(local));
  // Otro mensaje con el mismo texto no ocupa el lugar del que falta enviar.
  assert.equal(conPendientes([...previo, { ...real, envio: 'otra-clave' }], [local]).length, 3);
});

test('lo que no se había leído: el primero de otras personas después de lo último leído', async () => {
  const { primeroSinLeer, agruparMensajes: agrupar } = await import('./chat.js');
  const m = (id, autorId, min) => ({ id, autorId, texto: id, en: `2026-12-23T10:0${min}:00.000Z` });
  const lista = [m('a', 'u1', 0), m('b', 'u1', 1), m('c', 'yo', 2), m('d', 'u2', 3)];
  const propio = (x) => x.autorId === 'yo';
  assert.equal(primeroSinLeer(lista, null, { esPropio: propio }), null);
  assert.equal(primeroSinLeer(lista, lista[0].en, { esPropio: propio }), 'b');
  assert.equal(primeroSinLeer(lista, lista[1].en, { esPropio: propio }), 'd');
  // Si falta cargar dónde empieza, no se inventa el lugar.
  const antes = '2026-12-23T09:00:00.000Z';
  assert.equal(primeroSinLeer(lista, antes, { esPropio: propio, hayMas: true }), null);
  assert.equal(primeroSinLeer(lista, antes, { esPropio: propio }), 'a');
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
