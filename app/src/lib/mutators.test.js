import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activarPlanRecuperacion,
  addEntregable, addEntrada, addEntradasReunion, addEvento, addInsumo, addMacro, addMicro, addOportunidad, addProyecto, addRiesgo,
  convertirOportunidadEnProyecto, delEntrada, delEvento, delMacro, delMicro, delOportunidad, delProyecto, delSub,
  cambiarEstadoActividadAbierta, confirmarActividadRealizada, reabrirActividadRealizada,
  actualizarAsignacionesProyecto, actualizarConfirmacionComite, aplicarCierreProyecto, cambiarEstadoProyecto, confirmarEtapaImportada, cancelarComiteCartera, cerrarComiteCartera, clearDisponibilidadSemanal, completarLogisticaComite, delRiesgo, formalizarGobernanzaProyecto, programarComiteCartera, reasignarConductorComite, reconvocarComiteCartera, registrarCorteSalud, reprogramarComiteCartera, setControlProyecto, setDisponibilidadSemanal, updDesempenoProyecto, updEvento, updOportunidad, updRiesgo,
  entradaBitacoraEditable, marcarEntregadoSegunNota, updEntrada, updMacro, updMicro, updProyecto, updSub,
  reordenarEtapas, reordenarMacros, reordenarMicros,
  marcarFeriado, quitarFeriado,
} from './mutators.js';
import { formalizarCierreProyecto } from './project-closure.js';
import { prepararComiteCartera } from './committee-planning.js';
import { derivarEventosCalendario, esFeriado, feriadoDe, matrizCarga, migrarDatos } from './domain.js';

const base = () => ({
  proyectos: [{ id: 'p-qa', riesgos: [], controles: [], controlHistorial: [] }],
  macros: [], micros: [], bitacora: [], eventos: [], responsables: [],
});

test('la asignación de macros y micros alimenta calendario y capacidad', () => {
  const inicial = {
    ...base(),
    proyectos: [{
      id: 'p-qa', nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', color: '#155e75',
      etapas: [], entregables: [], riesgos: [], controles: [], controlHistorial: [],
    }],
    responsables: [{ id: 'r-1', nombre: 'Ana Torres', estado: 'activo' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-qa', nombre: 'Trabajo de campo', inicio: '2026-07-06', fin: '2026-07-10',
      estado: 'pendiente', responsableId: null,
    }],
    micros: [{
      id: 'mi-1', proyectoId: 'p-qa', nombre: 'Validación', fecha: '2026-07-08', dias: 1,
      estado: 'pendiente', responsableId: null,
    }],
  };
  const conMacro = updMacro('m-1', { responsableId: 'r-1' })(inicial);
  const asignado = updMicro('mi-1', { responsableId: 'r-1' })(conMacro);

  assert.equal(matrizCarga(asignado, ['2026-07-06']).get('2026-07-06').get('r-1').dias, 6);
  assert.deepEqual(
    derivarEventosCalendario(asignado)
      .filter((evento) => evento.sourceKind === 'macro' || evento.sourceKind === 'micro')
      .map((evento) => [evento.sourceKind, evento.responsableIds]),
    [['macro', ['r-1']], ['micro', ['r-1']]],
  );
});

test('confirma quién realizó macros y micros y permite reabrirlas sin metadata obsoleta', () => {
  const inicial = {
    ...base(),
    proyectos: [{ id: 'p-qa', estado: 'activo', riesgos: [], controles: [], controlHistorial: [] }],
    responsables: [
      { id: 'r-1', nombre: 'Ana', estado: 'activo' },
      { id: 'r-2', nombre: 'Luis', estado: 'activo' },
      { id: 'r-ret', nombre: 'Retirada', estado: 'retirado' },
    ],
    macros: [{
      id: 'm-1', proyectoId: 'p-qa', nombre: 'Informe', inicio: '2026-07-20', fin: '2026-07-21',
      estado: 'en_curso', responsableId: 'r-1',
    }],
    micros: [{
      id: 'mi-1', proyectoId: 'p-qa', nombre: 'Validación', fecha: '2026-07-20', dias: 1,
      estado: 'pendiente', responsableId: 'r-2',
    }],
  };
  const confirmadoEn = '2026-07-20T18:30:00.000Z';
  const conPulso = confirmarActividadRealizada({
    kind: 'macro', id: 'm-1', ejecutor: 'pulso', responsableIds: ['r-1', 'r-2'], confirmadoEn,
  })(inicial);
  assert.equal(conPulso.macros[0].estado, 'hecha');
  assert.deepEqual(conPulso.macros[0].realizacion, {
    ejecutor: 'pulso', responsableIds: ['r-1', 'r-2'], confirmadoEn,
  });

  const conCliente = confirmarActividadRealizada({
    kind: 'micro', id: 'mi-1', ejecutor: 'cliente', responsableIds: ['r-2'], confirmadoEn,
  })(conPulso);
  assert.deepEqual(conCliente.micros[0].realizacion, {
    ejecutor: 'cliente', responsableIds: [], confirmadoEn,
  });

  const reabierto = reabrirActividadRealizada({ kind: 'macro', id: 'm-1' })(conCliente);
  assert.equal(reabierto.macros[0].estado, 'pendiente');
  assert.equal(reabierto.macros[0].realizacion, null);
});

test('conserva Pendiente y En curso como estados operativos antes del cierre', () => {
  const inicial = {
    ...base(),
    proyectos: [{ id: 'p-qa', estado: 'activo', riesgos: [], controles: [], controlHistorial: [] }],
    macros: [{
      id: 'm-1', proyectoId: 'p-qa', nombre: 'Informe', inicio: '2026-07-20', fin: '2026-07-21',
      estado: 'pendiente', responsableId: null,
    }],
    micros: [{
      id: 'mi-1', proyectoId: 'p-qa', nombre: 'Validación', fecha: '2026-07-20', dias: 1,
      estado: 'en_curso', responsableId: null,
    }],
  };
  const iniciado = cambiarEstadoActividadAbierta({ kind: 'macro', id: 'm-1', estado: 'en_curso' })(inicial);
  assert.equal(iniciado.macros[0].estado, 'en_curso');
  const pausado = cambiarEstadoActividadAbierta({ kind: 'micro', id: 'mi-1', estado: 'pendiente' })(iniciado);
  assert.equal(pausado.micros[0].estado, 'pendiente');
  assert.strictEqual(
    cambiarEstadoActividadAbierta({ kind: 'macro', id: 'm-1', estado: 'hecha' })(pausado),
    pausado,
    'Realizado exige el flujo de confirmación con autoría',
  );
});

test('rechaza cierres de Pulso sin responsables activos y cierres de proyectos finalizados', () => {
  const inicial = {
    ...base(),
    proyectos: [{ id: 'p-qa', estado: 'activo', riesgos: [], controles: [], controlHistorial: [] }],
    responsables: [{ id: 'r-ret', nombre: 'Retirada', estado: 'retirado' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-qa', nombre: 'Informe', inicio: '2026-07-20', fin: '2026-07-21',
      estado: 'pendiente', responsableId: null,
    }],
  };
  const payload = {
    kind: 'macro', id: 'm-1', ejecutor: 'pulso', responsableIds: ['r-ret'],
    confirmadoEn: '2026-07-20T18:30:00.000Z',
  };
  assert.strictEqual(confirmarActividadRealizada(payload)(inicial), inicial);
  const cerrado = { ...inicial, proyectos: [{ ...inicial.proyectos[0], estado: 'cerrado' }] };
  assert.strictEqual(confirmarActividadRealizada({ ...payload, ejecutor: 'cliente' })(cerrado), cerrado);
});

test('registra, reemplaza y restablece disponibilidad semanal sin duplicar persona y semana', () => {
  const inicial = { ...base(), responsables: [{ id: 'r-1', nombre: 'Ana' }], disponibilidades: [] };
  const creado = setDisponibilidadSemanal({
    responsableId: 'r-1', semana: '2026-07-22', horasDisponibles: 24,
    motivo: 'Campo', nota: 'Solo mañanas',
  })(inicial);
  const actualizado = setDisponibilidadSemanal({
    responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 16,
    motivo: 'Jornada parcial', nota: '',
  })(creado);

  assert.equal(actualizado.disponibilidades.length, 1);
  assert.deepEqual(actualizado.disponibilidades[0], {
    responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 16,
    motivo: 'Jornada parcial', nota: '',
  });
  assert.deepEqual(clearDisponibilidadSemanal({ responsableId: 'r-1', semana: '2026-07-23' })(actualizado).disponibilidades, []);
  assert.strictEqual(setDisponibilidadSemanal({ responsableId: 'r-inexistente', semana: '2026-07-20' })(inicial), inicial);
});

