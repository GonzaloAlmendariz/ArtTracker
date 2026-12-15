// Ida y vuelta con campos que esta versión no conoce (equipo-plan-v1, «Campos
// que se pierden»): una versión vieja de la app que migra o guarda no debe
// borrar lo que escribió una versión más nueva en el mismo servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { camposDesconocidos, conservarDesconocidos } from './campos-desconocidos.js';
import { migrarDatos, normalizarAjustes, normalizarAjustesCarga } from './domain.js';
import {
  actualizarAjustesCarga, actualizarAjustesCierreDia, actualizarAsignacionesProyecto, actualizarPresupuestoProyecto,
  actualizarPropuestaEconomica, devolverConComentarios, exigirReporteCompleto, fijarLlegadaRonda, llegoLaRespuesta,
  marcarListoParaRevision, marcarObservacion, moverMacroAFase, moverMicroAMacro, recibirParaRevision,
  registrarCierreDia, updEntrada, updMacro, updMicro, updProyecto, updResponsable, updSub,
} from './mutators.js';
import { updLeccion } from './lecciones.js';
import { normalizarRondas } from './revision.js';
import { ajustesReporteEquipo } from './reporte-equipo.js';

const FUTURO = Object.freeze({ version: 99, nota: 'escrito por una versión más nueva', lista: [1, 2] });
const futuro = (marca) => ({ ...FUTURO, marca });
const TOKEN = 'a'.repeat(32);

