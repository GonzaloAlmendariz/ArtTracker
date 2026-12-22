// Qué filas dibuja el plan que acompaña a la nota y qué días abarca. Recibe el
// plan con los cambios de la nota (plan.js) y devuelve filas listas para
// pintar; no sabe de pantalla.
import { dow } from './dias.js';

const DIAS_DE_LO_TERMINADO = 21;
const PENDIENTES_A_LA_VISTA = 4;
const ATRAS = 42;

const lunesDe = (n) => n - ((dow(n) + 6) % 7);

// Los días que entran en la pista. Salen del plan guardado, para que la escala
// no baile al escribir; solo crecen si algo se corre más allá del final.
export function ventanaDelPlan(filas, { hoy }) {
  const vivas = filas.filter((f) => f.tipo === 'macro' || f.tipo === 'paso');
  const inicio = Math.min(hoy - 7, ...vivas.filter((f) => f.estado !== 'hecha').map((f) => f.a0));
  const desde = lunesDe(Math.max(inicio, hoy - ATRAS));
  const fin0 = Math.max(hoy + 21, ...vivas.map((f) => f.b0));
  const aire = 3 + Math.ceil((fin0 - desde) * 0.04);
  const fin = Math.max(hoy, ...filas.map((f) => Math.max(f.b, f.quiza ?? 0)));
  const hasta = fin > fin0 + aire - 2 ? fin + aire : fin0 + aire;
  const semanas = [];
  for (let n = desde; n < hasta - 3; n += 7) semanas.push(n);
  return { desde, hasta, semanas };
}

// `tocadas`: lo que la nota nombra o cambia; siempre se ve, aunque esté
// terminado o sea un paso. `elegida`: la fila abierta.
export function filasDelPlan(plan, { hoy, dif, tocadas = new Set(), elegida = null, todos = false }) {
  const seVe = (x) => tocadas.has(x.id) || x.id === elegida;
  const deActividad = (t, tipo) => ({
    id: t.id, tipo, kind: t.kind, ref: t.ref, n: t.n, a: t.a, b: t.b, a0: t.a0, b0: t.b0,
    corrida: t.b === t.b0 ? 0 : dif(t.b0, t.b), hito: Boolean(t.hito), quiza: t.quiza && t.quiza !== t.b ? t.quiza : null,
    riesgo: Boolean(t.riesgo), quien: t.rs, fija: Boolean(t.hecho),
    estado: t.hecho ? 'hecha' : t.a <= hoy || t.empezo ? 'curso' : 'vendra',
  });
  const filas = [];
  const macros = plan.t.filter((t) => t.kind === 'macro');
  const ids = new Set(macros.map((t) => t.id));
  const pasosDe = (id) => plan.t.filter((t) => t.kind === 'micro' && t.madre === id);
  const visibles = macros.filter((t) => !t.hecho || t.b >= hoy - DIAS_DE_LO_TERMINADO || seVe(t) || pasosDe(t.id).some(seVe));
  for (const t of visibles) {
    const pasos = pasosDe(t.id);
    filas.push({ ...deActividad(t, 'macro'), pasos: pasos.map((x) => ({ id: x.id, a: x.a, b: x.b, hecho: Boolean(x.hecho) })) });
    for (const x of pasos.filter(seVe)) filas.push(deActividad(x, 'paso'));
  }
  for (const x of plan.t) {
    if (x.kind === 'micro' && !ids.has(x.madre) && (!x.hecho || seVe(x))) filas.push(deActividad(x, 'paso'));
  }

  const porDia = (x, y) => (x.v ?? Infinity) - (y.v ?? Infinity);
  const suelta = (x, tipo, extra) => ({
    id: x.id, tipo, ref: x.ref ?? null, kind: x.tipo === 'micro' ? 'micro' : x.kind ?? null, clase: x.tipo ?? null, n: x.n,
    v: x.v ?? null, v0: x.v0 ?? null, nueva: Boolean(x.nueva), fin: x.fin ?? null, ...extra,
  });
  for (const e of [...plan.e].sort(porDia)) {
    const a = Math.min(e.a ?? hoy, hoy);
    const b = Math.max(e.fin ?? Math.max(hoy, e.v ?? hoy), a);
    filas.push(suelta(e, 'espera', { a, b, a0: a, b0: b, de: e.de, dias: e.fin ? 0 : e.v != null && e.v < hoy ? dif(e.v, hoy) : e.a != null && e.v == null ? dif(a, hoy) : 0 }));
  }
  const abiertos = plan.p.filter((p) => !p.fin || seVe(p)).sort(porDia);
  const propios = abiertos.filter((p) => p.nueva || seVe(p));
  const resto = abiertos.filter((p) => !propios.includes(p));
  const aLaVista = todos ? resto : resto.slice(0, PENDIENTES_A_LA_VISTA);
  for (const p of [...aLaVista, ...propios].sort(porDia)) {
    // De hoy a su fecha: lo que queda, o lo que ya se pasó.
    const v = p.v ?? p.a;
    const a = p.fin ? Math.min(p.a, v) : Math.min(p.a, v, hoy);
    const b = p.fin ? v : Math.max(v, hoy);
    filas.push(suelta(p, 'pendiente', { a, b, a0: a, b0: b, quien: p.rs ?? [], dias: !p.fin && p.v != null && p.v < hoy ? dif(p.v, hoy) : 0 }));
  }
  return { filas, masPendientes: resto.length - PENDIENTES_A_LA_VISTA };
}

// Las decisiones anotadas en el proyecto, como marcas sobre el tiempo.
export function decisionesDelProyecto(data, proyectoId, { desde, deIso }) {
  return (data?.bitacora ?? [])
    .filter((n) => n.proyectoId === proyectoId && n.fecha && (n.tipo === 'decision' || (n.plan ?? []).some((c) => c.que === 'decision')))
    .map((n) => ({
      id: `nota:${n.id}`, notaId: n.id, a: deIso(n.fecha),
      n: (n.plan ?? []).filter((c) => c.que === 'decision').map((c) => c.nombre).filter(Boolean).join('; ') || String(n.texto ?? '').replace(/[*#=>]|- \[[ x]\]/g, '').trim().split('\n')[0],
    }))
    .filter((d) => d.a >= desde)
    .sort((x, y) => x.a - y.a);
}

export function cifrasDelPlan(plan, planDeHoy, { dif }) {
  const fin = (p) => Math.max(-Infinity, ...p.t.filter((t) => t.kind === 'macro').map((t) => t.b));
  const b = fin(plan);
  const b0 = fin(planDeHoy);
  const abiertas = (l) => l.filter((x) => !x.fin).length;
  return {
    fin: Number.isFinite(b) ? b : null,
    corrida: Number.isFinite(b) && Number.isFinite(b0) && b !== b0 ? dif(b0, b) : 0,
    enEspera: abiertas(plan.e),
    pendientes: abiertas(plan.p),
  };
}