test('las precedencias se limitan al proyecto, rechazan ciclos y se limpian al borrar', () => {
  const conMacro = addMacro({
    proyectoId: 'p-qa', etapaId: 'e-1', nombre: 'Diseño', inicio: '2026-07-01', fin: '2026-07-03', responsableId: 'r-1',
  })(base());
  const macro = conMacro.macros[0];
  const conMicro = addMicro({
    proyectoId: 'p-qa', macroId: macro.id, nombre: 'Validación', fecha: '2026-07-04', dias: 1,
    responsableId: 'r-1', predecesoraClave: `macro:${macro.id}`,
  })(conMacro);
  const micro = conMicro.micros[0];

  assert.equal(micro.predecesoraClave, `macro:${macro.id}`);
  const cicloRechazado = updMacro(macro.id, { predecesoraClave: `micro:${micro.id}` })(conMicro);
  assert.equal(cicloRechazado.macros[0].predecesoraClave, null);
  const cruceRechazado = updMicro(micro.id, { predecesoraClave: 'macro:externa' })(cicloRechazado);
  assert.equal(cruceRechazado.micros[0].predecesoraClave, null);

  const vinculada = updMicro(micro.id, { predecesoraClave: `macro:${macro.id}` })(cruceRechazado);
  const conSucesora = addMacro({
    proyectoId: 'p-qa', etapaId: 'e-1', nombre: 'Informe', inicio: '2026-07-05', fin: '2026-07-08',
    responsableId: 'r-1', predecesoraClave: `micro:${micro.id}`,
  })(vinculada);
  const sucesora = conSucesora.macros.find((item) => item.id !== macro.id);
  assert.equal(sucesora.predecesoraClave, `micro:${micro.id}`);

  const sinMacro = delMacro(macro.id)(conSucesora);
  assert.equal(sinMacro.micros[0].macroId, null);
  assert.equal(sinMacro.micros[0].predecesoraClave, null);
  const sinMicro = delMicro(micro.id)(sinMacro);
  assert.deepEqual(sinMicro.micros, []);
  assert.equal(sinMicro.macros[0].predecesoraClave, null);
});

test('rechaza macros invertidas y micros fuera de uno o dos días en altas y ediciones', () => {
  const inicial = base();
  assert.strictEqual(addMacro({
    proyectoId: 'p-qa', nombre: 'Invertida', inicio: '2026-07-05', fin: '2026-07-04',
  })(inicial), inicial);
  assert.strictEqual(addMicro({
    proyectoId: 'p-qa', nombre: 'Demasiado larga', fecha: '2026-07-05', dias: 3,
  })(inicial), inicial);

  const conMacro = addMacro({
    proyectoId: 'p-qa', nombre: 'Válida', inicio: '2026-07-04', fin: '2026-07-05',
  })(inicial);
  const conMicro = addMicro({
    proyectoId: 'p-qa', nombre: 'Válida', fecha: '2026-07-05', dias: 2,
  })(conMacro);
  assert.strictEqual(updMacro(conMacro.macros[0].id, { inicio: '2026-07-06' })(conMicro), conMicro);
  assert.strictEqual(updMicro(conMicro.micros[0].id, { dias: 0 })(conMicro), conMicro);
});

test('rechaza eventos con solo una hora tanto al crear como al editar', () => {
  const inicial = base();
  assert.strictEqual(addEvento({ titulo: 'Inválido', fecha: '2026-07-20', horaInicio: '09:00' })(inicial), inicial);
  const creado = addEvento({
    titulo: 'Válido', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00',
  })(inicial);
  assert.equal(creado.eventos.length, 1);
  assert.strictEqual(updEvento(creado.eventos[0].id, { horaFin: '' })(creado), creado);
});

test('una compuerta conserva el último estado y registra su trazabilidad', () => {
  const actualizado = setControlProyecto(
    'p-qa',
    'transferencia',
    { estado: 'aprobado', responsableId: 'r-1' },
    'Transferencia aprobada'
  )(base());
  const proyecto = actualizado.proyectos[0];

  assert.equal(proyecto.controles.length, 1);
  assert.equal(proyecto.controles[0].estado, 'aprobado');
  assert.equal(proyecto.controles[0].responsableId, 'r-1');
  assert.equal(proyecto.controlHistorial.length, 1);
  assert.equal(proyecto.controlHistorial[0].detalle, 'Transferencia aprobada');
  assert.match(proyecto.controlHistorial[0].fecha, /^\d{4}-\d{2}-\d{2}T/);
});

test('el registro de riesgos soporta alta, mitigación y eliminación', () => {
  const creado = addRiesgo('p-qa', {
    titulo: 'Demora de campo', probabilidad: 3, impacto: 2, nivel: 'medio',
  })(base());
  const riesgo = creado.proyectos[0].riesgos[0];
  assert.equal(riesgo.titulo, 'Demora de campo');
  assert.equal(riesgo.estado, 'abierto');

  const mitigado = updRiesgo('p-qa', riesgo.id, {
    estado: 'mitigando', mitigacion: 'Redistribuir cuotas',
  })(creado);
  assert.equal(mitigado.proyectos[0].riesgos[0].estado, 'mitigando');
  assert.equal(mitigado.proyectos[0].riesgos[0].mitigacion, 'Redistribuir cuotas');

  const eliminado = delRiesgo('p-qa', riesgo.id)(mitigado);
  assert.deepEqual(eliminado.proyectos[0].riesgos, []);
});

test('los datos contractuales se actualizan sin borrar campos existentes', () => {
  const inicial = { ...base(), proyectos: [{
    ...base().proyectos[0], desempeno: { presupuestoPlan: '1000', usoImprevistos: 'no' },
  }] };
  const actualizado = updDesempenoProyecto('p-qa', { presupuestoUsado: '840' })(inicial);
  assert.deepEqual(actualizado.proyectos[0].desempeno, {
    presupuestoPlan: '1000', usoImprevistos: 'no', presupuestoUsado: '840',
  });
});

test('una oportunidad conserva resultados negativos y solo se convierte de forma explícita', () => {
  const inicial = {
    ...base(), oportunidades: [], catalogos: { categorias: [{ id: 'c-1' }] },
  };
  const creada = addOportunidad({
    id: 'op-qa', nombre: 'Evaluación regional', cliente: 'Cliente QA',
    fechaEntregaEstimada: '2026-10-30', responsableId: 'r-1',
  })(inicial);
  const descartada = updOportunidad('op-qa', {
    estado: 'no_continuar', motivoNoPresentada: 'plazo',
  })(creada);
  assert.equal(descartada.oportunidades[0].motivoNoPresentada, 'plazo');
  assert.equal(descartada.proyectos.length, 1);

  const conversionInvalida = convertirOportunidadEnProyecto('op-qa', 'p-desde-op')(descartada);
  assert.equal(conversionInvalida.proyectos.length, 1, 'una oportunidad descartada no se convierte');

  const ganada = updOportunidad('op-qa', { estado: 'ganada' })(descartada);
  const convertida = convertirOportunidadEnProyecto('op-qa', 'p-desde-op')(ganada);
  assert.equal(convertida.proyectos.length, 2);
  assert.equal(convertida.proyectos[1].oportunidadId, 'op-qa');
  assert.equal(convertida.proyectos[1].deadline, '2026-10-30');
  assert.equal(convertida.oportunidades[0].proyectoId, 'p-desde-op');
  assert.equal(convertida.oportunidades[0].estado, 'ganada');

  const eliminada = delOportunidad('op-qa')(convertida);
  assert.strictEqual(eliminada, convertida, 'una oportunidad vinculada no se borra');

  const sinProyecto = delProyecto('p-desde-op')(convertida);
  assert.equal(sinProyecto.oportunidades[0].proyectoId, null);
  assert.equal(sinProyecto.proyectos.some((proyecto) => proyecto.id === 'p-desde-op'), false);
  assert.deepEqual(delOportunidad('op-qa')(sinProyecto).oportunidades, []);
});

test('proyectos y oportunidades aplican identidad y validación antes de persistir', () => {
  const inicial = {
    ...base(), oportunidades: [], catalogos: { categorias: [] },
    proyectos: [{ ...base().proyectos[0], nombre: 'Proyecto base', codigo: 'QA-01' }],
  };
  assert.strictEqual(addProyecto({ nombre: ' ', codigo: 'QA-02' })(inicial), inicial);
  assert.strictEqual(addProyecto({ nombre: 'Otro', codigo: ' qa-01 ' })(inicial), inicial);
  const creado = addProyecto({ nombre: '  Otro proyecto ', codigo: ' qa-02 ', cliente: ' Cliente ' })(inicial);
  assert.equal(creado.proyectos[1].nombre, 'Otro proyecto');
  assert.equal(creado.proyectos[1].codigo, 'QA-02');
  assert.strictEqual(updProyecto('p-qa', { codigo: 'qa-02' })(creado), creado);

  assert.strictEqual(addOportunidad({ nombre: '', cliente: 'Cliente' })(inicial), inicial);
  const oportunidad = addOportunidad({
    id: 'op-1', nombre: ' Pulso ', cliente: ' Cliente ', valorEstimado: '1200',
    fechaIdentificada: '2026-07-01', fechaEntregaEstimada: '2026-08-01',
  })(inicial);
  assert.equal(oportunidad.oportunidades[0].nombre, 'Pulso');
  assert.strictEqual(updOportunidad('op-1', { valorEstimado: '-1' })(oportunidad), oportunidad);
});

