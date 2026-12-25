// Dónde estaba cada actividad desde un día, según su historial (dueño, 25 dic
// 2026). Lo leen el plan del Resumen y el Cronograma con la misma referencia:
// la última reunión registrada (fechaDeReferencia).
import { rangoMicro } from './domain.js';
import { diaDelRegistro } from './momento-dia.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const CAMPOS = ['inicio', 'fin', 'fecha', 'dias'];
const rango = (kind, a) => (kind === 'micro' ? (a.fecha ? rangoMicro(a) : null) : a.inicio && a.fin ? { inicio: a.inicio, fin: a.fin } : null);

function comoEstaba(kind, actividad, desde) {
  const era = {};
  let motivo = '';
  for (const entrada of lista(actividad.historial)) {
    if (diaDelRegistro(entrada?.cuando) < desde) continue;
    const fechas = lista(entrada.cambios).filter((c) => CAMPOS.includes(c.campo));
    // El primer cambio dice de dónde partió; el último motivo, por qué.
    for (const c of fechas) if (!(c.campo in era)) era[c.campo] = c.de;
    if (fechas.length && entrada.motivo) motivo = entrada.motivo;
  }
  if (!Object.keys(era).length) return null;
  const antes = rango(kind, { ...actividad, ...era });
  const ahora = rango(kind, actividad);
  if (!antes || !ahora || (antes.inicio === ahora.inicio && antes.fin === ahora.fin)) return null;
  return { kind, id: actividad.id, nombre: actividad.nombre, macroId: actividad.macroId ?? null, antes, ahora, motivo };
}

// Map 'macro:id' | 'micro:id' → { nombre, antes, ahora, motivo }.
export function cambiosDelPlan(data, proyectoId, desde) {
  const salida = new Map();
  for (const [kind, coleccion] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const a of lista(coleccion)) {
      const cambio = a.proyectoId === proyectoId ? comoEstaba(kind, a, desde) : null;
      if (cambio) salida.set(`${kind}:${a.id}`, cambio);
    }
  }
  return salida;
}
