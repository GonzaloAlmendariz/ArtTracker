// Acciones en lote del Plan: sobre varias macros y micros a la vez, cambiar el
// responsable, mover las fechas o marcarlas hechas. Al mover, la primera pasa al
// día elegido y las demás conservan su distancia en días hábiles. `resumenLote` dice qué se aplica y qué no (antes de tocar
// nada); `aplicarLote` es el mutador, compuesto con updMacro / updMicro para
// respetar las mismas reglas que la edición de una sola actividad.
import { addDays, bloqueoFinalizacionActividad, feriadosSet, fmtCorto, rangoMicro, responsablesDeActividad } from './domain.js';
import { pideConfirmarInicio } from './aprobacion-final.js';
import { confirmarActividadRealizada, updMacro, updMicro } from './mutators.js';
import { pideMotivoCambio } from './motivo-cambio.js';
import { habilesEntre, primerHabil } from './rondas.js';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function piezas(data, items) {
  const macros = new Map((data?.macros ?? []).map((m) => [m.id, m]));
  const micros = new Map((data?.micros ?? []).map((mi) => [mi.id, mi]));
  return items
    .map(({ kind, id }) => ({ kind, actividad: kind === 'macro' ? macros.get(id) : micros.get(id) }))
    .filter((pieza) => pieza.actividad);
}

const inicioDe = ({ kind, actividad }) => (kind === 'macro' ? actividad.inicio : actividad.fecha);
export const primeraDelLote = (data, items) => piezas(data, items).filter((p) => p.actividad.estado !== 'hecha').map(inicioDe).filter(Boolean).sort()[0] ?? null;

// `n` días hábiles después (o antes, si es negativo).
function correr(fecha, n, feriados) {
  let dia = fecha;
  for (let quedan = Math.abs(n); quedan > 0;) {
    dia = addDays(dia, Math.sign(n));
    if (primerHabil(dia, feriados) === dia) quedan -= 1;
  }
  return n > 0 ? primerHabil(dia, feriados) : dia;
}

function porQueNoSeCierra(data, kind, actividad) {
  if (kind === 'macro' && (data.micros ?? []).some((mi) => mi.macroId === actividad.id)) return 'se cierra con sus micros';
  if (bloqueoFinalizacionActividad(data, kind, actividad.id).bloqueada) return 'falta entregar su entregable';
  if (pideConfirmarInicio(data, actividad)) return 'espera una aprobación';
  return responsablesDeActividad(actividad).length ? null : 'falta el responsable';
}

// Qué cambia en cada pieza (sin aplicar). Mover una macro arrastra sus micros
// no seleccionadas, para que no queden fuera de ella.
export function planDeLote(data, items, cambio) {
  const lista = piezas(data, items);
  const seleccionadas = new Set(lista.map((p) => `${p.kind}:${p.actividad.id}`));
  const feriados = feriadosSet(data);
  const primera = cambio.tipo === 'mover' ? primeraDelLote(data, items) : null;
  const salto = primera && cambio.fecha ? habilesEntre(primera, primerHabil(cambio.fecha, feriados), feriados) : 0;
  const cambios = [];
  const omitidas = [];
  for (const { kind, actividad } of lista) {
    if (cambio.tipo === 'responsable') {
      const actuales = responsablesDeActividad(actividad);
      if (actuales.length === 1 && actuales[0] === cambio.responsableId) continue;
      cambios.push({ kind, id: actividad.id, patch: { responsableIds: [cambio.responsableId] } });
    } else if (cambio.tipo === 'hecha') {
      if (actividad.estado === 'hecha') continue;
      const motivo = porQueNoSeCierra(data, kind, actividad);
      if (motivo) omitidas.push({ nombre: actividad.nombre, motivo });
      else cambios.push({ kind, id: actividad.id, realizacion: { ejecutor: 'pulso', responsableIds: responsablesDeActividad(actividad), confirmadoEn: cambio.ahora } });
    } else if (cambio.tipo === 'mover' && salto) {
      // Lo hecho ya pasó: conserva su día.
      if (actividad.estado === 'hecha') {
        omitidas.push({ nombre: actividad.nombre, motivo: 'ya está hecha' });
      } else if (kind === 'macro') {
        const micros = (data.micros ?? []).filter((x) => x.macroId === actividad.id);
        const hechas = micros.filter((x) => x.estado === 'hecha' && x.fecha);
        const primeraHecha = hechas.map((x) => x.fecha).sort()[0];
        const ultimaHecha = hechas.map((x) => rangoMicro(x).fin).sort().at(-1);
        // Con una micro ya hecha, la macro empezó: solo se corre su final, y
        // nunca antes de lo que ya se hizo.
        const inicio = correr(actividad.inicio, salto, feriados);
        const corrido = correr(actividad.fin, salto, feriados);
        const fin = ultimaHecha > corrido ? ultimaHecha : corrido;
        cambios.push({ kind, id: actividad.id, patch: { inicio: primeraHecha && primeraHecha < inicio ? actividad.inicio : inicio, fin } });
        for (const mi of micros.filter((x) => x.estado !== 'hecha' && !seleccionadas.has(`micro:${x.id}`))) {
          cambios.push({ kind: 'micro', id: mi.id, patch: { fecha: correr(mi.fecha, salto, feriados) }, arrastrada: true });
        }
      } else {
        cambios.push({ kind, id: actividad.id, patch: { fecha: correr(actividad.fecha, salto, feriados) } });
      }
    }
  }
  // Una micro que llega por su macro y además estaba seleccionada se mueve una vez.
  const unicos = [...new Map(cambios.map((c) => [`${c.kind}:${c.id}`, c])).values()];
  return { cambios: unicos, omitidas, total: lista.length };
}

