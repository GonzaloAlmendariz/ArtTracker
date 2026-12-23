// Ciclo de revisión de un entregable (docs/producto/plan-trabajo-y-revision.md, §3).
//
// Todo producto que el equipo termina lo revisa el dueño, en rondas: el
// equipo lo marca listo, el dueño lo toma, da el visto bueno o lo devuelve
// con comentarios y un plazo de corrección, y el equipo lo reenvía. Cada
// vuelta es una ronda. El ciclo se guarda en `entregable.rondas` y se apoya
// en los estados de siempre (en_revision, en_curso, aprobado, entregado),
// que siguen registrando `transiciones`.
//
// Un entregable es interno (para el dueño) o al cliente (compromiso con
// fecha). La revisión empieza antes de la fecha: `anticipacionDias` días
// hábiles (interno 1, al cliente 5 si no se dice otra cosa).
import {
  addDays, diffDays, entregableCerrado, entregablesDeMacro, entregablesDeMicro, esFinDeSemana, fechaDeEntrega, feriadosSet, fmtCorto, fmtLargo,
  proyectoFinalizado, responsablesDeActividad, responsablesDeEntregable, toISO,
} from './domain.js';
import { proyectoEnPausa, proyectoOperativo } from './project-lifecycle.js';
import { esOficial } from './cronograma-oficial.js';
import { conservarDesconocidos } from './campos-desconocidos.js';
import { normalizarArchivo } from './drive-versiones.js';
import { normalizarAdjuntos } from './adjuntos.js';
import { MAX_DETALLE, MAX_MENSAJE } from './devolucion.js';
import { normalizarPautaMarcada } from './pautas-revision.js';
import { diaDeTrabajo } from './momento-dia.js';

export const CLASES_ENTREGABLE = Object.freeze(['interno', 'cliente']);
export const CLASE_ENTREGABLE_LABEL = Object.freeze({ interno: 'Interno', cliente: 'Al cliente' });
export const ANTICIPACION_POR_CLASE = Object.freeze({ interno: 1, cliente: 5 });
export const RESULTADOS_RONDA = Object.freeze(['visto_bueno', 'comentarios']);
// Lo que el dueño observa al devolver, punto por punto (dueño, 2 oct 2026:
// «lista de observaciones»): en la ronda siguiente marca cada una resuelta o
// la deja pendiente.
export const ESTADOS_OBSERVACION = Object.freeze(['pendiente', 'resuelta']);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const texto = (valor, max) => String(valor ?? '').trim().slice(0, max);
const instante = (valor) => (typeof valor === 'string' && Number.isFinite(Date.parse(valor)) ? valor : null);

export const claseDe = (entregable) => (CLASES_ENTREGABLE.includes(entregable?.clase) ? entregable.clase : 'interno');

export function anticipacionDe(entregable) {
  const n = Math.round(Number(entregable?.anticipacionDias));
  return Number.isFinite(n) && n >= 0 && n <= 30 ? n : ANTICIPACION_POR_CLASE[claseDe(entregable)];
}

const habil = (iso, feriados) => !esFinDeSemana(iso) && !feriados?.has?.(iso);

// Mueve `dias` días hábiles desde `iso` (negativo = hacia atrás).
export function moverDiasHabiles(iso, dias, feriados = null) {
  if (!ISO.test(iso ?? '')) return null;
  const paso = dias < 0 ? -1 : 1;
  let fecha = iso;
  for (let restantes = Math.abs(dias); restantes > 0;) {
    fecha = addDays(fecha, paso);
    if (habil(fecha, feriados)) restantes -= 1;
  }
  return fecha;
}

// Desde cuándo el dueño espera tenerlo para revisar.
export const fechaRevision = (entregable, feriados = null) =>
  moverDiasHabiles(fechaDeEntrega(entregable), -anticipacionDe(entregable), feriados);