test('bitácora permite CRUD manual seguro y protege entradas derivadas', () => {
  const inicial = {
    ...base(),
    proyectos: [
      { ...base().proyectos[0], estado: 'activo' },
      { ...base().proyectos[0], id: 'p-qa-2', codigo: 'QA-02', estado: 'activo' },
    ],
    responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  };
  const creado = addEntrada({
    proyectoId: 'p-qa', tipo: 'avance', texto: '  Avance manual ', autorId: 'r-1', fecha: '2026-07-19',
  })(inicial);
  const manual = creado.bitacora[0];
  assert.equal(entradaBitacoraEditable(manual), true);
  const editado = updEntrada(manual.id, { texto: 'Avance corregido', proyectoId: 'p-qa-2' })(creado);
  assert.equal(editado.bitacora[0].texto, 'Avance corregido');
  assert.equal(editado.bitacora[0].proyectoId, 'p-qa-2');
  assert.deepEqual(delEntrada(manual.id)(editado).bitacora, []);

  const reunion = addEntrada({
    proyectoId: 'p-qa', tipo: 'reunion', texto: '## Acuerdos\n\n- Validar la muestra', autorId: 'r-1', fecha: '2026-07-20',
  })(inicial);
  assert.equal(reunion.bitacora[0].tipo, 'reunion');
  assert.match(reunion.bitacora[0].texto, /## Acuerdos/);

  const derivada = { ...manual, id: 'b-derivada', origenComite: { eventoId: 'ev-1' } };
  const conDerivada = { ...inicial, bitacora: [derivada] };
  assert.equal(entradaBitacoraEditable(derivada), false);
  assert.strictEqual(updEntrada('b-derivada', { texto: 'Alterada' })(conDerivada), conDerivada);
  assert.strictEqual(delEntrada('b-derivada')(conDerivada), conDerivada);
});

test('el seguimiento de un asunto de bitácora se guarda, también en entradas derivadas', () => {
  const inicial = {
    ...base(),
    proyectos: [{ ...base().proyectos[0], estado: 'activo' }],
    responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  };
  const creado = addEntrada({
    proyectoId: 'p-qa', tipo: 'dificultad', texto: 'Falta la base de control', autorId: 'r-1', fecha: '2026-07-19',
  })(inicial);
  const id = creado.bitacora[0].id;

  const enSeguimiento = updEntrada(id, { seguimientoEstado: 'en_seguimiento' })(creado);
  assert.equal(enSeguimiento.bitacora[0].seguimientoEstado, 'en_seguimiento');
  const conDueno = updEntrada(id, { seguimientoResponsableId: 'r-1' })(enSeguimiento);
  assert.equal(conDueno.bitacora[0].seguimientoResponsableId, 'r-1');
  const conFecha = updEntrada(id, { seguimientoFecha: '2026-07-25' })(conDueno);
  assert.equal(conFecha.bitacora[0].seguimientoFecha, '2026-07-25');
  // Vaciar el responsable o la fecha es legítimo: el selector ofrece «Sin responsable».
  const sinDueno = updEntrada(id, { seguimientoResponsableId: null, seguimientoFecha: null })(conFecha);
  assert.equal(sinDueno.bitacora[0].seguimientoResponsableId, null);
  assert.equal(sinDueno.bitacora[0].seguimientoFecha, null);
  // Editar el texto después no borra el seguimiento.
  const texto = updEntrada(id, { texto: 'Falta la base de control final' })(conFecha);
  assert.equal(texto.bitacora[0].seguimientoEstado, 'en_seguimiento');

  // Valores fuera del vocabulario no pasan, ni se mezclan con edición de contenido.
  assert.strictEqual(updEntrada(id, { seguimientoEstado: 'cerrado' })(creado), creado);
  assert.strictEqual(updEntrada(id, { seguimientoResponsableId: 'r-fantasma' })(creado), creado);
  assert.strictEqual(updEntrada(id, { seguimientoFecha: '2026-02-31' })(creado), creado);
  assert.strictEqual(updEntrada(id, { seguimientoEstado: 'resuelto', texto: 'otro' })(creado), creado);

  // Una entrada derivada no admite cambiar su texto, pero sí resolver su seguimiento.
  const derivada = { ...creado.bitacora[0], id: 'b-derivada', origenSalud: { corteId: 'c-1' } };
  const conDerivada = { ...inicial, bitacora: [derivada] };
  assert.strictEqual(updEntrada('b-derivada', { texto: 'Alterada' })(conDerivada), conDerivada);
  const resuelta = updEntrada('b-derivada', { seguimientoEstado: 'resuelto' })(conDerivada);
  assert.equal(resuelta.bitacora[0].seguimientoEstado, 'resuelto');
  assert.equal(resuelta.bitacora[0].texto, derivada.texto);
});

test('la reunión interna deja una entrada por proyecto y omite los que quedaron en blanco', () => {
  const inicial = {
    ...base(),
    proyectos: [
      { ...base().proyectos[0], estado: 'activo' },
      { ...base().proyectos[0], id: 'p-qa-2', codigo: 'QA-02', estado: 'activo' },
      { ...base().proyectos[0], id: 'p-qa-3', codigo: 'QA-03', estado: 'activo' },
      { ...base().proyectos[0], id: 'p-cerrado', codigo: 'QA-99', estado: 'cerrado' },
    ],
    responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  };
  const registrada = addEntradasReunion({
    fecha: '2026-08-03',
    autorId: 'r-1',
    notas: [
      { proyectoId: 'p-qa', texto: '  **Estado:** criterios encaminados ' },
      { proyectoId: 'p-qa-2', texto: '' },
      { proyectoId: 'p-qa-3', texto: '   ' },
      { proyectoId: 'p-cerrado', texto: 'No debe registrarse' },
    ],
  })(inicial);

  assert.deepEqual(
    registrada.bitacora.map((entrada) => [entrada.proyectoId, entrada.tipo, entrada.fecha, entrada.autorId]),
    [['p-qa', 'reunion', '2026-08-03', 'r-1']],
  );
  assert.equal(registrada.bitacora[0].texto, '**Estado:** criterios encaminados');
  assert.equal(new Set(registrada.bitacora.map((entrada) => entrada.id)).size, registrada.bitacora.length);

  const varias = addEntradasReunion({
    fecha: '2026-08-03',
    autorId: 'r-1',
    notas: [
      { proyectoId: 'p-qa', texto: 'Hostigamiento' },
      { proyectoId: 'p-qa-2', texto: 'Arte y diseño' },
      { proyectoId: 'p-qa-3', texto: 'Azlur' },
    ],
  })(inicial);
  assert.equal(varias.bitacora.length, 3);
  assert.equal(new Set(varias.bitacora.map((entrada) => entrada.id)).size, 3);
  assert.ok(varias.bitacora.every((entrada) => entradaBitacoraEditable(entrada)));

  // Sin notas útiles, fecha inválida o autor inexistente la sesión no muta nada.
  assert.strictEqual(addEntradasReunion({ fecha: '2026-08-03', autorId: 'r-1', notas: [] })(inicial), inicial);
  assert.strictEqual(addEntradasReunion({ fecha: '2026-08-03', autorId: 'r-1', notas: null })(inicial), inicial);
  assert.strictEqual(
    addEntradasReunion({ fecha: 'ayer', autorId: 'r-1', notas: [{ proyectoId: 'p-qa', texto: 'Nota' }] })(inicial),
    inicial,
  );
  assert.strictEqual(
    addEntradasReunion({ fecha: '2026-08-03', autorId: 'r-fantasma', notas: [{ proyectoId: 'p-qa', texto: 'Nota' }] })(inicial),
    inicial,
  );
});

test('un proyecto finalizado bloquea borrados, sublistas, control, riesgos, desempeño y eventos ligados', () => {
  const cerrado = {
    ...base(),
    proyectos: [{
      ...base().proyectos[0], estado: 'cerrado', desempeno: {},
      etapas: [], insumos: [{ id: 'i-1', nombre: 'Base', estado: 'pendiente' }],
      entregables: [{ id: 'd-1', nombre: 'Informe', fecha: '2026-07-20', estado: 'pendiente' }],
    }],
    macros: [{ id: 'm-1', proyectoId: 'p-qa', inicio: '2026-07-01', fin: '2026-07-02' }],
    micros: [{ id: 'mi-1', proyectoId: 'p-qa', fecha: '2026-07-01', dias: 1 }],
    eventos: [{ id: 'ev-1', proyectoId: 'p-qa' }],
  };
  for (const mutador of [
    delProyecto('p-qa'), delMacro('m-1'), delMicro('mi-1'), delSub('p-qa', 'insumos', 'i-1'),
    addInsumo('p-qa', 'Nuevo'), addEntregable('p-qa', { nombre: 'Nuevo', fecha: '2026-07-21' }),
    updSub('p-qa', 'entregables', 'd-1', { estado: 'entregado' }),
    setControlProyecto('p-qa', 'campo', { estado: 'aprobado' }), addRiesgo('p-qa', { titulo: 'Nuevo' }),
    updDesempenoProyecto('p-qa', { presupuestoPlan: '10' }), delEvento('ev-1'),
  ]) assert.strictEqual(mutador(cerrado), cerrado);
});

test('insumos y entregables aceptan sólo campos y estados canónicos', () => {
  const inicial = { ...base(), proyectos: [{ ...base().proyectos[0], estado: 'activo', insumos: [], entregables: [] }] };
  assert.strictEqual(addInsumo('p-qa', ' ')(inicial), inicial);
  assert.strictEqual(addEntregable('p-qa', { nombre: 'Informe', fecha: 'inválida' })(inicial), inicial);
  const conInsumo = addInsumo('p-qa', ' Base ')(inicial);
  const id = conInsumo.proyectos[0].insumos[0].id;
  assert.strictEqual(updSub('p-qa', 'insumos', id, { estado: 'borrado' })(conInsumo), conInsumo);
  assert.strictEqual(updSub('p-qa', 'otra', id, { nombre: 'Cruce' })(conInsumo), conInsumo);
});

test('el ciclo del entregable acepta revisión y aprobación sin cerrar el compromiso', () => {
  const inicial = { ...base(), proyectos: [{ ...base().proyectos[0], estado: 'activo', insumos: [], entregables: [] }] };
  const conEntregable = addEntregable('p-qa', { nombre: 'Informe final', fecha: '2026-07-24' })(inicial);
  const id = conEntregable.proyectos[0].entregables[0].id;
  let estado = conEntregable;
  for (const paso of ['en_curso', 'en_revision', 'aprobado', 'entregado']) {
    estado = updSub('p-qa', 'entregables', id, { estado: paso })(estado);
    assert.equal(estado.proyectos[0].entregables[0].estado, paso);
  }
  assert.strictEqual(updSub('p-qa', 'entregables', id, { estado: 'supervisado' })(estado), estado);
});

test('cada cambio de estado del entregable registra su transición con fecha', () => {
  const inicial = { ...base(), proyectos: [{ ...base().proyectos[0], estado: 'activo', insumos: [], entregables: [] }] };
  const conEntregable = addEntregable('p-qa', { nombre: 'Informe final', fecha: '2026-07-24' })(inicial);
  const id = conEntregable.proyectos[0].entregables[0].id;
  let estado = updSub('p-qa', 'entregables', id, { estado: 'en_revision' })(conEntregable);
  estado = updSub('p-qa', 'entregables', id, { estado: 'en_curso' })(estado);
  estado = updSub('p-qa', 'entregables', id, { estado: 'en_revision' })(estado);
  const transiciones = estado.proyectos[0].entregables[0].transiciones;
  assert.deepEqual(transiciones.map((paso) => [paso.de, paso.a]), [
    ['pendiente', 'en_revision'], ['en_revision', 'en_curso'], ['en_curso', 'en_revision'],
  ]);
  for (const paso of transiciones) assert.equal(typeof paso.fecha, 'string');
  // Editar el nombre no fabrica transiciones y conserva el historial.
  const renombrado = updSub('p-qa', 'entregables', id, { nombre: 'Informe final v2' })(estado);
  assert.equal(renombrado.proyectos[0].entregables[0].transiciones.length, 3);
});

test('el esfuerzo vive en la macro-hoja y pasa a las micros cuando existen', () => {
  const inicial = { ...base(), proyectos: [{ ...base().proyectos[0], estado: 'activo' }] };
  const conMacro = addMacro({ proyectoId: 'p-qa', etapaId: null, nombre: 'Campo', inicio: '2026-07-20', fin: '2026-07-24', esfuerzo: 'intenso' })(inicial);
  const macroId = conMacro.macros.at(-1).id;
  assert.equal(conMacro.macros.at(-1).esfuerzo, 'intenso');
  // Esfuerzo no canónico no se persiste.
  const invalido = updMacro(macroId, { esfuerzo: 'brutal' })(conMacro);
  assert.equal(invalido.macros.at(-1).esfuerzo, null);
  // Al nacer la primera micro, la macro deja de declarar esfuerzo…
  const conMicro = addMicro({ proyectoId: 'p-qa', macroId, nombre: 'Encuestas zona A', fecha: '2026-07-21', dias: 2, esfuerzo: 'ligero' })(conMacro);
  assert.equal(Object.hasOwn(conMicro.macros.at(-1), 'esfuerzo'), false);
  assert.equal(conMicro.micros.at(-1).esfuerzo, 'ligero');
  // …y ya no puede volver a declararlo mientras tenga micros.
  const reintento = updMacro(macroId, { esfuerzo: 'intenso' })(conMicro);
  assert.equal(Object.hasOwn(reintento.macros.at(-1), 'esfuerzo'), false);
});

test('una actividad admite varios responsables y sincroniza la compatibilidad', () => {
  const equipo = [
    { id: 'r-a', nombre: 'Kamila', iniciales: 'KA', rol: 'analista' },
    { id: 'r-b', nombre: 'Renzo', iniciales: 'RZ', rol: 'analista' },
    { id: 'r-x', nombre: 'Retirada', iniciales: 'RT', rol: 'analista', estado: 'retirado' },
  ];
  const inicial = { ...base(), responsables: equipo, proyectos: [{ ...base().proyectos[0], estado: 'activo' }] };
  const conMacro = addMacro({ proyectoId: 'p-qa', etapaId: null, nombre: 'Campo', inicio: '2026-07-20', fin: '2026-07-21', responsableIds: ['r-a', 'r-b', 'r-b', 'r-x'] })(inicial);
  const macro = conMacro.macros.at(-1);
  assert.deepEqual(macro.responsableIds, ['r-a', 'r-b']);
  assert.equal(macro.responsableId, 'r-a');
  // Un patch legacy de responsable único reescribe la lista (una sola verdad).
  const legacy = updMacro(macro.id, { responsableId: 'r-b' })(conMacro);
  assert.deepEqual(legacy.macros.at(-1).responsableIds, ['r-b']);
  assert.equal(legacy.macros.at(-1).responsableId, 'r-b');
});

test('confirmar etapa importada baja la bandera sin fabricar movimiento ni fecha', () => {
  const datos = {
    ...base(),
    proyectos: [{
      ...base().proyectos[0], id: 'p-imp', estado: 'iniciado', condicionOperativa: 'operativo',
      etapaEstudio: 'inicio', etapaEstudioRevisionPendiente: true,
      etapaEstudioOrigen: 'default-revision', historialEtapasEstudio: [],
    }],
  };
  const confirmado = confirmarEtapaImportada({ proyectoId: 'p-imp' })(datos);
  const pc = confirmado.proyectos.find((p) => p.id === 'p-imp');
  assert.equal(pc.etapaEstudioRevisionPendiente, false);
  assert.equal(pc.etapaEstudioOrigen, 'usuario');
  assert.equal(pc.etapaEstudio, 'inicio');
  // La confirmación NO inventa un movimiento ni una fecha de permanencia.
  assert.deepEqual(pc.historialEtapasEstudio, []);

  // Idempotente: con la bandera ya baja, no muta el estado.
  assert.equal(confirmarEtapaImportada({ proyectoId: 'p-imp' })(confirmado), confirmado);
});

test('los entregables son resultados opcionales de una macro y siguen su fecha de fin', () => {
  const inicial = {
    ...base(),
    proyectos: [
      { ...base().proyectos[0], estado: 'activo', insumos: [], entregables: [] },
      { id: 'p-otra', estado: 'activo', insumos: [], entregables: [], riesgos: [], controles: [], controlHistorial: [] },
    ],
    macros: [
      { id: 'm-1', proyectoId: 'p-qa', nombre: 'Informe', inicio: '2026-07-20', fin: '2026-07-24', estado: 'en_curso' },
      { id: 'm-otra', proyectoId: 'p-otra', nombre: 'Externa', inicio: '2026-07-20', fin: '2026-07-30', estado: 'pendiente' },
    ],
  };

  assert.strictEqual(
    addEntregable('p-qa', { nombre: 'Cruce inválido', macroId: 'm-otra' })(inicial),
    inicial,
  );
  const conResultado = addEntregable('p-qa', { nombre: 'Informe final', macroId: 'm-1' })(inicial);
  const entregable = conResultado.proyectos[0].entregables[0];
  assert.equal(entregable.fecha, '2026-07-24');
  assert.equal(entregable.macroId, 'm-1');

  const conSegundo = addEntregable('p-qa', { nombre: 'Anexos', macroId: 'm-1' })(conResultado);
  const reprogramado = updMacro('m-1', { fin: '2026-07-27' })(conSegundo);
  assert.deepEqual(reprogramado.proyectos[0].entregables.map((item) => item.fecha), ['2026-07-27', '2026-07-27']);

  const conProcedencia = {
    ...reprogramado,
    proyectos: reprogramado.proyectos.map((proyecto) => proyecto.id === 'p-qa'
      ? {
        ...proyecto,
        entregables: proyecto.entregables.map((item, index) => index === 0
          ? { ...item, importSource: { importId: 'imp-1', activityKey: 'a-1' } }
          : item),
      }
      : proyecto),
  };
  const editado = updSub('p-qa', 'entregables', entregable.id, { nombre: 'Informe aprobado' })(conProcedencia);
  assert.equal(editado.proyectos[0].entregables[0].macroId, 'm-1');
  assert.deepEqual(editado.proyectos[0].entregables[0].importSource, { importId: 'imp-1', activityKey: 'a-1' });

  const sinMacro = delMacro('m-1')(editado);
  assert.equal(sinMacro.proyectos[0].entregables[0].macroId, null);
  assert.equal(sinMacro.proyectos[0].entregables[0].fecha, '2026-07-27');
});

test('el entregable se sujeta a una macro-hoja o a una micro, nunca a una macro con micros', () => {
  const inicial = { ...base(), proyectos: [{ ...base().proyectos[0], estado: 'activo', insumos: [], entregables: [] }] };
  const conMacro = addMacro({ proyectoId: 'p-qa', etapaId: null, nombre: 'Procesamiento', inicio: '2026-07-20', fin: '2026-07-24' })(inicial);
  const macroId = conMacro.macros.at(-1).id;

  // Macro-hoja: acepta el entregable a su nivel y toma su fecha de fin.
  const conResultadoMacro = addEntregable('p-qa', { nombre: 'Base', macroId })(conMacro);
  assert.equal(conResultadoMacro.proyectos[0].entregables[0].macroId, macroId);
  assert.equal(conResultadoMacro.proyectos[0].entregables[0].fecha, '2026-07-24');

  // Nace una micro: la macro deja de ser hoja.
  const conMicro = addMicro({ proyectoId: 'p-qa', macroId, nombre: '1er entregable', fecha: '2026-07-21', dias: 1 })(conResultadoMacro);
  const microId = conMicro.micros.at(-1).id;

  // La macro con micros ya NO admite entregables nuevos a su nivel.
  assert.strictEqual(addEntregable('p-qa', { nombre: 'Otro', macroId })(conMicro), conMicro);
  // …pero la micro sí los recibe, tomando su fecha de fin.
  const conResultadoMicro = addEntregable('p-qa', { nombre: 'Reporte', microId })(conMicro);
  const entregableMicro = conResultadoMicro.proyectos[0].entregables.at(-1);
  assert.equal(entregableMicro.microId, microId);
  assert.equal(entregableMicro.macroId ?? null, null);

  // El entregable huérfano (colgaba de la macro antes de tener micros) no puede
  // repuntar a esa macro con micros; su hogar válido es una micro.
  const huerfanoId = conResultadoMicro.proyectos[0].entregables[0].id;
  assert.strictEqual(updSub('p-qa', 'entregables', huerfanoId, { macroId })(conResultadoMicro), conResultadoMicro);
  const reasignado = updSub('p-qa', 'entregables', huerfanoId, { microId })(conResultadoMicro);
  assert.equal(reasignado.proyectos[0].entregables[0].microId, microId);
  assert.equal(reasignado.proyectos[0].entregables[0].macroId, null);
});

test('una macro no puede finalizar hasta que todos sus entregables estén entregados', () => {
  const inicial = {
    ...base(),
    proyectos: [{
      ...base().proyectos[0], estado: 'activo', entregables: [
        { id: 'd-1', macroId: 'm-1', nombre: 'Informe', fecha: '2026-07-24', estado: 'entregado' },
        { id: 'd-2', macroId: 'm-1', nombre: 'Anexos', fecha: '2026-07-24', estado: 'pendiente' },
      ],
    }],
    macros: [{
      id: 'm-1', proyectoId: 'p-qa', nombre: 'Cierre', inicio: '2026-07-20', fin: '2026-07-24',
      estado: 'en_curso', responsableId: null,
    }],
  };
  const confirmacion = {
    kind: 'macro', id: 'm-1', ejecutor: 'cliente', responsableIds: [],
    confirmadoEn: '2026-07-24T18:00:00.000Z',
  };

  assert.strictEqual(confirmarActividadRealizada(confirmacion)(inicial), inicial);
  assert.strictEqual(updMacro('m-1', { estado: 'hecha' })(inicial), inicial);

  const entregado = updSub('p-qa', 'entregables', 'd-2', { estado: 'entregado' })(inicial);
  const finalizado = confirmarActividadRealizada(confirmacion)(entregado);
  assert.equal(finalizado.macros[0].estado, 'hecha');
});

test('un proyecto finalizado solo admite reapertura explícita y conserva el acta previa', () => {
  const original = {
    ...base(),
    proyectos: [{ ...base().proyectos[0], estado: 'activo', desempeno: {} }],
  };
  const cierre = formalizarCierreProyecto(original.proyectos[0], {
    resultado: 'Entrega aprobada', aprendizajes: 'Validar el alcance al inicio', desviaciones: '',
  }, '2026-07-19T20:30:00.000Z');

  assert.strictEqual(updProyecto('p-qa', { estado: 'cerrado' })(original), original);
  const cerrado = aplicarCierreProyecto({ proyectoId: 'p-qa', proyectoCerrado: cierre })(original);
  assert.equal(cerrado.proyectos[0].estado, 'finalizado');
  assert.strictEqual(addMacro({
    proyectoId: 'p-qa', nombre: 'Trabajo tardío', inicio: '2026-07-20', fin: '2026-07-21',
  })(cerrado), cerrado);
  assert.strictEqual(addMicro({
    proyectoId: 'p-qa', nombre: 'Trabajo tardío', fecha: '2026-07-20', dias: 1,
  })(cerrado), cerrado);
  const cerradoConTareas = {
    ...cerrado,
    macros: [{ id: 'm-cerrada', proyectoId: 'p-qa', nombre: 'Macro', inicio: '2026-07-20', fin: '2026-07-21' }],
    micros: [{ id: 'mi-cerrada', proyectoId: 'p-qa', nombre: 'Micro', fecha: '2026-07-20', dias: 1 }],
  };
  assert.strictEqual(updMacro('m-cerrada', { nombre: 'Cambio tardío' })(cerradoConTareas), cerradoConTareas);
  assert.strictEqual(updMicro('mi-cerrada', { nombre: 'Cambio tardío' })(cerradoConTareas), cerradoConTareas);
  assert.strictEqual(updProyecto('p-qa', { nombre: 'Edición tardía' })(cerrado), cerrado);

  const reabierto = cambiarEstadoProyecto({ proyectoId: 'p-qa', estado: 'ejecucion', fecha: '2026-07-20' })(cerrado);
  assert.equal(reabierto.proyectos[0].estado, 'ejecucion');
  assert.deepEqual(reabierto.proyectos[0].desempeno, cierre.desempeno);
});

test('un plan de recuperación enlaza bitácora, responsable y agenda en una transacción', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  const actualizado = activarPlanRecuperacion({
    proyectoId: 'p-qa', factorId: 'ejecucion', puntaje: 64,
    accion: 'Recuperar hitos críticos.', fecha: '2026-07-18',
  })(inicial);

  assert.equal(actualizado.bitacora.length, 1);
  assert.equal(actualizado.bitacora[0].seguimientoFecha, '2026-07-28');
  assert.equal(actualizado.bitacora[0].seguimientoResponsableId, 'r-1');
  assert.equal(actualizado.eventos.length, 1);
  assert.equal(actualizado.eventos[0].fecha, '2026-07-28');
  assert.equal(actualizado.eventos[0].recordatorioMinutos, 60);
  assert.equal(actualizado.eventos[0].origenSalud.bitacoraId, actualizado.bitacora[0].id);
});

