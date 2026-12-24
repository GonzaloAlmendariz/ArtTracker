// Poner el plan al día: lo vencido sin cerrar, listado y resuelto en lote.
//
// La app se abandona cuando el plan queda viejo: decenas de macros y micros
// vencidas que nadie cerró. Aquí se listan y se resuelven de una vez, con tres
// salidas por actividad:
//   - «hecha»: se hizo (con quiénes, si se sabe);
//   - «mover»: se corre N días (o a partir de un día), con la misma duración;
//   - «no_aplica»: ya no se hará. No se borra: queda cerrada con la marca
//     `noAplica: { en, motivo }`, que la distingue de lo realizado y se
//     quita al reabrirla. Sus entregables pendientes (con cerrarEntregables)
//     llevan la misma marca y conservan su estado: nunca se dan por
//     entregados.
// Funciones puras sobre los datos; los cambios usan los mutadores de siempre.
import { addDays, bloqueoFinalizacionActividad, contar, rangoMicro } from '../domain.js';
import { esperaActiva } from '../esperas.js';
import { faltaParaEnviar, textoFaltaParaEnviar } from '../antes-de-enviar.js';
import * as mut from '../mutators.js';
import { proyectoOperativo } from '../project-lifecycle.js';

export const ACCIONES_VENCIDOS = ['hecha', 'mover', 'no_aplica'];

const lista = (x) => (Array.isArray(x) ? x : []);
const coleccion = (tipo) => (tipo === 'micro' ? 'micros' : 'macros');
const finDe = (tipo, a) => (tipo === 'micro' ? rangoMicro(a).fin : a.fin);
const inicioDe = (tipo, a) => (tipo === 'micro' ? a.fecha : a.inicio);
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);
const quienesDe = (a) => (a.responsableIds?.length ? a.responsableIds : [a.responsableId].filter(Boolean));

export const esVencida = (tipo, a, hoy) => a.estado !== 'hecha' && finDe(tipo, a) < hoy && !esperaActiva(a);

// Lo vencido sin cerrar de los proyectos en curso, lo más atrasado primero.
// `entregablesPendientes` avisa que «hecha» y «no_aplica» necesitan cerrar
// también esos entregables (opción cerrarEntregables).
export function listarVencidos(d, { hoy, proyectoId = null } = {}) {
  const proyectos = new Map(lista(d.proyectos).filter((p) => proyectoOperativo(p)).map((p) => [p.id, p]));
  const macrosConMicros = new Set(lista(d.micros).map((m) => m.macroId).filter(Boolean));
  const items = [];
  for (const tipo of ['macro', 'micro']) {
    for (const a of lista(d[coleccion(tipo)])) {
      const p = proyectos.get(a.proyectoId);
      if (!p || (proyectoId && a.proyectoId !== proyectoId) || !esVencida(tipo, a, hoy)) continue;
      const fin = finDe(tipo, a);
      const { pendientes } = bloqueoFinalizacionActividad(d, tipo, a.id);
      items.push({
        tipo,
        id: a.id,
        nombre: a.nombre,
        proyectoId: p.id,
        proyecto: p.nombre,
        macroId: tipo === 'micro' ? a.macroId ?? null : undefined,
        inicio: inicioDe(tipo, a),
        fin,
        diasAtraso: diasEntre(fin, hoy),
        estado: a.estado,
        responsableIds: quienesDe(a),
        conMicros: tipo === 'macro' && macrosConMicros.has(a.id) ? true : undefined,
        entregablesPendientes: pendientes.map((e) => ({ id: e.id, nombre: e.nombre, estado: e.estado })),
      });
    }
  }
  items.sort((x, y) => x.fin.localeCompare(y.fin) || x.proyecto.localeCompare(y.proyecto) || x.nombre.localeCompare(y.nombre));
  const porProyecto = [...items.reduce((m, i) => m.set(i.proyectoId, (m.get(i.proyectoId) ?? 0) + 1), new Map())]
    .map(([id, total]) => ({ proyectoId: id, proyecto: proyectos.get(id).nombre, total }));
  return {
    hoy,
    total: items.length,
    macros: items.filter((i) => i.tipo === 'macro').length,
    micros: items.filter((i) => i.tipo === 'micro').length,
    porProyecto,
    items,
  };
}

