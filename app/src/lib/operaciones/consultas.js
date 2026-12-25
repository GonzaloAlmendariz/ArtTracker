// Lecturas para agentes y para la API: proyecciones con lista blanca de campos,
// nunca el documento crudo. Quedan fuera los secretos (ajustes, enlaces del
// equipo, calendario privado), los módulos opcionales (presupuesto, propuesta
// económica, riesgos, controles, desempeño, oportunidades, carga) y el rastro
// interno de importación (fuente, preimage, importSource).
import { textoPlano } from '../bitacora-format.js';
import { compromisosDeCartera } from '../compromisos.js';
import { addDays, diffDays, entregableCerrado, entregableEsperandoConformidad, ESTADO_ENTREGABLE_LABEL, fechasDeEvento, rangoMicro, responsablesDeEntregable } from '../domain.js';
import { diaEnZona } from './reloj.js';
import { campoEnCurso, lineaDeCampo } from './campo.js';
import { esperaActiva, loQueEsperoDeOtros } from '../esperas.js';
import { proyectoFinalizado } from '../project-lifecycle.js';
import { CAMPOS_RONDA, redactarSnapshot } from '../web-snapshot.js';
import { quitarSecretos } from '../secretos.js';
import { espacioPublico } from '../espacio.js';
import { entregableVencido } from '../revision.js';
import { ausenciasAvisadas } from '../ausencias.js';
import { pedidosDePlazo } from '../pedidos-de-plazo.js';
import { fechaCambiada } from '../cadena-del-equipo.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const quitarVacios = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)));

const nombresDe = (d, ids) => {
  const mapa = new Map(lista(d.responsables).map((r) => [r.id, r.nombre]));
  return lista(ids).map((id) => mapa.get(id)).filter(Boolean);
};
const finDe = (kind, a) => (kind === 'micro' ? rangoMicro(a).fin : a.fin);
const inicioDe = (kind, a) => (kind === 'micro' ? a.fecha : a.inicio);

const espera = (e) => (e ? quitarVacios({ de: e.de || null, que: e.que || null, desde: e.desde, hasta: e.hasta, llegoEn: e.llegoEn }) : null);

function actividadPublica(d, kind, a) {
  return quitarVacios({
    tipo: kind, id: a.id, proyectoId: a.proyectoId, nombre: a.nombre,
    inicio: inicioDe(kind, a), fin: finDe(kind, a), estado: a.estado, noAplica: a.noAplica ? true : undefined,
    ...(kind === 'micro' ? { macroId: a.macroId, dias: a.dias } : { etapaId: a.etapaId, evento: a.evento || undefined }),
    responsables: nombresDe(d, a.responsableIds?.length ? a.responsableIds : [a.responsableId]),
    responsableIds: a.responsableIds,
    predecesora: a.predecesoraClave || undefined,
    espera: espera(a.espera),
  });
}

// En la ficha de un proyecto, cada actividad trae su nota y sus pasos, para
// que un agente lea lo que hay antes de reescribirlo.
const instruccionesPublicas = (a) => quitarVacios({
  nota: typeof a.nota === 'string' && a.nota.trim() ? a.nota : undefined,
  pasos: Array.isArray(a.pasos) && a.pasos.length ? a.pasos.map((p) => ({ id: p.id, texto: p.texto, hecho: p.hecho === true })) : undefined,
});

const entregablePublico = (d, proyectoId, e) => quitarVacios({
  // Por definir, la fecha guardada es provisional: no se da por buena.
  id: e.id, proyectoId, nombre: e.nombre, fecha: e.porDefinir ? undefined : e.fecha, porDefinir: e.porDefinir || undefined, estado: e.estado,
  noAplica: e.noAplica ? true : undefined,
  macroId: e.macroId, microId: e.microId, responsables: nombresDe(d, responsablesDeEntregable(e)),
  rondas: lista(e.rondas).length || undefined,
  conformidad: e.conformidad?.en ? e.conformidad : undefined,
});