// Datos con `campoDelFuturo` en cada nivel.
const datos = () => ({
  version: 8,
  campoDelFuturo: futuro('raiz'),
  gruposEquipo: [{ id: 'g-1', nombre: 'Campo', campoDelFuturo: futuro('grupo') }],
  responsables: [
    { id: 'r-1', nombre: 'Ana Torres', rol: 'sin_definir', grupoId: 'g-1', estado: 'activo', campoDelFuturo: futuro('persona') },
    { id: 'r-2', nombre: 'Luis Rojas', rol: 'sin_definir', grupoId: null, estado: 'activo' },
  ],
  disponibilidades: [{ responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 20, motivo: '', nota: '', campoDelFuturo: futuro('disponibilidad') }],
  feriados: [{ fecha: '2026-07-28', nombre: 'Fiestas Patrias', campoDelFuturo: futuro('feriado') }],
  catalogos: {
    categorias: [{ id: 'c-encuesta', nombre: 'Encuesta', color: '#155e75', campoDelFuturo: futuro('categoria') }],
    estadosProyecto: [{ id: 'ejecucion', nombre: 'Ejecución', color: '#134E4A', campoDelFuturo: futuro('estado') }],
    catalogoDelFuturo: [{ id: 'x' }],
  },
  ajustes: {
    miResponsableId: 'r-1',
    campoDelFuturo: futuro('ajustes'),
    accionesNota: [{ valor: 'enviar', etiqueta: 'enviar', grupo: 'hacer', detalle: '', campoDelFuturo: futuro('accion') }],
    cierreDia: { hora: '17:40', aviso: true, sabado: [], campoDelFuturo: futuro('cierreDia') },
    reporteEquipo: { activo: true, enlaces: { 'r-1': TOKEN, 'r-2': 'corto' }, equipo: TOKEN, obligatorio: false, campoDelFuturo: futuro('reporteEquipo') },
  },
  ajustesCarga: { margenAlto: 0, margenCritico: 1, toleranciaGrupoDias: 0, capacidadSemanal: {}, campoDelFuturo: futuro('ajustesCarga') },
  proyectos: [{
    id: 'p-1', nombre: 'Estudio de prueba', codigo: 'EP-01', estado: 'ejecucion', etapaEstudio: 'campo', color: '#155e75',
    deadline: '2026-09-30',
    campoDelFuturo: futuro('proyecto'),
    asignaciones: [{ responsabilidad: 'coordina', responsableId: 'r-1', campoDelFuturo: futuro('asignacion') }],
    presupuesto: {
      moneda: 'PEN', asignado: 1000, campoDelFuturo: futuro('presupuesto'),
      partidas: [{ id: 'pa-1', categoria: 'campo', concepto: 'Viáticos', planificado: 500, ejecutado: 100, campoDelFuturo: futuro('partida') }],
      horas: [{ id: 'h-1', personaId: 'r-1', planificadas: 10, reales: 4, campoDelFuturo: futuro('horas') }],
    },
    propuestaEconomica: { montoOfertado: 2000, fechaPresentacion: '', fechaLimitePropuesta: '', campoDelFuturo: futuro('propuesta') },
    etapas: [
      { id: 'e-1', nombre: 'Diseño', inicio: '2026-07-01', fin: '2026-07-31', campoDelFuturo: futuro('etapa') },
      { id: 'e-2', nombre: 'Campo', inicio: '2026-08-01', fin: '2026-08-31' },
    ],
    insumos: [{ id: 'i-1', nombre: 'Base de datos', estado: 'pendiente', campoDelFuturo: futuro('insumo') }],
    entregables: [{
      id: 'd-1', nombre: 'Informe', fecha: '2026-08-14', estado: 'en_curso',
      campoDelFuturo: futuro('entregable'), carpeta: 'https://ejemplo.invalid/carpeta',
      conformidad: { en: '2026-08-15', campoDelFuturo: futuro('conformidad') },
      cambiosFecha: [{ de: '2026-08-10', a: '2026-08-14', fecha: '2026-08-01T10:00:00.000Z', campoDelFuturo: futuro('cambioFecha') }],
      rondas: [{
        enviadoEn: '2026-08-01T10:00:00.000Z', revisionDesde: '2026-08-01T11:00:00.000Z', resultado: 'comentarios',
        comentarios: 'Ajustar tablas', cerradaEn: '2026-08-01T12:00:00.000Z', campoDelFuturo: futuro('ronda'),
        observaciones: [{ id: 'o1', texto: 'Ajustar tablas', estado: 'pendiente', atendida: true, campoDelFuturo: futuro('observacion') }],
      }],
    }],
  }],
  macros: [{
    id: 'm-1', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Diseño muestral', inicio: '2026-07-06', fin: '2026-07-10',
    estado: 'pendiente', responsableId: 'r-1', responsableIds: ['r-1'], campoDelFuturo: futuro('macro'),
    espera: { de: 'Cliente', que: 'Aprobación', desde: '2026-07-01', campoDelFuturo: futuro('espera') },
  }, {
    id: 'm-2', proyectoId: 'p-1', etapaId: 'e-2', nombre: 'Campo', inicio: '2026-08-03', fin: '2026-08-14',
    estado: 'pendiente', responsableId: null, responsableIds: [],
  }],
  micros: [{
    id: 'mi-1', proyectoId: 'p-1', macroId: 'm-1', nombre: 'Marco muestral', fecha: '2026-07-07', dias: 2,
    estado: 'pendiente', responsableId: 'r-1', responsableIds: ['r-1'], campoDelFuturo: futuro('micro'),
  }],
  bitacora: [{
    id: 'b-1', proyectoId: 'p-1', tipo: 'avance', texto: 'Se envió el marco.', autorId: 'r-1', fecha: '2026-07-07',
    campoDelFuturo: futuro('nota'),
  }],
  lecciones: [{
    id: 'lec-1', proyectoId: 'p-1', etapa: 'campo', tipo: 'repetir', titulo: 'Capacitar antes', quepaso: '', aprendizaje: '',
    fecha: '2026-07-07', autorId: 'r-1', campoDelFuturo: futuro('leccion'),
  }],
  cierresDia: [{
    id: 'c-1', fecha: '2026-07-07', responsableId: 'r-1', clave: 'macro:m-1', estado: 'si', motivo: '', titulo: 'Diseño',
    proyectoId: 'p-1', registradoEn: '2026-07-07T22:00:00.000Z', campoDelFuturo: futuro('cierreDia-registro'),
  }],
  eventos: [{ id: 'ev-1', titulo: 'Reunión', fecha: '2026-07-08', campoDelFuturo: futuro('evento') }],
});

