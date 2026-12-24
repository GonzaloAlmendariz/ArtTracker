import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPOS_CIERRE_EN_DESEMPENO,
  ESTADO_PROYECTO_TRAS_APLICAR_CIERRE,
  VERSION_CONTRATO_CIERRE_PROYECTO,
  crearBorradorCierreProyecto,
  formalizarCierreProyecto,
  listarCierresFormalizadosProyecto,
  leerCierreFormalizadoProyecto,
  migrarHistorialCierreProyecto,
  normalizarBorradorCierreProyecto,
  proyectosDelAnioDeCierre,
  validarBorradorCierreProyecto,
} from './project-closure.js';

const borrador = () => ({
  resultado: 'Informe final aprobado por el cliente.',
  desviaciones: 'La entrega ocurrió tres días después del plan.',
  aprendizajes: 'Congelar la muestra antes de iniciar el campo.',
});

const proyecto = () => ({
  id: 'p-1',
  nombre: 'Estudio',
  estado: 'activo',
  desempeno: { presupuestoPlan: '12000', conformidadCalificacion: '5' },
});

test('crea y normaliza el borrador desde los campos de desempeño existentes', () => {
  const actual = crearBorradorCierreProyecto({
    desempeno: {
      cierreResultado: '  Entrega aprobada.  ',
      cierreDesviaciones: ' Plazo +3 días.\r\n\r\n\r\n Presupuesto sin desvío. ',
      cierreAprendizajes: '  Validar supuestos al inicio. ',
    },
  });
  assert.deepEqual(actual, {
    resultado: 'Entrega aprobada.',
    desviaciones: 'Plazo +3 días.\n\nPresupuesto sin desvío.',
    aprendizajes: 'Validar supuestos al inicio.',
  });
  assert.deepEqual(normalizarBorradorCierreProyecto(null), {
    resultado: '', desviaciones: '', aprendizajes: '',
  });
});

test('valida resultado y aprendizaje como mínimos y mantiene desviaciones opcionales', () => {
  const incompleto = validarBorradorCierreProyecto({ resultado: '  ', aprendizajes: '' });
  assert.equal(incompleto.valido, false);
  assert.deepEqual(Object.keys(incompleto.errores), ['resultado', 'aprendizajes']);

  const completo = validarBorradorCierreProyecto({
    resultado: ' Entrega aceptada ', aprendizajes: ' Reutilizar la guía ', desviaciones: '',
  });
  assert.equal(completo.valido, true);
  assert.deepEqual(completo.valor, {
    resultado: 'Entrega aceptada', desviaciones: '', aprendizajes: 'Reutilizar la guía',
  });
});

test('proyecta un cierre formalizado como histórico legible y rechaza registros parciales', () => {
  const cerrado = formalizarCierreProyecto(proyecto(), borrador(), '2026-07-19T15:30:00-05:00');
  assert.deepEqual(leerCierreFormalizadoProyecto(cerrado), {
    ...borrador(),
    revision: 1,
    formalizadoEn: '2026-07-19T20:30:00.000Z',
    versionContrato: VERSION_CONTRATO_CIERRE_PROYECTO,
  });
  assert.equal(leerCierreFormalizadoProyecto({
    desempeno: { cierreFormalizadoEn: '2026-07-19T20:30:00.000Z', cierreVersionContrato: 1 },
  }), null);
});

test('formaliza el cierre en desempeño, preserva datos previos y no muta el proyecto', () => {
  const original = proyecto();
  const instantanea = structuredClone(original);
  const cerrado = formalizarCierreProyecto(original, borrador(), '2026-07-19T15:30:00-05:00');

  assert.deepEqual(original, instantanea);
  assert.notStrictEqual(cerrado, original);
  assert.notStrictEqual(cerrado.desempeno, original.desempeno);
  assert.equal(cerrado.estado, ESTADO_PROYECTO_TRAS_APLICAR_CIERRE);
  assert.deepEqual(cerrado.desempeno, {
    presupuestoPlan: '12000',
    conformidadCalificacion: '5',
    cierreHistorial: [{
      revision: 1,
      versionContrato: VERSION_CONTRATO_CIERRE_PROYECTO,
      formalizadoEn: '2026-07-19T20:30:00.000Z',
      ...borrador(),
    }],
    cierreResultado: borrador().resultado,
    cierreDesviaciones: borrador().desviaciones,
    cierreAprendizajes: borrador().aprendizajes,
    cierreFormalizadoEn: '2026-07-19T20:30:00.000Z',
    cierreVersionContrato: VERSION_CONTRATO_CIERRE_PROYECTO,
  });
});