// Día en que se marcó entregado (última transición a «entregado», en hora de
// Lima); sin historial, su fecha.
export function diaDeEntrega(e) {
  const paso = lista(e?.transiciones).filter((t) => t.a === 'entregado').at(-1);
  const instante = paso?.fecha ? new Date(paso.fecha) : null;
  return instante && !Number.isNaN(instante.getTime()) ? diaEnZona(instante) : e?.fecha ?? null;
}

// Entregado y sin conformidad del cliente: lo más antiguo primero.
export function esperandoConformidad(d, { hoy, proyectoId = null } = {}) {
  const nombreProyecto = new Map(lista(d.proyectos).map((p) => [p.id, p.nombre]));
  return lista(d.proyectos)
    .filter((p) => !proyectoFinalizado(p) && (!proyectoId || p.id === proyectoId))
    .flatMap((p) => lista(p.entregables).filter(entregableEsperandoConformidad).map((e) => {
      const entregadoEl = diaDeEntrega(e);
      return { ...entregablePublico(d, p.id, e), proyecto: nombreProyecto.get(p.id), entregadoEl, clienteHasta: e.conCliente?.hasta ?? undefined, diasEsperando: entregadoEl && hoy ? Math.max(0, diffDays(entregadoEl, hoy)) : undefined };
    }))
    .sort((a, b) => String(a.entregadoEl ?? '').localeCompare(String(b.entregadoEl ?? '')));
}

const notaPublica = (d, n) => quitarVacios({
  id: n.id, proyectoId: n.proyectoId, fecha: n.fecha, tipo: n.tipo,
  titulo: n.titulo, reunionId: n.reunionId,
  autor: nombresDe(d, [n.autorId])[0],
  texto: textoPlano(n.texto),
  seguimiento: n.seguimientoEstado ? quitarVacios({ estado: n.seguimientoEstado, fecha: n.seguimientoFecha, responsable: nombresDe(d, [n.seguimientoResponsableId])[0] }) : undefined,
});

const eventoPublico = (d, e) => quitarVacios({
  id: e.id, titulo: e.titulo, tipo: e.tipo, fecha: e.fecha, horaInicio: e.horaInicio || undefined, horaFin: e.horaFin || undefined,
  proyectoId: e.proyectoId, ubicacion: e.ubicacion || undefined, enlace: e.enlace || undefined,
  recurrencia: e.recurrencia && e.recurrencia !== 'ninguna' ? e.recurrencia : undefined,
  recurrenciaDias: e.recurrencia === 'dias' ? e.recurrenciaDias : undefined,
  personas: nombresDe(d, e.responsableIds), estado: e.estado,
});

const actividades = (d, proyectoId) => [
  ...lista(d.macros).filter((a) => a.proyectoId === proyectoId).map((a) => ['macro', a]),
  ...lista(d.micros).filter((a) => a.proyectoId === proyectoId).map((a) => ['micro', a]),
];
const atrasada = (kind, a, hoy) => a.estado !== 'hecha' && finDe(kind, a) < hoy && !esperaActiva(a);

export function equipo(d) {
  return lista(d.responsables).filter((r) => r.estado !== 'retirado').map((r) => ({ id: r.id, nombre: r.nombre, iniciales: r.iniciales }));
}

export function listarProyectos(d, { hoy, incluirCerrados = false } = {}) {
  return lista(d.proyectos)
    .filter((p) => incluirCerrados || !proyectoFinalizado(p))
    .map((p) => {
      const acts = actividades(d, p.id);
      const abiertos = lista(p.entregables).filter((e) => !entregableCerrado(e) && e.fecha && !e.porDefinir);
      const proximo = abiertos.sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
      return quitarVacios({
        id: p.id, nombre: p.nombre, codigo: p.codigo || undefined, cliente: p.cliente || undefined,
        estado: p.estado, etapa: p.etapaEstudio, fechaFinal: p.deadline,
        actividades: { total: acts.length, hechas: acts.filter(([, a]) => a.estado === 'hecha').length, atrasadas: acts.filter(([k, a]) => atrasada(k, a, hoy)).length },
        esperando: acts.filter(([, a]) => esperaActiva(a)).length,
        proximoEntregable: proximo ? { id: proximo.id, nombre: proximo.nombre, fecha: proximo.fecha, estado: proximo.estado } : undefined,
      });
    });
}

