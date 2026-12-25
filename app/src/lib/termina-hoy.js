// Lo que termina hoy y nadie contó (D5, 25 dic): al pie del reporte se pregunta
// una vez, de una en una. Primero lo que va al cliente, luego lo interno y al
// final las actividades. Nunca impide guardar.
import { conArticulo } from './notas-plan/completar.js';
import { conDia } from './notas-plan/dias.js';
import { fraseDeTerminada, loLeido } from './notas-plan/nota.js';
import { may, nor, plural } from './notas-plan/palabras.js';
import { claveActividadCronograma } from './schedule-critical.js';

export const TOPE = 3;
const lista = (v) => (Array.isArray(v) ? v : []);
const plano = (t) => nor(String(t ?? '').replace(/@\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_"]/g, '')).replace(/\s+/g, ' ').trim();

// `filas`: las del reporte (diaPorProyecto). [{ pid, id, nombre, clase, t, ent }],
// con `t` si se puede dar por terminada y `ent` si es un entregable sin actividad.
export function terminaHoy({ filas, fecha, taller }) {
  return filas.flatMap((fila) => {
    const base = taller.de(fila.id)?.base;
    if (!base) return [];
    return fila.viene.filter((x) => x.fecha === fecha && !x.fase).flatMap((x) => {
      const ent = lista(base.ent).find((e) => e.ref === x.id) ?? null;
      const claves = ent ? [ent.t] : [x.id, claveActividadCronograma('macro', x.id)];
      const t = base.t.find((y) => claves.includes(y.id) && !y.hecho && !y.conHora) ?? null;
      if (!t && !ent) return [];
      return [{ pid: fila.id, id: x.id, nombre: x.nombre, clase: x.alCliente ? 0 : ent ? 1 : 2, t: t?.id ?? null, ent: t ? null : ent.id }];
    });
  }).sort((a, b) => a.clase - b.clase).slice(0, TOPE);
}

// Ya se dijo: en la hoja, en una nota guardada de ese día o en lo que reportó el equipo.
export function yaSeConto(x, { nota, guardadas, filas }) {
  const suyas = lista(nota?.lecturas).filter((l) => l.pid === x.pid).map(loLeido);
  if (suyas.some((op) => (x.t && op.t === x.t) || (x.ent && op.id === x.ent))) return true;
  const paso = filas.find((f) => f.id === x.pid)?.paso ?? [];
  const nombre = plano(x.nombre);
  if (paso.some((c) => (x.t && c.clave === x.t) || (c.nombre && plano(c.nombre) === nombre))) return true;
  const textos = [...lista(nota?.partes).filter((p) => p.pid === x.pid).map((p) => p.t), ...guardadas.filter((n) => n.proyectoId === x.pid).map((n) => n.texto)];
  return textos.some((t) => plano(t).includes(nombre)) || guardadas.some((n) => n.proyectoId === x.pid && lista(n.plan).some((c) => plano(c.nombre) === nombre));
}

// La línea que escribe cada respuesta, como las que se ponen de un toque
// (ponerLinea): { pid, frase, cambio }.
export function lineaDeTermino(x, taller) {
  const t = taller.de(x.pid).base.t.find((y) => y.id === x.t);
  return { pid: x.pid, frase: fraseDeTerminada(taller, x.pid, t), cambio: { o: 'hecho', t: x.t } };
}
export function lineaDeOtroDia(x, dia, taller) {
  const n = x.t ? taller.de(x.pid).base.t.find((y) => y.id === x.t).n : x.nombre;
  return {
    pid: x.pid, frase: `${may(conArticulo(n))} ${plural(n) ? 'pasan' : 'pasa'} al ${conDia(dia)}.`,
    cambio: x.t ? { o: 'fin', t: x.t } : { o: 'ent', id: x.ent },
  };
}

// "Dejar igual" la calla ese día, en este equipo.
const CLAVE = 'arttracker:termina-igual';
const almacen = () => (typeof window === 'undefined' ? null : window.localStorage);
export function dejadasIgual(fecha, donde = almacen()) {
  try { const x = JSON.parse(donde?.getItem(CLAVE) ?? 'null'); return x?.fecha === fecha ? lista(x.ids) : []; } catch { return []; }
}
export function dejarIgual(fecha, id, donde = almacen()) {
  const ids = [...new Set([...dejadasIgual(fecha, donde), id])];
  try { donde?.setItem(CLAVE, JSON.stringify({ fecha, ids })); } catch { /* sin almacenamiento: vale mientras esté abierta */ }
  return ids;
}