// Nuevas fechas de una actividad corrida `dias` días (con la misma duración).
const corrida = (tipo, a, dias) => (tipo === 'micro'
  ? { fecha: addDays(a.fecha, dias) }
  : { inicio: addDays(a.inicio, dias), fin: addDays(a.fin, dias) });

// Valida y arma la resolución. Devuelve { producir, lineas, problemas }:
// `problemas` lista lo que no se puede (y entonces no se aplica nada).
export function planResolucion(d, { items = [], cerrarEntregables = false } = {}, ctx = {}) {
  const hoy = ctx.hoy;
  const problemas = [];
  const pasos = [];
  const lineas = [];
  const vistos = new Set();
  const explicitas = new Set(items.map((i) => `${i.tipo}:${i.id}`));

  const hechasAqui = new Set(items.filter((i) => i.tipo === 'micro' && i.accion === 'hecha').map((i) => i.id));

  for (const item of items) {
    const clave = `${item.tipo}:${item.id}`;
    const a = lista(d[coleccion(item.tipo)]).find((x) => x.id === item.id);
    const nombre = a?.nombre ?? item.id;
    if (vistos.has(clave)) { problemas.push(`"${nombre}" aparece dos veces`); continue; }
    vistos.add(clave);
    if (!a) { problemas.push(`No existe la ${item.tipo} ${item.id}`); continue; }
    if (!proyectoOperativo(lista(d.proyectos).find((p) => p.id === a.proyectoId))) { problemas.push(`"${nombre}": su proyecto está cerrado`); continue; }
    if (a.estado === 'hecha') { problemas.push(`"${nombre}" ya está cerrada`); continue; }
    const motivo = item.motivo?.trim() || null;

    if (item.accion === 'mover') {
      const desde = inicioDe(item.tipo, a);
      const dias = item.desde ? diasEntre(desde, item.desde) : item.dias;
      if (!Number.isInteger(dias) || dias === 0) { problemas.push(`"${nombre}": indica "dias" (distinto de 0) o "desde"`); continue; }
      const nuevas = corrida(item.tipo, a, dias);
      const nota = motivo ? { motivo } : {};
      pasos.push(item.tipo === 'micro' ? mut.updMicro(a.id, nuevas, nota) : mut.updMacro(a.id, nuevas, nota));
      // Las micros abiertas de una macro corrida van con ella, salvo las que
      // vienen en la lista con su propia decisión.
      const arrastradas = item.tipo === 'macro'
        ? lista(d.micros).filter((m) => m.macroId === a.id && m.estado !== 'hecha' && !explicitas.has(`micro:${m.id}`))
        : [];
      for (const m of arrastradas) pasos.push(mut.updMicro(m.id, corrida('micro', m, dias), nota));
      const finNuevo = item.tipo === 'micro' ? rangoMicro({ ...a, ...nuevas }).fin : nuevas.fin;
      lineas.push(`Mover "${nombre}" ${contar(Math.abs(dias), 'día', 'días')} ${dias > 0 ? 'más tarde' : 'antes'} (termina el ${finNuevo})`
        + `${arrastradas.length ? `, con ${arrastradas.length === 1 ? 'su micro abierta' : `sus ${arrastradas.length} micros abiertas`}` : ''}`
        + `${finNuevo < hoy ? ', sigue vencida' : ''}${motivo ? ` (${motivo})` : ''}`);
      continue;
    }

    const { pendientes } = bloqueoFinalizacionActividad(d, item.tipo, a.id);
    const lista_ = pendientes.map((e) => `"${e.nombre}"`).join(', ');
    if (pendientes.length && !cerrarEntregables) {
      problemas.push(`"${nombre}" tiene entregables sin entregar (${lista_}): ciérralos o usa cerrarEntregables`);
      continue;
    }
    // Dar por enviado pide borrador y visto bueno; cuentan los pasos que la
    // misma selección marca como hechos.
    const sinPermiso = item.accion === 'hecha'
      ? pendientes.map((e) => ({ e, falta: faltaParaEnviar(d, a.proyectoId, e, hechasAqui) })).filter(({ falta }) => falta.length) : [];
    if (sinPermiso.length) {
      problemas.push(...sinPermiso.map(({ e, falta }) => `${textoFaltaParaEnviar(falta)} de "${e.nombre}"`));
      continue;
    }
    // Con «hecha», sus entregables se dan por entregados. Con «ya no aplica»,
    // nunca: llevan la misma marca y conservan su estado, así no cuentan como
    // pendientes ni como entregas hechas.
    const noAplica = item.accion === 'no_aplica' ? { en: hoy, motivo } : null;
    for (const e of pendientes) pasos.push(mut.updSub(a.proyectoId, 'entregables', e.id, noAplica ? { noAplica } : { estado: 'entregado' }));
    const conEntregables = pendientes.length ? ` y ${pendientes.length === 1 ? 'su entregable' : `sus ${pendientes.length} entregables`}` : '';

    if (item.accion === 'no_aplica') {
      pasos.push(item.tipo === 'micro'
        ? mut.updMicro(a.id, { estado: 'hecha', noAplica }, motivo ? { motivo } : {})
        : mut.updMacro(a.id, { estado: 'hecha', noAplica }, motivo ? { motivo } : {}));
      lineas.push(`Cerrar "${nombre}"${conEntregables} como "ya no aplica"${motivo ? ` (${motivo})` : ''}`);
      continue;
    }

    if (item.accion === 'hecha') {
      const activos = new Set(lista(d.responsables).filter((r) => r.estado !== 'retirado').map((r) => r.id));
      const candidatos = item.responsableIds?.length ? item.responsableIds : quienesDe(a);
      const desconocidos = (item.responsableIds ?? []).filter((id) => !activos.has(id));
      if (desconocidos.length) { problemas.push(`"${nombre}": personas desconocidas o retiradas (${desconocidos.join(', ')})`); continue; }
      const quienes = candidatos.filter((id) => activos.has(id));
      // Sin nadie conocido se marca hecha sin decir quién: mejor eso que dejar
      // el plan vencido.
      pasos.push(quienes.length
        ? mut.confirmarActividadRealizada({ kind: item.tipo, id: a.id, ejecutor: 'pulso', responsableIds: quienes, confirmadoEn: ctx.ahora })
        : (item.tipo === 'micro' ? mut.updMicro(a.id, { estado: 'hecha' }) : mut.updMacro(a.id, { estado: 'hecha' })));
      lineas.push(`Marcar "${nombre}"${conEntregables} como hecha`);
      continue;
    }
    problemas.push(`"${nombre}": acción desconocida ${item.accion}`);
  }

  const producir = (datos) => pasos.reduce((acc, paso) => paso(acc), datos);
  return { producir, lineas, problemas };
}

// Al reabrir una actividad cerrada como «ya no aplica», la marca se va de
// ella y de los entregables que se cerraron con ella (los del mismo día).
export const quitarNoAplica = (tipo, id) => (d) => {
  const a = lista(d[coleccion(tipo)]).find((x) => x.id === id);
  if (!a?.noAplica) return d;
  let siguiente = tipo === 'micro' ? mut.updMicro(id, { noAplica: null })(d) : mut.updMacro(id, { noAplica: null })(d);
  const proyecto = lista(siguiente.proyectos).find((p) => p.id === a.proyectoId);
  for (const e of lista(proyecto?.entregables)) {
    const suyo = tipo === 'micro' ? e.microId === id : e.macroId === id;
    if (suyo && e.noAplica?.en === a.noAplica.en) siguiente = mut.updSub(a.proyectoId, 'entregables', e.id, { noAplica: null })(siguiente);
  }
  return siguiente;
};
