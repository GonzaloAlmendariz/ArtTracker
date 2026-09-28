// «Resumen operativo»: qué decir cuando preguntan «¿cómo van tus
// proyectos?». Por proyecto, una frase que se dice en diez segundos y, al
// abrirla, cuatro bloques: cómo va, qué pasó desde la última reunión de
// estatus, qué viene en dos semanas y qué necesita. Todo sale de los datos
// ya registrados; con los mismos datos, dice siempre lo mismo.
import {
  addDays, diffDays, ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL, ESTADO_ENTREGABLE_LABEL, fmtCorto, rangoMicro,
} from './domain.js';
import { evaluarSaludProyecto } from './project-health.js';
import { calcularAtenciones } from './attention.js';
import { decisionRequerida } from './committee-planning.js';
import { lineasDeHistorial } from './historial-actividad.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { lecturaDeProyecto, sesionesDeEstatus } from './reuniones.js';

export const HORIZONTE_DIAS = 14;
export const DIAS_SIN_REUNION = 7;
const TOPE_POR_BLOQUE = 6;

export const ORDENES_RESUMEN = Object.freeze([
  { id: 'atencion', label: 'Atención primero' },
  { id: 'fecha', label: 'Fecha final' },
  { id: 'etapa', label: 'Etapa' },
  { id: 'mio', label: 'Mi orden' },
]);

// Cómo se dice la salud en voz alta.
const SALUD_DICHA = {
  estable: 'Va bien',
  vigilado: 'Va con observaciones',
  comprometido: 'Está en riesgo',
  critico: 'Está en situación crítica',
};

// Desde cuándo contar «qué pasó»: la última reunión de estatus anterior a
// hoy (la de hoy es la que se está preparando). Sin reuniones, una semana.
export function fechaDeReferencia(data, hoy) {
  const previa = sesionesDeEstatus(data).find((sesion) => sesion.fecha < hoy);
  return previa
    ? { desde: previa.fecha, origen: 'reunion', reunionId: previa.id }
    : { desde: addDays(hoy, -DIAS_SIN_REUNION), origen: 'semana', reunionId: null };
}

const nombre = (texto) => `«${texto}»`;
const recortar = (lista) => ({ items: lista.slice(0, TOPE_POR_BLOQUE), mas: Math.max(0, lista.length - TOPE_POR_BLOQUE) });

function textoCierre(deadline, hoy) {
  if (!deadline) return 'Sin fecha final registrada';
  const dias = diffDays(hoy, deadline);
  if (dias < 0) return `La fecha final venció hace ${-dias} ${dias === -1 ? 'día' : 'días'} (${fmtCorto(deadline)})`;
  if (dias === 0) return 'Cierra hoy';
  if (dias === 1) return 'Cierra mañana';
  return `Cierra el ${fmtCorto(deadline)}, en ${dias} días`;
}

// La frase: salud, etapa y avance (con el esperado si hay brecha), cierre y,
// si no va bien, lo principal. «Está en riesgo. En campo, 40 % de avance (se
// esperaba 60 %). Cierra el 30 set, en 12 días. Lo principal: …».
export function fraseDeProyecto({ salud, proyecto, hoy }) {
  const etapa = (ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio] ?? 'Inicio').toLocaleLowerCase('es');
  const { real, esperado, brecha } = salud.avance;
  const esperadoTexto = esperado !== null && brecha >= 5 ? ` (se esperaba ${esperado} %)` : '';
  const principal = salud.nivelSalud !== 'estable' && salud.principal
    ? ` Lo principal: ${salud.principal.label.toLocaleLowerCase('es')}.`
    : '';
  return `${SALUD_DICHA[salud.nivelSalud] ?? salud.nivelSaludLabel}. En ${etapa}, ${real} % de avance${esperadoTexto}. ${textoCierre(proyecto.deadline, hoy)}.${principal}`;
}

const dentro = (fecha, desde, hasta) => Boolean(fecha) && fecha >= desde && fecha <= hasta;

