// Datos de los gráficos del trabajo (versión 2, tanda 11). Lógica pura; los
// dibuja components/graficos-trabajo.jsx.
//
// - caminoDeEntregable: el camino de un producto de punta a punta, en tramos
//   según quién lo tiene (en elaboración, en revisión, en corrección, con
//   visto bueno) y con una marca por versión y por la fecha pactada.
// - ritmoSemanal: lo que una persona terminó cada semana (versiones enviadas y
//   actividades hechas), las últimas semanas hasta la actual.
// - cargaDelEquipo: solo para coordinación, los días de trabajo que tiene cada
//   persona en las próximas semanas contra su capacidad (lib/capacity-planning.js).
import {
  addDays, aportesCarga, desdeCuandoCuenta, diffDays, lunesDe, matrizDesdeAportes, rangoMicro, responsablesDeActividad,
  responsablesDeEntregable, responsablesMedibles,
  internoTerminado,
} from './domain.js';
import { normalizarRondas } from './revision.js';
import { diaDe, tramosDeRevision } from './recorrido-entregable.js';
import { capacidadDisponibleDias } from './capacity-planning.js';
import { responsablesActivos } from './team-management.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const menor = (...fechas) => fechas.filter((f) => ISO.test(f ?? '')).sort()[0] ?? null;
const mayor = (...fechas) => fechas.filter((f) => ISO.test(f ?? '')).sort().at(-1) ?? null;

// ── Camino de un entregable ─────────────────────────────────────────────────

// Desde cuándo se trabaja el producto: el inicio de la actividad que lo
// produce, o su primer paso a «en curso», o su primer envío.
export function inicioDeEntregable(data, entregable) {
  const micro = entregable?.microId ? lista(data?.micros).find((m) => m.id === entregable.microId) : null;
  const macroId = micro?.macroId ?? entregable?.macroId;
  const macro = macroId ? lista(data?.macros).find((m) => m.id === macroId) : null;
  const deActividad = micro?.fecha ? rangoMicro(micro).inicio : macro?.inicio ?? null;
  const enCurso = lista(entregable?.transiciones).map((t) => diaDe(t?.fecha)).filter(Boolean).sort()[0] ?? null;
  const primerEnvio = diaDe(normalizarRondas(entregable?.rondas)[0]?.enviadoEn);
  return menor(deActividad, enCurso, primerEnvio);
}

// Tramos del camino, de izquierda a derecha, sin huecos:
//   { tipo: 'elaboracion' | 'revision' | 'correccion' | 'visto_bueno', desde, hasta, dias, abierto }
// marcas: { tipo: 'version' | 'pactada' | 'entregado', fecha, n? }
// `dias` por tipo suma los días de cada tramo (para la leyenda y la tabla).
export function caminoDeEntregable(data, entregable, hoy) {
  if (!entregable || !ISO.test(hoy ?? '')) return null;
  const rondas = normalizarRondas(entregable.rondas);
  const inicio = inicioDeEntregable(data, entregable);
  const pactada = ISO.test(entregable.fecha ?? '') && !entregable.porDefinir ? entregable.fecha : null;
  const entregadoEl = entregable.estado === 'entregado'
    ? lista(entregable.transiciones).filter((t) => t?.a === 'entregado').map((t) => diaDe(t.fecha)).filter(Boolean).at(-1) ?? null
    : null;
  if (!inicio && !rondas.length) return null;
  const visto = [...rondas].reverse().find((r) => r.resultado === 'visto_bueno');
  // Lo interno termina el día del visto bueno: no queda envío que esperar.
  const terminoEl = entregadoEl ?? (internoTerminado(entregable) ? diaDe(visto?.cerradaEn) : null);
  const fin = terminoEl ?? hoy;
  const tramos = [];
  const agregar = (tipo, desde, hasta, abierto = false) => {
    if (!desde || !hasta || hasta < desde) return;
    tramos.push({ tipo, desde, hasta, dias: Math.max(1, diffDays(desde, hasta)), abierto });
  };
  const primerEnvio = diaDe(rondas[0]?.enviadoEn);
  // Antes del primer envío, se elabora.
  if (inicio && (!primerEnvio || inicio < primerEnvio)) {
    agregar('elaboracion', inicio, primerEnvio ?? fin, !primerEnvio && !terminoEl);
  }
  // Después, lo que dicen las rondas (revisión y corrección).
  const { tramos: deRevision } = tramosDeRevision(entregable, fin);
  // Un tramo abierto puede proyectarse hasta su nueva fecha (así lo dibuja el
  // cronograma); aquí se mide lo ya vivido: se corta en hoy (o en la entrega).
  for (const t of deRevision) agregar(t.tipo, t.desde, t.hasta > fin ? fin : t.hasta, t.abierto);
  // Con visto bueno, hasta enviarlo (o hasta hoy).
  if (visto?.cerradaEn && !internoTerminado(entregable)) agregar('visto_bueno', diaDe(visto.cerradaEn), fin, !entregadoEl);
  tramos.sort((a, b) => a.desde.localeCompare(b.desde));

  const marcas = rondas.map((r) => ({ tipo: 'version', n: r.n, fecha: diaDe(r.enviadoEn) }));
  if (pactada) marcas.push({ tipo: 'pactada', fecha: pactada });
  if (entregadoEl) marcas.push({ tipo: 'entregado', fecha: entregadoEl });

  const desde = menor(inicio, ...tramos.map((t) => t.desde), ...marcas.map((m) => m.fecha));
  const hasta = mayor(fin, ...tramos.map((t) => t.hasta), ...marcas.map((m) => m.fecha));
  const dias = { elaboracion: 0, revision: 0, correccion: 0, visto_bueno: 0 };
  for (const t of tramos) dias[t.tipo] += t.dias;
  return { desde, hasta, hoy: terminoEl ? null : hoy, tramos, marcas, dias, versiones: rondas.length };
}

