// «Tu espacio», «Trabajo del equipo» y «Qué te toca hoy» (tanda 6 del plan del
// equipo). Lecturas puras sobre los datos que tiene la app: los completos de
// coordinación o la vista del equipo que arma el servidor (vistaEquipo), que
// traen la misma forma. Nada aquí muta datos.
//
// Hacia el equipo, lenguaje llano (docs/producto/equipo-plan-v1.md, tanda 6):
// «producto» y «actividad» en vez de entregable, macro o micro; «atraso» o
// «debía terminar» en vez de «venció»; y el tono de atención es el ámbar, sin
// rojo.
import {
  addDays, asignacionesDe, entregableCerrado, fechaDeEntrega, hoyISO, rangoMicro, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { proyectoEnPausa, proyectoOperativo } from './project-lifecycle.js';
import { cicloDe, diaEnFrase, lecturaPlazo } from './revision.js';
import { diaDelRegistro } from './momento-dia.js';
import { actividadEnCurso } from './en-curso.js';
import { esperaActiva } from './esperas.js';
import { fechaQueVence, pedidoALaVista } from './pedidos-de-plazo.js';
import { pasosDelProducto, pasosEnviados } from './pasos-del-producto.js';
import { progresoPasos } from './pasos.js';
import { cambioVigente, quienEspera } from './cadena-del-equipo.js';

// Sin atraso posible: espera a alguien o sigue abierta hasta que se cumpla
// algo («hasta completar las cuotas»). En la vista del equipo llega la marca
// `esperando` (operaciones/consultas.js).
const enPausaDePlazo = (a) => esperaActiva(a) || Boolean(a?.espera?.esperando && !a.espera.llegoEn && a.estado !== 'hecha');
const sigueAbierta = (a) => enPausaDePlazo(a) && a.espera.abierta === true;
const esperaAOtro = (a) => enPausaDePlazo(a) && !sigueAbierta(a);
const textoAbierta = (a) => (a.espera.que ? `Hasta ${a.espera.que}` : 'En curso');
const textoDeEspera = (a, hoy) => (a.espera.desde ? `Desde ${diaEnFrase(a.espera.desde, hoy)}` : 'En espera');

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const rutaProducto = (proyectoId, entregableId) =>
  `/proyectos/${encodeURIComponent(proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(entregableId)}`;
export const rutaActividad = (proyectoId, kind, id) =>
  `/proyectos/${encodeURIComponent(proyectoId)}/plan-trabajo?actividad=${encodeURIComponent(`${kind}:${id}`)}`;
// La ficha de una persona, en Equipo › Personas.
export const rutaPersona = (id) => `/equipo/integrantes?persona=${encodeURIComponent(id)}`;

const contarDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
const unir = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Proyectos en marcha: ni cerrados ni en pausa.
export const proyectosEnMarcha = (data) => lista(data?.proyectos).filter((p) => proyectoOperativo(p) && !proyectoEnPausa(p));

const actividadesDe = (data) => [
  ...lista(data?.macros).map((a) => ({ kind: 'macro', a, inicio: a.inicio, fin: a.fin })),
  ...lista(data?.micros).map((a) => {
    const r = rangoMicro(a);
    return { kind: 'micro', a, inicio: r.inicio, fin: r.fin };
  }),
];

// ¿El producto es de la persona? Lo es si la nombra o si nombra a la persona
// la actividad de la que sale.
export function productoEsDe(data, entregable, personaId) {
  if (!personaId) return false;
  if (responsablesDeEntregable(entregable).includes(personaId)) return true;
  const actividad = entregable.microId
    ? lista(data?.micros).find((m) => m.id === entregable.microId)
    : entregable.macroId ? lista(data?.macros).find((m) => m.id === entregable.macroId) : null;
  return Boolean(actividad && responsablesDeActividad(actividad).includes(personaId));
}

// En qué va un producto, dicho al equipo en pocas palabras, con su tono.
export function estadoLlano(entregable, hoy) {
  if (entregableCerrado(entregable)) return { texto: 'Listo', tono: 'hecho', atraso: false };
  const ciclo = cicloDe(entregable);
  const plazo = lecturaPlazo(entregable, hoy);
  const atraso = plazo.vencido;
  // Los estados avanzan con lo que pasa (dueño, 23 dic): en espera de
  // comentarios, comentada, subsanada y versión final aprobada.
  if (ciclo.fase === 'listo') return { texto: `${ciclo.ronda > 1 ? 'Subsanada, en' : 'En'} espera de comentarios`, tono: 'revision', atraso: false };
  if (ciclo.fase === 'revision') return { texto: 'En revisión', tono: 'revision', atraso: false };
  if (ciclo.fase === 'visto_bueno') return { texto: 'Versión final aprobada', tono: 'hecho', atraso: false };
  if (ciclo.fase === 'comentarios') {
    if (atraso) return { texto: `Corrección con ${contarDias(-plazo.dias)} de atraso`, tono: 'por-vencer', atraso: true };
    return { texto: ciclo.plazo ? `Comentada, corregir para ${diaEnFrase(ciclo.plazo, hoy)}` : 'Comentada', tono: 'espera', atraso: false };
  }
  if (atraso) return { texto: `${contarDias(-plazo.dias)} de atraso`, tono: 'por-vencer', atraso: true };
  const fecha = fechaDeEntrega(entregable);
  if (!fecha) return { texto: 'Fecha por definir', tono: 'pendiente', atraso: false };
  if (fecha === hoy) return { texto: 'Para hoy', tono: 'por-vencer', atraso: false };
  return { texto: `Para ${diaEnFrase(fecha, hoy)}`, tono: entregable.estado === 'en_curso' ? 'curso' : 'pendiente', atraso: false };
}

// El aviso del plazo para quien entrega: el último día, la víspera o lo
// vencido. null si no hay que entregar nada o el plazo aún está lejos.
// { dias, texto, corto, correccion }
export function avisoDeEntrega(entregable, hoy) {
  if (!entregable || entregableCerrado(entregable)) return null;
  const fase = cicloDe(entregable).fase;
  if (fase !== 'elaboracion' && fase !== 'comentarios') return null;
  const { dias, plazo } = lecturaPlazo(entregable, hoy);
  if (dias == null || dias > 1) return null;
  const correccion = plazo?.tipo === 'correccion';
  const que = correccion ? 'entregar la corrección' : 'entregarlo';
  if (dias === 0) return { dias, correccion, texto: `Hoy es el último día para ${que}.`, corto: 'Hoy es el último día' };
  if (dias === 1) return { dias, correccion, texto: `Mañana es el último día para ${que}.`, corto: 'Mañana es el último día' };
  return { dias, correccion, texto: `El plazo para ${que} venció ${diaEnFrase(plazo.fecha, hoy)}.`, corto: 'Plazo vencido' };
}

// ── La tarea y el producto que se entrega con ella ───────────────────────────
// Qué actividades se cierran al enviar un producto (borrador, subsanación) y
// cuáles son el producto mismo (la entrega final que lo lleva). Sirve para
// entregar desde la tarea que toca y para no listar dos veces lo mismo.
//   entrega: clave de actividad → { proyectoId, entregable }
//   mismas:  claves de actividades que ya representa su producto
export function enlacesConProductos(data, personaId, proyectos = proyectosEnMarcha(data)) {
  const entrega = new Map();
  const mismas = new Set();
  for (const p of proyectos) {
    for (const e of lista(p.entregables)) {
      if (entregableCerrado(e) || !productoEsDe(data, e, personaId)) continue;
      if (e.microId) mismas.add(`micro:${e.microId}`);
      else if (e.macroId) mismas.add(`macro:${e.macroId}`);
      const { fase } = cicloDe(e);
      if (fase !== 'elaboracion' && fase !== 'comentarios') continue;
      for (const mi of pasosEnviados(pasosDelProducto(data, p.id, e), e)) {
        entrega.set(`micro:${mi.id}`, { proyectoId: p.id, entregable: e });
      }
    }
  }
  return { entrega, mismas };
}

// ¿Una macro cuyo trabajo abierto ya es solo de otras personas (la revisión o
// el envío al cliente)? A esta persona no le queda nada que hacer en ella.
function macroYaEnOtrasManos(data, macro, personaId) {
  const abiertas = lista(data?.micros).filter((mi) => mi.macroId === macro.id && mi.estado !== 'hecha' && !mi.noAplica);
  return abiertas.length > 0 && !abiertas.some((mi) => responsablesDeActividad(mi).includes(personaId));
}

// Quien la hizo avisó que la terminó: ya no está en sus manos. La cierra
// coordinación (dueño, 23 dic: «yo soy quien cierra las macros y las micros»).
export const actividadAvisada = (actividad) => Boolean(actividad?.avisoListo?.por) && actividad.estado !== 'hecha';

// Lo que alguien del equipo puede hacer con una actividad suya: entregar su
// producto, avisar que la terminó o nada más verla (con el motivo). null si no
// existe o no es suya.
export function tareaDelEquipo(data, personaId, clave, hoy = hoyISO()) {
  const [kind, id] = String(clave ?? '').split(/:(.*)/s);
  const actividad = kind === 'macro' || kind === 'micro' ? lista(data?.[`${kind}s`]).find((a) => a.id === id) : null;
  if (!actividad || !personaId || !responsablesDeActividad(actividad).includes(personaId)) return null;
  const proyecto = lista(data?.proyectos).find((p) => p.id === actividad.proyectoId) ?? null;
  if (!proyecto) return null;
  const { inicio, fin } = kind === 'micro' ? rangoMicro(actividad) : actividad;
  const macro = kind === 'micro' ? lista(data?.macros).find((m) => m.id === actividad.macroId) ?? null : null;
  const pedido = pedidoALaVista(data, personaId, kind, id, hoy);
  // «Todavía falta» de coordinación, mientras siga sin cerrarse.
  const devuelta = actividad.estado === 'hecha' ? null : actividad.devuelta ?? null;
  const base = { kind, id, actividad, proyecto, macro, inicio, fin, pedido, devuelta, puedePedirPlazo: false, hecha: actividad.estado === 'hecha', producto: null, avisada: actividadAvisada(actividad), puedeAvisar: false, puedeRetirar: false, puedeEmpezar: false, motivo: null };
  base.puedePedirPlazo = !base.hecha && !base.avisada && !esperaAOtro(actividad) && !sigueAbierta(actividad)
    && ISO.test(fin ?? '') && pedido?.estado !== 'pendiente';
  base.puedeEmpezar = !base.hecha && !base.avisada && !enPausaDePlazo(actividad) && actividad.estado !== 'en_curso' && !actividad.enEllo && (kind === 'micro' || !lista(data?.micros).some((mi) => mi.macroId === id && !mi.noAplica));
  const { entrega } = enlacesConProductos(data, personaId, [proyecto]);
  const suyo = entrega.get(clave)?.entregable ?? null;
  if (base.hecha) return base;
  if (base.avisada) return { ...base, puedeRetirar: actividad.avisoListo.por === personaId };
  if (suyo) return { ...base, producto: suyo };
  if (esperaAOtro(actividad)) return { ...base, motivo: actividad.espera.de ? `Depende de ${actividad.espera.de}` : 'Depende de otra persona' };
  // Lo que lleva un producto se cierra al entregarlo o al darle visto bueno.
  const conProducto = kind === 'micro'
    ? lista(proyecto.entregables).find((e) => e.microId === id && !entregableCerrado(e))
    : lista(proyecto.entregables).find((e) => !entregableCerrado(e) && (e.macroId === id || lista(data?.micros).some((mi) => mi.id === e.microId && mi.macroId === id)));
  if (conProducto) {
    // Si lo entrega la misma persona, se hace desde aquí; si no, se dice quién.
    const { fase } = cicloDe(conProducto);
    const nombre = `"${conProducto.nombre}"`;
    if (fase === 'listo' || fase === 'revision') return { ...base, motivo: `Se cierra cuando termine la revisión de ${nombre}` };
    if (fase === 'visto_bueno') return { ...base, motivo: `Se cierra al enviar ${nombre} al cliente` };
    const paraCuando = conProducto.fecha ? `, para ${diaEnFrase(conProducto.fecha, hoy)}` : '';
    if (productoEsDe(data, conProducto, personaId)) return { ...base, producto: conProducto, motivo: `Se cierra al entregar ${nombre}${paraCuando}` };
    const quienes = responsablesDeEntregable(conProducto).map((r) => nombreDe(data, r)).filter(Boolean);
    return { ...base, motivo: quienes.length ? `Se cierra cuando ${unir(quienes)} ${quienes.length === 1 ? 'entregue' : 'entreguen'} ${nombre}${paraCuando}` : `Se cierra al entregar ${nombre}${paraCuando}` };
  }
  if (kind === 'macro' && lista(data?.micros).some((mi) => mi.macroId === id && mi.estado !== 'hecha' && !mi.noAplica)) {
    return { ...base, motivo: 'Se cierra cuando terminen sus actividades' };
  }
  return { ...base, puedeAvisar: true };
}

// En qué va una tarea, con las palabras de la lista de Mi día.
export function estadoDeTarea({ actividad, inicio, fin, hecha }, hoy) {
  if (hecha) return { texto: 'terminada', tono: 'hecho' };
  if (actividadAvisada(actividad)) return { texto: 'en revisión', tono: 'revision' };
  if (sigueAbierta(actividad)) return { texto: textoAbierta(actividad), tono: 'curso' };
  if (esperaAOtro(actividad)) return { texto: actividad.espera.desde ? `en espera desde ${diaEnFrase(actividad.espera.desde, hoy)}` : 'en espera', tono: 'espera' };
  if (!ISO.test(fin ?? '')) return { texto: 'sin fecha', tono: 'pendiente' };
  if (fin < hoy) return { texto: `debía terminar ${diaEnFrase(fin, hoy)}`, tono: 'por-vencer' };
  if (actividadEnCurso(actividad, hoy, { inicio: inicio ?? fin, fin })) return { texto: fin === hoy ? 'termina hoy' : `hasta ${diaEnFrase(fin, hoy)}`, tono: 'curso' };
  return { texto: `empieza ${diaEnFrase(inicio ?? fin, hoy)}`, tono: 'pendiente' };
}

// Observaciones abiertas de la última devolución (las que hay que atender).
function observacionesAbiertas(entregable) {
  const devuelta = [...lista(entregable?.rondas)].reverse().find((r) => r.resultado === 'comentarios');
  if (!devuelta) return 0;
  const marcadas = lista(devuelta.observaciones);
  if (marcadas.length) return marcadas.filter((o) => o.estado !== 'resuelta').length;
  return String(devuelta.comentarios ?? '').split('\n').filter((l) => l.trim()).length;
}

const diaDe = (instante) => diaDelRegistro(instante) || null;

const nombreDe = (data, id) => lista(data?.responsables).find((r) => r.id === id)?.nombre?.split(' ')[0] ?? null;

// ── Qué te toca hoy ──────────────────────────────────────────────────────────
// Tres grupos en frases cortas, pensados para leerse en el celular entre
// reuniones: lo que espera tu revisión, lo que pasó su fecha y lo que cambió
// desde ayer. `coordinacion`: quien revisa lo que el equipo envía.
export const GRUPOS_QUE_TE_TOCA = Object.freeze([
  { id: 'revision', titulo: 'Espera tu revisión' },
  { id: 'atraso', titulo: 'Pasó su fecha' },
  { id: 'cambios', titulo: 'Cambió desde ayer' },
]);

export function queTeToca(data, { personaId = null, hoy, coordinacion = false } = {}) {
  const grupos = { revision: [], atraso: [], cambios: [] };
  const ayer = addDays(hoy, -1);
  const proyectos = proyectosEnMarcha(data);

  for (const p of proyectos) {
    for (const e of lista(p.entregables)) {
      const mio = productoEsDe(data, e, personaId);
      const ciclo = cicloDe(e);
      const base = { proyectoId: p.id, ruta: rutaProducto(p.id, e.id) };
      if (!entregableCerrado(e)) {
        if (coordinacion && (ciclo.fase === 'listo' || ciclo.fase === 'revision')) {
          const envio = lista(e.rondas).at(-1);
          const quien = nombreDe(data, envio?.enviadoPor);
          const cuando = diaDe(envio?.enviadoEn);
          grupos.revision.push({
            ...base, clave: `revision:${e.id}`, orden: envio?.enviadoEn ?? '',
            texto: `"${e.nombre}"${ciclo.ronda > 1 ? `, versión ${ciclo.ronda}` : ''}`,
            detalle: [quien && `de ${quien}`, cuando && `enviado ${diaEnFrase(cuando, hoy)}`].filter(Boolean).join(', '),
          });
        } else if (mio && ciclo.fase === 'comentarios') {
          const n = observacionesAbiertas(e);
          grupos.revision.push({
            ...base, clave: `revision:${e.id}`, orden: ciclo.plazo ?? '9999',
            texto: `"${e.nombre}" volvió con ${n ? contar(n, 'observación', 'observaciones') : 'comentarios'}`,
            detalle: ciclo.plazo ? `corregir para ${diaEnFrase(ciclo.plazo, hoy)}` : 'sin plazo de corrección',
          });
        }
        if (mio) {
          const plazo = lecturaPlazo(e, hoy);
          // Para el equipo, lo que ya envió no es atraso suyo mientras se revisa.
          if (plazo.vencido && (coordinacion || estadoLlano(e, hoy).atraso)) {
            grupos.atraso.push({
              ...base, clave: `atraso:${e.id}`, orden: plazo.plazo?.fecha ?? '',
              texto: `"${e.nombre}"`, detalle: plazo.plazo?.tipo === 'correccion' ? `corrección con ${contarDias(-plazo.dias)} de atraso` : `${contarDias(-plazo.dias)} de atraso`,
            });
          }
        }
      }
      // Lo que cambió desde ayer: envíos, devoluciones, vistos buenos y
      // entregas. Coordinación ve todo; cada persona, lo suyo.
      if (!coordinacion && !mio) continue;
      for (const r of lista(e.rondas)) {
        const enviado = diaDe(r.enviadoEn);
        if (enviado && enviado >= ayer) {
          const quien = r.enviadoPor && r.enviadoPor === personaId ? 'Enviaste' : `${nombreDe(data, r.enviadoPor) ?? 'Se'} envió`;
          grupos.cambios.push({ ...base, clave: `envio:${e.id}:${r.n}`, orden: r.enviadoEn, texto: `${quien} la versión ${r.n} de "${e.nombre}"`, detalle: diaEnFrase(enviado, hoy) });
        }
        const cerrada = diaDe(r.cerradaEn);
        if (cerrada && cerrada >= ayer && r.resultado) {
          grupos.cambios.push({
            ...base, clave: `cierre:${e.id}:${r.n}`, orden: r.cerradaEn,
            texto: r.resultado === 'visto_bueno' ? `"${e.nombre}" recibió el visto bueno` : `"${e.nombre}" volvió con observaciones`,
            detalle: diaEnFrase(cerrada, hoy),
          });
        }
      }
      const entrega = lista(e.transiciones).filter((t) => t.a === 'entregado').at(-1);
      const entregado = diaDe(entrega?.fecha);
      if (entregado && entregado >= ayer && e.estado === 'entregado') {
        grupos.cambios.push({ ...base, clave: `entrega:${e.id}`, orden: entrega.fecha, texto: `"${e.nombre}" se entregó`, detalle: diaEnFrase(entregado, hoy) });
      }
    }
  }

  // Actividades con atraso: abiertas, de la persona y con su fin antes de hoy.
  const enMarcha = new Set(proyectos.map((p) => p.id));
  // La actividad que es el producto mismo ya salió con él, y lo que la persona
  // avisó que terminó ya no está en sus manos.
  const { mismas } = personaId ? enlacesConProductos(data, personaId, proyectos) : { mismas: new Set() };
  for (const { kind, a, fin } of actividadesDe(data)) {
    if (!enMarcha.has(a.proyectoId) || a.estado === 'hecha' || a.noAplica || !ISO.test(fin ?? '') || fin >= hoy) continue;
    if (!personaId || !responsablesDeActividad(a).includes(personaId)) continue;
    if (enPausaDePlazo(a) || actividadAvisada(a) || mismas.has(`${kind}:${a.id}`)) continue; // no es atraso suyo
    grupos.atraso.push({
      clave: `atraso:${kind}:${a.id}`, proyectoId: a.proyectoId, ruta: rutaActividad(a.proyectoId, kind, a.id), orden: fin,
      texto: `"${a.nombre}"`, detalle: `debía terminar ${diaEnFrase(fin, hoy)}`,
    });
  }

  grupos.revision.sort((x, y) => String(x.orden).localeCompare(String(y.orden)));
  grupos.atraso.sort((x, y) => String(x.orden).localeCompare(String(y.orden)));
  grupos.cambios.sort((x, y) => String(y.orden).localeCompare(String(x.orden)));
  const total = grupos.revision.length + grupos.atraso.length + grupos.cambios.length;
  return { grupos, total, frase: fraseDelDia(grupos, coordinacion) };
}

// Una línea que se lee de un vistazo: «2 esperan tu revisión y 1 tiene atraso».
function fraseDelDia(grupos, coordinacion) {
  const partes = [];
  const r = grupos.revision.length;
  if (r) partes.push(coordinacion ? `${r} ${r === 1 ? 'versión espera' : 'versiones esperan'} tu revisión` : `${r} ${r === 1 ? 'producto volvió' : 'productos volvieron'} con observaciones`);
  const a = grupos.atraso.length;
  if (a) partes.push(`${a} ${a === 1 ? 'tiene' : 'tienen'} atraso`);
  if (!partes.length) return grupos.cambios.length ? 'Sin pendientes. Hay cambios desde ayer.' : 'Nada te espera hoy.';
  return `${partes.join(' y ')}.`.replace(/^./, (c) => c.toUpperCase());
}

// ── Tu espacio ───────────────────────────────────────────────────────────────
// Lo que está en tus manos (tus productos abiertos), tu parte del cronograma
// (actividades abiertas que están en curso hoy o empiezan en los próximos
// días) y los proyectos en que participas.
export function espacioDe(data, personaId, hoy, { dias = 14 } = {}) {
  const limite = addDays(hoy, dias);
  const proyectos = proyectosEnMarcha(data);
  const enMarcha = new Set(proyectos.map((p) => p.id));
  const productos = [];
  const { entrega, mismas } = enlacesConProductos(data, personaId, proyectos);
  for (const p of proyectos) {
    for (const e of lista(p.entregables)) {
      if (entregableCerrado(e) || !productoEsDe(data, e, personaId)) continue;
      // Con visto bueno, el envío al cliente es de coordinación (dueño, 21 dic).
      if (cicloDe(e).fase === 'visto_bueno') continue;
      productos.push({ id: e.id, proyectoId: p.id, nombre: e.nombre, fecha: fechaDeEntrega(e), estado: estadoLlano(e, hoy), ruta: rutaProducto(p.id, e.id), entregable: e, pedido: pedidoALaVista(data, personaId, 'entregable', e.id, hoy) });
    }
  }
  // Primero lo atrasado, luego lo que vuelve con observaciones, luego por fecha.
  const peso = (x) => (x.estado.atraso ? 0 : x.estado.tono === 'espera' ? 1 : x.estado.tono === 'revision' ? 3 : 2);
  productos.sort((x, y) => peso(x) - peso(y) || String(x.fecha ?? '9999').localeCompare(String(y.fecha ?? '9999')));

  const macros = new Map(lista(data?.macros).map((m) => [m.id, m]));
  const abiertasSuyas = actividadesDe(data)
    .filter(({ kind, a, inicio, fin }) => enMarcha.has(a.proyectoId) && a.estado !== 'hecha' && !a.noAplica && !actividadAvisada(a)
      && responsablesDeActividad(a).includes(personaId) && ISO.test(fin ?? '')
      // El producto ya está en la lista: su entrega final, o la corrección de
      // lo que volvió con observaciones, sería el mismo trabajo dos veces.
      && !mismas.has(`${kind}:${a.id}`)
      && !(entrega.has(`${kind}:${a.id}`) && cicloDe(entrega.get(`${kind}:${a.id}`).entregable).fase === 'comentarios')
      && !(kind === 'macro' && macroYaEnOtrasManos(data, a, personaId))
      && (a.estado === 'en_curso' || fin < hoy || (inicio ?? fin) <= limite))
    .map(({ kind, a, inicio, fin }) => {
      // L4 (lib/en-curso.js): lo marcado en curso y lo abierto cuyo rango incluye hoy.
      const enCurso = actividadEnCurso(a, hoy, { inicio: inicio ?? fin, fin });
      const espera = esperaAOtro(a);
      const abierta = sigueAbierta(a);
      const atraso = fin < hoy && !espera && !abierta;
      const texto = espera ? textoDeEspera(a, hoy)
        : abierta ? textoAbierta(a)
        : atraso ? `debía terminar ${diaEnFrase(fin, hoy)}`
        : a.enEllo ? `en avance, ${fin === hoy ? 'termina hoy' : `hasta ${diaEnFrase(fin, hoy)}`}`
        : enCurso ? (fin === hoy ? 'termina hoy' : `hasta ${diaEnFrase(fin, hoy)}`)
          : `empieza ${diaEnFrase(inicio ?? fin, hoy)}`;
      return {
        clave: `${kind}:${a.id}`, kind, id: a.id, proyectoId: a.proyectoId, nombre: a.nombre, inicio, fin,
        // De qué es: «Borrador» o «Entrega final» se repiten en cada macro.
        macroId: kind === 'micro' ? a.macroId ?? null : null,
        detalle: kind === 'micro' ? macros.get(a.macroId)?.nombre ?? null : null,
        enCurso: enCurso || abierta, atraso, espera, abierta, texto, ruta: rutaActividad(a.proyectoId, kind, a.id),
        pasos: progresoPasos(a), esperaDe: espera ? a.espera.de ?? null : null, esperaHasta: espera ? a.espera.hasta ?? null : null, desdeEspera: a.espera?.desde ?? null, devuelta: a.devuelta ?? null,
        pedido: pedidoALaVista(data, personaId, kind, a.id, hoy),
        fechaAntes: cambioVigente(a.fechaAntes, fin, hoy) ? a.fechaAntes.de : null, apoyo: a.apoyo ?? null,
        entrega: entrega.get(`${kind}:${a.id}`)?.entregable ?? null,
      };
    })
    .sort((x, y) => Number(x.espera) - Number(y.espera) || Number(y.atraso) - Number(x.atraso) || Number(y.enCurso) - Number(x.enCurso) || String(x.fin).localeCompare(String(y.fin)));
  // Una macro cuyos pasos ya están en la lista repetía el mismo trabajo.
  const conPasos = new Set(abiertasSuyas.map((a) => a.macroId).filter(Boolean));
  const cronograma = abiertasSuyas.filter((a) => a.kind !== 'macro' || !conPasos.has(a.id));

  const participa = proyectos
    .map((p) => {
      const suyas = actividadesDe(data).filter(({ a }) => a.proyectoId === p.id && responsablesDeActividad(a).includes(personaId));
      const suyos = lista(p.entregables).filter((e) => productoEsDe(data, e, personaId));
      if (!suyas.length && !suyos.length) return null;
      return {
        proyecto: p,
        actividades: suyas.length,
        hechas: suyas.filter(({ a }) => a.estado === 'hecha').length,
        productosAbiertos: suyos.filter((e) => !entregableCerrado(e)).length,
      };
    })
    .filter(Boolean);

  return { productos, cronograma, proyectos: participa };
}

// ── Trabajo del equipo ───────────────────────────────────────────────────────
// Los proyectos en marcha y los productos abiertos de todos, para ver en qué
// va cada uno. `personaId` marca lo tuyo; `soloDe` filtra por persona.
export function trabajoDelEquipo(data, hoy, { personaId = null, soloDe = null } = {}) {
  const nombres = new Map(lista(data?.responsables).map((r) => [r.id, r.nombre]));
  return proyectosEnMarcha(data)
    .map((p) => {
      const productos = lista(p.entregables)
        .filter((e) => !entregableCerrado(e))
        .filter((e) => !soloDe || productoEsDe(data, e, soloDe))
        .map((e) => ({
          id: e.id, nombre: e.nombre, fecha: fechaDeEntrega(e),
          personas: responsablesDeEntregable(e).map((id) => nombres.get(id)).filter(Boolean),
          tuyo: productoEsDe(data, e, personaId),
          estado: estadoLlano(e, hoy),
          ruta: rutaProducto(p.id, e.id),
        }))
        .sort((x, y) => String(x.fecha ?? '9999').localeCompare(String(y.fecha ?? '9999')));
      return { proyecto: p, productos, conAtraso: productos.filter((x) => x.estado.atraso).length };
    })
    .filter((g) => !soloDe || g.productos.length > 0)
    .sort((x, y) => String(x.proyecto.nombre).localeCompare(String(y.proyecto.nombre), 'es'));
}

// La persona de «Tu espacio»: la elegida (coordinación mirando el espacio de
// otra persona), la de la sesión o «Mi perfil». Solo personas activas.
// En la vista del equipo (data.vista === 'equipo') nadie mira el espacio de
// otra persona: cuenta solo la sesión (regla del dueño, 15 dic). `demo` lo
// permite en la demo de desarrollo sin sesión.
export function personaDelEspacio(data, { elegida = null, sesion = null, demo = false } = {}) {
  const activas = lista(data?.responsables).filter((r) => r.estado !== 'retirado');
  const existe = (id) => id && activas.some((r) => r.id === id);
  const deEquipo = data?.vista === 'equipo' || data?.ajustes?.publico === 'equipo';
  if (deEquipo && !(demo && !sesion)) return existe(sesion) ? sesion : null;
  if (existe(elegida)) return elegida;
  if (existe(sesion)) return sesion;
  const perfil = data?.ajustes?.miResponsableId;
  return existe(perfil) ? perfil : null;
}

// Quién tiene lo que alguien ya entregó y desde qué día: quien coordina el
// proyecto. A quien se revisa a sí mismo no se le dice su nombre.
function enManosDe(data, proyectoId, personaId, instante) {
  const id = asignacionesDe(data, proyectoId).find((x) => x.responsabilidad === 'coordina' && x.responsableId)?.responsableId ?? null;
  return { desde: diaDe(instante), quien: id && id !== personaId ? nombreDe(data, id) : null };
}

// ── Mi día (vistas por rol, 16 dic, E1) ──────────────────────────────────────
// Una sola lista para la persona del equipo: sus actividades y productos
// abiertos juntos, cada uno una vez, por cuándo le tocan. Lo que cambió vive en
// Novedades; aquí solo lo que hay que hacer.
export const GRUPOS_MI_DIA = Object.freeze([
  { id: 'atrasado', titulo: 'Atrasado' },
  { id: 'hoy', titulo: 'Hoy' },
  { id: 'curso', titulo: 'En curso' },
  { id: 'semana', titulo: 'Próximos días' },
  { id: 'despues', titulo: 'Más adelante' },
  { id: 'espera', titulo: 'En espera' },
]);

// Con nada atrasado, para hoy ni en curso: lo primero que viene, aparte de los
// demás. { item, resto } o null.
export function loSiguiente(grupos) {
  if (grupos.atrasado.length || grupos.hoy.length || grupos.curso.length) return null;
  const de = grupos.semana.length ? 'semana' : 'despues';
  const [item, ...otros] = grupos[de];
  return item ? { item, resto: { ...grupos, [de]: otros } } : null;
}

// «Hoy» es lo que vence o empieza hoy y lo devuelto para corregir; lo que
// sigue en curso y termina después va aparte, para que «para hoy» no mienta.
export function miDia(data, personaId, hoy, { dias = 21 } = {}) {
  const grupos = { atrasado: [], hoy: [], curso: [], semana: [], despues: [], espera: [] };
  if (!personaId) return { grupos, total: 0, avisadas: [] };
  const finSemana = addDays(hoy, 6);
  const espacio = espacioDe(data, personaId, hoy, { dias });
  const grupoDe = (fecha, atraso) => {
    if (atraso) return 'atrasado';
    if (!fecha || fecha <= hoy) return 'hoy';
    return fecha <= finSemana ? 'semana' : 'despues';
  };
  for (const x of espacio.productos) {
    // Lo que espera revisión ya no está en sus manos hasta que vuelva.
    if (x.estado.tono === 'revision') continue;
    const fecha = x.fecha && ISO.test(x.fecha) ? x.fecha : null;
    // Lo que volvió con observaciones se corrige ya, aunque su fecha original
    // quede lejos. Los productos son pocos: todos se ven, aunque su fecha esté
    // lejos (van a «Más adelante»).
    const vuelta = x.estado.tono === 'espera';
    const grupo = vuelta ? 'hoy' : grupoDe(fecha, x.estado.atraso);
    // «Entregar» solo en lo cercano; lo que vence hoy o ya pasó, destacado
    // (dueño, 21 dic: «avisarles que hoy es el último día para entregarlo»).
    const aviso = x.entregable ? avisoDeEntrega(x.entregable, hoy) : null;
    grupos[grupo].push({
      clave: `producto:${x.id}`, tipo: 'producto', nombre: x.nombre, proyectoId: x.proyectoId, ruta: x.ruta,
      orden: fecha ?? hoy, texto: aviso?.dias === 0 ? aviso.corto : x.estado.texto, tono: x.estado.tono,
      entregar: grupo !== 'despues', rutaEntregar: x.ruta, pedido: x.pedido, fechaActual: x.entregable ? fechaQueVence(x.entregable) : x.fecha, urgente: Boolean(aviso && aviso.dias <= 0),
    });
  }
  // Una actividad que se llama igual que un producto del mismo proyecto (la
  // serie de reportes, por ejemplo) es el mismo trabajo: se ve una vez.
  const claveNombre = (x) => `${x.proyectoId}|${String(x.nombre).trim().toLowerCase()}`;
  const porNombre = new Map(Object.values(grupos).flat().map((x) => [claveNombre(x), x]));
  const desdeSuTarea = new Set();
  for (const a of espacio.cronograma) {
    const base = { clave: `actividad:${a.clave}`, tipo: 'actividad', nombre: a.nombre, detalle: a.detalle, proyectoId: a.proyectoId, ruta: a.ruta, texto: a.texto, tarea: a.clave, pasos: a.pasos, devuelta: a.devuelta, pedido: a.pedido, fechaActual: a.fin, fechaAntes: a.fechaAntes, apoyo: a.apoyo };
    // Lo que espera a otra persona no es atraso suyo: va aparte, con la fecha
    // desde la que espera. Lo abierto hasta completar algo sigue en curso.
    if (a.espera) { grupos.espera.push({ ...base, orden: a.desdeEspera ?? '9999', tono: 'espera', entregar: false, esperaDe: a.esperaDe, esperaHasta: a.esperaHasta }); continue; }
    if (a.abierta) { grupos.curso.push({ ...base, orden: '9999', tono: 'curso', entregar: false }); continue; }
    const mismo = porNombre.get(claveNombre(a));
    if (mismo) {
      // La fila que queda conserva los pasos por marcar; lo devuelto abre
      // su producto, donde están las observaciones.
      if (a.pasos?.total > 0 && !mismo.tarea && mismo.tono !== 'espera') Object.assign(mismo, { tarea: a.clave, pasos: a.pasos });
      continue;
    }
    // Lo en curso que termina hoy es de hoy; si termina después, va en
    // «En curso». Lo que empieza, va por su inicio.
    const grupo = a.atraso ? 'atrasado'
      : a.enCurso ? (a.fin <= hoy ? 'hoy' : 'curso')
        : grupoDe(a.inicio ?? a.fin, false);
    const entregar = Boolean(a.entrega) && grupo !== 'despues' && (a.atraso || a.enCurso || grupo === 'semana');
    if (entregar) desdeSuTarea.add(`producto:${a.entrega.id}`);
    grupos[grupo].push({
      ...base,
      orden: a.atraso || a.enCurso ? a.fin : (a.inicio ?? a.fin),
      tono: a.atraso ? 'por-vencer' : a.enCurso ? 'curso' : 'pendiente',
      entregar,
      rutaEntregar: a.entrega ? rutaProducto(a.proyectoId, a.entrega.id) : null,
      urgente: Boolean(a.entrega) && a.fin <= hoy,
    });
  }
  // Si el borrador a la vista ya lleva «Entregar», su producto no repite el botón.
  for (const fila of Object.values(grupos).flat()) if (desdeSuTarea.has(fila.clave)) fila.entregar = false;
  for (const id of Object.keys(grupos)) grupos[id].sort((x, y) => String(x.orden).localeCompare(String(y.orden)));
  // Entre lo de hoy, primero lo que otra persona necesita para empezar (M3). La
  // razón se lee en la primera fila que la tenga; nada cambia de grupo ni de día.
  const espera = new Map(grupos.hoy.map((x) => [x.clave, x.tarea ? quienEspera(data, x.tarea, personaId, hoy) : null]));
  grupos.hoy.sort((x, y) => Number(!espera.get(x.clave)) - Number(!espera.get(y.clave)));
  if (espera.get(grupos.hoy[0]?.clave)) grupos.hoy[0].quienEspera = espera.get(grupos.hoy[0].clave);
  // Lo que se puede hacer desde la fila, solo en lo atrasado y lo de hoy (M15).
  // Con pasos sin marcar, primero se abre la tarea.
  for (const x of [...grupos.atrasado, ...grupos.hoy]) {
    if (!x.tarea || x.entregar || x.tipo !== 'actividad') continue;
    const t = tareaDelEquipo(data, personaId, x.tarea, hoy);
    // Un solo botón, el que sigue: empezarla o avisar que terminó.
    x.accion = t?.puedeEmpezar && t.puedeAvisar ? 'en_ello'
      : t?.puedeAvisar && !(x.pasos?.total > x.pasos?.hechos) ? 'avisar' : null;
  }
  const enRevision = espacio.productos.filter((x) => x.estado.tono === 'revision').length;
  const total = Object.values(grupos).reduce((n, g) => n + g.length, 0);
  // Lo que avisó que terminó, hasta que coordinación lo cierre.
  const enMarcha = new Set(proyectosEnMarcha(data).map((p) => p.id));
  const avisadas = actividadesDe(data)
    .filter(({ a }) => enMarcha.has(a.proyectoId) && !a.noAplica && actividadAvisada(a) && a.avisoListo.por === personaId)
    // La misma clave de cuando estaba en la lista: así la fila baja hasta aquí.
    .map(({ kind, a }) => ({ clave: `actividad:${kind}:${a.id}`, tarea: `${kind}:${a.id}`, tipo: 'actividad', nombre: a.nombre, detalle: kind === 'micro' ? lista(data?.macros).find((m) => m.id === a.macroId)?.nombre ?? null : null, proyectoId: a.proyectoId, texto: 'Completada, por cerrar', tono: 'revision', accion: 'deshacer', revision: enManosDe(data, a.proyectoId, personaId, a.avisoListo.en) }));
  // Lo enviado, con su estado; la versión aprobada se queda hasta el día siguiente.
  for (const p of proyectosEnMarcha(data)) {
    for (const e of lista(p.entregables)) {
      if (entregableCerrado(e) || !productoEsDe(data, e, personaId)) continue;
      const { fase } = cicloDe(e);
      const cerrada = diaDe(lista(e.rondas).at(-1)?.cerradaEn);
      if (fase !== 'listo' && fase !== 'revision' && !(fase === 'visto_bueno' && cerrada && cerrada >= addDays(hoy, -1))) continue;
      const estado = estadoLlano(e, hoy);
      avisadas.push({ clave: `producto:${e.id}`, tipo: 'producto', nombre: e.nombre, proyectoId: p.id, ruta: rutaProducto(p.id, e.id), texto: estado.texto, tono: estado.tono,
        ...(estado.tono === 'revision' ? { revision: enManosDe(data, p.id, personaId, lista(e.rondas).at(-1)?.enviadoEn) } : {}) });
    }
  }
  return { grupos, total, enRevision, productos: espacio.productos.length, avisadas };
}

// ── Mis proyectos (vistas por rol, 16 dic, E2) ───────────────────────────────
// Los proyectos en que participa la persona, con lo suyo primero: su próximo
// producto y su próxima actividad. Sin salud ni carga: eso es de coordinación.
// `otros`: lo que hacen los demás, para ver y comentar.
export function misProyectos(data, personaId, hoy) {
  const espacio = personaId ? espacioDe(data, personaId, hoy, { dias: 60 }) : { productos: [], cronograma: [], proyectos: [] };
  const suyos = new Set(espacio.proyectos.map((g) => g.proyecto.id));
  // Lo mismo que dice Mi día, por proyecto: lo atrasado y lo de hoy; si no hay,
  // lo primero que sigue (M9).
  const dia = miDia(data, personaId, hoy, { dias: 60 });
  const mios = espacio.proyectos.map((g) => {
    const p = g.proyecto;
    const de = (ids) => ids.flatMap((id) => dia.grupos[id]).filter((x) => x.proyectoId === p.id);
    const ahora = de(['atrasado', 'hoy']);
    const luego = de(['curso', 'semana', 'despues', 'espera']);
    const tareas = ahora.length ? ahora : luego.slice(0, 1);
    return {
      proyecto: p,
      fechaFinal: p.deadline ?? null,
      etapa: p.etapaEstudio ?? null,
      tareas,
      orden: tareas[0] ? `${ahora.length ? 0 : 1}${tareas[0].orden}` : '9',
      productosAbiertos: g.productosAbiertos,
      actividades: g.actividades,
      hechas: g.hechas,
    };
  }).sort((x, y) => x.orden.localeCompare(y.orden) || String(x.fechaFinal ?? '9999').localeCompare(String(y.fechaFinal ?? '9999')));
  const otros = trabajoDelEquipo(data, hoy, { personaId }).filter((g) => !suyos.has(g.proyecto.id));
  return { mios, otros };
}
