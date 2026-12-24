// Lo que el plan ya dice que se envía: los pasos "Envío…" y "Presentación…" y,
// si la actividad no tiene pasos, las que empiezan con "Informe",
// "Presentación" o "Base limpia". Son propuestas: nada se guarda sin tocar
// "Agregar".
import { macroTieneMicros, rangoMicro } from './domain.js';
import { tipoSugerido } from './lo-que-entregamos.js';

const llano = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
const ENVIO = /^(?:envio|envío|entrega)\s+(?:final\s+)?(?:del?|de la|de los|de las)\s+/i;
const PASO = /^(?:envio|presentacion)\b/;
const PRODUCTO = /^(?:informe|presentacion|base (?:limpia|final|de datos))\b/;
// Lo que va a la propia área no es una entrega.
const HACIA_DENTRO = /\b(?:a|para) (?:la )?(?:coordinacion|revision interna|el equipo|campo)\b|\binvitacion|\bcorreo|\brecordatorio/;
const mayuscula = (t) => t.charAt(0).toLocaleUpperCase('es') + t.slice(1);

function nombreDelPaso(micro, macro) {
  // "Envío del informe", dentro de "Informe de resultados": ese es el producto.
  if (macro && PRODUCTO.test(llano(macro.nombre))) {
    const suyo = llano(micro.nombre).replace(/^(?:envio|presentacion)\s+(?:del?|de la|de los|de las)?\s*/, '').split(' ')[0];
    if (llano(micro.nombre).startsWith('envio') && (!suyo || llano(macro.nombre).startsWith(suyo))) return macro.nombre;
  }
  const sinEnvio = micro.nombre.replace(ENVIO, '');
  const corto = sinEnvio.replace(/\s+(?:al?|para)\s+(?:el\s+|la\s+)?(?:cliente|\p{Lu}[\p{L}.]*)(?:\s+\p{Lu}[\p{L}.]*)*$/u, '');
  return mayuscula(corto.trim() || micro.nombre);
}

export function entregablesDelPlan(data, proyectoId, { soloEnvios = false } = {}) {
  const proyecto = (data?.proyectos ?? []).find((p) => p.id === proyectoId);
  if (!proyecto) return [];
  const actuales = proyecto.entregables ?? [];
  const nombres = new Set(actuales.map((e) => llano(e.nombre)));
  const conMicro = new Set(actuales.map((e) => e.microId).filter(Boolean));
  const conMacro = new Set(actuales.map((e) => e.macroId).filter(Boolean));
  const macros = (data.macros ?? []).filter((m) => m.proyectoId === proyectoId);
  const macroDe = new Map(macros.map((m) => [m.id, m]));
  // Una actividad que ya tiene su entregable en otro paso no pide otro.
  for (const micro of data.micros ?? []) if (conMicro.has(micro.id)) conMacro.add(micro.macroId);

  const propuestas = [];
  for (const micro of (data.micros ?? []).filter((m) => m.proyectoId === proyectoId)) {
    const nombre = llano(micro.nombre);
    if (!PASO.test(nombre) || HACIA_DENTRO.test(nombre) || micro.estado === 'hecha') continue;
    if (conMicro.has(micro.id) || (nombre.startsWith('envio') && conMacro.has(micro.macroId))) continue;
    const macro = macroDe.get(micro.macroId) ?? null;
    propuestas.push({ clave: `micro:${micro.id}`, microId: micro.id, macroId: null, nombre: nombreDelPaso(micro, macro), origen: micro.nombre, fecha: rangoMicro(micro).fin });
  }
  if (!soloEnvios) {
    for (const macro of macros) {
      if (!PRODUCTO.test(llano(macro.nombre)) || macro.estado === 'hecha' || conMacro.has(macro.id) || macroTieneMicros(data, macro.id)) continue;
      propuestas.push({ clave: `macro:${macro.id}`, microId: null, macroId: macro.id, nombre: macro.nombre, origen: null, fecha: macro.fin });
    }
  }
  return propuestas
    .filter((p) => !nombres.has(llano(p.nombre)))
    .map((p) => ({ ...p, origen: p.origen && llano(p.origen) !== llano(p.nombre) ? p.origen : null, tipo: tipoSugerido(data, p.nombre) }))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
}