export function verProyecto(d, proyectoId, { hoy, notas = 15 } = {}) {
  const p = lista(d.proyectos).find((x) => x.id === proyectoId);
  if (!p) return null;
  const acts = actividades(d, p.id);
  return quitarVacios({
    id: p.id, nombre: p.nombre, codigo: p.codigo || undefined, cliente: p.cliente || undefined,
    estado: p.estado, etapa: p.etapaEstudio, fechaFinal: p.deadline,
    fases: lista(p.etapas).map((e) => quitarVacios({ id: e.id, nombre: e.nombre, inicio: e.inicio, fin: e.fin })),
    macros: acts.filter(([k]) => k === 'macro').map(([k, a]) => ({
      ...actividadPublica(d, k, a),
      ...instruccionesPublicas(a),
      atrasada: atrasada(k, a, hoy) || undefined,
      micros: lista(d.micros).filter((m) => m.macroId === a.id).map((m) => ({ ...actividadPublica(d, 'micro', m), ...instruccionesPublicas(m), atrasada: atrasada('micro', m, hoy) || undefined })),
    })),
    entregables: lista(p.entregables).map((e) => entregablePublico(d, p.id, e)),
    insumos: lista(p.insumos).map((i) => quitarVacios({ id: i.id, nombre: i.nombre, de: i.de || undefined, estado: i.estado, esperadoPara: i.esperadoPara, llegoEn: i.llegoEn })),
    notasRecientes: lista(d.bitacora).filter((n) => n.proyectoId === p.id)
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, notas).map((n) => notaPublica(d, n)),
  });
}

// Lo que importa hoy: atrasos, lo que vence en la semana, esperas, agenda y
// acuerdos abiertos. Es lo que necesita un resumen matutino.
export function resumenHoy(d, { hoy, dias = 7 } = {}) {
  const limite = addDays(hoy, dias);
  const operativos = new Set(lista(d.proyectos).filter((p) => !proyectoFinalizado(p)).map((p) => p.id));
  const nombreProyecto = new Map(lista(d.proyectos).map((p) => [p.id, p.nombre]));
  const conProyecto = (x) => ({ ...x, proyecto: nombreProyecto.get(x.proyectoId) });
  const todas = [...lista(d.macros).map((a) => ['macro', a]), ...lista(d.micros).map((a) => ['micro', a])]
    .filter(([, a]) => operativos.has(a.proyectoId) && a.estado !== 'hecha');
  const atrasadas = todas.filter(([k, a]) => atrasada(k, a, hoy)).map(([k, a]) => conProyecto(actividadPublica(d, k, a)));
  const vencen = todas.filter(([k, a]) => !esperaActiva(a) && finDe(k, a) >= hoy && finDe(k, a) <= limite)
    .map(([k, a]) => conProyecto(actividadPublica(d, k, a)))
    .sort((a, b) => a.fin.localeCompare(b.fin));
  const entregables = lista(d.proyectos).filter((p) => operativos.has(p.id))
    .flatMap((p) => lista(p.entregables).filter((e) => !entregableCerrado(e) && e.fecha && !e.porDefinir && e.fecha <= limite).map((e) => conProyecto(entregablePublico(d, p.id, e))))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const esperas = loQueEsperoDeOtros(d, hoy).map((e) => conProyecto(quitarVacios({
    tipo: e.kind, id: e.actividadId ?? e.insumoId ?? e.compromisoId, proyectoId: e.proyectoId,
    de: e.de, que: e.que, desde: e.desde, hasta: e.hasta, vencida: e.vencida || undefined,
  })));
  const acuerdos = compromisosDeCartera(d, { soloAbiertos: true })
    .filter((c) => operativos.has(c.proyectoId) && c.estado !== 'en_espera')
    .map((c) => conProyecto(quitarVacios({ entradaId: c.entradaId, linea: c.linea, proyectoId: c.proyectoId, texto: c.etiquetaSinEstado || c.etiqueta, fecha: c.fecha, responsables: nombresDe(d, c.responsableIds) })))
    .slice(0, 40);
  return {
    hoy,
    atrasadas,
    vencenPronto: vencen,
    entregables,
    esperas,
    agenda: agenda(d, { desde: hoy, hasta: limite }),
    acuerdosAbiertos: acuerdos,
    esperandoConformidad: esperandoConformidad(d, { hoy }),
    campo: campoEnCurso(d, { hoy }),
  };
}

