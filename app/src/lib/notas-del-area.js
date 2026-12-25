// Las notas de todos los proyectos, día por día, y lo que dejaron pendiente.
// Lectura pura: la pantalla Notas (modules/bitacora/notas/) solo dibuja esto.
import { fragmentosInline, textoPlano } from './bitacora-format.js';
import { llano as nor } from './buscar.js';
import { compromisosDelArea } from './compromisos.js';
import { fmtCorto, fmtLargo, rangoMicro } from './domain.js';
import { registroDeDecisiones } from './decisiones.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { pendientesSinDia } from './plan-de-nota.js';
import { proyectoFinalizado } from './project-lifecycle.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Qué se puede ver por separado. Un filtro que no traería nada no se ofrece.
export const VER_NOTAS = Object.freeze([
  { id: 'todas', label: 'Todas' },
  { id: 'decisiones', label: 'Decisiones' },
  { id: 'reuniones', label: 'Reuniones' },
  { id: 'reportes', label: 'Reportes' },
]);
const ES_DE = { reuniones: (e) => e.tipo === 'reunion', reportes: (e) => e.tipo === 'reporte' };

const deProyecto = (proyectoId) => (item) => !proyectoId || item.proyectoId === proyectoId;

export function verConAlgo(data, { proyectoId = null } = {}) {
  const notas = lista(data?.bitacora).filter(deProyecto(proyectoId));
  const hay = {
    todas: true,
    decisiones: registroDeDecisiones(data).some(deProyecto(proyectoId)),
    reuniones: notas.some(ES_DE.reuniones),
    reportes: notas.some(ES_DE.reportes),
  };
  return VER_NOTAS.filter(({ id }) => hay[id]);
}

// Todas las palabras buscadas, en cualquier orden y sin tildes.
function contiene(partes, buscar) {
  const palabras = nor(buscar).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const texto = nor(partes.filter(Boolean).join(' '));
  return palabras.every((palabra) => texto.includes(palabra));
}

// ── Filtros por actividad, persona y mes ─────────────────────────────────────
// Mientras se escribe se ofrece uno; al aceptarlo queda junto a lo buscado. Solo
// se ofrece lo que alguna nota tiene.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const LETRAS_PARA_OFRECER = 3;
const PIEZAS = new Set(['macro', 'micro']);
const propios = (nota) => lista(nota.plan).filter((c) => !c.arrastre);
const referenciasDe = (nota) => fragmentosInline(nota.texto).filter((f) => f.tipo === 'referencia');