const proyecto = (d) => d.proyectos.find((p) => p.id === 'p-1');
const entregable = (d) => proyecto(d).entregables.find((e) => e.id === 'd-1');
const marca = (objeto) => objeto?.campoDelFuturo?.marca;

// Comprueba cada nivel de una vez; `extra` añade lo que un mutador toca.
function conservaTodo(d) {
  assert.equal(marca(d), 'raiz');
  assert.equal(marca(d.gruposEquipo.find((g) => g.id === 'g-1')), 'grupo');
  assert.equal(marca(d.responsables.find((r) => r.id === 'r-1')), 'persona');
  assert.equal(marca(d.disponibilidades[0]), 'disponibilidad');
  assert.equal(marca(d.feriados[0]), 'feriado');
  assert.equal(marca(d.catalogos.categorias.find((c) => c.id === 'c-encuesta')), 'categoria');
  assert.equal(marca(d.catalogos.estadosProyecto.find((e) => e.id === 'ejecucion')), 'estado');
  assert.deepEqual(d.catalogos.catalogoDelFuturo, [{ id: 'x' }]);
  assert.equal(marca(d.ajustes), 'ajustes');
  assert.equal(marca(d.ajustes.accionesNota[0]), 'accion');
  assert.equal(marca(d.ajustes.cierreDia), 'cierreDia');
  assert.equal(marca(d.ajustes.reporteEquipo), 'reporteEquipo');
  assert.equal(marca(d.ajustesCarga), 'ajustesCarga');
  const p = proyecto(d);
  assert.equal(marca(p), 'proyecto');
  assert.equal(marca(p.asignaciones.find((a) => a.responsabilidad === 'coordina')), 'asignacion');
  assert.equal(marca(p.presupuesto), 'presupuesto');
  assert.equal(marca(p.presupuesto.partidas[0]), 'partida');
  assert.equal(marca(p.presupuesto.horas[0]), 'horas');
  assert.equal(marca(p.propuestaEconomica), 'propuesta');
  assert.equal(marca(p.etapas.find((e) => e.id === 'e-1')), 'etapa');
  assert.equal(marca(p.insumos[0]), 'insumo');
  const e = entregable(d);
  assert.equal(marca(e), 'entregable');
  assert.equal(e.carpeta, 'https://ejemplo.invalid/carpeta');
  assert.equal(marca(e.conformidad), 'conformidad');
  assert.equal(marca(e.cambiosFecha[0]), 'cambioFecha');
  assert.equal(marca(e.rondas[0]), 'ronda');
  assert.equal(marca(e.rondas[0].observaciones[0]), 'observacion');
  assert.equal(e.rondas[0].observaciones[0].atendida, true);
  assert.equal(marca(d.macros.find((m) => m.id === 'm-1')), 'macro');
  assert.equal(marca(d.macros.find((m) => m.id === 'm-1').espera), 'espera');
  assert.equal(marca(d.micros.find((m) => m.id === 'mi-1')), 'micro');
  assert.equal(marca(d.bitacora.find((b) => b.id === 'b-1')), 'nota');
  assert.equal(marca(d.lecciones[0]), 'leccion');
  assert.equal(marca(d.cierresDia.find((c) => c.responsableId === 'r-1')), 'cierreDia-registro');
  assert.equal(marca(d.eventos[0]), 'evento');
}

test('conservarDesconocidos: deja los conocidos como los dejó la normalización', () => {
  const original = { a: 1, b: 2, futuro: 'x' };
  assert.deepEqual(conservarDesconocidos(original, ['a', 'b'], { a: 3 }), { futuro: 'x', a: 3 });
  assert.equal(conservarDesconocidos(original, ['a'], null), null);
  assert.deepEqual(conservarDesconocidos(null, ['a'], { a: 1 }), { a: 1 });
  assert.deepEqual(camposDesconocidos([1, 2], ['a']), {});
});

test('migrarDatos conserva campoDelFuturo en cada nivel y es idempotente', () => {
  const una = migrarDatos(datos());
  conservaTodo(una);
  const dos = migrarDatos(JSON.parse(JSON.stringify(una)));
  conservaTodo(dos);
  assert.deepEqual(dos, una);
});

