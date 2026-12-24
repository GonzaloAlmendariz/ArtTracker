// Fechas por días (dueño, 23 dic): lo que empieza, termina o se entrega cada
// día, solo de una persona. Los días sin cambios se juntan en un renglón.
import { addDays } from './domain.js';
import { espacioDe } from './que-te-toca.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PESO = { entrega: 0, termina: 1, dia: 1, empieza: 2 };

// → { atrasado: [fila], dias: [{ fecha, filas } | { desde, hasta }] }
export function fechasPorDia(data, personaId, hoy, { dias = 60 } = {}) {
  if (!personaId) return { atrasado: [], dias: [] };
  const { cronograma, productos } = espacioDe(data, personaId, hoy, { dias });
  const limite = addDays(hoy, dias);
  const atrasado = [];
  const porDia = new Map([[hoy, []]]);
  const poner = (fecha, fila) => {
    if (!ISO.test(fecha ?? '') || fecha < hoy || fecha > limite) return;
    if (!porDia.has(fecha)) porDia.set(fecha, []);
    porDia.get(fecha).push(fila);
  };
  for (const a of cronograma) {
    const base = { nombre: a.nombre, detalle: a.detalle, proyectoId: a.proyectoId, tarea: a.clave, ruta: a.ruta };
    if (a.atraso) { atrasado.push({ ...base, clave: a.clave, que: 'termina', fecha: a.fin }); continue; }
    // Lo que espera a otra persona o sigue abierto no tiene fecha de fin firme.
    const conFin = !a.espera && !a.abierta;
    if (conFin && a.inicio === a.fin) { poner(a.fin, { ...base, clave: `${a.clave}:dia`, que: 'dia' }); continue; }
    if (!a.espera) poner(a.inicio, { ...base, clave: `${a.clave}:empieza`, que: 'empieza' });
    if (conFin) poner(a.fin, { ...base, clave: `${a.clave}:termina`, que: 'termina' });
  }
  for (const x of productos) {
    if (x.estado.tono === 'revision') continue;
    const fila = { nombre: x.nombre, detalle: null, proyectoId: x.proyectoId, ruta: x.ruta, clave: `producto:${x.id}`, que: 'entrega', fecha: x.fecha };
    if (x.estado.atraso) atrasado.push(fila); else poner(x.fecha, fila);
  }
  atrasado.sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)));
  const salida = [];
  let ultima = null;
  for (const [fecha, filas] of [...porDia].sort(([x], [y]) => x.localeCompare(y))) {
    if (ultima && fecha > addDays(ultima, 1)) salida.push({ desde: addDays(ultima, 1), hasta: addDays(fecha, -1) });
    salida.push({ fecha, filas: filas.sort((x, y) => PESO[x.que] - PESO[y.que]) });
    ultima = fecha;
  }
  return { atrasado, dias: salida };
}