export function agenda(d, { desde, hasta }) {
  const enRango = (f) => f && f >= desde && f <= hasta;
  // Una serie (semanal, quincenal, mensual) aparece en cada fecha que cae en
  // el rango, aunque haya empezado antes.
  const eventos = lista(d.eventos).filter((e) => e.estado !== 'cancelado')
    .flatMap((e) => fechasDeEvento(e).filter(enRango).map((fecha) => ({
      ...eventoPublico(d, e), fecha, ...(fecha !== e.fecha ? { serieDesde: e.fecha } : {}),
    })));
  const hitos = lista(d.macros).filter((m) => m.evento && enRango(m.inicio))
    .map((m) => quitarVacios({ id: m.id, titulo: m.nombre, tipo: 'hito', fecha: m.inicio, horaInicio: m.horaInicio || undefined, horaFin: m.horaFin || undefined, proyectoId: m.proyectoId }));
  return [...eventos, ...hitos].sort((a, b) => `${a.fecha}${a.horaInicio ?? ''}`.localeCompare(`${b.fecha}${b.horaInicio ?? ''}`));
}

export function notas(d, { proyectoId = null, desde = null, limite = 30 } = {}) {
  return lista(d.bitacora)
    .filter((n) => (!proyectoId || n.proyectoId === proyectoId) && (!desde || n.fecha >= desde))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, Math.min(200, limite))
    .map((n) => notaPublica(d, n));
}

const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function buscar(d, q, { limite = 30 } = {}) {
  const t = sinTildes(q).trim();
  if (t.length < 2) return [];
  const hallazgos = [];
  const mira = (texto) => sinTildes(texto).includes(t);
  for (const p of lista(d.proyectos)) {
    if (mira(p.nombre) || mira(p.codigo) || mira(p.cliente)) hallazgos.push({ tipo: 'proyecto', id: p.id, nombre: p.nombre });
    for (const e of lista(p.entregables)) if (mira(e.nombre)) hallazgos.push({ tipo: 'entregable', id: e.id, proyectoId: p.id, nombre: e.nombre, fecha: e.porDefinir ? undefined : e.fecha });
  }
  for (const [kind, col] of [['macro', d.macros], ['micro', d.micros]]) {
    for (const a of lista(col)) if (mira(a.nombre)) hallazgos.push({ tipo: kind, id: a.id, proyectoId: a.proyectoId, nombre: a.nombre, fin: finDe(kind, a) });
  }
  for (const n of lista(d.bitacora)) {
    const plano = textoPlano(n.texto);
    if (mira(plano)) hallazgos.push({ tipo: 'nota', id: n.id, proyectoId: n.proyectoId, fecha: n.fecha, extracto: plano.slice(0, 200) });
  }
  return hallazgos.slice(0, limite);
}

