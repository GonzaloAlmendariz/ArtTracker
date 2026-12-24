// El Bosque: todos los proyectos en columnas, sobre los mismos días, para
// compararlos de un vistazo. Cada columna lleva sus fases y sus entregas, con su
// lugar en partes de cien del alto (abajo lo primero, arriba lo último).
import { addDays, diffDays } from './domain.js';

const MARGEN = 3; // días de aire arriba y abajo

// `arboles`: los de lib/arbol-del-plan.js. Null si ninguno tiene fechas.
export function bosqueDe(arboles, { hoy }) {
  const conPlan = arboles.filter((a) => a && !a.vacio);
  if (!conPlan.length) return null;
  const fechasDe = (a) => [...a.ramas, ...a.sueltas, ...(a.fases ?? [])].flatMap((p) => [p.inicio, p.fin]).concat(a.final ?? []).filter(Boolean);
  const todas = conPlan.flatMap(fechasDe).sort();
  const desde = addDays(todas[0], -MARGEN);
  const hasta = addDays(todas.at(-1), MARGEN);
  const total = diffDays(desde, hasta) + 1;
  // Dónde empieza un día, contando desde abajo.
  const lugar = (fecha) => (diffDays(desde, fecha) / total) * 100;
  const tramo = (inicio, fin) => ({ abajo: lugar(inicio), alto: Math.max(0.6, lugar(addDays(fin, 1)) - lugar(inicio)) });

  const meses = [];
  for (let [a, m] = desde.split('-').map(Number); ; m += 1) {
    if (m > 12) { m = 1; a += 1; }
    const fecha = `${a}-${String(m).padStart(2, '0')}-01`;
    if (fecha > hasta) break;
    if (fecha >= desde) meses.push({ fecha, abajo: lugar(fecha) });
  }
  const columnas = conPlan.map((a) => {
    const entregas = [];
    const poner = (h) => { if (h.kind === 'entregable' || h.entrega) entregas.push({ id: h.id, nombre: h.titulo ?? h.nombre, fecha: h.fin, hecha: h.estado === 'hecha', abajo: lugar(h.fin) }); };
    for (const r of a.ramas) { if (r.hojas?.length) r.hojas.forEach(poner); else poner(r); }
    a.sueltas.forEach(poner);
    const suyas = fechasDe(a).sort();
    return {
      proyecto: a.proyecto, arbol: a,
      inicio: suyas[0], fin: suyas.at(-1),
      tronco: tramo(suyas[0], suyas.at(-1)),
      fases: (a.fases ?? []).map((f) => ({ id: f.id, nombre: f.nombre, inicio: f.inicio, fin: f.fin, ...tramo(f.inicio, f.fin) })),
      entregas: entregas.sort((x, y) => x.fecha.localeCompare(y.fecha)),
    };
  });
  return { desde, hasta, meses, columnas, hoy: hoy >= desde && hoy <= hasta ? lugar(hoy) : null };
}