// Qué pasó entre `desde` y hoy: lo terminado, lo entregado, los cambios de
// etapa, las fechas movidas (con su motivo) y lo último conversado.
function queHaPasado(data, proyecto, desde, hoy) {
  const hechos = [];
  const actividades = [
    ...(data.macros ?? []).filter((item) => item.proyectoId === proyecto.id),
    ...(data.micros ?? []).filter((item) => item.proyectoId === proyecto.id),
  ];
  for (const actividad of actividades) {
    const confirmado = actividad.estado === 'hecha' ? String(actividad.realizacion?.confirmadoEn ?? '').slice(0, 10) : '';
    if (dentro(confirmado, desde, hoy)) hechos.push({ fecha: confirmado, tipo: 'terminado', texto: `Se terminó ${nombre(actividad.nombre)}` });
    for (const linea of lineasDeHistorial(actividad, { fmtFecha: (iso) => (iso ? fmtCorto(iso) : iso) })) {
      const dia = String(linea.cuando).slice(0, 10);
      const fechas = linea.partes.filter((parte) => ['Fechas', 'Inicio', 'Fin', 'Fecha', 'Duración'].includes(parte.etiqueta));
      if (!dentro(dia, desde, hoy) || !fechas.length) continue;
      const cambio = fechas.map((parte) => `${parte.etiqueta.toLocaleLowerCase('es')} del ${parte.antes} al ${parte.ahora}`).join('; ');
      hechos.push({
        fecha: dia,
        tipo: 'fecha',
        texto: `Se movió ${nombre(actividad.nombre)}: ${cambio}`,
        detalle: linea.motivo ? `Motivo: ${linea.motivo}` : linea.entradaId ? 'Acordado en reunión' : null,
      });
    }
  }
  for (const entregable of proyecto.entregables ?? []) {
    const transiciones = Array.isArray(entregable.transiciones) ? entregable.transiciones : [];
    const ultima = [...transiciones].reverse().find((t) => dentro(String(t.fecha ?? '').slice(0, 10), desde, hoy));
    if (!ultima) continue;
    hechos.push({
      fecha: String(ultima.fecha).slice(0, 10),
      tipo: 'entregable',
      texto: ultima.a === 'entregado'
        ? `Se entregó ${nombre(entregable.nombre)}`
        : `${nombre(entregable.nombre)} pasó a ${(ESTADO_ENTREGABLE_LABEL[ultima.a] ?? ultima.a).toLocaleLowerCase('es')}`,
    });
  }
  for (const movimiento of proyecto.historialEtapasEstudio ?? []) {
    if (!dentro(movimiento.fecha, desde, hoy)) continue;
    hechos.push({ fecha: movimiento.fecha, tipo: 'etapa', texto: `Pasó a la etapa ${ETAPA_ESTUDIO_LABEL[movimiento.hacia] ?? movimiento.hacia}` });
  }
  const lectura = lecturaDeProyecto(data, proyecto.id);
  const conversado = lectura.estado && dentro(lectura.estado.fecha, desde, hoy) ? lectura.estado : null;
  hechos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { ...recortar(hechos), conversado };
}

// Qué viene en las próximas dos semanas: inicios y cierres de macros, micros,
// entregables y la fecha final.
function queViene(data, proyecto, hoy) {
  const hasta = addDays(hoy, HORIZONTE_DIAS);
  const proximos = [];
  for (const macro of (data.macros ?? []).filter((item) => item.proyectoId === proyecto.id && item.estado !== 'hecha')) {
    if (dentro(macro.inicio, hoy, hasta) && macro.inicio !== macro.fin) proximos.push({ fecha: macro.inicio, texto: `Empieza ${nombre(macro.nombre)}` });
    if (dentro(macro.fin, hoy, hasta)) proximos.push({ fecha: macro.fin, texto: `Termina ${nombre(macro.nombre)}` });
  }
  for (const micro of (data.micros ?? []).filter((item) => item.proyectoId === proyecto.id && item.estado !== 'hecha' && item.fecha)) {
    const { inicio } = rangoMicro(micro);
    if (dentro(inicio, hoy, hasta)) proximos.push({ fecha: inicio, texto: nombre(micro.nombre) });
  }
  for (const entregable of proyecto.entregables ?? []) {
    if (entregable.estado === 'entregado') continue;
    if (dentro(entregable.fecha, hoy, hasta)) proximos.push({ fecha: entregable.fecha, texto: `Entrega de ${nombre(entregable.nombre)}` });
  }
  if (dentro(proyecto.deadline, hoy, hasta)) proximos.push({ fecha: proyecto.deadline, texto: 'Fecha final del proyecto' });
  proximos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.texto.localeCompare(b.texto, 'es'));
  return recortar(proximos);
}

// Qué necesita: las alertas altas y críticas del proyecto, con la decisión
// que piden.
function queNecesita(atenciones) {
  const necesarias = atenciones
    .filter((item) => item.prioridad === 'critica' || item.prioridad === 'alta')
    .map((item) => ({ prioridad: item.prioridad, texto: item.titulo, detalle: decisionRequerida(item) }));
  return recortar(necesarias);
}