// [{ id, tipo, texto, cuantas, refs | persona | mes }]
export function filtrosDeNotas(data, { proyectoId = null, hoy }) {
  const notas = lista(data?.bitacora).filter(deProyecto(proyectoId));
  const plan = { macro: porId(data?.macros), micro: porId(data?.micros) };
  const salida = new Map();
  const suma = (id, crear) => { const f = salida.get(id) ?? { id, cuantas: 0, ...crear() }; f.cuantas += 1; salida.set(id, f); return f; };
  for (const nota of notas) {
    const piezas = [
      ...propios(nota).filter((c) => PIEZAS.has(c.kind) && c.id).map((c) => ({ kind: c.kind, id: c.id, nombre: c.nombre })),
      ...referenciasDe(nota).filter((f) => PIEZAS.has(f.clase)).map((f) => ({ kind: f.clase, id: f.valor, nombre: f.texto })),
    ];
    for (const p of piezas) {
      const texto = plan[p.kind].get(p.id)?.nombre ?? p.nombre;
      if (texto) suma(`actividad:${nor(texto)}`, () => ({ tipo: 'actividad', texto, refs: new Set() })).refs.add(`${p.kind}:${p.id}`);
    }
    const mes = String(nota.fecha ?? '').slice(0, 7);
    if (mes) suma(`mes:${mes}`, () => ({ tipo: 'mes', mes, texto: `${MESES[Number(mes.slice(5)) - 1]}${mes.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${mes.slice(0, 4)}`}` }));
  }
  for (const persona of lista(data?.responsables)) {
    const filtro = { id: `persona:${persona.id}`, tipo: 'persona', texto: persona.nombre, persona };
    const cuantas = notas.filter((n) => tieneFiltro(filtro, n)).length;
    if (cuantas) salida.set(filtro.id, { ...filtro, cuantas });
  }
  return [...salida.values()];
}

const porNombrar = (item) => nor(textoPlano(item.texto));
// Vale para una nota y para una decisión (lib/decisiones.js).
function tieneFiltro(filtro, item) {
  if (filtro.tipo === 'mes') return String(item.fecha ?? '').startsWith(filtro.mes);
  if (filtro.tipo === 'persona') {
    const { id, nombre } = filtro.persona;
    return item.autorId === id || lista(item.responsableIds).includes(id) || propios(item).some((c) => c.de === nombre || c.a === nombre || (c.que === 'ausencia' && c.nombre === nombre))
      || porNombrar(item).includes(nor(nombre)) || referenciasDe(item).some((f) => f.clase === 'persona' && f.valor === id);
  }
  return propios(item).some((c) => filtro.refs.has(`${c.kind}:${c.id}`)) || lista(item.cambia).some((c) => filtro.refs.has(`${c.clase}:${c.id}`))
    || referenciasDe(item).some((f) => filtro.refs.has(`${f.clase}:${f.valor}`)) || porNombrar(item).includes(nor(filtro.texto));
}

// El que calza con el final de lo escrito, desde la tercera letra: "base bru"
// ofrece a Bruno y conserva "base" en `deja`.
export function filtroOfrecido(buscar, filtros, puestos = []) {
  const palabras = [...String(buscar).matchAll(/\S+/g)];
  const libres = filtros.filter((f) => !puestos.some((p) => p.id === f.id));
  for (const { index } of palabras) {
    const cola = nor(String(buscar).slice(index)).trim().replace(/\s+/g, ' ');
    if (cola.length < LETRAS_PARA_OFRECER) return null;
    const calza = (f) => { const t = nor(f.texto); return t.startsWith(cola) ? 2 : f.tipo !== 'mes' && ` ${t}`.includes(` ${cola}`) ? 1 : 0; };
    const mejor = libres.map((f) => ({ f, n: calza(f) })).filter(({ n }) => n)
      .sort((a, b) => b.n - a.n || (a.f.tipo === 'mes' && b.f.tipo === 'mes' ? b.f.mes.localeCompare(a.f.mes) : b.f.cuantas - a.f.cuantas))[0];
    if (mejor) return { ...mejor.f, deja: String(buscar).slice(0, index).trim() };
  }
  return null;
}

// Lo buscado y los filtros puestos. Lo que trae el que se ofrece se suma: ver la
// oferta nunca quita resultados.
const cumple = (item, partes, { buscar, filtros, oferta }) => filtros.every((f) => tieneFiltro(f, item))
  && (contiene(partes, buscar) || Boolean(oferta && tieneFiltro(oferta, item) && contiene(partes, oferta.deja)));

const porId = (items) => new Map(lista(items).map((item) => [item.id, item]));

function enDias(items, fechaDe) {
  const dias = new Map();
  for (const item of items) {
    const fecha = fechaDe(item);
    if (!dias.has(fecha)) dias.set(fecha, []);
    dias.get(fecha).push(item);
  }
  return [...dias].sort(([a], [b]) => String(b).localeCompare(String(a)));
}

// [{ fecha, hojas: [{ clave, que, titulo, autorId, notas }] }]: lo más nuevo
// primero. Las notas de una misma reunión van juntas, y las del reporte de un
// día también: se escribieron de una sola vez. Las sueltas de un proyecto se
// juntan bajo su nombre, la más nueva primero. `que`: nota, reunion o reporte.
export function notasPorDia(data, { proyectoId = null, ver = 'todas', buscar = '', filtros = [], oferta = null } = {}) {
  const proyectos = porId(data?.proyectos);
  const personas = porId(data?.responsables);
  const notas = lista(data?.bitacora)
    .map((nota, orden) => ({ nota, orden }))
    .filter(({ nota }) => deProyecto(proyectoId)(nota) && (ES_DE[ver]?.(nota) ?? true))
    .filter(({ nota }) => {
      const proyecto = proyectos.get(nota.proyectoId);
      const cambiadas = propios(nota).map((c) => c.nombre);
      return cumple(nota, [textoPlano(nota.texto), nota.titulo, proyecto?.nombre, proyecto?.codigo, personas.get(nota.autorId)?.nombre, ...cambiadas], { buscar, filtros, oferta });
    });
  return enDias(notas, ({ nota }) => nota.fecha).map(([fecha, delDia]) => {
    const hojas = new Map();
    for (const { nota, orden } of delDia) {
      const que = { reunion: 'reunion', reporte: 'reporte' }[nota.tipo] ?? 'nota';
      const clave = que === 'reunion' && nota.reunionId ? `reunion:${nota.reunionId}`
        : que === 'reporte' ? `reporte:${nota.autorId ?? ''}` : `nota:${nota.proyectoId}`;
      const hoja = hojas.get(clave) ?? { clave, que, titulo: null, autorId: nota.autorId ?? null, notas: [], orden };
      if (que === 'nota') hoja.notas.unshift(nota); else hoja.notas.push(nota);
      hoja.orden = Math.max(hoja.orden, orden);
      hoja.titulo ??= String(nota.titulo ?? '').trim() || null;
      hojas.set(clave, hoja);
    }
    return { fecha, hojas: [...hojas.values()].sort((a, b) => b.orden - a.orden).map(({ orden: _, ...hoja }) => hoja) };
  });
}

// [{ fecha, decisiones }]: las decisiones de las notas y de las reuniones.
export function decisionesPorDia(data, { proyectoId = null, buscar = '', eventoId = null, filtros = [], oferta = null } = {}) {
  const proyectos = porId(data?.proyectos);
  const personas = porId(data?.responsables);
  const decisiones = registroDeDecisiones(data)
    .filter(deProyecto(proyectoId))
    .filter((item) => !eventoId || item.reunion?.id === eventoId)
    .filter((item) => {
      const proyecto = proyectos.get(item.proyectoId);
      const cambia = lista(item.cambia).map((c) => c.nombre);
      return cumple(item, [item.texto, ...lista(item.puntos), item.tema, proyecto?.nombre, proyecto?.codigo, ...lista(item.responsableIds).map((id) => personas.get(id)?.nombre), ...cambia], { buscar, filtros, oferta });
    });
  return enDias(decisiones, (item) => item.fecha).map(([fecha, items]) => ({ fecha, decisiones: items }));
}

// ── Pendiente ────────────────────────────────────────────────────────────────

export const estadoDeSeguimiento = (nota) => nota?.seguimientoEstado ?? (nota?.tipo === 'dificultad' ? 'requiere_accion' : 'registrado');
const PIDE_ATENCION = ['requiere_accion', 'en_seguimiento'];
const LARGO_DE_ASUNTO = 180;

// De qué se trata una nota que quedó por atender: los pendientes sin fecha que
// dejó o, si no los hay, lo que dice (sus casillas ya salen en "Por hacer").
function asuntoDe(nota) {
  const sinFecha = pendientesSinDia(nota);
  if (sinFecha.length) return sinFecha.map((c) => c.nombre);
  const texto = textoPlano(String(nota.texto ?? '').split('\n').filter((linea) => !/^\s*[-*]\s+\[[ xX]\]/.test(linea)).join('\n'), { unaLinea: true })
    || textoPlano(nota.texto, { unaLinea: true });
  if (texto.length <= LARGO_DE_ASUNTO) return [texto];
  return [`${texto.slice(0, LARGO_DE_ASUNTO).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '')}…`];
}

// "Envía la base corregida el 25 dic 2026": la fecha se dice aparte.
export function sinSuFecha(texto, fecha) {
  const dicha = fecha && [fmtLargo(fecha), fmtCorto(fecha)].find((f) => texto.endsWith(f));
  if (!dicha) return texto;
  return texto.slice(0, -dicha.length).replace(/[\s,]+(?:(?:para|hasta|antes)\s+)?(?:del?|el)?\s*$/i, '').trim() || texto;
}

const SIN_FECHA = '9999-12-31';
const porFecha = (a, b) => (a.fecha ?? SIN_FECHA).localeCompare(b.fecha ?? SIN_FECHA) || String(a.id).localeCompare(String(b.id));

// { hacer, espera, resolver, resueltos, personas }. Cada línea lleva su clase
// (micro, compromiso, macro, insumo o nota), que dice cómo se da por cerrada.
export function pendienteDeNotas(data, { proyectoId = null, personaId = null, hoy }) {
  const vivos = new Set(lista(data?.proyectos).filter((p) => !proyectoFinalizado(p)).map((p) => p.id));
  const notas = porId(data?.bitacora);
  const es = (item) => vivos.has(item.proyectoId) && deProyecto(proyectoId)(item);
  const conPlazo = (item) => ({ ...item, tarde: Boolean(item.fecha && item.fecha < hoy) });

  // Lo que una nota dejó en el plan, con día y responsable, sigue pendiente
  // hasta que se marca; si espera a alguien, sale en "En espera".
  const enEspera = loQueEsperoDeOtros(data, hoy);
  const esperando = new Set(enEspera.map((item) => item.id));
  const micros = lista(data?.micros)
    .filter((m) => m.origen?.entradaId && notas.has(m.origen.entradaId) && m.estado !== 'hecha' && !esperando.has(`micro:${m.id}`))
    .map((m) => ({
      id: `micro:${m.id}`, clase: 'micro', ref: m.id, textos: [m.nombre], proyectoId: m.proyectoId, entradaId: m.origen.entradaId, fecha: m.fecha ? rangoMicro(m).fin : null,
      quienes: lista(m.responsableIds).length ? m.responsableIds : [m.responsableId].filter(Boolean),
    }));
  const compromisos = compromisosDelArea(data, hoy).abiertos
    .filter((c) => c.estado !== 'en_espera')
    .map((c) => ({
      id: c.id, clase: 'compromiso', compromiso: c, textos: [sinSuFecha(c.titulo || c.etiqueta, c.fecha)], proyectoId: c.proyectoId, entradaId: c.entradaId, fecha: c.fecha ?? null, quienes: c.responsableIds,
    }));
  const espera = enEspera.map((x) => ({
    id: x.id, clase: x.kind, ref: x.actividadId ?? x.insumoId ?? null, textos: [sinSuFecha(x.que || x.destraba, x.hasta)], de: x.de, proyectoId: x.proyectoId,
    entradaId: x.entradaId ?? null, linea: x.linea ?? null, fecha: x.hasta ?? null, quienes: lista(x.responsableIds),
  }));
  const deNotas = lista(data?.bitacora).map((nota) => ({ nota, estado: estadoDeSeguimiento(nota) }));
  const comoAsunto = ({ nota, estado }) => ({
    id: `nota:${nota.id}`, clase: 'nota', ref: nota.id, estado, textos: asuntoDe(nota), proyectoId: nota.proyectoId, entradaId: nota.id,
    fecha: nota.seguimientoFecha ?? null, quienes: [nota.seguimientoResponsableId].filter(Boolean),
  });
  const grupos = {
    hacer: [...micros, ...compromisos],
    espera,
    resolver: deNotas.filter(({ estado }) => PIDE_ATENCION.includes(estado)).map(comoAsunto),
  };
  const abiertos = Object.values(grupos).flat().filter(es);
  const suyo = (item) => !personaId || item.quienes.includes(personaId);
  const listos = (items) => items.filter(es).filter(suyo).map(conPlazo).sort(porFecha);
  return {
    hacer: listos(grupos.hacer),
    espera: listos(grupos.espera),
    resolver: listos(grupos.resolver),
    resueltos: deNotas.filter(({ estado }) => estado === 'resuelto').map(comoAsunto).filter(es).filter(suyo).reverse(),
    // Quiénes tienen algo, para verlo por persona: quien más tiene, primero.
    personas: [...abiertos.flatMap((item) => item.quienes).reduce((cuenta, id) => cuenta.set(id, (cuenta.get(id) ?? 0) + 1), new Map())]
      .sort((a, b) => b[1] - a[1]).map(([id]) => id),
  };
}

// Lo que ya pasó de su fecha va en su propio grupo, lo más antiguo primero. `era`
// dice de cuál salió: así se cierra igual.
export function conAtrasadoAparte({ hacer, espera, resolver, ...resto }) {
  const grupos = { hacer, espera, resolver };
  return {
    ...resto,
    atrasado: Object.entries(grupos).flatMap(([era, items]) => items.filter((x) => x.tarde).map((x) => ({ ...x, era }))).sort(porFecha),
    ...Object.fromEntries(Object.entries(grupos).map(([grupo, items]) => [grupo, items.filter((x) => !x.tarde).map((x) => ({ ...x, era: grupo }))])),
  };
}