test('no duplica un plan de recuperación que sigue abierto', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], { estado: 'activo', responsableIds: [], asignaciones: [] });
  const producer = activarPlanRecuperacion({
    proyectoId: 'p-qa', factorId: 'riesgos', puntaje: 70, fecha: '2026-07-18',
  });
  const primero = producer(inicial);
  const segundo = producer(primero);
  assert.strictEqual(segundo, primero);
  assert.equal(segundo.bitacora.length, 1);
  assert.equal(segundo.eventos.length, 1);
});

test('confirma responsabilidades manuales, conserva equipo histórico y registra la decisión', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    estado: 'activo',
    responsableIds: ['r-1'],
    asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
  });
  inicial.responsables.push(
    { id: 'r-1', nombre: 'Ana', rol: 'analista' },
    { id: 'r-2', nombre: 'Luis', rol: 'consultor' },
  );

  const actualizado = actualizarAsignacionesProyecto({
    proyectoId: 'p-qa',
    fecha: '2026-07-18',
    asignaciones: [
      { responsableId: 'r-2', responsabilidad: 'coordina' },
      { responsableId: 'r-2', responsabilidad: 'ejecuta' },
      { responsableId: 'r-2', responsabilidad: 'ejecuta' },
      { responsableId: 'inexistente', responsabilidad: 'informa' },
    ],
  })(inicial);

  assert.deepEqual(actualizado.proyectos[0].asignaciones, [
    { responsabilidad: 'coordina', sujetoTipo: 'persona', responsableId: 'r-2', recurso: null },
    { responsabilidad: 'ejecuta', sujetoTipo: 'persona', responsableId: 'r-2', recurso: null },
  ]);
  assert.deepEqual(actualizado.proyectos[0].responsableIds, ['r-1', 'r-2']);
  assert.equal(actualizado.bitacora.length, 1);
  assert.equal(actualizado.bitacora[0].tipo, 'decision');
  assert.match(actualizado.bitacora[0].texto, /asignadas coordina: Luis, ejecuta: Luis/);
  assert.match(actualizado.bitacora[0].texto, /retiradas coordina: Ana/);
  assert.deepEqual(actualizado.bitacora[0].origenGobernanza, {
    tipo: 'actualizacion-manual',
    agregadas: ['coordina:r-2', 'ejecuta:r-2'],
    retiradas: ['coordina:r-1'],
  });

  const sinCambios = actualizarAsignacionesProyecto({
    proyectoId: 'p-qa', fecha: '2026-07-18', asignaciones: actualizado.proyectos[0].asignaciones,
  })(actualizado);
  assert.strictEqual(sinCambios, actualizado);
});

