import test from 'node:test';
import assert from 'node:assert/strict';
import { esParaMi, esperaConfirmacion, sinMiNombre, totalParaMi } from './chat-para-mi.js';
import { canalesRecientes, vistaPrevia } from './chat.js';
import { paraEditar, sePuedeEditar } from './chat-editar.js';
import { textoConPiezas } from './chat-piezas.js';
import { conDiasDichos } from './chat-dias-dichos.js';

const hugo = { personaId: 'h', aCargo: ['p1'] };

test('es para uno un directo, su nombre con @, una respuesta, un recordatorio o un estado de su proyecto', () => {
  const m = (texto, mas = {}) => ({ canal: 'p:p1', texto, ...mas });
  assert.equal(esParaMi(m('Ya subí la base'), hugo), false);
  assert.equal(esParaMi(m('Le pedí a Hugo la lista'), hugo), false, 'un nombre sin @ puede solo mencionarla');
  assert.equal(esParaMi(m('@[Hugo](persona:h) ¿la revisas?'), hugo), true);
  assert.equal(esParaMi(m('Hola', { canal: 'd:a+h' }), hugo), true);
  assert.equal(esParaMi(m('Sí', {}), { ...hugo, respondeAMio: true }), true);
  assert.equal(esParaMi(m('Pendiente', { recordatorio: { para: ['h'] } }), hugo), true);
  assert.equal(esParaMi(m('/estado '), hugo), true);
  assert.equal(esParaMi(m('/estado ', { canal: 'p:p2' }), hugo), false);
  assert.equal(esParaMi(m('@[Hugo](persona:h) entregó', { aviso: true }), hugo), false, 'un aviso del trabajo no le habla a nadie');
});

test('un recordatorio leído cuenta hasta confirmar o hasta que pasa su fecha', () => {
  const r = { para: ['h'], items: [{ personaId: 'h', fecha: '2026-12-24' }], confirmaron: {} };
  assert.equal(esperaConfirmacion(r, 'h', '2026-12-24'), true);
  assert.equal(esperaConfirmacion(r, 'h', '2026-12-25'), false);
  assert.equal(esperaConfirmacion({ ...r, confirmaron: { h: 'x' } }, 'h', '2026-12-23'), false);
});

test('la lista pone primero lo dirigido a uno y muestra ese mensaje sin su nombre', () => {
  const canales = [
    { id: 'p:1', tipo: 'proyecto', nombre: 'Uno', noLeidos: 4, ultimo: { en: '2026-12-15T10:00:00Z', texto: 'x' } },
    { id: 'p:2', tipo: 'proyecto', nombre: 'Dos', noLeidos: 9, paraMi: 1, mio: { en: '2026-12-15T08:00:00Z', autorId: 'd', texto: '@[Hugo](persona:h), ¿puedes revisar?' }, ultimo: { en: '2026-12-15T09:00:00Z', texto: 'Gracias' } },
  ];
  assert.deepEqual(canalesRecientes(canales).map((c) => c.id), ['p:2', 'p:1']);
  assert.equal(totalParaMi(canales), 1);
  const estado = { yo: { personaId: 'h', nombre: 'Hugo' }, personas: [{ id: 'd', nombre: 'Diana Rivas' }] };
  assert.equal(vistaPrevia(canales[1], estado), 'Diana: ¿Puedes revisar?');
  assert.equal(sinMiNombre('@[Hugo](persona:h)', 'h'), 'Hugo');
});

test('editar: 15 minutos, no lo que ya creó algo, y las piezas vuelven iguales', () => {
  const ahora = Date.parse('2026-12-23T15:00:00Z');
  const m = { id: 'm', en: '2026-12-23T14:50:00Z', texto: 'Hola' };
  assert.deepEqual(sePuedeEditar(m, ahora), {});
  assert.equal(sePuedeEditar({ ...m, en: '2026-12-23T14:40:00Z' }, ahora).error, 'tarde');
  assert.equal(sePuedeEditar({ ...m, texto: '/tarea algo' }, ahora).error, 'no_editable');
  const texto = 'Para @[Ana](persona:a): #[no] @[Base](entregable:p1/e1) https://ejemplo.org/x';
  const r = paraEditar(texto);
  assert.equal(r.texto, 'Para Ana: #[no] Base https://ejemplo.org/x');
  assert.equal(textoConPiezas(r.texto, r.piezas), texto);
  const iguales = 'Para @[Ana](persona:a): revisar @[Ana](proyecto:p), @[Ana](persona:a)';
  const dos = paraEditar(iguales);
  assert.equal(textoConPiezas(dos.texto, dos.piezas), iguales, 'dos piezas con el mismo nombre no se pierden');
});

test('"mañana" leído otro día lleva su fecha; "en la mañana" no', () => {
  const en = '2026-12-21T19:39:00Z';
  const leer = (t, hoy = '2026-12-23', cuando = en) => conDiasDichos(t, cuando, hoy).map((x) => x.fecha ?? x.texto);
  assert.deepEqual(leer('Mañana subo la base'), ['Mañana', '22 dic', ' subo la base']);
  assert.deepEqual(leer('Pasado mañana la envío'), ['Pasado mañana', '23 dic', ' la envío']);
  for (const t of ['Lo veo en la mañana', 'Todas las mañanas', 'mañana 22 dic va', 'hoy en día']) assert.deepEqual(leer(t), [t]);
  assert.deepEqual(leer('Mañana va', '2026-12-21'), ['Mañana va'], 'el mismo día no hace falta');
  assert.deepEqual(leer('Mañana va', '2026-12-23', '2026-12-21T06:30:00Z'), ['Mañana va'], 'de madrugada no se sabe cuál');
});