test('actualizar un entregable conserva sus campos desconocidos, sus rondas y observaciones', () => {
  const d = migrarDatos(datos());
  const siguiente = updSub('p-1', 'entregables', 'd-1', { nombre: 'Informe final', fecha: '2026-08-20' })(d);
  assert.equal(entregable(siguiente).nombre, 'Informe final');
  conservaTodo(siguiente);
  const reabierto = updSub('p-1', 'entregables', 'd-1', { estado: 'pendiente' })(siguiente);
  assert.equal(entregable(reabierto).estado, 'pendiente');
  conservaTodo(reabierto);
});

test('mover una actividad conserva sus campos desconocidos', () => {
  const d = migrarDatos(datos());
  const deFase = moverMacroAFase('p-1', 'm-1', 'e-2')(d);
  assert.equal(deFase.macros.find((m) => m.id === 'm-1').etapaId, 'e-2');
  conservaTodo(deFase);
  const deMacro = moverMicroAMacro('p-1', 'mi-1', 'm-2')(d);
  assert.equal(deMacro.micros.find((m) => m.id === 'mi-1').macroId, 'm-2');
  conservaTodo(deMacro);
  const fechas = updMicro('mi-1', { fecha: '2026-07-08' })(updMacro('m-1', { inicio: '2026-07-07', fin: '2026-07-13' })(d));
  assert.equal(fechas.macros.find((m) => m.id === 'm-1').fin, '2026-07-13');
  conservaTodo(fechas);
  const llego = llegoLaRespuesta({ kind: 'macro', id: 'm-1', fecha: '2026-07-08' })(d);
  assert.equal(llego.macros.find((m) => m.id === 'm-1').espera.llegoEn, '2026-07-08');
  conservaTodo(llego);
});

test('actualizar el proyecto, su equipo, presupuesto y propuesta conserva sus campos desconocidos', () => {
  const d = migrarDatos(datos());
  const ficha = updProyecto('p-1', { nombre: 'Estudio renombrado' })(d);
  assert.equal(proyecto(ficha).nombre, 'Estudio renombrado');
  conservaTodo(ficha);
  const funciones = actualizarAsignacionesProyecto({
    proyectoId: 'p-1', fecha: '2026-07-07',
    asignaciones: [...proyecto(d).asignaciones, { responsabilidad: 'ejecuta', responsableId: 'r-2' }],
  })(d);
  assert.equal(proyecto(funciones).asignaciones.length, 2);
  conservaTodo(funciones);
  // La interfaz rearma la asignación sin el campo: se recupera de la guardada.
  const sinCampo = actualizarAsignacionesProyecto({
    proyectoId: 'p-1', fecha: '2026-07-07',
    asignaciones: [{ responsabilidad: 'coordina', responsableId: 'r-1' }, { responsabilidad: 'ejecuta', responsableId: 'r-2' }],
  })(d);
  conservaTodo(sinCampo);
  const p = proyecto(d);
  const presupuesto = actualizarPresupuestoProyecto({ proyectoId: 'p-1', presupuesto: { ...p.presupuesto, moneda: 'USD' } })(d);
  assert.equal(proyecto(presupuesto).presupuesto.moneda, 'USD');
  conservaTodo(presupuesto);
  const propuesta = actualizarPropuestaEconomica({ proyectoId: 'p-1', patch: { montoOfertado: 2500 } })(d);
  assert.equal(proyecto(propuesta).propuestaEconomica.montoOfertado, 2500);
  conservaTodo(propuesta);
  const insumo = updSub('p-1', 'insumos', 'i-1', { estado: 'recibido', llegoEn: '2026-07-08' })(d);
  assert.equal(proyecto(insumo).insumos[0].estado, 'recibido');
  conservaTodo(insumo);
});