test('formaliza funciones vacantes dentro del equipo y registra la decisión', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo',
    responsableIds: ['r-a', 'r-p'], asignaciones: [],
  });
  inicial.responsables.push(
    { id: 'r-a', nombre: 'Ana', rol: 'analista' },
    { id: 'r-p', nombre: 'Paula', rol: 'practicante' },
  );
  const actualizado = formalizarGobernanzaProyecto({
    proyectoId: 'p-qa', fecha: '2026-07-18', propuestas: [
      { responsabilidad: 'coordina', responsableId: 'r-a' },
      { responsabilidad: 'ejecuta', responsableId: 'r-p' },
      { responsabilidad: 'informa', responsableId: 'r-a' },
    ],
  })(inicial);
  assert.deepEqual(actualizado.proyectos[0].asignaciones, [
    { responsabilidad: 'coordina', responsableId: 'r-a' },
    { responsabilidad: 'ejecuta', responsableId: 'r-p' },
    { responsabilidad: 'informa', responsableId: 'r-a' },
  ]);
  assert.equal(actualizado.bitacora.length, 1);
  assert.match(actualizado.bitacora[0].texto, /coordina: Ana · ejecuta: Paula · informa: Ana/);
});

test('rechaza sugerencias ajenas al equipo y no reemplaza funciones cubiertas', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    estado: 'activo', responsableIds: ['r-a'],
    asignaciones: [{ responsabilidad: 'coordina', responsableId: 'r-a' }],
  });
  const resultado = formalizarGobernanzaProyecto({
    proyectoId: 'p-qa', fecha: '2026-07-18', propuestas: [
      { responsabilidad: 'coordina', responsableId: 'r-a' },
      { responsabilidad: 'ejecuta', responsableId: 'r-externo' },
    ],
  })(inicial);
  assert.strictEqual(resultado, inicial);
});