// Ventanas de revisión de las entregas al cliente: desde que empieza la
// revisión de coordinación hasta la entrega. El cronograma las dibuja bajo el
// rombo de la entrega, para ver con tiempo cuándo debe llegar el producto.
export function ventanasDeRevision(proyectos, { feriados = null } = {}) {
  const ventanas = [];
  for (const proyecto of proyectos ?? []) {
    for (const entregable of proyecto?.entregables ?? []) {
      if (claseDe(entregable) !== 'cliente' || !ISO.test(entregable.fecha ?? '') || entregableCerrado(entregable)) continue;
      const desde = fechaRevision(entregable, feriados);
      if (!desde || desde >= entregable.fecha) continue;
      ventanas.push({
        proyectoId: proyecto.id, entregableId: entregable.id, nombre: entregable.nombre,
        desde, hasta: entregable.fecha, color: proyecto.color ?? null,
      });
    }
  }
  return ventanas;
}

// Calendario: el día en que empieza la revisión de cada entrega al cliente,
// como un aviso de todo el día que lleva al entregable. Va aparte de
// derivarEventosCalendario (domain.js) para no importar este módulo allí.
export function eventosDeRevision(data) {
  const activos = (data?.proyectos ?? []).filter((proyecto) => !proyectoFinalizado(proyecto));
  const entregables = new Map(activos.flatMap((proyecto) => (proyecto.entregables ?? []).map((e) => [`${proyecto.id}:${e.id}`, e])));
  return ventanasDeRevision(activos, { feriados: feriadosSet(data) }).map((v) => ({
    id: `revision:${v.proyectoId}:${v.entregableId}`,
    sourceId: v.entregableId,
    sourceKind: 'revision',
    tipo: 'revision',
    titulo: `Revisión: ${v.nombre}`,
    fechaInicio: v.desde,
    fechaFin: v.desde,
    todoElDia: true,
    proyectoId: v.proyectoId,
    responsableIds: responsablesDeEntregable(entregables.get(`${v.proyectoId}:${v.entregableId}`) ?? {}),
    descripcion: `Empieza la revisión de coordinación. La entrega al cliente es el ${fmtLargo(v.hasta)}.`,
    color: v.color,
    estado: 'pendiente',
    entregableId: v.entregableId,
  }));
}

// Plazo de corrección por defecto: el mismo día en que se devuelve (dueño,
// 21 dic: «ese mismo día él me tiene que entregar eso»); si ese día no se
// trabaja, el día hábil siguiente. Al devolver se puede elegir otra fecha.
export function plazoCorreccionPorDefecto(fecha, feriados = null) {
  return esFinDeSemana(fecha) || feriados?.has(fecha) ? moverDiasHabiles(fecha, 1, feriados) : fecha;
}

const CAMPOS_RONDA = Object.freeze([
  'n', 'enviadoEn', 'enviadoPor', 'revisionDesde', 'resultado', 'comentarios', 'plazoCorreccion', 'cerradaEn',
  'llegoSinHora', 'observaciones', 'mensaje', 'archivo', 'pauta', 'cambios', 'adjuntos',
]);
// Lo que trae una versión, en palabras de quien la envía (tanda 11).
export const MAX_TEXTO_CAMBIOS = 1000;
// Tope de una observación guardada; el editor pone uno menor al enunciado.
export const MAX_TEXTO_OBSERVADO = 2000;
const CAMPOS_OBSERVACION = Object.freeze(['id', 'texto', 'detalle', 'estado']);