// Dónde va cada cosa en la barra, en % de 0 a 100. Cada día ocupa su ancho
// entero, también el último; si en un mismo día empiezan varios tramos (se
// devolvió y se corrigió el mismo día), se lo reparten y ninguno tapa a otro.
export function posicionesDelCamino(camino) {
  const total = diffDays(camino.desde, camino.hasta) + 1;
  const pct = (diasDesde) => Math.min(100, Math.max(0, (diasDesde / total) * 100));
  const { tramos } = camino;
  const inicios = tramos.map((t) => {
    const delDia = tramos.filter((otro) => otro.desde === t.desde);
    return diffDays(camino.desde, t.desde) + delDia.indexOf(t) / delDia.length;
  });
  const finDelDia = (fecha) => pct(diffDays(camino.desde, fecha) + 1);
  const deRevision = inicios.filter((_, i) => tramos[i].tipo === 'revision');
  return {
    tramos: tramos.map((t, i) => {
      const fin = tramos[i + 1]?.desde === t.hasta ? inicios[i + 1] : diffDays(camino.desde, t.hasta) + 1;
      return { desde: pct(inicios[i]), hasta: pct(fin) };
    }),
    versiones: camino.marcas.filter((m) => m.tipo === 'version')
      .map((m, i) => ({ ...m, en: pct(deRevision[i] ?? diffDays(camino.desde, m.fecha)) })),
    finDelDia,
  };
}

// ── Ritmo semanal de una persona ────────────────────────────────────────────

// Versiones que envió la persona: las que firmó, o las registradas sin
// remitente de un producto que tiene a su cargo.
function versionesDe(data, personaId) {
  const salida = [];
  for (const proyecto of lista(data?.proyectos)) {
    for (const e of lista(proyecto.entregables)) {
      const suyo = responsablesDeEntregable(e).includes(personaId);
      for (const r of normalizarRondas(e.rondas)) {
        const dia = diaDe(r.enviadoEn);
        if (dia && (r.enviadoPor ? r.enviadoPor === personaId : suyo)) salida.push({ tipo: 'version', id: e.id, nombre: e.nombre, proyecto, dia });
      }
    }
  }
  return salida;
}

// Cuándo quedó hecha una actividad: su confirmación (realizacion) o, si se
// marcó hecha sin ella, el último cambio de estado a «hecha» de su historial.
function cuandoQuedoHecha(a) {
  // Con confirmación, cuentan solo quienes la hicieron: si la hizo el
  // cliente, la lista va vacía y no se le cuenta a nadie del equipo.
  if (a?.realizacion?.confirmadoEn) return { dia: diaDe(a.realizacion.confirmadoEn), quienes: lista(a.realizacion.responsableIds), registrada: true };
  const paso = [...lista(a?.historial)].reverse()
    .find((h) => lista(h?.cambios).some((c) => c?.campo === 'estado' && c.a === 'hecha'));
  return paso?.cuando ? { dia: diaDe(paso.cuando), quienes: [], registrada: false } : null;
}