test('guarda un único corte de salud por fecha y conserva una ventana rotativa', () => {
  const inicial = { ...base(), cortesSalud: Array.from({ length: 52 }, (_, indice) => ({
    fecha: `2025-${String(Math.floor(indice / 28) + 1).padStart(2, '0')}-${String(indice % 28 + 1).padStart(2, '0')}`,
    puntaje: 70, estado: 'vigilado', proyectos: [],
  })) };
  const corte = {
    fecha: '2026-07-18', creadoEn: '2026-07-18T15:00:00-05:00', puntaje: 84, estado: 'vigilado', proyectos: [],
    gobernanza: { completos: 4, porFormalizar: 3, conBrechas: 1, funcionesFaltantes: 1, inyectado: 'no conservar' },
    capacidad: { excesoTotal: 23.4, celdasSobrecargadas: 7, inyectado: 'no conservar' },
  };
  const guardado = registrarCorteSalud(corte)(inicial);
  assert.equal(guardado.cortesSalud.length, 52);
  assert.equal(guardado.cortesSalud.at(-1).puntaje, 84);
  assert.equal(guardado.cortesSalud.at(-1).creadoEn, '2026-07-18T20:00:00.000Z');
  assert.deepEqual(guardado.cortesSalud.at(-1).gobernanza, { completos: 4, porFormalizar: 3, conBrechas: 1, funcionesFaltantes: 1 });
  assert.deepEqual(guardado.cortesSalud.at(-1).capacidad, { excesoTotal: 23, celdasSobrecargadas: 7 });
  const actualizado = registrarCorteSalud({ ...corte, puntaje: 86 })(guardado);
  assert.equal(actualizado.cortesSalud.length, 52);
  assert.equal(actualizado.cortesSalud.at(-1).puntaje, 86);
});

test('rechaza cortes de salud con puntajes o proyectos inválidos', () => {
  const inicial = base();
  assert.strictEqual(registrarCorteSalud({ fecha: '2026-07-18', puntaje: 120, proyectos: [] })(inicial), inicial);
  assert.strictEqual(registrarCorteSalud({ fecha: '2026-02-30', puntaje: 80, estado: 'vigilado', proyectos: [] })(inicial), inicial);
  assert.strictEqual(registrarCorteSalud({ fecha: '2026-07-18', puntaje: 80, estado: 'desconocido', proyectos: [] })(inicial), inicial);
  assert.strictEqual(registrarCorteSalud({ fecha: '2026-07-18', puntaje: 80, estado: 'vigilado', proyectos: [{ proyectoId: 'p-qa', puntaje: -1 }] })(inicial), inicial);
});

test('programa un comité con agenda congelada, aviso y disponibilidad vigente', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  const plan = prepararComiteCartera(inicial, '2026-07-18');
  const programado = programarComiteCartera(plan)(inicial);
  assert.equal(programado.eventos.length, 1);
  assert.equal(programado.eventos[0].recordatorioMinutos, 30);
  assert.equal(programado.eventos[0].origenComite.agenda.length, 1);
  assert.match(programado.eventos[0].descripcion, /DECISIÓN|CRITICA|reprogramación/i);
  assert.strictEqual(programarComiteCartera(plan)(programado), programado);
});

test('programa un comité aunque una decisión sea compartida o no tenga dueño', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1', 'r-2'], asignaciones: [
      { responsableId: 'r-1', responsabilidad: 'coordina' }, { responsableId: 'r-2', responsabilidad: 'coordina' },
    ],
    etapas: [], entregables: [],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' }, { id: 'r-2', nombre: 'Luis', rol: 'analista' });
  const plan = prepararComiteCartera(inicial, '2026-07-18');
  plan.agenda.push({ ...plan.agenda[0], itemId: 'sin-dueno', responsableIds: [], responsableId: null });
  const programado = programarComiteCartera(plan)(inicial);
  assert.equal(programado.eventos.length, 1);
  assert.deepEqual(programado.eventos[0].origenComite.agenda.map((item) => item.responsableId), [null, null]);
  assert.deepEqual(programado.eventos[0].origenComite.agenda[0].responsableIds, ['r-1', 'r-2']);
});

test('rechaza un comité si el bloque recomendado dejó de estar libre', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  const plan = prepararComiteCartera(inicial, '2026-07-18');
  inicial.eventos.push({
    id: 'ev-nuevo', titulo: 'Cruce nuevo', fecha: plan.recomendado.fecha,
    horaInicio: plan.recomendado.horaInicio, horaFin: plan.recomendado.horaFin,
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
  });
  assert.strictEqual(programarComiteCartera(plan)(inicial), inicial);
});

test('reprograma un comité libre sin alterar su agenda y conserva el historial', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  inicial.eventos.push({
    id: 'ev-comite', titulo: 'Comité', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente', recordatorioMinutos: 30,
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a', titulo: 'Decisión congelada' }] },
  });
  const actualizado = reprogramarComiteCartera({
    eventoId: 'ev-comite', fecha: '2026-07-21', horaInicio: '11:00', horaFin: '12:00', fechaCambio: '2026-07-18',
  })(inicial);
  assert.equal(actualizado.eventos[0].fecha, '2026-07-21');
  assert.equal(actualizado.eventos[0].origenComite.agenda[0].titulo, 'Decisión congelada');
  assert.deepEqual(actualizado.eventos[0].origenComite.reprogramaciones[0].desde, {
    fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00',
  });
  assert.strictEqual(updEvento('ev-comite', { titulo: 'Alterado' })(actualizado), actualizado);
  assert.strictEqual(delEvento('ev-comite')(actualizado), actualizado);
});

test('rechaza reprogramaciones pasadas, cerradas o con cruces vigentes', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  inicial.eventos.push(
    { id: 'ev-comite', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00', responsableIds: ['r-1'], estado: 'pendiente', origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }] } },
    { id: 'ev-cruce', fecha: '2026-07-21', horaInicio: '11:00', horaFin: '12:00', responsableIds: ['r-1'], estado: 'pendiente' },
  );
  const mover = (patch) => reprogramarComiteCartera({ eventoId: 'ev-comite', fechaCambio: '2026-07-18', ...patch })(inicial);
  assert.strictEqual(mover({ fecha: '2026-07-17', horaInicio: '11:00', horaFin: '12:00' }), inicial);
  assert.strictEqual(mover({ fecha: '2026-07-21', horaInicio: '11:00', horaFin: '12:00' }), inicial);
  const cerrado = structuredClone(inicial);
  cerrado.eventos[0].estado = 'completado';
  assert.strictEqual(reprogramarComiteCartera({ eventoId: 'ev-comite', fechaCambio: '2026-07-18', fecha: '2026-07-22', horaInicio: '11:00', horaFin: '12:00' })(cerrado), cerrado);
});