// Normaliza las rondas guardadas: numeradas en orden, con fechas válidas.
export function normalizarRondas(valor) {
  return lista(valor)
    .filter((r) => r && instante(r.enviadoEn))
    // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js);
    // una ronda sin envío válido se descarta como siempre.
    .map((r, i) => conservarDesconocidos(r, CAMPOS_RONDA, {
      n: i + 1,
      enviadoEn: r.enviadoEn,
      enviadoPor: typeof r.enviadoPor === 'string' && r.enviadoPor ? r.enviadoPor : null,
      revisionDesde: instante(r.revisionDesde),
      resultado: RESULTADOS_RONDA.includes(r.resultado) ? r.resultado : null,
      comentarios: texto(r.comentarios, 4000),
      plazoCorreccion: ISO.test(r.plazoCorreccion ?? '') ? r.plazoCorreccion : null,
      cerradaEn: instante(r.cerradaEn),
      // Registrada después, con el día en que llegó pero sin su hora.
      ...(r.llegoSinHora ? { llegoSinHora: true } : {}),
      ...(Array.isArray(r.observaciones) && r.observaciones.length ? { observaciones: normalizarObservaciones(r.observaciones) } : {}),
      // El saludo o comentario general que acompaña la lista (lib/devolucion.js).
      ...(texto(r.mensaje, MAX_MENSAJE) ? { mensaje: texto(r.mensaje, MAX_MENSAJE) } : {}),
      // El archivo de Drive que se envió (tanda 5, lib/drive-versiones.js).
      ...(normalizarArchivo(r.archivo) ? { archivo: normalizarArchivo(r.archivo) } : {}),
      // Archivos subidos por la app con esta versión (lib/adjuntos.js).
      ...(normalizarAdjuntos(r.adjuntos).length ? { adjuntos: normalizarAdjuntos(r.adjuntos) } : {}),
      // La pauta de revisión que se repasó al enviarla (lib/pautas-revision.js).
      ...(normalizarPautaMarcada(r.pauta).length ? { pauta: normalizarPautaMarcada(r.pauta) } : {}),
      // Qué cambió en esta versión (lib/historial-versiones.js).
      ...(texto(r.cambios, MAX_TEXTO_CAMBIOS) ? { cambios: texto(r.cambios, MAX_TEXTO_CAMBIOS) } : {}),
    }));
}

export function normalizarObservaciones(valor) {
  return lista(valor)
    .map((o, i) => conservarDesconocidos(o, CAMPOS_OBSERVACION, {
      id: typeof o?.id === 'string' && o.id ? o.id : `o${i + 1}`,
      texto: texto(o?.texto, MAX_TEXTO_OBSERVADO),
      ...(texto(o?.detalle, MAX_DETALLE) ? { detalle: texto(o.detalle, MAX_DETALLE) } : {}),
      estado: ESTADOS_OBSERVACION.includes(o?.estado) ? o.estado : 'pendiente',
    }))
    .filter((o) => o.texto)
    .slice(0, 50);
}

