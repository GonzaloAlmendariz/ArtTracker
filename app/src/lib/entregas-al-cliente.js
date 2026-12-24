// Qué entregas van al cliente y cuál ya no llega a su fecha (dueño, 24 dic
// 2026: "Marcarlas una vez por proyecto"). La marca es `clase` del entregable,
// la misma que usan Entregables y Por revisar.
import { entregableCerrado, feriadosSet, hoyISO, fechaDeEntrega } from './domain.js';
import { avisosDelCronograma } from './cascada.js';
import { aplicarLote } from './operaciones/index.js';
import { esOficial } from './cronograma-oficial.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { CLASES_ENTREGABLE } from './revision.js';
import { habilesEntre, primerHabil, sumarHabiles } from './rondas.js';
import { claveActividadCronograma } from './schedule-critical.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const abiertos = (proyecto) => lista(proyecto?.entregables).filter((e) => !e.noAplica && !entregableCerrado(e));

// Se pregunta mientras haya entregas sin marcar y ninguna sea del cliente.
export function faltaMarcarEntregas(proyecto) {
  if (!proyecto || proyectoFinalizado(proyecto) || lista(proyecto.entregables).some((e) => e.clase === 'cliente')) return false;
  return abiertos(proyecto).some((e) => !CLASES_ENTREGABLE.includes(e.clase));
}

export const entregasPorMarcar = (proyecto) => abiertos(proyecto)
  .sort((a, b) => String(a.fecha ?? '9').localeCompare(String(b.fecha ?? '9')) || a.nombre.localeCompare(b.nombre));

// La entrega al cliente que más se pasa: { id, nombre, fecha, probable, tarde,
// causa, cuantas } o null. `tarde`: días hábiles. `cuantas`: las que se pasan.
export function entregaEnRiesgo(data, proyecto, hoy = hoyISO()) {
  if (!proyecto || proyectoFinalizado(proyecto)) return null;
  const alCliente = abiertos(proyecto).filter((e) => e.clase === 'cliente' && (e.microId || e.macroId));
  if (!alCliente.length) return null;
  const feriados = feriadosSet(data);
  const avisos = avisosDelCronograma(data, proyecto.id, 'fecha', hoy);
  const tarde = alCliente.flatMap((e) => {
    const aviso = avisos.get(claveActividadCronograma(e.microId ? 'micro' : 'macro', e.microId ?? e.macroId));
    // Si es su propia actividad la que venció, ya se ve como vencida.
    const dias = aviso && aviso.motivo === 'predecesora' && fechaDeEntrega(e) && aviso.fin > e.fecha ? habilesEntre(e.fecha, aviso.fin, feriados) : 0;
    return dias > 0 ? [{ id: e.id, nombre: e.nombre, fecha: e.fecha, probable: aviso.fin, tarde: dias, causa: aviso.causa }] : [];
  }).sort((a, b) => b.tarde - a.tarde || a.fecha.localeCompare(b.fecha));
  return tarde.length ? { ...tarde[0], cuantas: tarde.length } : null;
}

// El plan si la actividad que causa el atraso y todo lo que espera por ella
// pasan a su fecha probable: { pedidos, datos, acordadas }, o null si no se
// puede. Nada se guarda aquí. Lo acordado con el cliente no se mueve: son las
// `acordadas`.
export function fechasNuevas(data, proyecto, riesgo, hoy = hoyISO()) {
  if (!riesgo) return null;
  const { causa } = riesgo;
  const cadena = [...avisosDelCronograma(data, proyecto.id, 'fecha', hoy)]
    .filter(([, aviso]) => aviso.causa.clave === causa.clave)
    // Primero las macros: una micro tiene que caber en la suya.
    .sort(([a, x], [b, y]) => Number(b.startsWith('macro:')) - Number(a.startsWith('macro:')) || x.paso - y.paso);
  const pedidos = cadena.filter(([, aviso]) => !aviso.oficial).map(([clave, aviso]) => {
    const corte = clave.indexOf(':');
    return { op: 'actividad.mover', args: {
      tipo: clave.slice(0, corte), id: clave.slice(corte + 1), ...aviso.mover,
      motivo: clave !== causa.clave ? `Espera a "${causa.nombre}"`.slice(0, 200)
        : causa.motivo === 'espera' ? 'Sigue esperando una respuesta' : 'Venció y sigue abierta',
    } };
  });
  // Las micros de una macro que empieza después se corren con ella: si no,
  // quedarían antes de su macro.
  const feriados = feriadosSet(data);
  const enCadena = new Set(cadena.map(([clave]) => clave));
  let acordadas = cadena.length - pedidos.length;
  for (const { args } of pedidos.filter((x) => x.args.tipo === 'macro')) {
    const macro = data.macros.find((m) => m.id === args.id);
    const corre = habilesEntre(primerHabil(macro.inicio, feriados), args.inicio, feriados);
    for (const micro of corre > 0 ? data.micros : []) {
      if (micro.macroId !== macro.id || micro.estado === 'hecha' || !micro.fecha || enCadena.has(claveActividadCronograma('micro', micro.id))) continue;
      if (esOficial(micro, { proyecto, kind: 'micro' }) || micro.evento === true) { acordadas += 1; continue; }
      pedidos.push({ op: 'actividad.mover', args: { tipo: 'micro', id: micro.id, fecha: sumarHabiles(primerHabil(micro.fecha, feriados), corre, feriados), motivo: `Espera a "${causa.nombre}"`.slice(0, 200) } });
    }
  }
  if (!pedidos.length) return null;
  const lote = aplicarLote(data, pedidos, { canal: 'interfaz', hoy });
  return lote.ok && lote.datos !== data ? { pedidos, datos: lote.datos, acordadas } : null;
}