test('completa la logística sin descongelar la convocatoria', () => {
  const inicial = base();
  inicial.eventos.push({
    id: 'ev-comite', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    ubicacion: '', enlace: '', responsableIds: ['r-1'], recordatorioMinutos: 30, estado: 'pendiente',
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a', titulo: 'Decisión congelada' }] },
  });
  const agenda = inicial.eventos[0].origenComite.agenda;
  const actualizado = completarLogisticaComite({
    eventoId: 'ev-comite', fechaCambio: '2026-07-18', ubicacion: 'Sala Directorio', enlace: 'https://meet.example.com/cartera',
  })(inicial);
  const evento = actualizado.eventos[0];
  assert.equal(evento.ubicacion, 'Sala Directorio');
  assert.equal(evento.enlace, 'https://meet.example.com/cartera');
  assert.deepEqual(evento.origenComite.agenda, agenda);
  assert.deepEqual(evento.responsableIds, ['r-1']);
  assert.equal(evento.recordatorioMinutos, 30);
  assert.deepEqual(evento.origenComite.logisticaHistorial[0].desde, { ubicacion: '', enlace: '' });
});

test('rechaza logística insegura, vacía o para una sesión no vigente', () => {
  const inicial = base();
  inicial.eventos.push({
    id: 'ev-comite', ubicacion: '', enlace: '', estado: 'pendiente',
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }] },
  });
  const completar = (patch) => completarLogisticaComite({ eventoId: 'ev-comite', fechaCambio: '2026-07-18', ...patch })(inicial);
  assert.strictEqual(completar({ ubicacion: '', enlace: '' }), inicial);
  assert.strictEqual(completar({ enlace: 'javascript:alert(1)' }), inicial);
  assert.strictEqual(completar({ enlace: 'https://usuario:clave@example.com/sala' }), inicial);
  assert.strictEqual(completar({ ubicacion: 'x'.repeat(201) }), inicial);
  const cancelado = structuredClone(inicial);
  cancelado.eventos[0].estado = 'cancelado';
  assert.strictEqual(completarLogisticaComite({ eventoId: 'ev-comite', fechaCambio: '2026-07-18', ubicacion: 'Sala A' })(cancelado), cancelado);
});

test('registra confirmaciones de participantes con historial acotado', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana' }, { id: 'r-2', nombre: 'Luis' });
  inicial.eventos.push({
    id: 'ev-comite', estado: 'pendiente', responsableIds: ['r-1', 'r-2'],
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }] },
  });
  const confirmado = actualizarConfirmacionComite({
    eventoId: 'ev-comite', responsableId: 'r-1', estado: 'confirmada', fechaCambio: '2026-07-18',
  })(inicial);
  assert.deepEqual(confirmado.eventos[0].origenComite.confirmaciones.map((item) => [item.responsableId, item.estado]), [
    ['r-1', 'confirmada'], ['r-2', 'pendiente'],
  ]);
  assert.deepEqual(confirmado.eventos[0].origenComite.confirmacionesHistorial[0], {
    responsableId: 'r-1', desde: 'pendiente', hasta: 'confirmada', fechaCambio: '2026-07-18',
  });
});

test('rechaza respuestas ajenas, inválidas o de sesiones cerradas', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana' });
  inicial.eventos.push({ id: 'ev-comite', estado: 'pendiente', responsableIds: ['r-1'], origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }] } });
  const responder = (patch) => actualizarConfirmacionComite({ eventoId: 'ev-comite', responsableId: 'r-1', estado: 'confirmada', fechaCambio: '2026-07-18', ...patch })(inicial);
  assert.strictEqual(responder({ responsableId: 'fantasma' }), inicial);
  assert.strictEqual(responder({ estado: 'tal_vez' }), inicial);
  const cerrado = structuredClone(inicial);
  cerrado.eventos[0].estado = 'completado';
  assert.strictEqual(actualizarConfirmacionComite({ eventoId: 'ev-comite', responsableId: 'r-1', estado: 'confirmada', fechaCambio: '2026-07-18' })(cerrado), cerrado);
});

test('reasigna una decisión solo a un participante confirmado y conserva el movimiento', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana' }, { id: 'r-2', nombre: 'Luis' });
  inicial.eventos.push({
    id: 'ev-comite', estado: 'pendiente', responsableIds: ['r-1', 'r-2'],
    origenComite: {
      tipo: 'cartera',
      confirmaciones: [
        { responsableId: 'r-1', estado: 'declinada' },
        { responsableId: 'r-2', estado: 'confirmada' },
      ],
      agenda: [{ itemId: 'a', titulo: 'Aprobar mitigación', responsableId: 'r-1' }],
    },
  });
  const reasignado = reasignarConductorComite({
    eventoId: 'ev-comite', itemId: 'a', responsableId: 'r-2', fechaCambio: '2026-07-18',
  })(inicial);
  assert.equal(reasignado.eventos[0].origenComite.agenda[0].responsableId, 'r-2');
  assert.deepEqual(reasignado.eventos[0].origenComite.conduccionHistorial[0], {
    itemId: 'a', desdeResponsableId: 'r-1', hastaResponsableId: 'r-2', fechaCambio: '2026-07-18',
  });
  assert.strictEqual(reasignarConductorComite({
    eventoId: 'ev-comite', itemId: 'a', responsableId: 'r-1', fechaCambio: '2026-07-18',
  })(inicial), inicial);
  assert.strictEqual(reasignarConductorComite({
    eventoId: 'ev-comite', itemId: 'fantasma', responsableId: 'r-2', fechaCambio: '2026-07-18',
  })(inicial), inicial);
});

test('cancela una sesión con motivo sin borrar su agenda congelada', () => {
  const inicial = base();
  inicial.eventos.push({
    id: 'ev-comite', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    responsableIds: [], estado: 'pendiente',
    origenComite: { tipo: 'cartera', clave: 'comite:a', agenda: [{ itemId: 'a', titulo: 'Decisión pendiente' }] },
  });
  const cancelado = cancelarComiteCartera({
    eventoId: 'ev-comite', fecha: '2026-07-18', motivo: 'El cliente solicitó mover la decisión al siguiente ciclo.',
  })(inicial);
  assert.equal(cancelado.eventos[0].estado, 'cancelado');
  assert.equal(cancelado.eventos[0].origenComite.agenda[0].titulo, 'Decisión pendiente');
  assert.match(cancelado.eventos[0].origenComite.cancelacion.motivo, /cliente solicitó/);
  assert.strictEqual(cancelarComiteCartera({ eventoId: 'ev-comite', fecha: '2026-07-18', motivo: 'breve' })(inicial), inicial);
});

test('reconvoca una sesión cancelada como un nuevo evento enlazado', () => {
  const inicial = base();
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana Coordinadora' });
  inicial.eventos.push({
    id: 'ev-cancelado', titulo: 'Comité de cartera · 1 decisión', tipo: 'reunion',
    fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00', responsableIds: ['r-1'],
    recurrencia: 'ninguna', recordatorioMinutos: 30, estado: 'cancelado',
    origenComite: {
      tipo: 'cartera', clave: 'comite:a', cancelacion: { fecha: '2026-07-18', motivo: 'Cambio solicitado por el cliente.' },
      agenda: [{ itemId: 'a', prioridad: 'alta', titulo: 'Decisión pendiente', decision: 'Aprobar el siguiente paso.' }],
    },
  });
  const reconvocado = reconvocarComiteCartera({
    eventoId: 'ev-cancelado', fechaCambio: '2026-07-18', fecha: '2026-07-21', horaInicio: '11:00', horaFin: '12:00',
  })(inicial);
  const cancelado = reconvocado.eventos.find((item) => item.id === 'ev-cancelado');
  const nueva = reconvocado.eventos.find((item) => item.id === cancelado.origenComite.reconvocadaComo);
  assert.equal(reconvocado.eventos.length, 2);
  assert.equal(nueva.estado, 'pendiente');
  assert.equal(nueva.origenComite.reconvocadaDe, 'ev-cancelado');
  assert.equal(nueva.origenComite.agenda[0].titulo, 'Decisión pendiente');
  assert.equal(nueva.recordatorioMinutos, 30);
  assert.deepEqual(nueva.origenComite.confirmaciones, [{ responsableId: 'r-1', estado: 'pendiente', actualizadoEn: '2026-07-18' }]);
  assert.strictEqual(reconvocarComiteCartera({
    eventoId: 'ev-cancelado', fechaCambio: '2026-07-18', fecha: '2026-07-22', horaInicio: '11:00', horaFin: '12:00',
  })(reconvocado), reconvocado);
});

test('cierra el comité con acta, proyecta acuerdos y pausa señales resueltas', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  const plan = prepararComiteCartera(inicial, '2026-07-18');
  const programado = programarComiteCartera(plan)(inicial);
  const evento = programado.eventos[0];
  const cerrado = cerrarComiteCartera({
    eventoId: evento.id, fecha: evento.fecha,
    resoluciones: evento.origenComite.agenda.map((item) => ({
      itemId: item.itemId, estado: 'aprobada', acuerdo: 'Se aprueba reprogramar y comunicar el nuevo cierre.',
      responsableId: 'r-1', seguimientoFecha: null,
    })),
  })(programado);
  assert.equal(cerrado.eventos[0].estado, 'completado');
  assert.equal(cerrado.eventos[0].origenComite.acta.resoluciones[0].estado, 'aprobada');
  assert.equal(cerrado.bitacora.length, 1);
  assert.equal(cerrado.bitacora[0].seguimientoEstado, 'registrado');
  const siguiente = prepararComiteCartera(cerrado, evento.fecha);
  assert.equal(siguiente.agenda.length, 0, 'el mismo frente queda pausado durante la ventana del acuerdo');
  assert.equal(siguiente.ultimoCerrado.id, evento.id);
});