// Un texto de varias líneas, una observación por línea y sin su viñeta.
const lineasDeObservaciones = (valor) => String(valor ?? '')
  .split(/\r?\n|\r/)
  .map((linea) => linea.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
  .filter(Boolean);

// Un comentario escrito de corrido, como una observación por línea (rondas
// anteriores a la lista): se muestra, pero no se marca.
export const observacionesDeTexto = (comentarios) => lineasDeObservaciones(comentarios)
  .map((textoLinea, i) => ({ id: `t${i + 1}`, texto: textoLinea, estado: 'pendiente' }));

// Lo observado en la última devolución: lo que el equipo corrige mientras
// tiene el producto, y lo que el dueño verifica cuando vuelve. `null` si
// nunca se devolvió.
export function observacionesAVerificar(entregable) {
  const rondas = normalizarRondas(entregable?.rondas);
  const devuelta = [...rondas].reverse().find((r) => r.resultado === 'comentarios');
  if (!devuelta) return null;
  // Si después de esa devolución hubo un visto bueno, ya no hay qué verificar.
  if (rondas.slice(devuelta.n).some((r) => r.resultado === 'visto_bueno')) return null;
  const marcables = Boolean(devuelta.observaciones?.length);
  return {
    ronda: devuelta.n,
    plazo: devuelta.plazoCorreccion,
    devueltaEn: devuelta.cerradaEn,
    mensaje: devuelta.mensaje ?? '',
    observaciones: marcables ? devuelta.observaciones : observacionesDeTexto(devuelta.comentarios),
    soloLectura: !marcables,
  };
}

// Si la última versión enviada corrige una devolución: cuántas observaciones
// tenía y cuántas marcó como corregidas quien la envió; null si no corrige nada.
// `marcadas` es null en las devoluciones viejas, sin observaciones marcables.
export function correccionEnviada(entregable) {
  const devuelta = observacionesAVerificar(entregable);
  if (!devuelta || devuelta.ronda >= lista(entregable?.rondas).length) return null;
  return {
    total: devuelta.observaciones.length,
    marcadas: devuelta.soloLectura ? null : devuelta.observaciones.filter((o) => o.atendidaEn || o.estado === 'resuelta').length,
  };
}

export const rondaAbierta = (entregable) => {
  const ultima = lista(entregable?.rondas).at(-1);
  return ultima && !ultima.resultado ? ultima : null;
};

// Dónde está el producto y de quién es el turno.
export function cicloDe(entregable) {
  const rondas = lista(entregable?.rondas);
  const ultima = rondas.at(-1) ?? null;
  const base = { ronda: rondas.length, comentarios: '', plazo: null };
  if (entregable?.estado === 'entregado') return { ...base, fase: 'entregado', turno: null };
  if (entregable?.estado === 'aprobado') return { ...base, fase: 'visto_bueno', turno: 'dueno' };
  if (ultima && !ultima.resultado) {
    return { ...base, fase: ultima.revisionDesde ? 'revision' : 'listo', turno: 'dueno' };
  }
  if (ultima?.resultado === 'comentarios') {
    return { ...base, fase: 'comentarios', turno: 'equipo', comentarios: ultima.comentarios, plazo: ultima.plazoCorreccion };
  }
  return { ...base, fase: 'elaboracion', turno: 'equipo' };
}

// Contra qué fecha corre el atraso de un entregable (dueño, 3 oct: «la
// revisión no debería indicar retraso porque la persona cumplió con el plazo;
// ahora está en mis manos revisarlo»). En lo interno la fecha es del equipo y
// solo corre mientras el producto está en sus manos: al elaborarlo, la fecha
// pactada; al corregirlo, el plazo que se le dio al devolverlo. En tu revisión
// o con visto bueno no hay plazo del equipo que vencer. Lo oficial (al
// cliente, del cronograma del cliente) se mide siempre contra su fecha hasta
// entregarlo: ese compromiso no se mueve.
export function plazoVigente(entregable) {
  if (!entregable || entregableCerrado(entregable)) return null;
  const pactada = ISO.test(entregable.fecha ?? '') && !entregable.porDefinir ? { fecha: entregable.fecha, tipo: 'entrega' } : null;
  if (esOficial(entregable)) return pactada;
  if (entregable.estado === 'en_revision' || entregable.estado === 'aprobado') return null;
  const ciclo = cicloDe(entregable);
  if (ciclo.fase === 'comentarios') return ciclo.plazo ? { fecha: ciclo.plazo, tipo: 'correccion' } : null;
  return pactada;
}

const contarDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

// El plazo vigente leído contra hoy. `texto` es null cuando no corre ninguno
// (en tu revisión, con visto bueno): ahí lo dice el ciclo, no un plazo.
export function lecturaPlazo(entregable, hoy) {
  if (entregableCerrado(entregable)) return { dias: null, vencido: false, texto: 'Cerrado', plazo: null };
  const plazo = plazoVigente(entregable);
  if (!plazo || !ISO.test(hoy ?? '')) return { dias: null, vencido: false, texto: null, plazo };
  const dias = diffDays(hoy, plazo.fecha);
  const correccion = plazo.tipo === 'correccion';
  const texto = dias < 0
    ? `${contarDias(-dias)} de atraso${correccion ? ' en la corrección' : ''}`
    : dias === 0
      ? (correccion ? 'La corrección vence hoy' : 'Vence hoy')
      : `${dias === 1 ? 'Falta' : 'Faltan'} ${contarDias(dias)}${correccion ? ' para la corrección' : ''}`;
  return { dias, vencido: dias < 0, texto, plazo };
}

export const entregableVencido = (entregable, hoy) => lecturaPlazo(entregable, hoy).vencido;

// ── Bandeja del dueño ───────────────────────────────────────────────────────
// Los productos ordenados por turno: lo que espera su revisión, lo que tiene
// en sus manos, lo que el equipo está corrigiendo (con las correcciones cuyo
// plazo ya pasó aparte) y las revisiones que vienen en los próximos días.
export const GRUPOS_BANDEJA = Object.freeze([
  { id: 'esperando', titulo: 'Esperan tu revisión' },
  { id: 'revisando', titulo: 'En tu revisión' },
  // Con visto bueno pero sin entregar: el último paso también es suyo (21 dic).
  { id: 'por_enviar', titulo: 'Por enviar' },
  { id: 'vencidas', titulo: 'Corrección con plazo vencido' },
  { id: 'corrigiendo', titulo: 'El equipo está corrigiendo' },
  { id: 'proximas', titulo: 'Próximas revisiones' },
]);

export function bandejaRevision(data, hoy, { horizonteDias = 7 } = {}) {
  const feriados = feriadosSet(data);
  const grupos = Object.fromEntries(GRUPOS_BANDEJA.map((g) => [g.id, []]));
  const limite = addDays(hoy, horizonteDias);
  for (const proyecto of lista(data?.proyectos)) {
    if (!proyectoOperativo(proyecto) || proyectoEnPausa(proyecto)) continue;
    for (const entregable of lista(proyecto.entregables)) {
      const ciclo = cicloDe(entregable);
      const ultima = lista(entregable.rondas).at(-1) ?? null;
      const item = {
        id: `${proyecto.id}:${entregable.id}`,
        proyecto: { id: proyecto.id, nombre: proyecto.nombre, color: proyecto.color ?? '' },
        entregable,
        ciclo,
        clase: claseDe(entregable),
        fechaRevision: fechaRevision(entregable, feriados),
        enviadoPor: ultima?.enviadoPor ?? null,
        enviadoEn: ultima?.enviadoEn ?? null,
        // Registrado por el dueño al recibirlo fuera del formulario.
        recibido: Boolean(ultima && !ultima.enviadoPor && ultima.revisionDesde && ultima.revisionDesde === ultima.enviadoEn),
        responsableIds: responsablesDeEntregable(entregable),
      };
      if (ciclo.fase === 'listo') grupos.esperando.push(item);
      else if (ciclo.fase === 'revision') grupos.revisando.push(item);
      else if (ciclo.fase === 'visto_bueno') { if (!entregableCerrado(entregable)) grupos.por_enviar.push(item); }
      else if (ciclo.fase === 'comentarios') grupos[ciclo.plazo && ciclo.plazo < hoy ? 'vencidas' : 'corrigiendo'].push(item);
      else if (ciclo.fase === 'elaboracion' && item.fechaRevision && item.fechaRevision <= limite) grupos.proximas.push(item);
    }
  }
  // Primero lo que se entrega antes (dueño, 23 dic); el mismo día, lo del cliente
  // y luego lo que llegó antes. Lo que no tiene fecha va al final, y sube al
  // cumplir tres días hábiles de espera.
  const turno = (i) => {
    const fecha = fechaDeEntrega(i.entregable);
    if (fecha) return fecha;
    const llego = i.enviadoEn ? diaDeTrabajo(i.enviadoEn) : null;
    return llego && moverDiasHabiles(llego, 3, feriados) <= hoy ? hoy : '9999';
  };
  const porEnvio = (a, b) => turno(a).localeCompare(turno(b))
    || Number(b.clase === 'cliente') - Number(a.clase === 'cliente')
    || (a.enviadoEn ?? '').localeCompare(b.enviadoEn ?? '');
  grupos.esperando.sort(porEnvio);
  grupos.revisando.sort(porEnvio);
  grupos.por_enviar.sort((a, b) => (fechaDeEntrega(a.entregable) ?? '9999').localeCompare(fechaDeEntrega(b.entregable) ?? '9999'));
  const porPlazo = (a, b) => (a.ciclo.plazo ?? '').localeCompare(b.ciclo.plazo ?? '');
  grupos.vencidas.sort(porPlazo);
  grupos.corrigiendo.sort(porPlazo);
  grupos.proximas.sort((a, b) => a.fechaRevision.localeCompare(b.fechaRevision));
  return grupos;
}

// Las próximas revisiones por día (dueño, 23 dic): primero lo que ya debía
// haberse entregado y no llegó; el resto, bajo el día en que empieza su
// revisión. Lo que ya podía revisarse y aún está en plazo va en hoy.
export function proximasPorDia(proximas, hoy) {
  const grupos = new Map();
  for (const item of lista(proximas)) {
    const tarde = entregableVencido(item.entregable, hoy);
    const dia = item.fechaRevision < hoy ? hoy : item.fechaRevision;
    const id = tarde ? 'no_llego' : dia;
    if (!grupos.has(id)) grupos.set(id, { id, fecha: tarde ? null : dia, items: [] });
    grupos.get(id).items.push(item);
  }
  return [...grupos.values()].sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? ''));
}