test('devolver con comentarios y marcar una observación conserva lo desconocido de las rondas', () => {
  const d = migrarDatos(datos());
  const listo = marcarListoParaRevision({ proyectoId: 'p-1', entregableId: 'd-1', enviadoPor: 'r-1', fecha: '2026-08-05T10:00:00.000Z' })(d);
  const devuelto = devolverConComentarios({
    proyectoId: 'p-1', entregableId: 'd-1', observaciones: ['Revisar ponderación'], fecha: '2026-08-05T15:00:00.000Z',
  })(listo);
  assert.equal(entregable(devuelto).rondas.length, 2);
  assert.equal(entregable(devuelto).rondas[1].resultado, 'comentarios');
  conservaTodo(devuelto);
  const marcada = marcarObservacion({ proyectoId: 'p-1', entregableId: 'd-1', ronda: 1, observacionId: 'o1', estado: 'resuelta' })(devuelto);
  assert.equal(entregable(marcada).rondas[0].observaciones[0].estado, 'resuelta');
  conservaTodo(marcada);
});

test('editar nota, persona, lección, cierre del día y ajustes conserva lo desconocido', () => {
  const d = migrarDatos(datos());
  const nota = updEntrada('b-1', { texto: 'Se envió el marco corregido.' })(d);
  assert.equal(nota.bitacora[0].texto, 'Se envió el marco corregido.');
  conservaTodo(nota);
  const persona = updResponsable('r-1', { nombre: 'Ana María Torres' })(d);
  conservaTodo(persona);
  const conCorreo = updResponsable('r-1', { correo: 'ana@ejemplo.invalid' })(d);
  conservaTodo(conCorreo);
  const leccion = updLeccion('lec-1', { titulo: 'Capacitar siempre antes' })(d);
  assert.equal(leccion.lecciones[0].titulo, 'Capacitar siempre antes');
  conservaTodo(leccion);
  const cierre = registrarCierreDia({ fecha: '2026-07-07', responsableId: 'r-1', clave: 'macro:m-1', estado: 'no', motivo: 'Falta la base' })(d);
  assert.equal(cierre.cierresDia.find((c) => c.responsableId === 'r-1').estado, 'no');
  conservaTodo(cierre);
  const hora = actualizarAjustesCierreDia({ hora: '18:00' })(d);
  assert.equal(hora.ajustes.cierreDia.hora, '18:00');
  conservaTodo(hora);
  const exigido = exigirReporteCompleto(true)(d);
  assert.equal(exigido.ajustes.reporteEquipo.obligatorio, true);
  conservaTodo(exigido);
  const carga = actualizarAjustesCarga({ margenAlto: 1 })(d);
  assert.equal(carga.ajustesCarga.margenAlto, 1);
  conservaTodo(carga);
});

// ── Exclusiones deliberadas: siguen funcionando ─────────────────────────────

test('exclusión: reabrir un entregable «ya no aplica» quita la marca aunque traiga campos desconocidos', () => {
  const d = migrarDatos(datos());
  const conMarca = updSub('p-1', 'entregables', 'd-1', { noAplica: { en: '2026-08-10', motivo: 'Lo pidió el cliente', campoDelFuturo: futuro('noAplica') } })(d);
  assert.equal(entregable(conMarca).noAplica.en, '2026-08-10');
  assert.equal(marca(entregable(conMarca).noAplica), 'noAplica');
  const reabierto = updSub('p-1', 'entregables', 'd-1', { noAplica: null })(conMarca);
  assert.equal(entregable(reabierto).noAplica, null);
  conservaTodo(reabierto);
  // Sin fecha válida, la marca no se guarda.
  const invalida = updSub('p-1', 'entregables', 'd-1', { noAplica: { motivo: 'sin fecha' } })(d);
  assert.equal(entregable(invalida).noAplica, null);
});

test('exclusión: un campo ajeno que manda la interfaz en el patch no se guarda', () => {
  const d = migrarDatos(datos());
  const siguiente = updSub('p-1', 'entregables', 'd-1', { nombre: 'Otro', borradorDeLaInterfaz: true })(d);
  assert.equal(Object.hasOwn(entregable(siguiente), 'borradorDeLaInterfaz'), false);
  const insumo = updSub('p-1', 'insumos', 'i-1', { nombre: 'Base', borradorDeLaInterfaz: true })(d);
  assert.equal(Object.hasOwn(proyecto(insumo).insumos[0], 'borradorDeLaInterfaz'), false);
  const leccion = updLeccion('lec-1', { titulo: 'Otra', borradorDeLaInterfaz: true })(d);
  assert.equal(Object.hasOwn(leccion.lecciones[0], 'borradorDeLaInterfaz'), false);
});