// Resumen de la mañana: lo mismo que resumenHoy, recortado a lo que se lee en
// un minuto y con el texto ya armado, para que cualquier agente (o un atajo)
// lo muestre sin lógica propia.
const fechaCorta = (iso) => {
  const [, m, d] = String(iso ?? '').split('-');
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
  return iso ? `${Number(d)} ${meses[Number(m) - 1]}` : '';
};

export function resumenManana(d, { hoy, dias = 7, maximo = 5 } = {}) {
  const r = resumenHoy(d, { hoy, dias });
  const desde = addDays(hoy, -3);
  const acuerdosRecientes = notas(d, { desde, limite: 200 })
    .filter((n) => ['decision', 'reunion'].includes(n.tipo))
    .slice(0, maximo)
    .map((n) => ({ id: n.id, proyectoId: n.proyectoId, fecha: n.fecha, tipo: n.tipo, extracto: n.texto.split('\n').find((l) => l.trim())?.slice(0, 160) ?? '' }));
  const proyecto = new Map(lista(d.proyectos).map((p) => [p.id, p.codigo || p.nombre]));
  const originales = new Map(lista(d.proyectos).flatMap((p) => lista(p.entregables).map((e) => [`${p.id}/${e.id}`, e])));
  const entregasAtrasadas = r.entregables.filter((e) => entregableVencido(originales.get(`${e.proyectoId}/${e.id}`), hoy));
  const datos = {
    hoy,
    agendaDeHoy: r.agenda.filter((e) => e.fecha === hoy),
    atrasadas: r.atrasadas.slice(0, maximo),
    entregasAtrasadas: entregasAtrasadas.slice(0, maximo),
    esperasVencidas: r.esperas.filter((e) => e.vencida).slice(0, maximo),
    entregasDeLaSemana: r.entregables.filter((e) => e.fecha >= hoy).slice(0, maximo),
    esperandoConformidad: r.esperandoConformidad.slice(0, maximo),
    // Campo que pide atención: detenido, atrasado o en marcha (no lo completo).
    campo: r.campo.filter((c) => !['completo', 'sin_registros'].includes(c.estado)).slice(0, maximo),
    acuerdosRecientes,
    totales: {
      atrasadas: r.atrasadas.length,
      entregasAtrasadas: entregasAtrasadas.length,
      esperasVencidas: r.esperas.filter((e) => e.vencida).length,
      entregasDeLaSemana: r.entregables.filter((e) => e.fecha >= hoy).length,
      acuerdosAbiertos: r.acuerdosAbiertos.length,
      esperandoConformidad: r.esperandoConformidad.length,
      campo: r.campo.filter((c) => !['completo', 'sin_registros'].includes(c.estado)).length,
    },
  };
  const seccion = (titulo, items, linea, total) => (items.length
    ? [[`**${titulo}**${total > items.length ? ` (${items.length} de ${total})` : ''}`, ...items.map((x) => `- ${linea(x)}`)].join('\n')]
    : []);
  const lineas = [
    `# Resumen de la mañana, ${fechaCorta(hoy)}`,
    ...seccion('Hoy en la agenda', datos.agendaDeHoy, (e) => `${e.horaInicio ? `${e.horaInicio} ` : ''}${e.titulo}${e.proyectoId ? ` (${proyecto.get(e.proyectoId) ?? ''})` : ''}`, datos.agendaDeHoy.length),
    ...seccion('Atrasado', datos.atrasadas, (a) => `${a.nombre} (${proyecto.get(a.proyectoId) ?? ''}), vencía el ${fechaCorta(a.fin)}`, datos.totales.atrasadas),
    ...seccion('Entregas atrasadas', datos.entregasAtrasadas, (e) => `${e.nombre} (${proyecto.get(e.proyectoId) ?? ''}), era para el ${fechaCorta(e.fecha)}`, datos.totales.entregasAtrasadas),
    ...seccion('Esperas vencidas', datos.esperasVencidas, (e) => `${e.que ?? 'Respuesta'}${e.de ? ` de ${e.de}` : ''} (${proyecto.get(e.proyectoId) ?? ''}), debía llegar el ${fechaCorta(e.hasta)}`, datos.totales.esperasVencidas),
    ...seccion('Entregas de la semana', datos.entregasDeLaSemana, (e) => `${fechaCorta(e.fecha)}: ${e.nombre} (${proyecto.get(e.proyectoId) ?? ''}, ${(ESTADO_ENTREGABLE_LABEL[e.estado] ?? e.estado).toLowerCase()})`, datos.totales.entregasDeLaSemana),
    ...seccion('Esperando conformidad del cliente', datos.esperandoConformidad, (e) => `${e.nombre} (${proyecto.get(e.proyectoId) ?? ''}), entregado el ${fechaCorta(e.entregadoEl)}`, datos.totales.esperandoConformidad),
    ...seccion('Campo', datos.campo, (c) => `${proyecto.get(c.proyectoId) ?? c.proyecto}: ${lineaDeCampo(c, fechaCorta)}`, datos.totales.campo),
    ...seccion('Acuerdos recientes', acuerdosRecientes, (n) => `${fechaCorta(n.fecha)}, ${proyecto.get(n.proyectoId) ?? ''}: ${n.extracto}`, acuerdosRecientes.length),
  ];
  const texto = lineas.length > 1 ? lineas.join('\n\n') : `${lineas[0]}\n\nNada atrasado, nada vencido y sin entregas esta semana.`;
  return { ...datos, texto };
}

