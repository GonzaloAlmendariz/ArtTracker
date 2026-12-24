// Lo que cambia los datos después de enviar un entregable al cliente (lectura en
// lib/con-el-cliente.js). Lo que pide el cliente son actividades nuevas (dueño,
// 23 dic 2026): una macro con "Corregir" y "Volver a enviar".
import { addMacro, addMicro, updMacro, updMicro, updSub } from './mutators.js';
import { normalizarCambios, seguimientoDelCliente } from './con-el-cliente.js';
import { MAX_PASOS, MAX_TEXTO_PASO } from './pasos.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const entregableDe = (d, ids) => lista(lista(d.proyectos).find((p) => p.id === ids.proyectoId)?.entregables).find((e) => e.id === ids.entregableId);
const guardar = ({ proyectoId, entregableId }, conCliente) => updSub(proyectoId, 'entregables', entregableId, { conCliente });

// `hasta` null: no hay plazo, y no se vuelve a preguntar.
export const fijarPlazoDelCliente = ({ hasta, ...ids }) => (d) => {
  const e = entregableDe(d, ids);
  if (seguimientoDelCliente(e)?.clave !== 'cliente') return d;
  return guardar(ids, { ...e.conCliente, hasta: hasta ?? null })(d);
};

export const anotarCambiosDelCliente = ({ cambios, corregir, reenviar, fecha, ...ids }) => (d) => {
  const e = entregableDe(d, ids);
  const pedidos = normalizarCambios(cambios);
  if (seguimientoDelCliente(e)?.clave !== 'cliente' || !pedidos.length) return d;
  const micro = e.microId ? lista(d.micros).find((mi) => mi.id === e.microId) : null;
  const origen = lista(d.macros).find((m) => m.id === (micro?.macroId ?? e.macroId));
  const conMacro = addMacro({
    proyectoId: ids.proyectoId, etapaId: origen?.etapaId ?? null, nombre: `Cambios del cliente en "${e.nombre}"`,
    inicio: corregir.fecha < fecha ? corregir.fecha : fecha, fin: reenviar.fecha,
    responsableIds: [...new Set([...corregir.responsableIds, ...reenviar.responsableIds])],
  })(d);
  if (conMacro === d) return d;
  const macroId = conMacro.macros.at(-1).id;
  const paso = (datos) => ({ proyectoId: ids.proyectoId, macroId, dias: 1, ...datos });
  const conCorregir = addMicro(paso({
    nombre: 'Corregir', ...corregir, pasos: pedidos.slice(0, MAX_PASOS).map((t) => t.slice(0, MAX_TEXTO_PASO)),
  }))(conMacro);
  const conEnvio = addMicro(paso({ nombre: 'Volver a enviar', ...reenviar, predecesoraClave: `micro:${conCorregir.micros.at(-1).id}` }))(conCorregir);
  return guardar(ids, { ...e.conCliente, pedidos: [...lista(e.conCliente?.pedidos), { en: fecha, cambios: pedidos, macroId }] })(conEnvio);
};

// Volvió a salir: se cierran sus actividades y se vuelve a preguntar hasta cuándo comenta.
export const reenviarAlCliente = ({ fecha, ...ids }) => (d) => {
  const e = entregableDe(d, ids);
  const s = seguimientoDelCliente(e);
  if (s?.clave !== 'cambios') return d;
  const { hasta: _anterior, ...resto } = e.conCliente;
  const pedidos = resto.pedidos.map((p, i, todos) => (i === todos.length - 1 ? { ...p, reenviadoEl: fecha } : p));
  const cerradas = lista(d.micros).filter((mi) => mi.macroId === s.pedido.macroId && s.pedido.macroId && mi.estado !== 'hecha')
    .reduce((x, mi) => updMicro(mi.id, { estado: 'hecha' })(x), d);
  const conMacro = s.pedido.macroId && lista(d.macros).some((m) => m.id === s.pedido.macroId && m.estado !== 'hecha')
    ? updMacro(s.pedido.macroId, { estado: 'hecha' })(cerradas) : cerradas;
  return guardar(ids, { ...resto, pedidos })(conMacro);
};