// Indicadores internos, solo para el dueño: cuántas rondas necesita un
// producto y cuántos llegaron sobre la hora (la primera ronda se envió
// después del día en que debía empezar su revisión). Cuentan los proyectos
// en marcha; las correcciones vencidas ya están en la bandeja.
export function indicadoresRevision(data) {
  const feriados = feriadosSet(data);
  let conRondas = 0;
  let rondas = 0;
  let masDeDos = 0;
  let sobreLaHora = 0;
  for (const proyecto of lista(data?.proyectos)) {
    if (!proyectoOperativo(proyecto)) continue;
    for (const entregable of lista(proyecto.entregables)) {
      const propias = normalizarRondas(entregable.rondas);
      if (!propias.length) continue;
      conRondas += 1;
      rondas += propias.length;
      if (propias.length > 2) masDeDos += 1;
      const desde = fechaRevision(entregable, feriados);
      if (desde && toISO(new Date(propias[0].enviadoEn)) > desde) sobreLaHora += 1;
    }
  }
  return {
    conRondas,
    rondasPorProducto: conRondas ? Math.round((rondas / conRondas) * 10) / 10 : null,
    masDeDos,
    sobreLaHora,
  };
}

// Fechas dentro de una frase de la bandeja: «hoy», «mañana», «ayer» o «el 1
// oct» (con el año solo si no es el de hoy). Con hora para un envío: «hoy,
// 09:30 a. m.».
export function cuandoEnFrase(fecha, hoy) {
  if (!ISO.test(fecha ?? '')) return '';
  if (ISO.test(hoy ?? '')) {
    if (fecha === hoy) return 'hoy';
    if (fecha === addDays(hoy, 1)) return 'mañana';
    if (fecha === addDays(hoy, -1)) return 'ayer';
  }
  return `el ${hoy && fecha.slice(0, 4) !== hoy.slice(0, 4) ? fmtLargo(fecha) : fmtCorto(fecha)}`;
}
const HORA_FRASE = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });
export function cuandoConHora(valor, hoy) {
  const d = new Date(valor ?? '');
  if (Number.isNaN(d.getTime())) return '';
  return `${cuandoEnFrase(toISO(d), hoy)}, ${HORA_FRASE.format(d)}`;
}