// Vista del equipo: lo que lee alguien con rol «equipo» (y coordinación con
// «Ver como equipo»). Es el trabajo de todos con la misma forma de los datos,
// para que la app la abra en modo lectura: proyectos, fases, cronograma y
// entregables con sus rondas, comentarios y observaciones. LISTA BLANCA, sobre
// la del snapshot (web-snapshot.js): un campo nuevo queda fuera hasta que se
// agregue aquí a propósito. Quedan fuera las vistas de gestión: grupos y
// disponibilidad del equipo, carga, presupuesto, propuesta económica, riesgos y
// controles, oportunidades, lecciones, la bitácora (notas del dueño), el
// calendario, el cierre del día, los reportes del equipo, los ajustes (salvo
// los nombres públicos del espacio) y los secretos.
export const CAMPOS_RONDA_EQUIPO = Object.freeze([...CAMPOS_RONDA, 'enviadoPor', 'comentarios', 'mensaje', 'llegoSinHora', 'pauta', 'cambios', 'noVa']);
// Del archivo de cada versión el equipo ve lo que necesita para su historial
// y para abrirlo en el visor: id, nombre, fecha de cambio y enlace. Google
// sigue decidiendo quién puede verlo. La carpeta (mapa de gestión) no sale.
export const CAMPOS_ARCHIVO_EQUIPO = Object.freeze(['id', 'nombre', 'modificado', 'enlace']);
export const CAMPOS_ADJUNTO_EQUIPO = Object.freeze(['id', 'nombre', 'tipo', 'bytes', 'subidoEn', 'pieza', 'excel']);
// La conversación de cada entregable (tanda 6): el equipo la lee entera.
export const CAMPOS_MENSAJE_EQUIPO = Object.freeze(['id', 'en', 'autorId', 'texto', 'ronda', 'observacionId', 'borradoEn']);
export const CAMPOS_OBSERVACION_EQUIPO = Object.freeze(['id', 'texto', 'detalle', 'estado', 'atendidaEn', 'atendidaPor', 'respuesta']);
export const CAMPOS_PERSONA_EQUIPO = Object.freeze(['id', 'nombre', 'iniciales', 'estado']);
export const CAMPOS_CAMPO_EQUIPO = Object.freeze(['meta', 'unidad', 'inicio', 'fin']);
export const CAMPOS_REGISTRO_CAMPO_EQUIPO = Object.freeze(['id', 'fecha', 'efectivas', 'segmento', 'registradoEn']);

