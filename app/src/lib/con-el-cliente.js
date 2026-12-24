// Lo que pasa después de enviar (dueño, 23 dic 2026): solo en los entregables
// que van al cliente y esperan su visto bueno. Uno interno termina al
// entregarlo.
//   entregable.conCliente: { hasta?: 'AAAA-MM-DD' | null, pedidos?: [{ en, cambios, macroId, reenviadoEl? }] }
// `hasta` null: se respondió que no hay plazo. Sin el campo, falta preguntarlo.
// Cuando el cliente da su conformidad (`conformidad`), se cierra.
import { feriadosSet, fmtCorto, primerDiaHabil, rangoMicro, addDays } from './domain.js';
import { claseDe, moverDiasHabiles } from './revision.js';
import { camposDesconocidos } from './campos-desconocidos.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const sinTildes = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
export const MAX_CAMBIOS = 20;
export const MAX_TEXTO_CAMBIO = 300;
const DIAS_PARA_COMENTAR = 5;

export function normalizarCambios(valor) {
  return lista(valor).map((t) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO_CAMBIO) : '')).filter(Boolean).slice(0, MAX_CAMBIOS);
}

export function normalizarConCliente(valor) {
  if (!valor || typeof valor !== 'object') return null;
  const pedidos = lista(valor.pedidos).filter((p) => p && ISO.test(p.en ?? '')).map((p) => ({
    ...camposDesconocidos(p, ['en', 'cambios', 'macroId', 'reenviadoEl']),
    en: p.en,
    cambios: normalizarCambios(p.cambios),
    ...(typeof p.macroId === 'string' && p.macroId ? { macroId: p.macroId } : {}),
    ...(ISO.test(p.reenviadoEl ?? '') ? { reenviadoEl: p.reenviadoEl } : {}),
  }));
  const conPlazo = Object.hasOwn(valor, 'hasta') && (valor.hasta === null || ISO.test(valor.hasta ?? ''));
  const resto = camposDesconocidos(valor, ['hasta', 'pedidos']);
  if (!conPlazo && !pedidos.length && !Object.keys(resto).length) return null;
  return { ...resto, ...(conPlazo ? { hasta: valor.hasta } : {}), ...(pedidos.length ? { pedidos } : {}) };
}

// null: no hay nada que seguir. { clave: 'cliente', hasta, preguntar } mientras
// el cliente lo tiene; { clave: 'cambios', pedido } mientras se corrige lo que pidió.
export function seguimientoDelCliente(entregable) {
  if (claseDe(entregable) !== 'cliente' || entregable?.estado !== 'entregado' || entregable.noAplica || entregable.conformidad?.en) return null;
  const { hasta, pedidos } = entregable.conCliente ?? {};
  const pedido = lista(pedidos).at(-1);
  if (pedido && !pedido.reenviadoEl) return { clave: 'cambios', pedido };
  return { clave: 'cliente', hasta: hasta ?? null, preguntar: hasta === undefined };
}

// Para la fila y el estado: "Con el cliente, hasta el 15 ene".
export function textoDelCliente(entregable) {
  const s = seguimientoDelCliente(entregable);
  if (!s) return null;
  if (s.clave === 'cambios') return 'El cliente pidió cambios';
  return `Con el cliente${s.hasta ? `, hasta el ${fmtCorto(s.hasta)}` : ''}`;
}

// Hasta cuándo comenta el cliente: el día del plan, si hay un paso "Comentarios
// de…" después del envío, o cinco días hábiles.
export function plazoDelCliente(data, proyectoId, entregable, hoy) {
  const propia = entregable?.microId ? lista(data?.micros).find((mi) => mi.id === entregable.microId) : null;
  const macroId = propia?.macroId ?? entregable?.macroId ?? null;
  const desde = entregable?.fecha && entregable.fecha < hoy ? entregable.fecha : hoy;
  const paso = lista(data?.micros)
    .filter((mi) => mi.proyectoId === proyectoId && macroId && mi.macroId === macroId && /^comentarios\b/.test(sinTildes(mi.nombre)))
    .map((mi) => rangoMicro(mi).fin).filter((fin) => fin >= desde && fin >= hoy).sort()[0];
  if (paso) return { fecha: paso, delPlan: true };
  return { fecha: moverDiasHabiles(hoy, DIAS_PARA_COMENTAR, feriadosSet(data)), delPlan: false };
}

// Los días que se proponen para corregir y volver a enviar.
export function fechasDeCambios(data, hoy) {
  const feriados = feriadosSet(data);
  const corregir = moverDiasHabiles(hoy, 2, feriados);
  return { corregir, reenviar: primerDiaHabil(addDays(corregir, 1), feriados) };
}
