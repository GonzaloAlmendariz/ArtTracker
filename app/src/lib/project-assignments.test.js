import test from 'node:test';
import assert from 'node:assert/strict';
import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO } from './domain.js';
import { actualizarAsignacionesProyecto } from './mutators.js';

const base = (estado = 'ejecucion') => ({
  responsables: [
    { id: 'r-1', nombre: 'Ana', rol: 'analista', estado: 'activo' },
    { id: 'r-2', nombre: 'Luis', rol: 'consultor', estado: 'activo' },
  ],
  proyectos: [{
    id: 'p-1', codigo: 'P-01', nombre: 'Estudio', estado,
    responsableIds: ['r-1'],
    asignaciones: [{ responsabilidad: 'coordina', responsableId: 'r-1' }],
  }],
  bitacora: [],
});

test('el contrato de roles expone siempre las siete funciones oficiales', () => {
  assert.deepEqual(RESPONSABILIDADES_PROYECTO, [
    'coordina', 'ejecuta', 'campo', 'cuali', 'informa', 'recopilador', 'procesamiento',
  ]);
  assert.deepEqual(RESPONSABILIDADES_PROYECTO.map((id) => RESPONSABILIDAD_LABEL[id]), [
    'Coordina', 'Ejecuta', 'Campo', 'Cualitativo', 'Informa', 'Recopilador', 'Procesamiento',
  ]);
});

test('guarda personas y recursos técnicos en una sola transición trazable', () => {
  const inicial = base();
  const actualizado = actualizarAsignacionesProyecto({
    proyectoId: 'p-1',
    fecha: '2026-07-20',
    asignaciones: [
      { responsabilidad: 'coordina', responsableId: 'r-1' },
      { responsabilidad: 'campo', responsableId: 'r-2' },
      { responsabilidad: 'recopilador', recurso: '  Kobo Toolbox  ' },
      { responsabilidad: 'procesamiento', recurso: 'Prosecnur' },
      { responsabilidad: 'procesamiento', recurso: 'Prosecnur' },
      { responsabilidad: 'informa', recurso: 'No permitido' },
    ],
  })(inicial);

  assert.deepEqual(actualizado.proyectos[0].asignaciones, [
    { responsabilidad: 'coordina', sujetoTipo: 'persona', responsableId: 'r-1', recurso: null },
    { responsabilidad: 'campo', sujetoTipo: 'persona', responsableId: 'r-2', recurso: null },
    { responsabilidad: 'recopilador', sujetoTipo: 'recurso', responsableId: null, recurso: 'Kobo Toolbox' },
    { responsabilidad: 'procesamiento', sujetoTipo: 'recurso', responsableId: null, recurso: 'Prosecnur' },
  ]);
  assert.equal(actualizado.historialSistema.length, 1, 'una confirmación produce un solo registro de decisión');
  assert.match(actualizado.historialSistema[0].texto, /Asignada: Recopilador, Kobo Toolbox/);
  assert.match(actualizado.historialSistema[0].texto, /Asignada: Procesamiento, Prosecnur/);
});

test('un proyecto finalizado rechaza cambios aunque reciba una confirmación', () => {
  const inicial = base('finalizado');
  const resultado = actualizarAsignacionesProyecto({
    proyectoId: 'p-1',
    fecha: '2026-07-20',
    asignaciones: [{ responsabilidad: 'ejecuta', responsableId: 'r-2' }],
  })(inicial);
  assert.strictEqual(resultado, inicial);
});