const elegir = (o, campos) => Object.fromEntries(campos.filter((c) => o?.[c] !== undefined).map((c) => [c, o[c]]));

const rondaEquipo = (r) => {
  const limpia = elegir(r, CAMPOS_RONDA_EQUIPO);
  if (Array.isArray(r?.observaciones)) limpia.observaciones = r.observaciones.map((o) => elegir(o, CAMPOS_OBSERVACION_EQUIPO));
  if (r?.archivo && typeof r.archivo === 'object') limpia.archivo = elegir(r.archivo, CAMPOS_ARCHIVO_EQUIPO);
  // Los archivos que se subieron con la versión: quien la envió los vuelve a
  // ver y descarga (el servidor comprueba que participe en el proyecto).
  if (Array.isArray(r?.adjuntos) && r.adjuntos.length) limpia.adjuntos = r.adjuntos.map((a) => elegir(a, CAMPOS_ADJUNTO_EQUIPO));
  return limpia;
};

// Marcas que el equipo necesita para leer su trabajo igual que coordinación
// (tanda 6, «Qué te toca hoy»): «ya no aplica» solo con su fecha (sin el
// motivo) y «espera a otro» con el nombre de quién, sin qué se espera. Lo que
// sigue abierto hasta que se cumpla algo sí dice qué: es su condición de cierre.
const marcaNoAplica = (limpio, original) => (original?.noAplica
  ? { ...limpio, noAplica: quitarVacios({ en: original.noAplica.en ?? null }) }
  : limpio);
// Cuándo quedó hecha y quiénes la hicieron (el ritmo semanal de cada persona,
// tanda 11), sin quién lo confirmó ni el historial.
const CAMPOS_REALIZACION_EQUIPO = Object.freeze(['confirmadoEn', 'responsableIds']);
const marcasDeActividad = (limpia, original) => {
  const conHecha = original?.realizacion?.confirmadoEn
    ? { ...limpia, realizacion: elegir(original.realizacion, CAMPOS_REALIZACION_EQUIPO) }
    : limpia;
  // Pasos marcables (tanda 7): el avance real del cronograma sale de ellos.
  const conPasos = Array.isArray(original?.pasos) && original.pasos.length
    ? { ...conHecha, pasos: original.pasos.map((paso) => ({ id: paso?.id, texto: paso?.texto, hecho: paso?.hecho === true })) }
    : conHecha;
  // Instrucciones (18 dic): la nota de la actividad dice qué se espera y dónde
  // se entrega; el equipo la lee junto a sus pasos.
  const conNota = typeof original?.nota === 'string' && original.nota.trim() ? { ...conPasos, nota: original.nota } : conPasos;
  // «Terminé» (23 dic): quien lo avisó lo ve en revisión hasta que se cierre.
  const conAviso = original?.avisoListo?.por ? { ...conNota, avisoListo: { por: original.avisoListo.por, en: original.avisoListo.en } } : conNota;
  // «Todavía falta»: qué falta, quién lo escribió y cuándo.
  const conDevuelta = original?.devuelta?.en ? { ...conAviso, devuelta: elegir(original.devuelta, ['por', 'texto', 'en']) } : conAviso;
  // Quién dijo que la empezó o pidió apoyo, y la fecha que tenía antes de un
  // cambio reciente (sin el historial ni el motivo).
  const cambio = fechaCambiada(original, original?.fecha !== undefined ? 'micro' : 'macro');
  const conSenales = {
    ...conDevuelta,
    ...(original?.enEllo?.en ? { enEllo: elegir(original.enEllo, ['por', 'en']) } : {}),
    ...(original?.apoyo?.en ? { apoyo: elegir(original.apoyo, ['por', 'en']) } : {}),
    ...(cambio ? { fechaAntes: cambio } : {}),
  };
  const conMarca = marcaNoAplica(conSenales, original);
  return esperaActiva(original)
    ? { ...conMarca, espera: quitarVacios({
      esperando: true, desde: original.espera.desde, hasta: original.espera.hasta,
      ...(original.espera.abierta ? { abierta: true, que: original.espera.que } : { de: original.espera.de || null }),
    }) }
    : conMarca;
};