// En qué va un producto, dicho para el dueño: la corrección y su plazo, si
// espera o está en su revisión, o cuándo se entrega.
// Dentro de la semana, la fecha lleva su día: «el lunes 5 oct».
const DIA_SEMANA = new Intl.DateTimeFormat('es-PE', { weekday: 'long', timeZone: 'UTC' });
export function diaEnFrase(fecha, hoy) {
  const frase = cuandoEnFrase(fecha, hoy);
  if (!frase.startsWith('el ') || !ISO.test(hoy ?? '') || fecha < hoy || fecha > addDays(hoy, 6)) return frase;
  return `el ${DIA_SEMANA.format(new Date(`${fecha}T12:00:00Z`))} ${fmtCorto(fecha)}`;
}

// En qué va un producto, dicho en una frase corta para su tarea del cierre.
// En la vista del equipo, «tu revisión» sería la de quien lo hizo: ahí se dice
// de quién es la revisión (coordinación).
export function textoDeProducto(entregable, hoy, { delEquipo = false } = {}) {
  const ciclo = cicloDe(entregable);
  if (ciclo.fase === 'comentarios') return `Corrección para ${diaEnFrase(ciclo.plazo, hoy)}`;
  if (ciclo.fase === 'listo') return delEquipo ? 'Espera la revisión de coordinación' : 'Espera tu revisión';
  if (ciclo.fase === 'revision') return delEquipo ? 'En revisión de coordinación' : 'En tu revisión';
  if (ciclo.fase === 'visto_bueno') return 'Con visto bueno';
  const fecha = fechaDeEntrega(entregable);
  return fecha ? `Entrega ${diaEnFrase(fecha, hoy)}` : 'Fecha por definir';
}