test('rechaza actas incompletas o seguimientos diferidos sin fecha', () => {
  const inicial = base();
  Object.assign(inicial.proyectos[0], {
    nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [],
  });
  inicial.responsables.push({ id: 'r-1', nombre: 'Ana', rol: 'analista' });
  const programado = programarComiteCartera(prepararComiteCartera(inicial, '2026-07-18'))(inicial);
  const evento = programado.eventos[0];
  assert.strictEqual(cerrarComiteCartera({ eventoId: evento.id, fecha: evento.fecha, resoluciones: [] })(programado), programado);
  assert.strictEqual(cerrarComiteCartera({
    eventoId: evento.id, fecha: evento.fecha,
    resoluciones: evento.origenComite.agenda.map((item) => ({
      itemId: item.itemId, estado: 'diferida', acuerdo: 'Revisar alcance.', responsableId: 'r-1', seguimientoFecha: null,
    })),
  })(programado), programado);
});

// ---- reordenamiento por arrastre (Plan de trabajo) ----
const baseReorden = () => ({
  proyectos: [{
    id: 'p-qa', nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo',
    etapas: [{ id: 'e-1', nombre: 'Fase A', inicio: '2026-07-01', fin: '2026-07-10' },
      { id: 'e-2', nombre: 'Fase B', inicio: '2026-07-11', fin: '2026-07-20' },
      { id: 'e-3', nombre: 'Fase C', inicio: '2026-07-21', fin: '2026-07-30' }],
    entregables: [], riesgos: [], controles: [], controlHistorial: [],
  }],
  macros: [
    { id: 'm-1', proyectoId: 'p-qa', etapaId: 'e-1', nombre: 'Macro 1', inicio: '2026-07-01', fin: '2026-07-05', estado: 'pendiente' },
    { id: 'm-2', proyectoId: 'p-qa', etapaId: 'e-1', nombre: 'Macro 2', inicio: '2026-07-06', fin: '2026-07-10', estado: 'pendiente' },
    { id: 'm-3', proyectoId: 'p-qa', etapaId: 'e-2', nombre: 'Macro 3', inicio: '2026-07-11', fin: '2026-07-15', estado: 'pendiente' },
  ],
  micros: [
    { id: 'mi-1', proyectoId: 'p-qa', macroId: 'm-1', nombre: 'Micro 1', fecha: '2026-07-01', dias: 1, estado: 'pendiente' },
    { id: 'mi-2', proyectoId: 'p-qa', macroId: 'm-1', nombre: 'Micro 2', fecha: '2026-07-02', dias: 1, estado: 'pendiente' },
    { id: 'mi-3', proyectoId: 'p-qa', macroId: 'm-2', nombre: 'Micro 3', fecha: '2026-07-06', dias: 1, estado: 'pendiente' },
  ],
  bitacora: [], eventos: [], responsables: [],
});

test('reordenarEtapas reacomoda las fases del proyecto', () => {
  const siguiente = reordenarEtapas('p-qa', ['e-3', 'e-1', 'e-2'])(baseReorden());
  assert.deepEqual(siguiente.proyectos[0].etapas.map((e) => e.id), ['e-3', 'e-1', 'e-2']);
});

test('reordenarMacros reordena solo las macros de la fase y conserva las ajenas', () => {
  const siguiente = reordenarMacros('p-qa', 'e-1', ['m-2', 'm-1'])(baseReorden());
  // m-3 (fase e-2) mantiene su posición; el subconjunto de e-1 se invierte en sus slots.
  assert.deepEqual(siguiente.macros.map((m) => m.id), ['m-2', 'm-1', 'm-3']);
  assert.equal(siguiente.macros[2].etapaId, 'e-2');
});

test('reordenarMicros reordena solo las micros de la macro', () => {
  const siguiente = reordenarMicros('p-qa', 'm-1', ['mi-2', 'mi-1'])(baseReorden());
  assert.deepEqual(siguiente.micros.map((mi) => mi.id), ['mi-2', 'mi-1', 'mi-3']);
});

test('el reordenamiento ignora órdenes inválidas o incompletas', () => {
  const inicial = baseReorden();
  assert.strictEqual(reordenarEtapas('p-qa', ['e-1', 'e-2'])(inicial), inicial, 'orden incompleto no muta');
  assert.strictEqual(reordenarMacros('p-qa', 'e-1', ['m-1', 'm-3'])(inicial), inicial, 'id ajeno no muta');
  assert.strictEqual(reordenarMicros('p-qa', 'm-1', ['mi-1', 'mi-1'])(inicial), inicial, 'duplicado no muta');
});

test('marcarFeriado agrega, actualiza el nombre y ordena por fecha; quitarFeriado elimina', () => {
  const base = { feriados: [] };
  const uno = marcarFeriado({ fecha: '2026-07-28', nombre: '  Fiestas Patrias  ' })(base);
  assert.deepEqual(uno.feriados, [{ fecha: '2026-07-28', nombre: 'Fiestas Patrias' }], 'agrega y recorta el nombre');

  const dos = marcarFeriado({ fecha: '2026-07-06' })(uno);
  assert.deepEqual(dos.feriados.map((f) => f.fecha), ['2026-07-06', '2026-07-28'], 'mantiene el orden por fecha');

  const renombrado = marcarFeriado({ fecha: '2026-07-28', nombre: 'Independencia' })(dos);
  assert.equal(renombrado.feriados.length, 2, 'no duplica una fecha ya marcada');
  assert.equal(feriadoDe(renombrado, '2026-07-28').nombre, 'Independencia', 'actualiza el nombre existente');

  assert.strictEqual(marcarFeriado({ fecha: '' })(dos), dos, 'ignora fecha vacía');

  const quitado = quitarFeriado('2026-07-28')(renombrado);
  assert.equal(esFeriado(quitado, '2026-07-28'), false, 'quitarFeriado elimina la fecha');
  assert.equal(quitado.feriados.length, 1);
});

test('migrarDatos normaliza feriados: recorta nombre y descarta entradas sin fecha', () => {
  const migrado = migrarDatos({
    feriados: [
      { fecha: '2026-07-28', nombre: '  Fiestas Patrias ' },
      { nombre: 'Sin fecha' },
      { fecha: '' },
      { fecha: '2026-01-01' },
    ],
  });
  assert.deepEqual(migrado.feriados, [
    { fecha: '2026-07-28', nombre: 'Fiestas Patrias' },
    { fecha: '2026-01-01', nombre: '' },
  ]);
});

test('confirmar un envío dicho en reunión cierra el entregable con la fecha de la nota', () => {
  const inicial = {
    ...base(),
    proyectos: [{
      id: 'p-qa', nombre: 'Estudio QA', codigo: 'QA-01', estado: 'activo', color: '#155e75',
      etapas: [], insumos: [], riesgos: [], controles: [], controlHistorial: [],
      entregables: [{ id: 'en-1', nombre: 'Base codificada', fecha: '2026-08-14', estado: 'en_revision' }],
    }],
    bitacora: [{ id: 'b-1', proyectoId: 'p-qa', tipo: 'reunion', fecha: '2026-08-17', texto: '**Enviado:** @[Base codificada](entregable:en-1)' }],
  };
  const hecho = marcarEntregadoSegunNota({ proyectoId: 'p-qa', entregableId: 'en-1', entradaId: 'b-1' })(inicial);
  const entregable = hecho.proyectos[0].entregables[0];
  assert.equal(entregable.estado, 'entregado');
  // El paso queda fechado el día en que se dijo, y apunta a la nota que lo dijo.
  assert.deepEqual(entregable.transiciones.at(-1), {
    de: 'en_revision', a: 'entregado', fecha: '2026-08-17T12:00:00.000Z', origenEntradaId: 'b-1',
  });
  // Sin nota que lo respalde, o ya entregado, no hace nada.
  assert.strictEqual(marcarEntregadoSegunNota({ proyectoId: 'p-qa', entregableId: 'en-1', entradaId: 'b-x' })(inicial), inicial);
  assert.strictEqual(marcarEntregadoSegunNota({ proyectoId: 'p-qa', entregableId: 'en-1', entradaId: 'b-1' })(hecho), hecho);
});

test('la ficha registra la fecha de aprobación y rechaza fechas o referencias inválidas', () => {
  const inicial = migrarDatos(base());
  const id = inicial.proyectos[0].id;
  assert.equal(inicial.proyectos[0].fechaAprobacion, '');
  const aprobado = updProyecto(id, { fechaAprobacion: '2026-08-12', aprobacionReferencia: 'OS 045-2026' })(inicial);
  assert.equal(aprobado.proyectos[0].fechaAprobacion, '2026-08-12');
  assert.equal(aprobado.proyectos[0].aprobacionReferencia, 'OS 045-2026');
  assert.strictEqual(updProyecto(id, { fechaAprobacion: '12/08/2026' })(inicial), inicial);
  assert.strictEqual(updProyecto(id, { fechaAprobacion: '2026-02-30' })(inicial), inicial);
  assert.strictEqual(updProyecto(id, { aprobacionReferencia: 'x'.repeat(81) })(inicial), inicial);
  assert.equal(updProyecto(id, { fechaAprobacion: '' })(aprobado).proyectos[0].fechaAprobacion, '');
});