// Lo que se mueve, con su fecha de antes y la nueva, y si algo es oficial
// (pactado con el cliente): para pedir el motivo antes de guardar.
export function movidasDelLote(data, items, cambio) {
  const lista = planDeLote(data, items, cambio).cambios.filter((c) => c.patch && (c.patch.fecha || c.patch.inicio)).map(({ kind, id, patch }) => {
    const actividad = data[kind === 'macro' ? 'macros' : 'micros'].find((x) => x.id === id);
    const proyecto = data.proyectos.find((p) => p.id === actividad.proyectoId);
    const soloFin = patch.inicio === actividad.inicio && Boolean(patch.fin);
    return { kind, id, nombre: actividad.nombre, de: soloFin ? actividad.fin : inicioDe({ kind, actividad }), a: soloFin ? patch.fin : patch.fecha ?? patch.inicio, oficial: pideMotivoCambio(proyecto, actividad, kind) };
  }).sort((x, y) => String(x.de).localeCompare(String(y.de)));
  return { lista, oficial: lista.some((x) => x.oficial) };
}

export const aplicarLote = (items, cambio) => (d) => {
  const { cambios } = planDeLote(d, items, cambio);
  const nota = cambio.motivo?.trim() ? { motivo: cambio.motivo } : {};
  return cambios.reduce((acc, c) => (c.realizacion ? confirmarActividadRealizada({ kind: c.kind, id: c.id, ...c.realizacion }) : c.kind === 'macro' ? updMacro(c.id, c.patch, nota) : updMicro(c.id, c.patch, nota))(acc), d);
};

export function resumenLote(data, items, cambio) {
  const { cambios, omitidas, total } = planDeLote(data, items, cambio);
  const propias = cambios.filter((c) => !c.arrastrada);
  const macros = propias.filter((c) => c.kind === 'macro').length;
  const micros = propias.filter((c) => c.kind === 'micro').length;
  const arrastradas = cambios.filter((c) => c.arrastrada).length;
  const quienes = [macros && plural(macros, 'macro', 'macros'), micros && plural(micros, 'micro', 'micros')].filter(Boolean).join(' y ');
  let accion = '';
  if (cambio.tipo === 'responsable') {
    const persona = (data.responsables ?? []).find((r) => r.id === cambio.responsableId);
    accion = `${micros + macros === 1 ? 'pasa' : 'pasan'} a ${persona?.nombre ?? 'la persona elegida'}`;
  } else if (cambio.tipo === 'hecha') {
    accion = macros + micros === 1 ? 'quedó hecha' : 'quedaron hechas';
  } else if (cambio.tipo === 'mover') {
    accion = `${macros + micros === 1 ? 'pasó' : 'se movieron, la primera'} al ${fmtCorto(primerHabil(cambio.fecha, feriadosSet(data)))}`;
  }
  const partes = [];
  if (cambios.length) partes.push(`${quienes || plural(arrastradas, 'micro', 'micros')} ${accion}`);
  if (arrastradas && (macros || micros)) partes.push(`con ${plural(arrastradas, 'micro', 'micros')} de sus macros`);
  if (omitidas.length) partes.push(`${cambios.length ? 'sin' : 'Sin'} cambio: ${omitidas.map((o) => `"${o.nombre}" (${o.motivo})`).join(', ')}`);
  return {
    aplica: cambios.length > 0,
    cambios: cambios.length,
    omitidas: omitidas.length,
    total,
    texto: cambios.length ? partes.join(', ') : (omitidas.length ? partes.join(', ') : 'Ya estaban así'),
  };
}
