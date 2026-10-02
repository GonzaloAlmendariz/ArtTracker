import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fijaVigente, ajustesCierreDia, diasHabilesPrevios, historialDeTarea, resumenDelCierre, textoDiasFija,
  tareasDelCierre, ultimoRegistroPrevio,
} from './cierre-dia.js';
import { actualizarAjustesCierreDia, registrarCierreDia } from './mutators.js';
import { GRUPO_EQUIPO_CUANTITATIVO_ID, migrarDatos } from './domain.js';

const HOY = '2026-09-29'; // martes

function baseData() {
  return {
    responsables: [
      { id: 'r-uli', nombre: 'Ulises', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      { id: 'r-kam', nombre: 'Kamila', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      { id: 'r-otra', nombre: 'Vera', estado: 'activo', grupoId: 'g-otro' },
    ],
    proyectos: [
      { id: 'p1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo' },
      { id: 'p2', nombre: 'Cerrado', estado: 'finalizado' },
    ],
    macros: [
      // Con micros: se pregunta por las micros, no por la macro.
      { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-09-21', fin: '2026-10-09', estado: 'en_curso', responsableIds: ['r-uli'] },
      // Sin micros y en curso por fechas.
      { id: 'm2', proyectoId: 'p1', nombre: 'Revisar base limpia', inicio: '2026-09-29', fin: '2026-10-01', estado: 'pendiente', responsableIds: ['r-kam'] },
      // Aún no empieza.
      { id: 'm3', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-10-05', fin: '2026-10-09', estado: 'pendiente', responsableIds: ['r-kam'] },
      // Hecha.
      { id: 'm4', proyectoId: 'p1', nombre: 'Piloto', inicio: '2026-09-01', fin: '2026-09-10', estado: 'hecha', responsableIds: ['r-kam'] },
      // De un proyecto finalizado.
      { id: 'm5', proyectoId: 'p2', nombre: 'Viejo', inicio: '2026-09-01', fin: '2026-10-10', estado: 'en_curso', responsableIds: ['r-kam'] },
      // Vencida hace meses sin marcarse en curso: ya no se pregunta.
      { id: 'm6', proyectoId: 'p1', nombre: 'Olvidada', inicio: '2026-06-01', fin: '2026-06-10', estado: 'pendiente', responsableIds: ['r-kam'] },
    ],
    micros: [
      { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Pasar fichas', fecha: '2026-09-28', dias: 5, estado: 'en_curso', responsableIds: ['r-uli'] },
    ],
    bitacora: [
      { id: 'b1', proyectoId: 'p1', fecha: '2026-09-28', texto: '- [ ] Enviar tablas @[Kamila](persona:r-kam)\n- [x] Hecho ya @[Kamila](persona:r-kam)' },
    ],
    feriados: [],
    cierresDia: [],
  };
}

test('arma las tareas de hoy por persona del equipo cuantitativo', () => {
  const personas = tareasDelCierre(baseData(), HOY);
  assert.deepEqual(personas.map((p) => p.responsableId), ['r-uli', 'r-kam']);
  const [uli, kam] = personas;
  assert.deepEqual(uli.tareas.map((t) => t.clave), ['micro:mi1']);
  assert.deepEqual(uli.tareas[0], {
    ...uli.tareas[0], diaActual: 2, diasTotales: 5, vencida: false,
  });
  assert.deepEqual(kam.tareas.map((t) => t.tipo), ['macro', 'compromiso']);
  assert.equal(kam.tareas[0].titulo, 'Revisar base limpia');
  assert.equal(kam.tareas[0].diaActual, 1);
  assert.equal(kam.tareas[0].diasTotales, 3);
  assert.equal(kam.tareas[1].clave, 'compromiso:b1:0');
});

test('no pregunta al dueño por sus propias tareas', () => {
  const d = { ...baseData(), ajustes: { miResponsableId: 'r-kam' } };
  assert.deepEqual(tareasDelCierre(d, HOY).map((p) => p.responsableId), ['r-uli']);
});

test('pregunta al equipo de «Mi perfil» aunque su grupo tenga otro id', () => {
  const d = {
    ...baseData(),
    gruposEquipo: [{ id: 'ge-propio', nombre: 'Equipo cuantitativo' }, { id: 'ge-otro', nombre: 'Campo' }],
    responsables: [
      { id: 'r-yo', nombre: 'Gonzalo', estado: 'activo', grupoId: 'ge-propio' },
      { id: 'r-uli', nombre: 'Ulises', estado: 'activo', grupoId: 'ge-propio' },
      { id: 'r-kam', nombre: 'Kamila', estado: 'activo', grupoId: 'ge-propio' },
      { id: 'r-ret', nombre: 'Retirado', estado: 'retirado', grupoId: 'ge-propio' },
      { id: 'r-campo', nombre: 'Magda', estado: 'activo', grupoId: 'ge-otro' },
    ],
    ajustes: { miResponsableId: 'r-yo', miGrupoId: 'ge-propio' },
  };
  const personas = tareasDelCierre(d, HOY);
  assert.deepEqual(personas.map((p) => p.responsableId), ['r-uli', 'r-kam']);
  assert.deepEqual(personas[0].tareas.map((t) => t.clave), ['micro:mi1']);
});

test('registra, reemplaza y borra el estado del día; el motivo solo cuando no va bien', () => {
  let d = baseData();
  d = registrarCierreDia({ fecha: HOY, responsableId: 'r-kam', clave: 'macro:m2', estado: 'no', motivo: '  Falta la base de Arequipa ', titulo: 'Revisar base limpia' })(d);
  assert.equal(d.cierresDia.length, 1);
  assert.equal(d.cierresDia[0].motivo, 'Falta la base de Arequipa');
  const id = d.cierresDia[0].id;
  d = registrarCierreDia({ fecha: HOY, responsableId: 'r-kam', clave: 'macro:m2', estado: 'bien', motivo: 'no se guarda' })(d);
  assert.equal(d.cierresDia.length, 1);
  assert.equal(d.cierresDia[0].id, id);
  assert.equal(d.cierresDia[0].motivo, '');
  d = registrarCierreDia({ fecha: HOY, responsableId: 'r-kam', clave: 'macro:m2', estado: null })(d);
  assert.equal(d.cierresDia.length, 0);
});

test('resume lo revisado y lo que falta', () => {
  let d = baseData();
  d = registrarCierreDia({ fecha: HOY, responsableId: 'r-uli', clave: 'micro:mi1', estado: 'no', motivo: 'Faltan 12 fichas' })(d);
  assert.deepEqual(resumenDelCierre(d, HOY), { total: 3, revisadas: 1, faltan: 2, conProblema: 1, personasPendientes: 1 });
});

test('el historial salta fines de semana y feriados y lee lo registrado', () => {
  let d = { ...baseData(), feriados: [{ fecha: '2026-09-25', nombre: 'Prueba' }] };
  assert.deepEqual(diasHabilesPrevios(d, HOY, 3), ['2026-09-23', '2026-09-24', '2026-09-28']);
  d = registrarCierreDia({ fecha: '2026-09-28', responsableId: 'r-uli', clave: 'micro:mi1', estado: 'bien' })(d);
  const historial = historialDeTarea(d, 'r-uli', 'micro:mi1', HOY, 3);
  assert.deepEqual(historial.map((h) => h.registro?.estado ?? null), [null, null, 'bien']);
  assert.equal(ultimoRegistroPrevio(d, 'r-uli', 'micro:mi1', HOY).fecha, '2026-09-28');
});

test('ajustes del aviso: 5:30 pm por defecto y hora validada', () => {
  assert.deepEqual(ajustesCierreDia({}), { hora: '17:30', aviso: true, sabado: [] });
  let d = migrarDatos({});
  assert.deepEqual(d.cierresDia, []);
  d = actualizarAjustesCierreDia({ hora: '18:00' })(d);
  assert.deepEqual(ajustesCierreDia(d), { hora: '18:00', aviso: true, sabado: [] });
  d = actualizarAjustesCierreDia({ hora: '99:99', aviso: false })(d);
  assert.deepEqual(ajustesCierreDia(d), { hora: '17:30', aviso: false, sabado: [] });
});

test('las tareas diarias fijas entran los días que tocan, primero en la lista', async () => {
  const { addTareaFija } = await import('./mutators.js');
  let d = baseData();
  d = addTareaFija({ responsableId: 'r-uli', titulo: 'Pasar fichas del día anterior', desde: '2026-09-28' })(d);
  d = addTareaFija({ responsableId: 'r-kam', titulo: 'Revisar la plataforma', dias: [1, 3], desde: '2026-09-28' })(d);
  // Aún no empieza.
  d = addTareaFija({ responsableId: 'r-uli', titulo: 'Desde octubre', desde: '2026-10-01' })(d);
  const [uli, kam] = tareasDelCierre(d, HOY); // martes
  assert.deepEqual(uli.tareas.map((t) => t.tipo), ['fija', 'micro']);
  assert.equal(uli.tareas[0].titulo, 'Pasar fichas del día anterior');
  assert.ok(!kam.tareas.some((t) => t.tipo === 'fija'));
  const miercoles = tareasDelCierre(d, '2026-09-30')[1];
  assert.equal(miercoles.tareas[0].titulo, 'Revisar la plataforma');
  assert.equal(textoDiasFija([3, 1]), 'Lun, Mié');
  assert.equal(textoDiasFija([]), 'Todos los días');
});

test('quitar una tarea fija conserva su historia si ya se revisó antes', async () => {
  const { addTareaFija, retirarTareaFija } = await import('./mutators.js');
  let d = addTareaFija({ responsableId: 'r-uli', titulo: 'Pasar fichas', desde: '2026-09-21' })(baseData());
  const id = d.tareasFijas[0].id;
  // Sin historia: desaparece.
  assert.equal(retirarTareaFija(id, HOY)(d).tareasFijas.length, 0);
  d = registrarCierreDia({ fecha: '2026-09-28', responsableId: 'r-uli', clave: `fija:${id}`, estado: 'bien' })(d);
  d = registrarCierreDia({ fecha: HOY, responsableId: 'r-uli', clave: `fija:${id}`, estado: 'bien' })(d);
  d = retirarTareaFija(id, HOY)(d);
  assert.equal(d.tareasFijas[0].hasta, '2026-09-28');
  assert.deepEqual(d.cierresDia.map((r) => r.fecha), ['2026-09-28']);
  assert.ok(!tareasDelCierre(d, HOY)[0].tareas.some((t) => t.tipo === 'fija'));
});

test('una actividad recurrente colgada de una macro solo se pide en sus fechas', () => {
  const d = baseData();
  d.macros.push({ id: 'm-campo', proyectoId: 'p1', nombre: 'Campo de CCSS', inicio: '2026-09-21', fin: '2026-10-02', estado: 'en_curso', responsableIds: ['r-uli'] });
  d.tareasFijas = [{ id: 'f1', responsableId: 'r-uli', titulo: 'Escanear las fichas del día', dias: [1, 2, 3, 4, 5], proyectoId: null, macroId: 'm-campo', desde: '2026-09-01' }];
  const fija = d.tareasFijas[0];
  assert.equal(fijaVigente(fija, '2026-09-29', d), true);
  assert.equal(fijaVigente(fija, '2026-10-05', d), false, 'terminó la macro');
  assert.equal(fijaVigente(fija, '2026-09-18', d), false, 'aún no empieza');
  const uli = tareasDelCierre(d, '2026-09-29').find((p) => p.responsableId === 'r-uli');
  const tarea = uli.tareas.find((t) => t.tipo === 'fija');
  assert.deepEqual([tarea.proyectoId, tarea.macroId], ['p1', 'm-campo']);
  d.macros.at(-1).estado = 'hecha';
  assert.equal(fijaVigente(fija, '2026-09-29', d), false, 'macro hecha');
  assert.equal(fijaVigente({ ...fija, macroId: 'no-existe' }, '2026-09-29', d), true, 'si la macro ya no existe, rige como antes');
});

test('una tarea en espera de alguien de fuera no sale vencida y dice a quién espera', () => {
  const d = baseData();
  d.macros = d.macros.map((m) => (m.id === 'm2'
    ? { ...m, fin: '2026-09-28', inicio: '2026-09-25', espera: { de: 'Fanny (CCSS)', que: 'Autorización', desde: '2026-09-25', hasta: '2026-09-28' } }
    : m));
  const tarea = tareasDelCierre(d, HOY).find((p) => p.responsableId === 'r-kam').tareas.find((t) => t.clave === 'macro:m2');
  assert.equal(tarea.vencida, false);
  assert.deepEqual(tarea.espera, { de: 'Fanny (CCSS)', que: 'Autorización', hasta: '2026-09-28', tarde: true });
});