export function resumenDeProyecto(data, proyecto, { hoy, desde, atenciones = null, planCapacidad } = {}) {
  const salud = evaluarSaludProyecto(data, proyecto.id, hoy, planCapacidad ? { planCapacidad } : {});
  const propias = (atenciones ?? calcularAtenciones(data, hoy)).filter((item) => item.proyectoId === proyecto.id);
  return {
    proyectoId: proyecto.id,
    nombre: proyecto.nombre,
    codigo: proyecto.codigo ?? '',
    color: proyecto.color ?? null,
    deadline: proyecto.deadline ?? null,
    etapaEstudio: proyecto.etapaEstudio ?? 'inicio',
    salud: {
      nivel: salud.nivelSalud,
      label: salud.nivelSaludLabel,
      puntaje: salud.puntaje,
      avance: salud.avance,
      accionSiguiente: salud.accionSiguiente,
    },
    frase: fraseDeProyecto({ salud, proyecto, hoy }),
    paso: queHaPasado(data, proyecto, desde, hoy),
    viene: queViene(data, proyecto, hoy),
    necesita: queNecesita(propias),
  };
}

const porFecha = (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
const porAtencion = (a, b) => a.salud.puntaje - b.salud.puntaje || porFecha(a, b);
const porEtapa = (a, b) => ETAPAS_ESTUDIO.indexOf(a.etapaEstudio) - ETAPAS_ESTUDIO.indexOf(b.etapaEstudio) || porFecha(a, b);

// `ordenPropio`: ids en el orden que eligió el dueño; lo que no está (un
// proyecto nuevo) va al final, por atención.
export function ordenarResumen(proyectos, orden = 'atencion', ordenPropio = []) {
  const lista = [...proyectos];
  if (orden === 'fecha') return lista.sort(porFecha);
  if (orden === 'etapa') return lista.sort(porEtapa);
  if (orden === 'mio') {
    const posicion = new Map((ordenPropio ?? []).map((id, indice) => [id, indice]));
    return lista.sort((a, b) => {
      const pa = posicion.get(a.proyectoId);
      const pb = posicion.get(b.proyectoId);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return porAtencion(a, b);
    });
  }
  return lista.sort(porAtencion);
}

// La cartera: todos los proyectos en curso, la frase de apertura y lo de cada
// uno.
export function resumenOperativo(data, { hoy, desde = null, orden = 'atencion' } = {}) {
  const referencia = desde ? { desde, origen: 'elegida', reunionId: null } : fechaDeReferencia(data, hoy);
  const atenciones = calcularAtenciones(data, hoy);
  const proyectos = proyectosOperativos(data.proyectos ?? [])
    .map((proyecto) => resumenDeProyecto(data, proyecto, { hoy, desde: referencia.desde, atenciones }));
  const conteo = { estable: 0, vigilado: 0, comprometido: 0, critico: 0 };
  for (const proyecto of proyectos) conteo[proyecto.salud.nivel] = (conteo[proyecto.salud.nivel] ?? 0) + 1;
  const partes = [
    conteo.estable && `${conteo.estable} ${conteo.estable === 1 ? 'va bien' : 'van bien'}`,
    conteo.vigilado && `${conteo.vigilado} con observaciones`,
    conteo.comprometido && `${conteo.comprometido} en riesgo`,
    conteo.critico && `${conteo.critico} en situación crítica`,
  ].filter(Boolean);
  const listaPartes = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0] ?? '';
  const terminados = proyectos.reduce((total, p) => total + p.paso.items.filter((h) => h.tipo === 'terminado').length, 0);
  const entregados = proyectos.reduce((total, p) => total + p.paso.items.filter((h) => h.texto.startsWith('Se entregó')).length, 0);
  const todosIgual = { estable: 'van bien', vigilado: 'tienen observaciones', comprometido: 'están en riesgo', critico: 'están en situación crítica' };
  const unoSolo = { estable: 'va bien', vigilado: 'tiene observaciones', comprometido: 'está en riesgo', critico: 'está en situación crítica' };
  const nivelUnico = partes.length === 1 ? Object.keys(conteo).find((nivel) => conteo[nivel] === proyectos.length) : null;
  const apertura = proyectos.length === 0
    ? 'No tienes proyectos en curso.'
    : proyectos.length === 1
      ? `Tienes 1 proyecto en curso y ${unoSolo[proyectos[0].salud.nivel]}.`
      : nivelUnico
        ? `Tienes ${proyectos.length} proyectos en curso y todos ${todosIgual[nivelUnico]}.`
        : `Tienes ${proyectos.length} proyectos en curso: ${listaPartes}.`;
  const desdeTexto = [
    terminados && `${terminados} ${terminados === 1 ? 'actividad terminada' : 'actividades terminadas'}`,
    entregados && `${entregados} ${entregados === 1 ? 'entregable entregado' : 'entregables entregados'}`,
  ].filter(Boolean).join(' y ');
  return {
    hoy,
    referencia,
    apertura,
    avanceDesde: desdeTexto ? `Desde el ${fmtCorto(referencia.desde)}: ${desdeTexto}.` : null,
    conteo,
    proyectos: ordenarResumen(proyectos, orden, data.ajustes?.ordenResumenOperativo),
  };
}