test('migra un cierre plano una sola vez y conserva su proyección compatible', () => {
  const legacy = {
    ...proyecto(),
    desempeno: {
      ...proyecto().desempeno,
      cierreResultado: borrador().resultado,
      cierreDesviaciones: borrador().desviaciones,
      cierreAprendizajes: borrador().aprendizajes,
      cierreFormalizadoEn: '2026-07-19T20:30:00.000Z',
      cierreVersionContrato: 1,
    },
  };
  const unaVez = migrarHistorialCierreProyecto(legacy);
  const dosVeces = migrarHistorialCierreProyecto(structuredClone(unaVez));
  assert.equal(unaVez.desempeno.cierreHistorial.length, 1);
  assert.deepEqual(dosVeces, unaVez);
});

test('reabrir y formalizar otro cierre añade una revisión sin sobrescribir la anterior', () => {
  const cierreA = formalizarCierreProyecto(proyecto(), borrador(), '2026-07-19T20:30:00.000Z');
  const reabierto = { ...cierreA, estado: 'activo' };
  const borradorB = {
    resultado: 'Segunda entrega aceptada.',
    desviaciones: 'Se amplió el alcance.',
    aprendizajes: 'Versionar cada acta de cierre.',
  };
  const cierreB = formalizarCierreProyecto(reabierto, borradorB, '2026-08-01T15:00:00.000Z');
  const historial = listarCierresFormalizadosProyecto(cierreB);
  assert.equal(historial.length, 2);
  assert.deepEqual(historial.map((item) => item.revision), [1, 2]);
  assert.equal(historial[0].resultado, borrador().resultado);
  assert.equal(historial[1].resultado, borradorB.resultado);
  assert.deepEqual(leerCierreFormalizadoProyecto(cierreB), historial[1]);
  assert.strictEqual(
    formalizarCierreProyecto(cierreB, borradorB, '2026-08-02T15:00:00.000Z'),
    cierreB,
  );
});

test('rechaza formalizar sin los mínimos o sin un timestamp válido', () => {
  assert.throws(
    () => formalizarCierreProyecto(proyecto(), { resultado: '', aprendizajes: '' }, '2026-07-19T20:30:00.000Z'),
    /resultado alcanzado.*aprendizaje/i,
  );
  assert.throws(
    () => formalizarCierreProyecto(proyecto(), borrador(), 'fecha-inválida'),
    /fecha y hora del cierre/i,
  );
});

test('una formalización idéntica es idempotente y conserva su timestamp', () => {
  const primera = formalizarCierreProyecto(proyecto(), borrador(), '2026-07-19T20:30:00.000Z');
  const segunda = formalizarCierreProyecto(primera, {
    ...borrador(),
    resultado: `  ${borrador().resultado}  `,
  }, '2026-08-01T00:00:00.000Z');

  assert.strictEqual(segunda, primera);
  assert.equal(
    segunda.desempeno[CAMPOS_CIERRE_EN_DESEMPENO.formalizadoEn],
    '2026-07-19T20:30:00.000Z',
  );
});

test('solo aplicar la transacción cambia el estado de un cierre ya formalizado', () => {
  const formalizado = formalizarCierreProyecto(proyecto(), borrador(), '2026-07-19T20:30:00.000Z');
  const activo = { ...formalizado, estado: 'activo' };
  const desempenoFormalizado = activo.desempeno;

  const cerrado = formalizarCierreProyecto(activo, borrador(), '2026-08-01T00:00:00.000Z');

  assert.equal(activo.estado, 'activo');
  assert.equal(cerrado.estado, ESTADO_PROYECTO_TRAS_APLICAR_CIERRE);
  assert.strictEqual(cerrado.desempeno, desempenoFormalizado);
  assert.equal(cerrado.desempeno.cierreFormalizadoEn, '2026-07-19T20:30:00.000Z');
});

test('las actas del año no arrastran las de años anteriores', () => {
  const conActa = (id, deadline, en) => ({ ...formalizarCierreProyecto({ ...proyecto(), id }, borrador(), en), deadline });
  const proyectos = [
    conActa('viejo', '2026-07-30', '2026-08-02T15:00:00.000Z'),
    // Última noche del año en Lima, ya enero en UTC.
    conActa('anoche', '2026-12-15', '2027-01-01T03:00:00.000Z'),
    conActa('tarde', '2026-12-20', '2027-01-05T15:00:00.000Z'),
    { ...proyecto(), id: 'nuevo', deadline: '2027-03-01' },
    { ...proyecto(), id: 'sin-acta', deadline: '2026-11-01' },
  ];
  assert.deepEqual(proyectosDelAnioDeCierre(proyectos, '2027').map((p) => p.id), ['nuevo', 'tarde']);
  assert.deepEqual(proyectosDelAnioDeCierre(proyectos, '2026').map((p) => p.id), ['tarde', 'anoche', 'sin-acta', 'viejo']);
});
