// Qué filas dibuja el plan que acompaña a la nota y qué días abarca. Recibe el
// plan con los cambios de la nota (plan.js) y devuelve filas listas para
// pintar; no sabe de pantalla.
import { corta, dow, enDias } from './dias.js';
import { aLas } from './horas.js';
import { con, min } from './palabras.js';

const DIAS_DE_LO_TERMINADO = 21;
const PENDIENTES_A_LA_VISTA = 4;
const ATRAS = 42;

export const esActividad = (fila) => fila.tipo === 'macro' || fila.tipo === 'paso';
const lunesDe = (n) => n - ((dow(n) + 6) % 7);

// Los días que entran en la pista. Salen del plan guardado, para que la escala
// no baile al escribir; solo crecen si algo se corre más allá del final.
// `planDeHoy`: sin él, lo que la nota da por terminado encogería la pista.
export function ventanaDelPlan(filas, { hoy, planDeHoy = null }) {
  const vivas = filas.filter(esActividad);
  const yaHechas = planDeHoy && new Set(planDeHoy.t.filter((t) => t.hecho).map((t) => t.id));
  const inicio = Math.min(hoy - 7, ...vivas.filter((f) => (yaHechas ? !yaHechas.has(f.id) : f.estado !== 'hecha')).map((f) => f.a0));
  const desde = lunesDe(Math.max(inicio, hoy - ATRAS));
  const fin0 = Math.max(hoy + 21, ...vivas.map((f) => f.b0));
  const aire = 3 + Math.ceil((fin0 - desde) * 0.04);
  const fin = Math.max(hoy, ...filas.map((f) => Math.max(f.b, f.quiza ?? 0)));
  const hasta = fin > fin0 + aire - 2 ? fin + aire : fin0 + aire;
  const semanas = [];
  for (let n = desde; n < hasta - 3; n += 7) semanas.push(n);
  return { desde, hasta, semanas };
}

// Cómo va una actividad, dicho con palabras debajo de su nombre: el tono de la
// barra nunca queda solo. Los días de atraso son de calendario, como se dicen.
const haceDias = (k) => `hace ${enDias(k)}`;
// Qué falta para que una actividad en espera siga, quién lo debe y para cuándo:
// "Faltan los cruces", "Falta que termine el campo".
const YA_DICHO = /^(?:(?:el|la|los|las|un|una|unos|unas|su|sus|que)\s|[a-záéíóúñ]+[aei]r\s)/i;
// `personas`: el equipo del plan, para saber si lo debe alguien de la casa.
export function loQueFalta({ q, de, v = null, delEquipo = false }, personas = []) {
  const cosa = !q ? 'la respuesta' : YA_DICHO.test(q) ? min(q) : con(q);
  return { que: `${/^(?:los|las|unos|unas|sus)\s/.test(cosa) ? 'Faltan' : 'Falta'} ${cosa}`, de: de === 'Campo' ? '' : de ?? '', v, ...(delEquipo || personas.some((p) => p.n === de) ? { delEquipo: true } : {}) };
}
export function estadoEnPalabras(f, { hoy }) {
  if (f.estado === 'hecha') return 'Terminada';
  if (f.porConfirmar) return 'Por confirmar';
  if (f.quiza) return `Tal vez hasta el ${corta(f.quiza)}`;
  if (f.sigue) return `Sigue hasta ${f.sigue}`;
  if (f.espera) return 'En espera';
  if (f.b < hoy) return `Vencida ${haceDias(hoy - f.b)}`;
  if (f.hora) return aLas(f.hora);
  if (f.hito) return f.entrega ? 'Entrega al cliente' : '';
  return f.estado === 'curso' ? 'En marcha' : `Empieza el ${corta(f.a)}`;
}
function sueltaEnPalabras(x, tipo, hoy) {
  if (x.fin != null) return tipo === 'espera' ? 'Recibido' : 'Terminado';
  if (x.porConfirmar) return 'Por confirmar';
  if (x.v != null && x.v < hoy) return `${tipo === 'espera' ? 'Vencida' : 'Vencido'} ${haceDias(hoy - x.v)}`;
  if (x.hora) return aLas(x.hora);
  return tipo === 'espera' && x.v == null && x.a != null && x.a < hoy ? `Desde ${haceDias(hoy - x.a)}` : '';
}