// Actividades del cronograma que la persona dejó hechas.
function actividadesDe(data, personaId) {
  const salida = [];
  const proyectos = new Map(lista(data?.proyectos).map((p) => [p.id, p]));
  for (const [tipo, a] of [...lista(data?.macros).map((x) => ['macro', x]), ...lista(data?.micros).map((x) => ['micro', x])]) {
    if (a?.estado !== 'hecha') continue;
    const hecha = cuandoQuedoHecha(a);
    if (!hecha?.dia) continue;
    // Sin confirmación (marcada hecha a mano), se le cuenta a sus responsables.
    const quienes = hecha.registrada ? hecha.quienes : responsablesDeActividad(a);
    if (quienes.includes(personaId)) salida.push({ tipo, id: a.id, nombre: a.nombre, proyecto: proyectos.get(a.proyectoId) ?? null, dia: hecha.dia });
  }
  return salida;
}

// Lo que envió y terminó desde un día, lo último primero. Un entregable con
// dos versiones en esos días sale una vez.
export function terminadoDesde(data, personaId, desde, hoy) {
  const vistos = new Set();
  return [...versionesDe(data, personaId), ...actividadesDe(data, personaId)]
    .filter((x) => x.proyecto && x.dia >= desde && x.dia <= hoy)
    .sort((a, b) => b.dia.localeCompare(a.dia) || a.nombre.localeCompare(b.nombre, 'es'))
    .filter((x) => !vistos.has(`${x.tipo}:${x.id}`) && vistos.add(`${x.tipo}:${x.id}`));
}

// Las últimas `semanas` semanas (de lunes a domingo), la última es la actual.
// { semanas: [{ lunes, versiones, actividades, total, actual }], total, promedio, mejor }
export function ritmoSemanal(data, personaId, hoy, { semanas = 8 } = {}) {
  if (!personaId || !ISO.test(hoy ?? '')) return null;
  const actual = lunesDe(hoy);
  const lunes = Array.from({ length: semanas }, (_, i) => addDays(actual, (i - semanas + 1) * 7));
  const filas = new Map(lunes.map((l) => [l, { lunes: l, versiones: 0, actividades: 0, total: 0, actual: l === actual }]));
  const sumar = (items, campo) => {
    for (const { dia } of items) {
      const fila = filas.get(lunesDe(dia));
      if (fila && dia <= hoy) { fila[campo] += 1; fila.total += 1; }
    }
  };
  sumar(versionesDe(data, personaId), 'versiones');
  sumar(actividadesDe(data, personaId), 'actividades');
  const todas = [...filas.values()];
  const total = todas.reduce((s, f) => s + f.total, 0);
  // El promedio se mide en las semanas cerradas: la actual aún corre.
  const cerradas = todas.filter((f) => !f.actual);
  const promedio = cerradas.length ? Math.round((cerradas.reduce((s, f) => s + f.total, 0) / cerradas.length) * 10) / 10 : 0;
  return { semanas: todas, total, promedio, mejor: Math.max(0, ...todas.map((f) => f.total)) };
}

// ── Carga del equipo (coordinación) ─────────────────────────────────────────

// Las personas que se miden: el grupo que mide la carga (como en Carga) o,
// si el espacio aún no lo armó, todas las activas.
export function personasDeLaCarga(data) {
  const medibles = responsablesMedibles(data);
  return medibles.length ? medibles : responsablesActivos(data);
}

// Días de trabajo de cada persona por semana contra su capacidad.
// { semanas: [lunes], personas: [{ id, nombre, celdas: [{ lunes, dias, capacidad, uso, sobre }], sobre }] }
// `uso` es dias / capacidad (0 a n); `sobre` cuando pasa su capacidad.
export function cargaDelEquipo(data, hoy, { semanas = 6 } = {}) {
  if (!ISO.test(hoy ?? '')) return null;
  const lunes = Array.from({ length: semanas }, (_, i) => addDays(lunesDe(hoy), i * 7));
  const desde = desdeCuandoCuenta(hoy);
  const matriz = matrizDesdeAportes(lunes, aportesCarga(data, lunes, { desde }));
  const personas = personasDeLaCarga(data).map((p) => {
    const celdas = lunes.map((l) => {
      const dias = Math.round((matriz.get(l)?.get(p.id)?.dias ?? 0) * 10) / 10;
      const capacidad = capacidadDisponibleDias(data, p.id, l, { desde });
      const uso = capacidad > 0 ? dias / capacidad : (dias > 0 ? Infinity : 0);
      return { lunes: l, dias, capacidad, uso, sobre: dias > capacidad };
    });
    return { id: p.id, nombre: p.nombre, celdas, sobre: celdas.filter((c) => c.sobre).length };
  });
  return { semanas: lunes, personas };
}
