// Avance de campo: cuántas efectivas lleva un proyecto contra su meta y a qué
// ritmo. Se guarda en el proyecto:
//   campo: { meta, unidad?, inicio?, fin? }      (solo desde la app)
//   campoRegistros: [{ id, fecha, efectivas, segmento?, nota?, registradoEn }]
// Los registros son el parte del día («hoy 45 efectivas», «Lima Sur: 320 de
// 400»): los puede dejar la app, la API, el MCP o una propuesta aceptada. La
// meta y las fechas del campo son del plan y solo cambian desde la app. Sin
// meta, el ritmo igual se calcula; la proyección necesita la meta.
//
// El ritmo usa días corridos (el campo suele seguir en fin de semana).
import { addDays, diffDays, uid } from '../domain.js';
import { proyectoFinalizado } from '../project-lifecycle.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const redondear = (n, decimales = 1) => Math.round(n * 10 ** decimales) / 10 ** decimales;
export const DIAS_SIN_AVANCE_ALERTA = 3;
const VENTANA_RECIENTE = 7;

export const registrosDeCampo = (p) => lista(p?.campoRegistros)
  .filter((r) => r && r.fecha && Number.isFinite(r.efectivas))
  .sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.registradoEn ?? '').localeCompare(String(b.registradoEn ?? '')));

// Lo acumulado hasta un día (incluido), del segmento si se indica.
export function acumuladoHasta(p, fecha, segmento = null) {
  return registrosDeCampo(p)
    .filter((r) => r.fecha <= fecha && (!segmento || mismoSegmento(r.segmento, segmento)))
    .reduce((s, r) => s + r.efectivas, 0);
}
const mismoSegmento = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// La macro de campo del proyecto (para inicio y fin por omisión): la que tiene
// «campo» en el nombre, sin ser supervisión ni informe; si hay varias, la que
// contiene hoy o la más larga.
export function macroDeCampoDelProyecto(datos, proyectoId, hoy) {
  const candidatas = lista(datos.macros).filter((m) => m.proyectoId === proyectoId
    && /\bcampo\b/i.test(m.nombre ?? '') && !/supervis|informe|reporte/i.test(m.nombre ?? '') && m.inicio && m.fin);
  if (candidatas.length <= 1) return candidatas[0] ?? null;
  return candidatas.find((m) => m.inicio <= hoy && hoy <= m.fin)
    ?? [...candidatas].sort((a, b) => diffDays(b.inicio, b.fin) - diffDays(a.inicio, a.fin))[0];
}

// ── Productores (los usa el catálogo; aquí sin validar) ───────────────────
const enProyecto = (proyectoId, cambio) => (d) => ({
  ...d,
  proyectos: lista(d.proyectos).map((p) => (p.id === proyectoId ? cambio(p) : p)),
});

export const agregarRegistroCampo = (proyectoId, registro) => enProyecto(proyectoId, (p) => ({
  ...p,
  campoRegistros: [...lista(p.campoRegistros), { id: uid('campo'), ...registro }],
}));

export const quitarRegistroCampo = (proyectoId, registroId) => enProyecto(proyectoId, (p) => ({
  ...p,
  campoRegistros: lista(p.campoRegistros).filter((r) => r.id !== registroId),
}));

export const definirCampo = (proyectoId, campo) => enProyecto(proyectoId, (p) => {
  if (!campo) {
    const { campo: _fuera, ...resto } = p;
    return resto;
  }
  return { ...p, campo };
});

