// Hoy, una fila por entrega (dueño, 23 dic). El borrador, la revisión y el
// envío de un mismo producto salían en filas sueltas; aquí se juntan en una
// sola, la del paso que toca, con el recorrido completo. Funciones puras sobre
// los grupos de urgenciasDeHoy, que no cambian: las usan otras vistas.
import {
  addDays, diffDays, entregableCerrado, feriadosSet, lunesDe, primerDiaHabil, rangoMicro, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { FALTA_BORRADOR, faltaParaEnviar } from './antes-de-enviar.js';
import { capacidadDisponibleDias, diagnosticoEsfuerzoDiario } from './capacity-planning.js';
import { esOficial } from './cronograma-oficial.js';
import { agruparMovimientosSeguidos } from './historial-actividad.js';
import { progresoPasos } from './pasos.js';
import { esDeQuienElabora, pasoDeEnvio, pasoDeRevision, pasosDelProducto } from './pasos-del-producto.js';
import { cicloDe } from './revision.js';
import { tipoDeMicro } from './tipo-micro.js';

const ORDEN = ['atrasado', 'hoy', 'semana', 'sinFecha'];
const lista = (v) => (Array.isArray(v) ? v : []);
const abierta = (mi) => mi.estado !== 'hecha';

// ── Nombres de los pasos ─────────────────────────────────────────────────────
// La palabra es la que usó la persona ("Subsanación", "Entrega"), sin el tema:
// «Borrador de la base» se lee «Borrador» junto al nombre de la entrega.
const PALABRA = [
  [/^borrador/i, 'Borrador'], [/^revisi[oó]n /i, 'Revisión'], [/^subsanaci[oó]n/i, 'Subsanación'], [/^entrega final/i, 'Entrega final'],
  [/^entrega/i, 'Entrega'], [/^env[ií]o/i, 'Envío'], [/^comentarios/i, 'Comentarios'],
];
export function nombreDePaso(nombre) {
  const limpio = String(nombre ?? '').trim();
  const propia = PALABRA.find(([regla]) => regla.test(limpio));
  if (propia) {
    const numero = /^\S+ (\d+)/.exec(limpio)?.[1];
    return numero ? `${propia[1]} ${numero}` : propia[1];
  }
  return tipoDeMicro(limpio)?.etiqueta ?? limpio;
}

const LISTO = [
  [/^subsanaci[oó]n/i, 'Subsanación lista'], [/^comentarios/i, 'Comentarios listos'], [/^entrega/i, 'Entregado'],
];
const LISTO_POR_TIPO = { borrador: 'Borrador listo', revision: 'Revisión lista', correccion: 'Corrección lista', final: 'Versión lista', envio: 'Envío hecho' };
// Lo que dice el botón que termina un paso, o null si el nombre no lo aclara.
export const textoDeTerminar = (nombre) => LISTO.find(([regla]) => regla.test(String(nombre ?? '').trim()))?.[1]
  ?? LISTO_POR_TIPO[tipoDeMicro(nombre)?.id] ?? null;

// ── Qué detiene ──────────────────────────────────────────────────────────────
// Lo que depende de estas actividades y sigue abierto, por el nombre de su
// entrega si la tiene. Lo primero en empezar.
function loQueDetiene(data, claves, propias, entregaDe) {
  const items = [];
  for (const [kind, coleccion] of [['micro', data.micros], ['macro', data.macros]]) {
    for (const a of lista(coleccion)) {
      if (!abierta(a) || !claves.has(a.predecesoraClave) || propias.has(`${kind}:${a.id}`)) continue;
      items.push({ nombre: entregaDe.get(`${kind}:${a.id}`)?.nombre ?? a.nombre, inicio: a.fecha ?? a.inicio ?? '9999' });
    }
  }
  items.sort((x, y) => x.inicio.localeCompare(y.inicio));
  return items[0]?.nombre ?? null;
}

// ── Avance de pasos ──────────────────────────────────────────────────────────
// Desde el día anterior a su fin: es un dato, no una alerta.
const avanceDe = (actividad, fin, hoy) => {
  const { hechos, total } = progresoPasos(actividad);
  return total && fin && fin <= addDays(hoy, 1) ? { hechos, total } : null;
};

const TEXTO_VB = 'Dar visto bueno';

// Lo que se puede hacer con un producto que está por enviarse: enviarlo, darle
// antes el visto bueno o, si está en manos del equipo, nada desde aquí.
function porEnviar(data, proyectoId, entregable) {
  const falta = faltaParaEnviar(data, proyectoId, entregable);
  if (!falta.length) return {};
  const conVersiones = lista(entregable.rondas).length > 0;
  return conVersiones || falta.includes(FALTA_BORRADOR)
    ? { sinEnviar: true, sinBoton: true }
    : { sinEnviar: true, vistoBueno: true, sigue: true, textoBoton: TEXTO_VB };
}

export function unaPorEntrega(data, grupos, hoy) {
  const deClave = new Map();
  const entregaDe = new Map();
  for (const p of lista(data?.proyectos)) {
    for (const e of lista(p.entregables)) {
      if (e.macroId) entregaDe.set(`macro:${e.macroId}`, e);
      if (entregableCerrado(e)) continue;
      const pasos = pasosDelProducto(data, p.id, e);
      for (const mi of pasos) if (!entregaDe.has(`micro:${mi.id}`)) entregaDe.set(`micro:${mi.id}`, e);
      if (pasos.length < 2) continue;
      const cadena = { clave: `entregable:${p.id}:${e.id}`, entregable: e, proyecto: p, pasos };
      deClave.set(cadena.clave, cadena);
      for (const mi of pasos) if (!deClave.has(`micro:${mi.id}`)) deClave.set(`micro:${mi.id}`, cadena);
    }
  }
  // Una actividad con una sola entrega se dice por el nombre de la entrega.
  const porMacro = new Map();
  for (const mi of lista(data?.micros)) {
    const e = mi.macroId ? entregaDe.get(`micro:${mi.id}`) : null;
    if (e) porMacro.set(mi.macroId, (porMacro.get(mi.macroId) ?? new Set()).add(e));
  }
  for (const [id, suyas] of porMacro) if (suyas.size === 1 && !entregaDe.has(`macro:${id}`)) entregaDe.set(`macro:${id}`, [...suyas][0]);
  const micros = new Map(lista(data?.micros).map((mi) => [mi.id, mi]));
  const macros = new Map(lista(data?.macros).map((m) => [m.id, m]));

  const salida = Object.fromEntries(ORDEN.map((g) => [g, []]));
  const juntas = new Map();
  for (const g of ORDEN) {
    for (const item of lista(grupos?.[g])) {
      const cadena = item.tipo === 'espera' ? null : deClave.get(item.clave);
      if (!cadena) { salida[g].push(suelta(item)); continue; }
      if (!juntas.has(cadena.clave)) juntas.set(cadena.clave, { cadena, items: [] });
      juntas.get(cadena.clave).items.push(item);
    }
  }
  for (const { cadena, items } of juntas.values()) {
    const fila = filaDeEntrega(cadena, items);
    salida[fila.grupo].push(fila);
  }
  const porFecha = (a, b) => String(a.fecha ?? '9999').localeCompare(String(b.fecha ?? '9999')) || a.titulo.localeCompare(b.titulo, 'es');
  for (const g of ORDEN) salida[g].sort(porFecha);
  return salida;

  // Una actividad sin entrega queda como está, con el icono de su paso, su
  // avance y lo que detiene.
  function suelta(item) {
    if (item.tipo === 'entregable') {
      const { proyectoId, entregableId } = item.lote;
      const e = lista(lista(data.proyectos).find((p) => p.id === proyectoId)?.entregables).find((x) => x.id === entregableId);
      return { ...item, entrega: { proyectoId, entregableId, microId: e.microId ?? null }, ...porEnviar(data, proyectoId, e) };
    }
    if (item.tipo !== 'actividad') return item;
    const actividad = item.lote.tipo === 'micro' ? micros.get(item.lote.id) : macros.get(item.lote.id);
    const fin = item.lote.tipo === 'micro' ? rangoMicro(actividad).fin : actividad.fin;
    const paso = item.lote.tipo === 'micro' ? tipoDeMicro(actividad.nombre) : null;
    return {
      ...item,
      ...(paso ? { paso, textoBoton: textoDeTerminar(actividad.nombre) } : {}),
      avance: avanceDe(actividad, fin, hoy),
      detiene: item.grupo === 'atrasado' ? loQueDetiene(data, new Set([item.clave]), new Set([item.clave]), entregaDe) : null,
    };
  }

  function filaDeEntrega({ pasos, entregable, proyecto, clave }, items) {
    const enRevision = items.find((i) => i.tipo === 'revision') ?? null;
    const revisando = enRevision ? pasoDeRevision(pasos, entregable) : null;
    const primero = pasos.findIndex(abierta);
    const actual = revisando ? pasos.indexOf(revisando) : primero === -1 ? pasos.length - 1 : primero;
    const mi = pasos[actual];
    const envio = pasoDeEnvio(pasos, entregable);
    const esElEnvio = mi.id === envio?.id;
    const base = enRevision
      ?? items.find((i) => i.clave === (esElEnvio ? clave : `micro:${mi.id}`))
      ?? items.find((i) => i.clave === `micro:${mi.id}`)
      ?? items[0];
    const siguen = primero === -1 ? [] : pasos.slice(actual + 1).filter(abierta);
    // El visto bueno es el de la última revisión que falta. Las anteriores solo
    // terminan su paso.
    const esRevision = tipoDeMicro(mi.nombre)?.id === 'revision';
    const daVistoBueno = !enRevision && !esElEnvio && esRevision && !lista(entregable.rondas).length
      && !siguen.some((x) => tipoDeMicro(x.nombre)?.id === 'revision') && !esDeQuienElabora(mi, pasos, entregable);
    const macro = macros.get(mi.macroId) ?? null;
    const conVersiones = cicloDe(entregable).fase === 'comentarios' || enRevision;
    const quienes = responsablesDeActividad(mi);
    const claves = new Set([...pasos.map((x) => `micro:${x.id}`), ...(macro ? [`macro:${macro.id}`] : [])]);
    const lote = enRevision ? undefined : esElEnvio || primero === -1
      ? { tipo: 'entregable', proyectoId: proyecto.id, entregableId: entregable.id }
      : { inicio: null, entregablesPendientes: 0, ...(base.lote?.id === mi.id ? base.lote : {}), tipo: 'micro', id: mi.id };
    return {
      ...base,
      clave: `entrega:${proyecto.id}:${entregable.id}`,
      claves: items.map((i) => i.clave),
      titulo: entregable.nombre,
      detalle: conVersiones ? items.find((i) => i.tipo !== 'actividad')?.detalle ?? null : null,
      lote,
      responsableIds: enRevision && !base.accion ? responsablesDeEntregable(entregable) : quienes.length ? quienes : base.responsableIds,
      sigue: siguen.length > 0,
      entrega: { proyectoId: proyecto.id, entregableId: entregable.id, microId: entregable.microId ?? null },
      vistoBueno: daVistoBueno,
      textoBoton: daVistoBueno ? TEXTO_VB : esElEnvio && textoDeTerminar(mi.nombre) !== 'Envío hecho' ? 'Entregado' : textoDeTerminar(mi.nombre),
      ...(lote?.tipo === 'entregable' ? porEnviar(data, proyecto.id, entregable) : {}),
      bloque: macro ? { id: macro.id, fin: macro.fin, fija: esOficial(macro, { proyecto, kind: 'macro' }) } : null,
      siguientes: siguen.map((x) => ({
        id: x.id, nombre: nombreDePaso(x.nombre), tipo: tipoDeMicro(x.nombre), fecha: rangoMicro(x).inicio, dias: x.dias ?? 1,
        fija: esOficial(x, { proyecto, kind: 'micro' }) || (x.id === envio?.id && esOficial(entregable, { proyecto })),
        quien: responsablesDeActividad(x)[0] ?? null,
      })),
      pasos: pasos.map((x, k) => ({
        id: x.id, nombre: nombreDePaso(x.nombre), tipo: tipoDeMicro(x.nombre), quien: responsablesDeActividad(x)[0] ?? null,
        estado: !abierta(x) ? 'hecho' : k === actual ? 'ahora' : 'luego',
      })),
      avance: avanceDe(mi, rangoMicro(mi).fin, hoy),
      detiene: base.grupo === 'atrasado' ? loQueDetiene(data, claves, claves, entregaDe) : null,
      ruta: enRevision ? base.ruta : `/proyectos/${encodeURIComponent(proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(entregable.id)}`,
    };
  }
}

// ── Mover con lo que sigue ───────────────────────────────────────────────────
// A qué día pasa cada paso siguiente si el actual va a `fecha`. Solo se corre
// lo que quedaría antes o el mismo día; lo acordado con el cliente no se mueve,
// se avisa que choca.
export function conLoQueSigue(data, item, fecha) {
  const siguientes = lista(item?.siguientes);
  if (!fecha || !siguientes.length) return [];
  const feriados = feriadosSet(data);
  const propia = item.lote?.tipo === 'micro' ? lista(data.micros).find((mi) => mi.id === item.lote.id) : null;
  let previo = propia ? rangoMicro({ fecha, dias: propia.dias ?? 1 }).fin : fecha;
  return siguientes.map((s) => {
    const choca = s.fecha <= previo;
    if (s.fija) return { ...s, a: s.fecha, choca };
    const a = choca ? primerDiaHabil(addDays(previo, 1), feriados) : s.fecha;
    previo = rangoMicro({ fecha: a, dias: s.dias }).fin;
    return { ...s, a, choca: false };
  });
}

// Los pedidos para mover los pasos siguientes y, si el último pasa del fin de su
// actividad, alargarla: si no, quedaba atrasada como una fila aparte.
export function pedidosDeLoQueSigue(item, sigue, motivo = 'Movido desde Hoy') {
  const corridos = sigue.filter((s) => s.a !== s.fecha);
  const ultimo = sigue.filter((s) => !s.fija).map((s) => rangoMicro({ fecha: s.a, dias: s.dias }).fin).at(-1);
  return [
    ...corridos.map((s) => ({ op: 'actividad.mover', args: { tipo: 'micro', id: s.id, fecha: s.a, motivo } })),
    ...(corridos.length && item.bloque && !item.bloque.fija && ultimo > item.bloque.fin
      ? [{ op: 'actividad.mover', args: { tipo: 'macro', id: item.bloque.id, fin: ultimo, motivo } }] : []),
  ];
}

// ── Fechas propuestas ────────────────────────────────────────────────────────
// Dos o tres fechas para tocar, cada una con su motivo. Sin carga conocida,
// solo días hábiles.
const DIAS_A_MIRAR = 14;
export function fechasPropuestas(data, item, hoy) {
  const feriados = feriadosSet(data);
  // Algo que todavía no llega se mueve desde su fecha (`item.desde`), no desde hoy.
  const luego = Boolean(item?.desde) && item.desde > hoy;
  const base = luego ? item.desde : hoy;
  const siguiente = primerDiaHabil(addDays(base, 1), feriados);
  const propuestas = [];
  const persona = lista(data?.responsables).find((r) => r.id === item?.responsableIds?.[0]) ?? null;
  if (persona && item?.lote) {
    const { porResponsable } = diagnosticoEsfuerzoDiario(data, [persona.id], siguiente, addDays(base, DIAS_A_MIRAR));
    const suyas = new Set([item.lote.id, ...lista(item.siguientes).map((s) => s.id), item.entrega?.microId].filter(Boolean));
    const libre = [...(porResponsable.get(persona.id) ?? [])].find(([dia, celda]) => !feriados.has(dia)
      && capacidadDisponibleDias(data, persona.id, lunesDe(dia)) > 0
      && !celda.actividades.some((a) => a.kind === 'micro' && !suyas.has(a.id)));
    if (libre) propuestas.push({ fecha: libre[0], motivo: 'libre', personaId: persona.id });
  }
  if (!propuestas.some((p) => p.fecha === siguiente)) propuestas.push({ fecha: siguiente, motivo: 'siguiente' });
  const semana = primerDiaHabil(addDays(base, 7), feriados);
  if (!propuestas.some((p) => p.fecha === semana)) propuestas.push({ fecha: semana, motivo: luego ? 'despues' : 'semana' });
  return propuestas;
}

// Las fechas que ya tuvo lo que se quiere mover, desde la tercera vez. Los
// ajustes seguidos del mismo día cuentan como uno.
export function fechasAnteriores(data, item) {
  const l = item?.lote;
  if (!l) return [];
  if (l.tipo === 'entregable') {
    const e = lista(lista(data?.proyectos).find((p) => p.id === l.proyectoId)?.entregables).find((x) => x.id === l.entregableId);
    const micro = e?.microId ? lista(data?.micros).find((mi) => mi.id === e.microId) : null;
    return micro ? deHistorial(micro, 'fecha') : desdeLaTercera(lista(e?.cambiosFecha).map((c) => c.de));
  }
  const a = lista(l.tipo === 'micro' ? data?.micros : data?.macros).find((x) => x.id === l.id);
  return a ? deHistorial(a, l.tipo === 'micro' ? 'fecha' : 'fin') : [];
}
const desdeLaTercera = (fechas) => (fechas.filter(Boolean).length >= 2 ? fechas.filter(Boolean) : []);
const deHistorial = (a, campo) => desdeLaTercera(agruparMovimientosSeguidos(a.historial)
  .map((h) => h.cambios.find((c) => c.campo === campo)?.de));

// ── Personas con algo pendiente ──────────────────────────────────────────────
// En el orden del equipo, con coordinación primero.
export function personasConPendientes(data, grupos) {
  const ids = new Set(Object.values(grupos ?? {}).flat().map((i) => i.responsableIds?.[0]).filter(Boolean));
  const yo = data?.ajustes?.miResponsableId ?? null;
  return lista(data?.responsables).filter((r) => ids.has(r.id)).sort((a, b) => Number(b.id === yo) - Number(a.id === yo));
}
export const gruposDePersona = (grupos, personaId) => (personaId
  ? Object.fromEntries(Object.entries(grupos).map(([g, items]) => [g, items.filter((i) => i.responsableIds?.[0] === personaId)]))
  : grupos);

// ── Esperas ──────────────────────────────────────────────────────────────────
export function pedidosDeLlegada(item, hoy) {
  const e = item?.espera;
  if (e?.kind === 'insumo') return [{ op: 'insumo.recibir', args: { proyectoId: item.proyectoId, insumoId: e.insumoId, fecha: hoy } }];
  if (e?.kind === 'compromiso') return [{ op: 'compromiso.cumplir', args: { entradaId: e.entradaId, indice: Number(String(e.compromisoId).split(':').at(-1)) } }];
  if (e?.kind === 'micro' || e?.kind === 'macro') return [{ op: 'espera.cerrar', args: { tipo: e.kind, id: e.actividadId, fecha: hoy } }];
  return [];
}

// Para pegar en un correo o un chat. La app no lo envía.
export function textoRecordatorio(item, proyecto, hoy, fmt = (iso) => iso) {
  const { de, que, desde, hasta } = item.espera ?? {};
  const asunto = que || item.titulo;
  const dias = desde ? diffDays(desde, hoy) : null;
  return [
    `Hola${de ? `, ${de}` : ''}:`,
    '',
    `Queda pendiente: ${asunto}${proyecto ? ` (${proyecto})` : ''}.`,
    ...(hasta ? [`La fecha prevista ${hasta < hoy ? 'era' : 'es'} el ${fmt(hasta)}.`] : dias > 0 ? [`Se pidió el ${fmt(desde)}.`] : []),
    '¿Para cuándo podría estar?',
    '',
    'Gracias.',
  ].join('\n');
}