// `personaId`: quien abre la vista. Con él llegan sus pedidos de más plazo y su
// respuesta, nunca los de otra persona ('todas' solo en la demo).
export function vistaEquipo(d, { personaId = null } = {}) {
  const base = redactarSnapshot(quitarSecretos(d ?? {}));
  const originales = new Map(lista(d?.proyectos).map((p) => [p.id, p]));
  const proyectos = base.proyectos.map((p) => {
    const entregables = new Map(lista(originales.get(p.id)?.entregables).map((e) => [e.id, e]));
    const originalP = originales.get(p.id);
    return {
      ...p,
      // Avance de campo (tanda 7): la meta y los partes del día, para que quien
      // supervisa campo vea el ritmo y anote lo suyo. Sin las notas de cada parte.
      ...(originalP?.campo && typeof originalP.campo === 'object' ? { campo: elegir(originalP.campo, CAMPOS_CAMPO_EQUIPO) } : {}),
      ...(Array.isArray(originalP?.campoRegistros) && originalP.campoRegistros.length
        ? { campoRegistros: originalP.campoRegistros.map((r) => elegir(r, CAMPOS_REGISTRO_CAMPO_EQUIPO)) }
        : {}),
      // La carpeta de Drive del proyecto (tanda 7): con ella la app pide la
      // lectura al servidor, que solo la sirve a quien participa en él.
      ...(typeof originalP?.driveUrl === 'string' && originalP.driveUrl ? { driveUrl: originalP.driveUrl } : {}),
      entregables: p.entregables.map((e) => {
        const original = entregables.get(e.id);
        const rondas = original?.rondas;
        const conRondas = Array.isArray(rondas) ? { ...e, rondas: rondas.map(rondaEquipo) } : e;
        const conversacion = Array.isArray(original?.conversacion) && original.conversacion.length
          ? { ...conRondas, conversacion: original.conversacion.map((m) => elegir(m, CAMPOS_MENSAJE_EQUIPO)) }
          : conRondas;
        // Qué archivos incluye: quien envía ve lo mismo que fijó coordinación. Vacía
        // también cuenta: sin ella, saldrían del nombre.
        const conContenido = Array.isArray(original?.incluye) ? { ...conversacion, incluye: original.incluye } : conversacion;
        return marcaNoAplica(conContenido, original);
      }),
    };
  });
  const { gruposEquipo: _grupos, ...resto } = base;
  const conMarcas = (lista_, originales_) => {
    const porId = new Map(lista(originales_).map((a) => [a.id, a]));
    return lista(lista_).map((a) => marcasDeActividad(a, porId.get(a.id)));
  };
  return {
    ...resto,
    vista: 'equipo',
    pedidosPlazo: personaId ? pedidosDePlazo(d).filter((p) => personaId === 'todas' || p.autorId === personaId) : [],
    ausencias: personaId ? ausenciasAvisadas(d).filter((a) => personaId === 'todas' || a.autorId === personaId) : [],
    proyectos,
    macros: conMarcas(base.macros, d?.macros),
    micros: conMarcas(base.micros, d?.micros),
    responsables: lista(d?.responsables).map((r) => elegir(r, CAMPOS_PERSONA_EQUIPO)),
    // `publico`: el menú de la app muestra solo las secciones del equipo
    // (app/destinos.js › SECCIONES_DEL_EQUIPO).
    ajustes: { espacio: espacioPublico(d), publico: 'equipo' },
  };
}