// Los productos abiertos de una tarea del cierre («macro:id» o «micro:id»).
export function productosDeTarea(data, clave, hoy) {
  const [kind, id] = String(clave ?? '').split(':');
  const actividad = kind === 'macro' ? lista(data?.macros).find((m) => m.id === id)
    : kind === 'micro' ? lista(data?.micros).find((m) => m.id === id) : null;
  const proyecto = actividad ? lista(data?.proyectos).find((p) => p.id === actividad.proyectoId) : null;
  if (!proyecto) return [];
  return (kind === 'macro' ? entregablesDeMacro(proyecto, id) : entregablesDeMicro(proyecto, id))
    .filter((e) => !entregableCerrado(e))
    .map((e) => ({ id: e.id, nombre: e.nombre, fecha: fechaDeEntrega(e) ?? '', fase: cicloDe(e).fase, texto: textoDeProducto(e, hoy) }));
}

// Lo que una persona entrega en los próximos días y aún no está entre sus
// tareas de hoy (el primer avance del informe el lunes, por ejemplo).
export function proximasEntregas(data, responsableId, hoy, { dias = 7, excluir = new Set() } = {}) {
  const limite = addDays(hoy, dias);
  const actividades = new Map([
    ...lista(data?.macros).map((m) => [`macro:${m.id}`, m]),
    ...lista(data?.micros).map((m) => [`micro:${m.id}`, m]),
  ]);
  const salida = [];
  for (const proyecto of lista(data?.proyectos)) {
    if (!proyectoOperativo(proyecto) || proyectoEnPausa(proyecto)) continue;
    for (const e of lista(proyecto.entregables)) {
      if (entregableCerrado(e) || !ISO.test(fechaDeEntrega(e) ?? '') || e.fecha <= hoy || e.fecha > limite) continue;
      const clave = e.microId ? `micro:${e.microId}` : e.macroId ? `macro:${e.macroId}` : null;
      if (clave && excluir.has(clave)) continue;
      const actividad = clave ? actividades.get(clave) : null;
      const suyo = responsablesDeEntregable(e).includes(responsableId)
        || (actividad && responsablesDeActividad(actividad).includes(responsableId));
      if (!suyo) continue;
      salida.push({ id: e.id, nombre: e.nombre, fecha: e.fecha, proyecto, texto: textoDeProducto(e, hoy) });
    }
  }
  return salida.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// Un entregable del cronograma formal: va al cliente o vino del cronograma
// importado. Es al que un entregable interno puede adelantar como avance.
export const esEntregableFormal = (entregable) => esOficial(entregable);

// Los avances de un entregable formal, en orden de fecha (dueño, 1 oct:
// «versiones anticipadas de un entregable en cronograma formal»).
export function avancesDe(proyecto, entregableId) {
  return lista(proyecto?.entregables)
    .filter((item) => item.avanceDe === entregableId)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
}

// «2 avances, el último con visto bueno el 3 oct», dicho para el formal.
export function resumenDeAvances(avances, hoy) {
  if (!avances.length) return null;
  const ultimo = avances.at(-1);
  const ciclo = cicloDe(ultimo);
  const cerrada = lista(ultimo.rondas).filter((ronda) => ronda.cerradaEn).at(-1);
  const cuantos = avances.length === 1 ? '1 avance' : `${avances.length} avances`;
  if (entregableCerrado(ultimo)) return `${cuantos}, el último ya entregado`;
  if (ciclo.fase === 'visto_bueno' && cerrada?.cerradaEn) return `${cuantos}, el último con visto bueno ${diaEnFrase(cerrada.cerradaEn.slice(0, 10), hoy)}`;
  return `${cuantos}. Último: ${textoDeProducto(ultimo, hoy).toLocaleLowerCase('es')}`;
}
