import assert from 'node:assert/strict';
import test from 'node:test';
import { actaDelCliente, actaEnTexto, proyectosDelActa } from './acta-del-cliente.js';

const hoy = '2026-12-28';
const data = {
  responsables: [{ id: 'r1', nombre: 'Carla Ríos' }],
  proyectos: [
    { id: 'a', nombre: 'Estudio A', cliente: 'Cliente A', insumos: [{ id: 'i', nombre: 'Base de contactos', estado: 'pendiente', de: 'Oficina del cliente', esperadoPara: '2027-01-04' }],
      entregables: [
        { id: 'e1', nombre: 'Informe final', clase: 'cliente', fecha: '2027-01-22', estado: 'pendiente' },
        { id: 'e2', nombre: 'Borrador del equipo', clase: 'interno', fecha: '2027-01-08', estado: 'pendiente' },
        { id: 'e3', nombre: 'Plan de trabajo', clase: 'cliente', fecha: '2027-01-05', estado: 'entregado' },
      ] },
    { id: 'b', nombre: 'Estudio B', cliente: 'Cliente B', insumos: [{ id: 'j', nombre: 'Datos de B', estado: 'pendiente' }], entregables: [] },
  ],
  macros: [{ id: 'm', proyectoId: 'a', nombre: 'Limpieza interna', estado: 'pendiente', responsableIds: ['r1'], espera: { activa: true, de: 'Carla', que: 'Cuadros revisados', desde: '2026-12-21' } }],
  micros: [], bitacora: [],
};
const nota = (proyectoId, plan) => ({ id: proyectoId, proyectoId, fecha: hoy, tipo: 'reunion', texto: 'Carla se atrasó otra vez.', plan });
const sesion = {
  fecha: hoy, proyectoIds: ['a', 'b'],
  notas: [
    nota('a', [{ que: 'decision', nombre: 'Los resultados se presentan por región' }, { que: 'decision', nombre: 'Carla rehace los cuadros' }]),
    nota('b', [{ que: 'decision', nombre: 'Se amplía la muestra' }]),
  ],
};

test('el acta del cliente lleva solo lo suyo: ni la nota, ni el equipo, ni otro cliente (R37)', () => {
  assert.deepEqual(proyectosDelActa(data, sesion).map((p) => p.id), ['a', 'b']);
  const partes = actaDelCliente(data, sesion, 'a', { hoy });
  assert.deepEqual(partes.map((p) => [p.clave, p.items.map((x) => x.texto)]), [
    ['acuerdos', ['Los resultados se presentan por región']], ['envios', ['Base de contactos']], ['entregas', ['Informe final']],
  ]);
  const texto = actaEnTexto(partes, { proyecto: data.proyectos[0], sesion });
  assert.doesNotMatch(texto, /Carla|atrasó|Oficina|interna|Borrador|muestra|Datos de B/);
  assert.match(texto, /- Base de contactos: lun 4 ene/);
});

test('un renglón quitado no se copia, ni el título de una parte que quedó vacía (R37)', () => {
  const partes = actaDelCliente(data, sesion, 'a', { hoy });
  const texto = actaEnTexto(partes, { proyecto: data.proyectos[0], sesion, quitados: new Set([partes[1].items[0].id]) });
  assert.doesNotMatch(texto, /Envíos del cliente|Base de contactos/);
});