// `tocadas`: lo que la nota nombra o cambia; siempre se ve, aunque esté
// terminado o sea un paso. `elegida`: la fila abierta, con todos sus pasos.
// `antes`: las fechas que tenía el plan en la última reunión, por actividad;
// con ellas, cada barra dice cuánto se corrió desde entonces.
export function filasDelPlan(plan, { hoy, dif, tocadas = new Set(), elegida = null, todos = false, antes = null }) {
  const madreAbierta = plan.t.find((t) => t.id === elegida)?.madre ?? elegida;
  const seVe = (x) => tocadas.has(x.id) || x.id === elegida || Boolean(x.madre && x.madre === madreAbierta);
  const deActividad = (t, tipo) => {
    const { a: a0, b: b0 } = antes?.get(t.id) ?? { a: t.a0, b: t.b0 };
    const f = {
      id: t.id, tipo, kind: t.kind, ref: t.ref, n: t.n, a: t.a, b: t.b, a0, b0,
      corrida: t.b === b0 ? 0 : dif(b0, t.b), hito: Boolean(t.hito), quiza: t.quiza && t.quiza !== t.b ? t.quiza : null,
      porConfirmar: Boolean(t.porConfirmar), sigue: (!t.hecho && t.abierta) || null, espera: (!t.hecho && t.espera) || null, hora: t.hora ?? null, riesgo: Boolean(t.riesgo), quien: t.rs, fija: Boolean(t.hecho), entrega: Boolean(t.entrega),
      estado: t.hecho ? 'hecha' : t.a <= hoy || t.empezo ? 'curso' : 'vendra',
    };
    return {
      ...f, dice: estadoEnPalabras(f, { hoy }), falta: f.espera && !f.porConfirmar ? loQueFalta(f.espera, plan.personas) : null, tarde: f.estado !== 'hecha' && !f.sigue && !f.espera && f.b < hoy,
      reciente: Boolean(t.hecho && antes?.get(t.id) && !antes.get(t.id).hecho),
    };
  };
  const filas = [];
  const macros = plan.t.filter((t) => t.kind === 'macro');
  const ids = new Set(macros.map((t) => t.id));
  const pasosDe = (id) => plan.t.filter((t) => t.kind === 'micro' && t.madre === id);
  const visibles = macros.filter((t) => !t.hecho || t.b >= hoy - DIAS_DE_LO_TERMINADO || seVe(t) || pasosDe(t.id).some(seVe));
  // Una micro sin macro va entre las macros, por su fecha.
  const solas = plan.t.filter((x) => x.kind === 'micro' && !ids.has(x.madre) && (!x.hecho || seVe(x)));
  for (const t of [...visibles, ...solas].sort((x, y) => x.a - y.a || x.b - y.b)) {
    if (t.kind === 'micro') { filas.push({ ...deActividad(t, 'paso'), sola: true }); continue; }
    const pasos = pasosDe(t.id);
    filas.push({
      ...deActividad(t, 'macro'), pasos: pasos.length, hechos: pasos.filter((x) => x.hecho).length,
      abierta: pasos.length > 0 && t.id === madreAbierta,
    });
    for (const x of pasos.filter(seVe)) filas.push(deActividad(x, 'paso'));
  }

  const porDia = (x, y) => (x.v ?? Infinity) - (y.v ?? Infinity);
  const suelta = (x, tipo, extra) => ({
    id: x.id, tipo, ref: x.ref ?? null, kind: x.tipo === 'micro' ? 'micro' : x.kind ?? null, clase: x.tipo ?? null, n: x.n,
    v: x.v ?? null, v0: x.v0 ?? null, b: x.v ?? hoy, nueva: Boolean(x.nueva), fin: x.fin ?? null,
    corrida: !x.fin && x.v != null && x.v0 != null && x.v !== x.v0 ? dif(x.v0, x.v) : 0,
    tarde: x.fin == null && x.v != null && x.v < hoy, dice: sueltaEnPalabras(x, tipo, hoy), ...extra,
  });
  for (const e of [...plan.e].sort(porDia)) filas.push(suelta(e, 'espera', { de: e.de }));
  const abiertos = [...plan.p, ...(plan.notas ?? [])].filter((p) => !p.fin || seVe(p)).sort(porDia);
  const propios = abiertos.filter((p) => p.nueva || seVe(p));
  const resto = abiertos.filter((p) => !propios.includes(p));
  const aLaVista = todos ? resto : resto.slice(0, PENDIENTES_A_LA_VISTA);
  for (const p of [...aLaVista, ...propios].sort(porDia)) filas.push(suelta(p, 'pendiente', { quien: p.rs ?? [] }));
  return { filas, masPendientes: resto.length - PENDIENTES_A_LA_VISTA };
}

// En una pantalla baja, la actividad que la nota cambia va primero, con sus pasos
// (R40, 25 dic). Lo demás conserva su orden.
export function loTocadoPrimero(filas, tocadas) {
  const bloques = [];
  for (const f of filas) {
    if (f.tipo === 'paso' && !f.sola && bloques.length) bloques.at(-1).push(f); else bloques.push([f]);
  }
  const suyos = bloques.filter((b) => esActividad(b[0]) && b.some((f) => tocadas.has(f.id)));
  return suyos.length ? [...suyos, ...bloques.filter((b) => !suyos.includes(b))].flat() : filas;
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

// Cuándo termina el plan (su última actividad) y la fecha final acordada para
// el proyecto: son dos fechas distintas, y se avisa si el plan se pasa.
export function cifrasDelPlan(plan, planDeHoy, { dif, antes = null }) {
  const macros = (p) => p.t.filter((t) => t.kind === 'macro');
  const fin = (l) => { const n = Math.max(-Infinity, ...l); return Number.isFinite(n) ? n : null; };
  const b = fin(macros(plan).map((t) => t.b));
  const b0 = fin(macros(planDeHoy).map((t) => antes?.get(t.id)?.b ?? t.b));
  const abiertas = (l) => l.filter((x) => !x.fin).length;
  return {
    fin: b,
    fin0: b0,
    corrida: b != null && b0 != null && b !== b0 ? dif(b0, b) : 0,
    final: plan.final ?? null,
    sePasa: b != null && plan.final != null && b > plan.final ? dif(plan.final, b) : 0,
    enEspera: abiertas(plan.e),
    pendientes: abiertas(plan.p) + abiertas(plan.notas ?? []),
  };
}