test('exclusión: el vínculo del entregable sigue siendo excluyente y un insumo pendiente olvida su llegada', () => {
  const d = migrarDatos(datos());
  const aMicro = updSub('p-1', 'entregables', 'd-1', { microId: 'mi-1' })(d);
  assert.equal(entregable(aMicro).microId, 'mi-1');
  assert.equal(entregable(aMicro).macroId, null);
  conservaTodo(aMicro);
  const recibido = updSub('p-1', 'insumos', 'i-1', { estado: 'recibido', llegoEn: '2026-07-08' })(d);
  const pendiente = updSub('p-1', 'insumos', 'i-1', { estado: 'pendiente' })(recibido);
  assert.equal(Object.hasOwn(proyecto(pendiente).insumos[0], 'llegoEn'), false);
  assert.equal(marca(proyecto(pendiente).insumos[0]), 'insumo');
});

test('exclusión: corregir la llegada de una ronda quita «sin hora» y conserva lo desconocido', () => {
  const d = migrarDatos(datos());
  const recibida = recibirParaRevision({
    proyectoId: 'p-1', entregableId: 'd-1', fecha: '2026-08-06T15:00:00.000Z', llegoEl: '2026-08-05',
  })(d);
  assert.equal(entregable(recibida).rondas[1].llegoSinHora, true);
  const conHora = fijarLlegadaRonda({ proyectoId: 'p-1', entregableId: 'd-1', ronda: 2, dia: '2026-08-05', hora: '09:30' })(recibida);
  assert.equal(Object.hasOwn(entregable(conHora).rondas[1], 'llegoSinHora'), false);
  conservaTodo(conHora);
});

test('exclusión: rondas sin envío y observaciones vacías se descartan; enlaces inválidos también', () => {
  const rondas = normalizarRondas([
    { campoDelFuturo: futuro('sin-envio') },
    { enviadoEn: '2026-08-01T10:00:00.000Z', campoDelFuturo: futuro('valida'), observaciones: [{ texto: '  ', campoDelFuturo: 1 }, { texto: 'Uno' }] },
  ]);
  assert.equal(rondas.length, 1);
  assert.equal(rondas[0].n, 1);
  assert.equal(marca(rondas[0]), 'valida');
  assert.deepEqual(rondas[0].observaciones.map((o) => o.texto), ['Uno']);
  const ajustes = ajustesReporteEquipo(migrarDatos(datos()));
  assert.deepEqual(ajustes.enlaces, { 'r-1': TOKEN });
  assert.equal(marca(ajustes), 'reporteEquipo');
});

test('exclusión: los estados legacy del catálogo se pliegan al canónico y los conocidos se limpian', () => {
  const d = migrarDatos({
    ...datos(),
    catalogos: { estadosProyecto: [{ id: 'activo', nombre: 'Activo', color: '#000000', campoDelFuturo: futuro('legacy') }] },
  });
  assert.deepEqual(d.catalogos.estadosProyecto.map((e) => e.id), ['iniciado', 'planificacion', 'ejecucion', 'finalizado']);
  assert.equal(d.catalogos.estadosProyecto.some((e) => e.campoDelFuturo), false);
  // Ajustes: los conocidos se acotan como siempre y lo desconocido pasa.
  const carga = normalizarAjustesCarga({ margenAlto: -3, margenCritico: 0, campoDelFuturo: 1 });
  assert.deepEqual(carga, { campoDelFuturo: 1, margenAlto: 0, margenCritico: 1, toleranciaGrupoDias: 0, capacidadSemanal: {} });
  const ajustes = normalizarAjustes({ proyectosFijados: [], campoDelFuturo: 1 });
  assert.equal(Object.hasOwn(ajustes, 'proyectosFijados'), false);
  assert.equal(ajustes.campoDelFuturo, 1);
});
