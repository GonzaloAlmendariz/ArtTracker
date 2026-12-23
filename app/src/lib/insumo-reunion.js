// El insumo de la reunión semanal: lo que hay que contar de cada proyecto (qué
// se entrega y para cuándo, qué pasó desde la reunión anterior y qué falta
// conversar) y qué le toca a cada persona del equipo hasta la siguiente. Se arma
// con lo que ya está en el plan y en las notas; no se guarda nada aparte.
import { addDays, entregableCerrado, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { leerEspacio } from './espacio.js';
import { actividadAbierta, loQueEsperoDeOtros, textoEspera } from './esperas.js';
import { calendarioDe } from './notas-plan/desde-datos.js';
import { aIso, conDia, crearCalendario, deIso, dow, enDias } from './notas-plan/dias.js';
import { cambiosDesdeReunion, planEntonces, reunionEnCurso } from './notas-plan/reunion.js';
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
function entregasDe(data, proyecto, { hoy, antes, dif, abiertas }) {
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
    .map((x) => ({ ...x, tarde: x.fecha < hoy && !['En revisión', 'Aprobado'].includes(x.fase) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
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
// Sus micros (y las macros sin micros) hasta la siguiente reunión, y la entrega
// para la que sirven: "Borrador, lun 4 ene, para la entrega del vie 8 ene".
function tareasDelEquipo(data, { proyectos, integrantes, hoy, fecha, hasta }) {
  const enJuego = new Map(proyectos.map((p) => [p.id, p]));
  const conMicros = new Set(lista(data.micros).map((m) => m.macroId));
  const filas = [
    ...lista(data.micros).map((m) => ({ kind: 'micro', x: m, macroId: m.macroId, inicio: m.fecha, fin: rangoMicro(m).fin })),
    ...lista(data.macros).filter((m) => !conMicros.has(m.id)).map((m) => ({ kind: 'macro', x: m, macroId: m.id, inicio: m.inicio, fin: m.fin })),
  ].filter(({ x, fin }) => enJuego.has(x.proyectoId) && x.estado !== 'hecha' && fin && (fin < hoy || fin >= fecha) && fin <= hasta && !(x.espera && !x.espera.llegoEn));
  const entregaDe = ({ kind, x, macroId, fin }) => {
    const suyas = lista(enJuego.get(x.proyectoId).entregables).filter((e) => !entregableCerrado(e) && e.fecha);
    if (suyas.some((e) => (kind === 'micro' ? e.microId === x.id : e.macroId === x.id && e.fecha === fin))) return null;
    const micros = new Set(lista(data.micros).filter((m) => m.macroId === macroId).map((m) => m.id));
    return suyas.filter((e) => (e.macroId === macroId || micros.has(e.microId)) && e.fecha >= fin).sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;
  };
  // Uno mismo va al final: en la reunión se coordina lo de los demás.
  const yo = data.ajustes?.miResponsableId;
  const personas = [...(integrantes ?? lista(data.responsables).filter((r) => r.estado !== 'retirado'))].sort((a, b) => (a.id === yo) - (b.id === yo));
  return personas.map((persona) => ({
    persona,
    tareas: filas.filter(({ x }) => responsablesDeActividad(x).includes(persona.id))
      .map((f) => {
        const entrega = entregaDe(f);
        return { id: claveActividadCronograma(f.kind, f.x.id), nombre: f.x.nombre, fecha: f.fin, tarde: f.fin < hoy, proyecto: enJuego.get(f.x.proyectoId), para: entrega ? { nombre: entrega.nombre, fecha: entrega.fecha } : null };
      })
      .sort((a, b) => a.fecha.localeCompare(b.fecha)),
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
  const filas = proyectos.map((proyecto) => {
    const { id } = proyecto;
    const antes = planEntonces(data, id, base);
    const plan = cambiosDesdeReunion(data, id, base, { aIso, dif });
    const abiertas = [
      ...lista(data.macros),
      ...lista(data.micros).map((m) => ({ ...m, ...rangoMicro(m) })),
    ].filter((x) => x.proyectoId === id && actividadAbierta(x));
    const cambios = [...plan.cambios, ...sinNota(proyecto, base.fecha, plan.cambios)];
    const final = proyecto.deadline ? deIso(proyecto.deadline) : null;
    return {
      id, proyecto,
      conNota: Boolean(deHoy?.proyectoIds.includes(id)),
      termina: plan.fin, corrida: plan.corrida, final,
      sePasa: plan.fin != null && final != null && plan.fin > final ? dif(final, plan.fin) : 0,
      entregas: entregasDe(data, proyecto, { hoy, antes, dif, abiertas }),
      cambios: cambios.filter((c) => !['riesgo', 'quizas', 'espera', 'sin_riesgo', 'pendiente', 'abierta', 'en_espera'].includes(c.que)),
      puntos: porConversar(data, proyecto, {
        temas: temas.get(id) ?? [], abiertas, esperas: esperas.filter((e) => e.proyectoId === id), cambios, fecha,
        respuestas: pregunta?.salio ? pregunta.porProyecto.get(id)?.respuestas ?? [] : [],
      }),
    };
  });
  return {
    fecha, hora, deHoy, ultima, desde: base.fecha, hasta,
    preside: equipo?.preside ?? null,
    proyectos: filas,
    equipo: tareasDelEquipo(data, { proyectos, integrantes: equipo?.integrantes ?? null, hoy, fecha, hasta }),
  };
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
    case 'decision': return `Acuerdo: ${c.texto}`;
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
    grupo('Entregas', p.entregas.map((e) => `${dia(e.fecha)}: ${e.nombre}${conCorrida(e.corrida)}${e.fase ? `, ${e.fase.toLocaleLowerCase('es')}` : e.tarde ? ', atrasado' : ''}${e.dependeDe ? `, depende de ${e.dependeDe}` : ''}`));
    grupo(`Desde el ${dia(insumo.desde)}`, p.cambios.map(cambioEnTexto));
    grupo('Por conversar', p.puntos.map((x) => puntoEnTexto(x, { persona })));
  }
  if (insumo.equipo.length) {
    lineas.push('', `EQUIPO, HASTA EL ${dia(insumo.hasta).toLocaleUpperCase('es')}`);
    for (const { persona: quien, tareas } of insumo.equipo) {
      grupo(quien.nombre, tareas.map((t) => `${dia(t.fecha)}: ${t.nombre}, ${t.proyecto.nombre}${t.para ? ` (se entrega el ${dia(t.para.fecha)})` : ''}`));
    }
  }
  return `${lineas.join('\n').trim()}\n`;
}