// ── Ritmo ─────────────────────────────────────────────────────────────────
// estado: sin_registros | completo | detenido (sin avance hace 3+ días) |
// atrasado (la proyección pasa el fin) | a_tiempo | sin_meta.
export function ritmoDeCampo(datos, proyectoId, { hoy } = {}) {
  const p = lista(datos.proyectos).find((x) => x.id === proyectoId);
  if (!p) return null;
  const registros = registrosDeCampo(p).filter((r) => r.fecha <= hoy);
  const meta = Number.isFinite(p.campo?.meta) && p.campo.meta > 0 ? p.campo.meta : null;
  const macro = macroDeCampoDelProyecto(datos, proyectoId, hoy);
  const inicio = p.campo?.inicio ?? macro?.inicio ?? registros[0]?.fecha ?? null;
  const fin = p.campo?.fin ?? macro?.fin ?? null;
  const total = registros.reduce((s, r) => s + r.efectivas, 0);
  const conAvance = registros.filter((r) => r.efectivas > 0);
  const ultimoAvance = conAvance.at(-1)?.fecha ?? null;
  const diasSinAvance = ultimoAvance ? Math.max(0, diffDays(ultimoAvance, hoy)) : null;

  const desde = inicio && inicio <= hoy ? inicio : registros[0]?.fecha ?? null;
  const diasTranscurridos = desde ? Math.max(1, diffDays(desde, hoy) + 1) : null;
  const porDia = diasTranscurridos ? redondear(total / diasTranscurridos) : null;
  const corte = addDays(hoy, -(VENTANA_RECIENTE - 1));
  const recientes = registros.filter((r) => r.fecha >= corte).reduce((s, r) => s + r.efectivas, 0);
  const diasVentana = desde ? Math.min(VENTANA_RECIENTE, diasTranscurridos) : VENTANA_RECIENTE;
  const porDiaReciente = registros.length ? redondear(recientes / diasVentana) : null;
  const ritmo = porDiaReciente > 0 ? porDiaReciente : porDia > 0 ? porDia : 0;

  const faltan = meta ? Math.max(0, meta - total) : null;
  const porcentaje = meta ? Math.min(100, Math.round((total * 100) / meta)) : null;
  const proyeccion = faltan === 0 ? (ultimoAvance ?? hoy) : faltan && ritmo > 0 ? addDays(hoy, Math.ceil(faltan / ritmo)) : null;
  const diasRestantes = fin ? diffDays(hoy, fin) + 1 : null;
  const necesarioPorDia = faltan > 0 && diasRestantes > 0 ? Math.ceil(faltan / diasRestantes) : null;

  let estado;
  if (!registros.length) estado = 'sin_registros';
  else if (meta && faltan === 0) estado = 'completo';
  else if (diasSinAvance == null || diasSinAvance >= DIAS_SIN_AVANCE_ALERTA) estado = 'detenido';
  else if (meta && fin && (!proyeccion || proyeccion > fin)) estado = 'atrasado';
  else if (meta) estado = 'a_tiempo';
  else estado = 'sin_meta';

  const porSegmento = [...registros.reduce((m, r) => {
    if (!r.segmento) return m;
    const k = r.segmento.trim();
    m.set(k, (m.get(k) ?? 0) + r.efectivas);
    return m;
  }, new Map())].map(([segmento, efectivas]) => ({ segmento, efectivas }));

  return {
    proyectoId, proyecto: p.nombre, codigo: p.codigo || undefined,
    unidad: p.campo?.unidad || 'efectivas',
    meta, total, faltan, porcentaje,
    inicio, fin, diasTranscurridos, diasRestantes,
    porDia, porDiaReciente, necesarioPorDia,
    ultimoAvance, diasSinAvance, proyeccion,
    llegaAlFin: meta && fin ? (faltan === 0 || (proyeccion != null && proyeccion <= fin)) : null,
    estado,
    ...(porSegmento.length ? { porSegmento } : {}),
    ultimosRegistros: registros.slice(-10).reverse().map(({ id, fecha, efectivas, segmento, nota }) => ({ id, fecha, efectivas, ...(segmento ? { segmento } : {}), ...(nota ? { nota } : {}) })),
  };
}

// Los proyectos vigentes con campo (meta o registros), lo más urgente primero.
const ORDEN_ESTADO = { detenido: 0, atrasado: 1, a_tiempo: 2, sin_meta: 3, sin_registros: 4, completo: 5 };
export function campoEnCurso(datos, { hoy, proyectoId = null } = {}) {
  return lista(datos.proyectos)
    .filter((p) => !proyectoFinalizado(p) && (!proyectoId || p.id === proyectoId))
    .filter((p) => p.campo?.meta || lista(p.campoRegistros).length)
    .map((p) => ritmoDeCampo(datos, p.id, { hoy }))
    .sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || String(a.proyecto).localeCompare(String(b.proyecto)));
}

// Una línea corta para el resumen de la mañana.
export function lineaDeCampo(r, fechaCorta = (x) => x) {
  const cuenta = r.meta ? `${r.total} de ${r.meta} ${r.unidad} (${r.porcentaje} %)` : `${r.total} ${r.unidad}`;
  const ritmo = r.porDiaReciente > 0 ? `, ${r.porDiaReciente}/día` : '';
  const cola = r.estado === 'detenido'
    ? (r.diasSinAvance != null ? `, sin avance hace ${r.diasSinAvance} días` : ', sin avance registrado')
    : r.estado === 'atrasado'
      ? `, no llega al ${fechaCorta(r.fin)}${r.necesarioPorDia ? ` (hacen falta ${r.necesarioPorDia}/día)` : ''}`
      : r.estado === 'a_tiempo' && r.proyeccion ? `, termina hacia el ${fechaCorta(r.proyeccion)}` : '';
  return `${cuenta}${ritmo}${cola}`;
}

// Propuesta de registro a partir de un avance leído en texto libre
// («Lima Sur: 320 de 400 encuestas»): solo si el proyecto ya lleva campo en
// la app (meta o registros) y el texto da una cifra, nunca un porcentaje.
// Se registra como acumulado del segmento; si no hay avance nuevo, nada.
export function propuestaDeAvance(datos, proyectoId, avance, fecha) {
  const p = lista(datos.proyectos).find((x) => x.id === proyectoId);
  if (!p || !avance?.hechas || !(p.campo?.meta || lista(p.campoRegistros).length)) return null;
  const segmento = avance.segmento && avance.segmento.length <= 80 ? avance.segmento : null;
  const previo = acumuladoHasta(p, fecha, segmento);
  if (avance.hechas <= previo) return null;
  return {
    op: 'campo.registrar_avance',
    args: { proyectoId, fecha, acumulado: avance.hechas, ...(segmento ? { segmento } : {}) },
    proyectoId,
    confianza: 'media',
    razon: `${segmento ? `${segmento}: ` : ''}${avance.hechas}${avance.meta ? ` de ${avance.meta}` : ''} (${avance.hechas - previo} nuevas desde lo registrado)`,
  };
}
