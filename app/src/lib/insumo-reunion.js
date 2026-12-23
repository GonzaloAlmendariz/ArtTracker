// La reunión semanal hace tres cosas (dueño, 23 dic): ver en resumen lo que pasó
// en la semana, ver lo que viene e ir anotando los acuerdos. Aquí se arman las
// tres por proyecto, y qué le toca a cada persona hasta la siguiente, con lo que
// ya está en el plan y en las notas; no se guarda nada aparte.
import { textoPlano } from './bitacora-format.js';
import { compromisosDeEntrada } from './compromisos.js';
import { addDays, entregableCerrado, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { leerEspacio } from './espacio.js';
import { actividadAbierta, loQueEsperoDeOtros, textoEspera } from './esperas.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { aIso, conDia, crearCalendario, deIso, dow, enDias } from './notas-plan/dias.js';
import { cambiosDesdeReunion, decisionesDeNota, planEntonces, reunionEnCurso, sinMotivoRepetido } from './notas-plan/reunion.js';
import { respuestasParaReunion } from './pregunta-semanal.js';
import { equipoDeLaReunion, eventoEstatusSemanal, temasDeNotas } from './reunion-estatus.js';
import { sesionesDeEstatus } from './reuniones.js';
import { cicloDe } from './revision.js';
import { claveActividadCronograma } from './schedule-critical.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const SEMANA = 7;

// La reunión que toca: la de hoy si hoy es el día, o la próxima. El día sale de
// la serie del calendario y, si no hay, de Ajustes.
export function reunionQueToca(data, hoy) {
  const serie = eventoEstatusSemanal(data);
  const config = leerEspacio(data).estadoSemanal;
  const dia = serie?.fecha ? dow(deIso(serie.fecha)) : config.dia;
  const hora = serie ? serie.horaInicio || null : config.hora;
  const falta = (dia - dow(deIso(hoy)) + SEMANA) % SEMANA;
  return { fecha: addDays(hoy, falta), hora };
}

// ── Lo que se entrega ────────────────────────────────────────────────────────
// Los entregables abiertos por fecha. Un proyecto sin entregables cuenta sus
// macros: es lo que tiene fecha.
function entregasDe(data, proyecto, { antes, dif, abiertas }) {
  const corridaDe = (clave, fecha) => {
    const x = antes.get(clave);
    return x && fecha && aIso(x.ahora.b) === fecha && x.b !== x.ahora.b ? dif(x.b, x.ahora.b) : 0;
  };
  const macros = lista(data.macros).filter((m) => m.proyectoId === proyecto.id && m.fin);
  const micros = lista(data.micros).filter((m) => m.proyectoId === proyecto.id);
  const macroDe = (e) => macros.find((m) => m.id === (e.macroId ?? micros.find((x) => x.id === e.microId)?.macroId)) ?? null;
  // Lo que viene después de una actividad sin fecha de cierre puede moverse.
  const dependeDe = (macro, fecha) => abiertas.find((a) => a.id !== macro?.id && fecha > (a.fin ?? '') && macro && macro.inicio >= a.inicio)?.nombre ?? null;
  const entregables = lista(proyecto.entregables).filter((e) => !entregableCerrado(e) && e.fecha && !e.porDefinir);
  const filas = entregables.map((e) => {
    const { fase } = cicloDe(e);
    const macro = macroDe(e);
    return {
      id: e.id, nombre: e.nombre, fecha: e.fecha, quienes: responsablesDeEntregable(e), alCliente: e.clase === 'cliente',
      fase: { listo: 'En revisión', revision: 'En revisión', comentarios: 'Con comentarios', visto_bueno: 'Aprobado' }[fase] ?? null,
      corrida: corridaDe(e.microId ? claveActividadCronograma('micro', e.microId) : claveActividadCronograma('macro', e.macroId), e.fecha),
      dependeDe: dependeDe(macro, e.fecha),
    };
  });
  const cierres = filas.length ? [] : macros.filter((m) => m.estado !== 'hecha' && !m.horaInicio && !abiertas.some((a) => a.id === m.id)).map((m) => ({
    id: m.id, nombre: m.nombre, fecha: m.fin, quienes: responsablesDeActividad(m), alCliente: false, fase: null,
    corrida: corridaDe(claveActividadCronograma('macro', m.id), m.fin), dependeDe: dependeDe(m, m.fin),
  }));
  return [...filas, ...cierres]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
}

// ── Lo que pasó ──────────────────────────────────────────────────────────────
// Lo que no ocurrió en su día: entregas y actividades con la fecha vencida. Lo
// que ya está en revisión se dice con su fase, no como atrasado.
function pendientesDe(entregas, actividades, hoy) {
  const entregasPasadas = entregas.filter((e) => e.fecha < hoy);
  return [
    ...entregasPasadas.map((e) => ({ que: 'vencida', id: e.id, nombre: e.nombre, fecha: e.fecha, fase: e.fase, quienes: e.quienes })),
    ...actividades.filter((a) => a.fecha < hoy).map((a) => ({ que: 'vencida', id: a.id, nombre: a.nombre, fecha: a.fecha, fase: null, quienes: a.quienes })),
  ];
}

// Lo que se acordó en la reunión anterior: sus decisiones y lo que alguien quedó
// en hacer. Lo que ya es una actividad del plan se cuenta ahí.
const suyasDe = (sesion, proyectoId) => lista(sesion?.notas).filter((n) => n.proyectoId === proyectoId);
const encargosDe = (nota) => compromisosDeEntrada(nota).filter((c) => !c.arrastrado)
  .map((c) => ({ que: 'encargo', texto: c.titulo, quienes: c.responsableIds, fecha: c.fecha, hecho: c.completada }));
const sinRepetir = (acuerdos) => acuerdos.filter((a, i) => !a.texto || acuerdos.findIndex((b) => (b.texto ?? b.nombre) === a.texto) === i);
const acuerdosDe = (sesion, proyectoId) => sinRepetir(suyasDe(sesion, proyectoId).flatMap((n) => [
  ...decisionesDeNota(n).map((texto) => ({ que: 'decision', texto })),
  ...encargosDe(n),
  ...lista(n.plan).filter((c) => c.que === 'pendiente' && c.nombre && !c.id).map((c) => ({ que: 'encargo', texto: c.nombre, quienes: [], fecha: c.a ?? null, hecho: n.seguimientoEstado === 'resuelto' })),
]));

// ── Los acuerdos ─────────────────────────────────────────────────────────────
// Lo anotado en la reunión de hoy: lo decidido, los encargos y lo que cambió en
// el plan. De una nota que no dice nada de eso queda su texto.
function anotadoHoy(sesion, proyectoId) {
  return suyasDe(sesion, proyectoId).flatMap((n) => {
    const delPlan = lista(n.plan).filter((c) => c.que !== 'nombrada' && c.que !== 'decision' && !c.arrastre);
    const dichos = [...decisionesDeNota(n).map((texto) => ({ que: 'decision', texto })), ...delPlan, ...encargosDe(n)];
    return dichos.length ? sinRepetir(dichos) : [{ que: 'nota', texto: textoPlano(n.texto, { unaLinea: true }) }];
  });
}

// ── Lo que hay que conversar ─────────────────────────────────────────────────
// Los temas anotados y lo que sigue sin resolverse. Lo atrasado no va aquí: ya
// se ve en la fecha de su entrega.
function porConversar(data, proyecto, { temas, abiertas, esperas, cambios, respuestas, fecha }) {
  const puntos = temas.map((t) => ({ id: t.id, que: 'tema', texto: t.texto, entradaId: t.entradaId, linea: t.linea }));
  for (const a of abiertas) puntos.push({ id: `abierta:${a.id}`, que: 'abierta', texto: a.nombre, detalle: textoEspera(a.espera), fecha: a.fin ?? null });
  for (const e of esperas) {
    if (e.hasta && e.hasta > fecha) continue;
    puntos.push({ id: e.id, que: 'espera', texto: e.que ?? e.destraba, detalle: e.de ? `Lo envía ${e.de}` : null, fecha: e.hasta, tarde: e.vencida });
  }
  // De cada actividad vale lo último que se dijo; `cambios` va por fecha.
  const enPie = new Map();
  for (const c of cambios) {
    const clave = `${c.kind}:${c.id}`;
    if (c.que === 'sin_riesgo') for (const que of ['riesgo', 'quizas']) enPie.delete(`${que}:${clave}`);
    else if (['riesgo', 'quizas'].includes(c.que)) enPie.set(`${c.que}:${clave}`, c);
  }
  const terminada = (c) => lista(data[c.kind === 'macro' ? 'macros' : 'micros']).some((x) => x.id === c.id && x.estado === 'hecha');
  for (const c of enPie.values()) {
    if (terminada(c)) continue;
    puntos.push({ id: `${c.que}:${c.kind}:${c.id}`, que: c.que, texto: c.nombre, detalle: c.frase ?? null, fecha: c.que === 'quizas' ? c.a ?? null : null });
  }
  for (const r of respuestas) if (r.nota && r.estado !== 'bien') puntos.push({ id: `respuesta:${r.id}`, que: 'respuesta', texto: r.nota, quien: r.personaId });
  return puntos;
}

// Lo que pasó en el plan sin que lo dijera una nota: entregas cerradas e insumos
// recibidos.
function sinNota(proyecto, desde, cambios) {
  const dichos = new Set(cambios.map((c) => c.nombre));
  const salida = [];
  for (const e of lista(proyecto.entregables)) {
    const cuando = lista(e.transiciones).filter((t) => t.a === 'entregado').at(-1)?.fecha;
    if (e.estado === 'entregado' && cuando && cuando.slice(0, 10) >= desde && !dichos.has(e.nombre)) salida.push({ que: 'entregado', nombre: e.nombre });
  }
  for (const i of lista(proyecto.insumos)) if (i.estado === 'recibido' && i.llegoEn >= desde && !dichos.has(i.nombre)) salida.push({ que: 'llego', nombre: i.nombre });
  return salida;
}

// ── Lo que le toca a cada persona ────────────────────────────────────────────
// Lo abierto del plan que cae hasta la siguiente reunión, o que ya venció: las
// micros y las macros sin micros. `delEntregable`: es el día de una entrega, que
// ya se cuenta con su nombre.
function actividadesAbiertas(data, { proyectos, hoy, fecha, hasta }) {
  const enJuego = new Map(proyectos.map((p) => [p.id, p]));
  const conMicros = new Set(lista(data.micros).map((m) => m.macroId));
  return [
    ...lista(data.micros).map((m) => ({ kind: 'micro', x: m, macroId: m.macroId, fin: rangoMicro(m).fin })),
    ...lista(data.macros).filter((m) => !conMicros.has(m.id)).map((m) => ({ kind: 'macro', x: m, macroId: m.id, fin: m.fin })),
  ].filter(({ x, fin }) => enJuego.has(x.proyectoId) && x.estado !== 'hecha' && fin && (fin < hoy || fin >= fecha) && fin <= hasta && !(x.espera && !x.espera.llegoEn))
    .map((f) => {
      const proyecto = enJuego.get(f.x.proyectoId);
      const suyas = lista(proyecto.entregables).filter((e) => !entregableCerrado(e) && e.fecha);
      const delEntregable = suyas.some((e) => (f.kind === 'micro' ? e.microId === f.x.id : e.macroId === f.x.id && e.fecha === f.fin));
      return { ...f, proyecto, suyas, delEntregable, id: claveActividadCronograma(f.kind, f.x.id), nombre: f.x.nombre, fecha: f.fin, quienes: responsablesDeActividad(f.x) };
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// Lo de cada quien y la entrega para la que sirve: "Borrador, lun 4 ene, para la
// entrega del vie 8 ene".
function tareasDelEquipo(data, { actividades, integrantes, hoy }) {
  const entregaDe = ({ macroId, fin, suyas, delEntregable }) => {
    if (delEntregable) return null;
    const micros = new Set(lista(data.micros).filter((m) => m.macroId === macroId).map((m) => m.id));
    return suyas.filter((e) => (e.macroId === macroId || micros.has(e.microId)) && e.fecha >= fin).sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;
  };
  // Uno mismo va al final: en la reunión se coordina lo de los demás.
  const yo = data.ajustes?.miResponsableId;
  const personas = [...(integrantes ?? lista(data.responsables).filter((r) => r.estado !== 'retirado'))].sort((a, b) => (a.id === yo) - (b.id === yo));
  return personas.map((persona) => ({
    persona,
    tareas: actividades.filter((a) => a.quienes.includes(persona.id)).map((a) => {
      const entrega = entregaDe(a);
      return { id: a.id, nombre: a.nombre, fecha: a.fecha, tarde: a.fecha < hoy, proyecto: a.proyecto, para: entrega ? { nombre: entrega.nombre, fecha: entrega.fecha } : null };
    }),
  })).filter((p) => p.tareas.length);
}

// `fecha`: la de la reunión si ya se está llevando, aunque no sea su día.
export function insumoDeReunion(data, { hoy, fecha: suya = null }) {
  const toca = reunionQueToca(data, hoy);
  const fecha = suya ?? toca.fecha;
  const { hora } = toca;
  const sesiones = sesionesDeEstatus(data);
  const deHoy = sesiones.find((s) => s.fecha === hoy) ?? null;
  const ultima = sesiones.find((s) => s !== deHoy && s.fecha < fecha) ?? null;
  // Sin reunión anterior se cuenta la última semana.
  const base = ultima ?? { id: null, fecha: addDays(fecha, -SEMANA) < hoy ? addDays(fecha, -SEMANA) : addDays(hoy, -SEMANA), notas: [] };
  const hasta = addDays(fecha, SEMANA);
  const { dif } = crearCalendario(calendarioDe(data));
  const { enMarcha } = reunionEnCurso(data, { hoy });
  const temas = temasDeNotas(data, fecha);
  const esperas = loQueEsperoDeOtros(data, hoy);
  const pregunta = respuestasParaReunion(data, { fecha, hora: hora ?? '23:59' });
  const equipo = equipoDeLaReunion(data);
  const proyectos = enMarcha.map((id) => data.proyectos.find((p) => p.id === id));
  const actividades = actividadesAbiertas(data, { proyectos, hoy, fecha, hasta });
  const filas = proyectos.map((proyecto) => {
    const { id } = proyecto;
    const antes = planEntonces(data, id, base);
    const plan = cambiosDesdeReunion(data, id, base, { aIso, dif });
    const abiertas = [
      ...lista(data.macros),
      ...lista(data.micros).map((m) => ({ ...m, ...rangoMicro(m) })),
    ].filter((x) => x.proyectoId === id && actividadAbierta(x));
    const previo = deHoy ? cambiosDesdeReunion(data, id, base, { aIso, dif, sin: deHoy }) : plan;
    const cambios = [...previo.cambios, ...sinNota(proyecto, base.fecha, previo.cambios)];
    const entregas = entregasDe(data, proyecto, { antes, dif, abiertas });
    const enEntregas = new Set(entregas.map((e) => e.id));
    const suyas = actividades.filter((a) => a.x.proyectoId === id && !a.delEntregable && !enEntregas.has(a.x.id));
    const vencidas = pendientesDe(entregas, suyas, hoy);
    const final = proyecto.deadline ? deIso(proyecto.deadline) : null;
    return {
      id, proyecto,
      conNota: Boolean(deHoy?.proyectoIds.includes(id)),
      termina: plan.fin, corrida: plan.corrida, final,
      sePasa: plan.fin != null && final != null && plan.fin > final ? dif(final, plan.fin) : 0,
      paso: sinMotivoRepetido([
        ...cambios.filter((c) => ['hecha', 'entregado', 'llego'].includes(c.que)),
        ...vencidas,
        ...cambios.filter((c) => ['fecha', 'inicio'].includes(c.que)),
        ...acuerdosDe(ultima, id),
        ...cambios.filter((c) => c.que === 'decision'),
      ]),
      viene: entregas.filter((e) => e.fecha >= hoy),
      actividades: suyas.filter((a) => a.fecha >= hoy).map(({ id: clave, nombre, fecha: dia, quienes }) => ({ id: clave, nombre, fecha: dia, quienes })),
      acuerdos: anotadoHoy(deHoy, id),
      puntos: porConversar(data, proyecto, {
        temas: temas.get(id) ?? [], abiertas, esperas: esperas.filter((e) => e.proyectoId === id), cambios: plan.cambios, fecha,
        respuestas: pregunta?.salio ? pregunta.porProyecto.get(id)?.respuestas ?? [] : [],
      }),
    };
  });
  return {
    fecha, hora, deHoy, ultima, desde: base.fecha, hasta,
    preside: equipo?.preside ?? null,
    proyectos: filas,
    equipo: tareasDelEquipo(data, { actividades, integrantes: equipo?.integrantes ?? null, hoy }),
  };
}

// Cómo se llama lo que pasó: la reunión es cada semana; si la última fue hace
// más, o hace muy poco, se dice desde cuándo.
export function tituloDePaso({ fecha, desde }) {
  const dias = deIso(fecha) - deIso(desde);
  return dias >= 5 && dias <= 10 ? 'Semana pasada' : `Desde el ${conDia(deIso(desde))}`;
}

// Lo que viene de un proyecto hasta la siguiente reunión: entregas y
// actividades juntas, por fecha. Si no se entrega nada en esos días, se agrega
// la próxima entrega.
export function vieneHasta(fila, hasta) {
  const entregas = fila.viene.filter((e) => e.fecha <= hasta);
  const proxima = entregas.length ? [] : fila.viene.slice(0, 1);
  return [...entregas, ...fila.actividades, ...proxima].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// ── Para llevarlo fuera de la app ────────────────────────────────────────────
const dia = (iso) => conDia(deIso(iso));
const conCorrida = (k) => (k ? ` (${enDias(k)} ${k > 0 ? 'después' : 'antes'})` : '');

// Cómo se dice cada cambio en una línea.
export function cambioEnTexto(c) {
  switch (c.que) {
    case 'fecha': return `${c.nombre}: del ${dia(c.de)} al ${dia(c.a)}${c.motivo ? `. ${c.motivo}` : ''}`;
    case 'inicio': return `${c.nombre}: empieza el ${dia(c.a)}`;
    case 'hecha': return `${c.nombre}: terminado`;
    case 'entregado': return `${c.nombre}: entregado`;
    case 'llego': return `${c.nombre}: recibido`;
    case 'vencida': return `${c.nombre}: ${c.fase ? c.fase.toLocaleLowerCase('es') : 'pendiente'}, era para el ${dia(c.fecha)}`;
    case 'decision': return `Acuerdo: ${c.texto}`;
    case 'encargo': return `${c.texto}${c.hecho ? ': terminado' : c.fecha ? `, para el ${dia(c.fecha)}` : ''}`;
    default: return c.nombre ?? c.texto ?? '';
  }
}

export function puntoEnTexto(p, { persona = () => null } = {}) {
  const quien = p.quien ? persona(p.quien)?.nombre : null;
  const cuando = p.fecha ? `${{ abierta: 'previsto para el', espera: p.tarde ? 'debía llegar el' : 'llega el', quizas: 'puede pasar al' }[p.que] ?? 'para el'} ${dia(p.fecha)}` : '';
  const dicho = [p.detalle, cuando].filter(Boolean).join(', ');
  return `${quien ? `${quien}: ` : ''}${p.texto}${dicho ? ` (${dicho})` : ''}`;
}

export function insumoEnTexto(insumo, { persona } = {}) {
  const lineas = [`Reunión del ${dia(insumo.fecha)}`];
  const grupo = (titulo, items) => { if (items.length) lineas.push(titulo, ...items.map((t) => `• ${t}`)); };
  for (const p of insumo.proyectos) {
    lineas.push('', p.proyecto.nombre.toLocaleUpperCase('es'));
    if (p.termina != null) lineas.push(`Termina el ${conDia(p.termina)}${conCorrida(p.corrida)}${p.sePasa ? `, ${enDias(p.sePasa)} después de la fecha final` : ''}`);
    grupo(tituloDePaso(insumo), p.paso.map(cambioEnTexto));
    grupo('Lo que viene', p.viene.map((e) => `${dia(e.fecha)}: ${e.nombre}${conCorrida(e.corrida)}${e.fase ? `, ${e.fase.toLocaleLowerCase('es')}` : ''}${e.dependeDe ? `, depende de ${e.dependeDe}` : ''}`));
    grupo('Por conversar', p.puntos.map((x) => puntoEnTexto(x, { persona })));
    grupo('Acuerdos', p.acuerdos.map(cambioEnTexto));
  }
  if (insumo.equipo.length) {
    lineas.push('', `EQUIPO, HASTA EL ${dia(insumo.hasta).toLocaleUpperCase('es')}`);
    for (const { persona: quien, tareas } of insumo.equipo) {
      grupo(quien.nombre, tareas.map((t) => `${dia(t.fecha)}: ${t.nombre}, ${t.proyecto.nombre}${t.para ? ` (se entrega el ${dia(t.para.fecha)})` : ''}`));
    }
  }
  return `${lineas.join('\n').trim()}\n`;
}
