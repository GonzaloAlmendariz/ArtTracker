// «Cómo van»: qué decir cuando preguntan «¿cómo van tus
// proyectos?». Por proyecto, una frase que se dice en diez segundos y, al
// abrirla, cuatro bloques: cómo va, qué pasó desde la última reunión de
// estatus, qué viene en dos semanas y qué necesita. Todo sale de los datos
// ya registrados; con los mismos datos, dice siempre lo mismo.
import { avisosDelEquipo, causasDeProyecto, textoDeCausas } from './causas-de-proyecto.js';
import {
  addDays, diffDays, ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL, fmtCorto, rangoMicro,
} from './domain.js';
import { contextoCapacidad, evaluarSaludProyecto } from './project-health.js';
import { calcularAtenciones, destacarDeAtencion } from './attention.js';
import { decisionRequerida } from './committee-planning.js';
import { lineasDeHistorial } from './historial-actividad.js';
import { leerMotivo } from './motivo-cambio.js';
import { moduloActivo } from './modulos.js';
import { proyectoEnPausa, proyectosOperativos } from './project-lifecycle.js';
import { lecturaDeProyecto, sesionesDeEstatus } from './reuniones.js';
import { proyectosConCliente } from './frentes.js';
import { plazoVigente } from './revision.js';
import { diaDelRegistro } from './momento-dia.js';

export const HORIZONTE_DIAS = 14;
export const DIAS_SIN_REUNION = 7;
const TOPE_POR_BLOQUE = 6;

// Cómo se dice la salud en voz alta.
const SALUD_DICHA = {
  estable: 'Va bien',
  vigilado: 'Está en observación',
  comprometido: 'Está en riesgo',
  critico: 'Está en situación crítica',
  pausa: 'Está en pausa',
  'sin-plan': 'Está sin plan',
};
// Bien, en pausa y sin plan se explican solos; los demás dicen por qué.
const conMotivo = (nivel) => !['estable', 'pausa', 'sin-plan'].includes(nivel);

// Desde cuándo contar «qué pasó»: la última reunión de estatus anterior a
// hoy (la de hoy es la que se está preparando). Sin reuniones, una semana.
export function fechaDeReferencia(data, hoy) {
  const sesiones = sesionesDeEstatus(datosSeguros(data));
  const previa = sesiones.find((sesion) => sesion.fecha < hoy);
  // Si la reunión de hoy ya se registró, la de referencia es la anterior y
  // así hay que nombrarla («la última» sería la de hoy).
  const deHoy = sesiones.some((sesion) => sesion.fecha === hoy) ? { reunionHoy: true } : {};
  return previa
    ? { desde: previa.fecha, origen: 'reunion', reunionId: previa.id, ...deHoy }
    : { desde: addDays(hoy, -DIAS_SIN_REUNION), origen: 'semana', reunionId: null, ...deHoy };
}

const nombre = (texto) => `"${String(texto ?? '').trim() || 'sin nombre'}"`;
const lista = (valor) => (Array.isArray(valor) ? valor.filter((item) => item && typeof item === 'object') : []);
// Fecha ISO real (no «2026-13-40», que el calendario desbordaría a febrero).
const DIAS_POR_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
// Sin crear Date: se llama miles de veces con carteras grandes.
export const fechaValida = (valor) => {
  if (typeof valor !== 'string') return false;
  const partes = FECHA_ISO.exec(valor);
  if (!partes) return false;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  if (mes < 1 || mes > 12 || dia < 1) return false;
  const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
  return dia <= (mes === 2 && bisiesto ? 29 : DIAS_POR_MES[mes - 1]);
};
// Los datos llegan de un archivo que pudo editarse a mano: colecciones que
// faltan o entradas rotas no deben tumbar la vista.
function datosSeguros(data = {}) {
  return {
    ...data,
    proyectos: lista(data.proyectos),
    macros: lista(data.macros),
    micros: lista(data.micros),
    bitacora: lista(data.bitacora).filter((entrada) => fechaValida(entrada.fecha)),
    eventos: lista(data.eventos),
    responsables: lista(data.responsables),
    ajustes: data.ajustes && typeof data.ajustes === 'object' ? data.ajustes : {},
  };
}

// Actividades por proyecto, indexadas una vez: con carteras grandes, filtrar
// todas las macros y micros por cada proyecto se nota.
const indices = new WeakMap();
function actividadesDe(data, proyectoId) {
  let indice = indices.get(data);
  if (!indice) {
    indice = new Map();
    for (const [clave, coleccion] of [['macros', data.macros], ['micros', data.micros]]) {
      for (const item of coleccion ?? []) {
        const grupo = indice.get(item.proyectoId) ?? { macros: [], micros: [] };
        grupo[clave].push(item);
        indice.set(item.proyectoId, grupo);
      }
    }
    indices.set(data, indice);
  }
  return indice.get(proyectoId) ?? { macros: [], micros: [] };
}
// El motivo de una fecha pactada ya dice qué fue («Acuerdo con el cliente: …»);
// cualquier otro se presenta como motivo.
const textoDelMotivo = (motivo) => (leerMotivo(motivo).tipo ? motivo : `Motivo: ${motivo}`);
const recortar = (lista) => ({ items: lista.slice(0, TOPE_POR_BLOQUE), mas: Math.max(0, lista.length - TOPE_POR_BLOQUE) });

function textoCierre(deadline, hoy) {
  if (!fechaValida(deadline)) return 'Sin fecha final registrada';
  const dias = diffDays(hoy, deadline);
  if (dias < 0) return `La fecha final venció hace ${-dias} ${dias === -1 ? 'día' : 'días'} (${fmtCorto(deadline)})`;
  if (dias === 0) return 'Cierra hoy';
  if (dias === 1) return 'Cierra mañana';
  return `Cierra el ${fmtCorto(deadline)}, en ${dias} días`;
}

// La frase: salud, etapa y avance (con el esperado si hay brecha), cierre y,
// si no va bien, lo principal. «Está en riesgo. En campo, 40 % de avance (se
// esperaba 60 %). Cierra el 30 set, en 12 días. Lo principal: …».
// Sin la salud al inicio: en pantalla la salud ya va en su etiqueta.
// En pantalla va en piezas, sin oraciones con punto (dueño, 3 oct); dicha en
// voz alta, como frase.
export function piezasDeFrase({ salud, proyecto, hoy }) {
  const etiquetaEtapa = ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio];
  const etapa = etiquetaEtapa ? `En ${etiquetaEtapa.toLocaleLowerCase('es')}` : 'Etapa sin registrar';
  const { real, esperado, brecha } = salud.avance;
  // En pausa no se espera avance: no se compara con lo esperado.
  const esperadoTexto = salud.nivelSalud !== 'pausa' && esperado !== null && brecha >= 5 ? ` (se esperaba ${esperado} %)` : '';
  const principal = conMotivo(salud.nivelSalud) && salud.principal
    ? `Lo principal: ${salud.principal.label.toLocaleLowerCase('es')}`
    : null;
  return [`${etapa}, ${real} % de avance${esperadoTexto}`, textoCierre(proyecto.deadline, hoy), principal].filter(Boolean);
}

export function detalleDeFrase(entrada) {
  return `${piezasDeFrase(entrada).join('. ')}.`;
}

// La frase completa, para decirla en voz alta.
export function fraseDeProyecto({ salud, proyecto, hoy }) {
  return `${SALUD_DICHA[salud.nivelSalud] ?? salud.nivelSaludLabel}. ${detalleDeFrase({ salud, proyecto, hoy })}`;
}

// Una frase por estado del entregable; si retrocede, se dice que volvió.
const ORDEN_ENTREGABLE = ['pendiente', 'en_curso', 'en_revision', 'aprobado', 'entregado'];
const esRetroceso = (de, a) => ORDEN_ENTREGABLE.includes(de) && ORDEN_ENTREGABLE.indexOf(a) < ORDEN_ENTREGABLE.indexOf(de);
export function fraseDeTransicion(quien, { de, a }) {
  const retrocede = esRetroceso(de, a);
  if (a === 'pendiente') return `${quien} volvió a pendiente`;
  if (a === 'en_curso') return retrocede ? `Se reabrió ${quien}` : `Empezó el trabajo en ${quien}`;
  if (a === 'en_revision') return retrocede ? `${quien} volvió a revisión` : `${quien} se envió a revisión`;
  if (a === 'aprobado') return retrocede ? `Se deshizo la entrega de ${quien}` : `Se aprobó ${quien}`;
  if (a === 'entregado') return `Se entregó ${quien}`;
  return `${quien} cambió de estado`;
}

// La fecha de una línea de «Qué pasó» o «Qué viene»: ayer, hoy y mañana con
// palabras, como el resto de la app (Bitácora, Centro de atención); lo demás, corto.
export function fechaCercana(fecha, hoy) {
  if (!fechaValida(fecha) || !fechaValida(hoy)) return fecha ? fmtCorto(fecha) : '';
  if (fecha === hoy) return 'Hoy';
  if (fecha === addDays(hoy, -1)) return 'Ayer';
  if (fecha === addDays(hoy, 1)) return 'Mañana';
  return fmtCorto(fecha);
}

const dentro = (fecha, desde, hasta) => fechaValida(fecha) && fecha >= desde && fecha <= hasta;

// Qué pasó entre `desde` y hoy: lo terminado, lo entregado, los cambios de
// etapa, las fechas movidas (con su motivo) y lo último conversado.
function queHaPasado(data, proyecto, desde, hoy) {
  const hechos = [];
  const actividades = [
    ...actividadesDe(data, proyecto.id).macros,
    ...actividadesDe(data, proyecto.id).micros,
  ];
  for (const actividad of actividades) {
    const confirmado = actividad.estado === 'hecha' ? diaDelRegistro(actividad.realizacion?.confirmadoEn) : '';
    if (dentro(confirmado, desde, hoy)) hechos.push({ fecha: confirmado, tipo: 'terminado', texto: `Se terminó ${nombre(actividad.nombre)}` });
    // Solo el historial del periodo: formatear todo es caro con carteras grandes.
    const historial = Array.isArray(actividad.historial)
      ? actividad.historial.filter((entrada) => diaDelRegistro(entrada?.cuando) >= desde)
      : [];
    if (!historial.length) continue;
    for (const linea of lineasDeHistorial({ ...actividad, historial }, { fmtFecha: (iso) => (iso ? fmtCorto(iso) : iso) })) {
      const dia = diaDelRegistro(linea.cuando);
      const fechas = linea.partes.filter((parte) => ['Fechas', 'Inicio', 'Fin', 'Fecha', 'Duración'].includes(parte.etiqueta));
      if (!dentro(dia, desde, hoy) || !fechas.length) continue;
      const cambio = fechas.map((parte) => `${parte.etiqueta.toLocaleLowerCase('es')} del ${parte.antes} al ${parte.ahora}`).join('; ');
      hechos.push({
        fecha: dia,
        tipo: 'fecha',
        texto: `Se movió ${nombre(actividad.nombre)}: ${cambio}`,
        detalle: linea.motivo ? textoDelMotivo(linea.motivo) : linea.entradaId ? 'Acordado en reunión' : null,
      });
    }
  }
  for (const entregable of lista(proyecto.entregables)) {
    // Una entrega sin actividad guarda sus cambios de fecha (U5).
    for (const cambio of lista(entregable.cambiosFecha)) {
      const dia = diaDelRegistro(cambio?.fecha);
      if (!dentro(dia, desde, hoy) || !cambio.de || !cambio.a) continue;
      hechos.push({
        fecha: dia,
        tipo: 'fecha',
        texto: `Se movió la entrega de ${nombre(entregable.nombre)}: del ${fmtCorto(cambio.de)} al ${fmtCorto(cambio.a)}`,
        detalle: cambio.motivo ? textoDelMotivo(cambio.motivo) : null,
      });
    }
    const transiciones = lista(entregable.transiciones);
    const ultima = [...transiciones].reverse().find((t) => dentro(diaDelRegistro(t.fecha), desde, hoy));
    if (!ultima) continue;
    hechos.push({
      fecha: diaDelRegistro(ultima.fecha),
      tipo: 'entregable',
      // Para el resumen de la cartera: qué pasó con el entregable.
      cambio: esRetroceso(ultima.de, ultima.a) || !ORDEN_ENTREGABLE.includes(ultima.a) ? 'otro' : ultima.a,
      texto: fraseDeTransicion(nombre(entregable.nombre), ultima),
    });
  }
  for (const movimiento of lista(proyecto.historialEtapasEstudio)) {
    if (!dentro(movimiento.fecha, desde, hoy) || !ETAPA_ESTUDIO_LABEL[movimiento.hacia]) continue;
    hechos.push({ fecha: movimiento.fecha, tipo: 'etapa', texto: `Pasó a la etapa ${ETAPA_ESTUDIO_LABEL[movimiento.hacia]}` });
  }
  const lectura = lecturaDeProyecto(data, proyecto.id);
  const conversado = lectura.estado && dentro(lectura.estado.fecha, desde, hoy) ? lectura.estado : null;
  hechos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  // `hechos`: todos, para las cifras; en la fila se ven los primeros.
  return { ...recortar(hechos), conversado, hechos };
}

// Qué viene en las próximas dos semanas: inicios y cierres de macros, micros,
// entregables y la fecha final.
function queViene(data, proyecto, hoy) {
  const hasta = addDays(hoy, HORIZONTE_DIAS);
  const proximos = [];
  for (const macro of actividadesDe(data, proyecto.id).macros.filter((item) => item.estado !== 'hecha')) {
    if (dentro(macro.inicio, hoy, hasta) && macro.inicio !== macro.fin) proximos.push({ fecha: macro.inicio, texto: `Empieza ${nombre(macro.nombre)}` });
    if (dentro(macro.fin, hoy, hasta)) proximos.push({ fecha: macro.fin, texto: `Termina ${nombre(macro.nombre)}` });
  }
  for (const micro of actividadesDe(data, proyecto.id).micros.filter((item) => item.estado !== 'hecha' && fechaValida(item.fecha))) {
    const { inicio } = rangoMicro(micro);
    // Con verbo, como las macros: el nombre solo no dice si empieza o vence.
    // Los días, como los cuenta rangoMicro (1,5 ocupa 2; lo inválido, 1).
    const dias = Math.max(1, Math.ceil(Number(micro.dias)) || 1);
    if (dentro(inicio, hoy, hasta)) proximos.push({ fecha: inicio, texto: `Se hace ${nombre(micro.nombre)}${dias > 1 ? ` (${dias} días)` : ''}` });
  }
  for (const entregable of lista(proyecto.entregables)) {
    // El plazo que corre: lo devuelto vence con su corrección, y lo que ya se
    // envió a revisión no se vuelve a anunciar.
    const plazo = plazoVigente(entregable);
    if (plazo && dentro(plazo.fecha, hoy, hasta)) proximos.push({ fecha: plazo.fecha, texto: `${plazo.tipo === 'correccion' ? 'Corrección' : 'Entrega'} de ${nombre(entregable.nombre)}` });
  }
  if (dentro(proyecto.deadline, hoy, hasta)) proximos.push({ fecha: proyecto.deadline, texto: 'Fecha final del proyecto' });
  proximos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.texto.localeCompare(b.texto, 'es'));
  return recortar(proximos);
}

// Dónde se resuelve cada alerta: la sección que la persona abre para actuar.
const DESTINO_ALERTA = {
  actividad: { seccion: 'plan-trabajo', etiqueta: 'Ir al plan de trabajo' },
  espera: { seccion: 'plan-trabajo', etiqueta: 'Ir al plan de trabajo' },
  cascada: { seccion: 'plan-trabajo', etiqueta: 'Ir al plan de trabajo' },
  'linea-base': { seccion: 'cronograma', etiqueta: 'Ir al cronograma' },
  proyecto: { seccion: 'cronograma', etiqueta: 'Ir al cronograma' },
  dependencia: { seccion: 'cronograma', etiqueta: 'Ir al cronograma' },
  entregable: { seccion: 'insumos-entregables', etiqueta: 'Ir a entregables' },
  control: { seccion: 'control-riesgos', etiqueta: 'Ir a controles y riesgos' },
  riesgo: { seccion: 'control-riesgos', etiqueta: 'Ir a controles y riesgos' },
  gobernanza: { seccion: 'roles', etiqueta: 'Ir a funciones' },
  bitacora: { ruta: '/gestion-area/bitacora?modo=pendientes', etiqueta: 'Ir a pendientes de bitácora' },
  compromiso: { ruta: '/gestion-area/bitacora?modo=pendientes', etiqueta: 'Ir a pendientes de bitácora' },
  carga: { ruta: '/equipo/proyeccion-carga', etiqueta: 'Ir a proyección de carga' },
  'capacidad-futura': { ruta: '/equipo/proyeccion-carga', etiqueta: 'Ir a proyección de carga' },
  agenda: { ruta: '/calendario/calendario', etiqueta: 'Ir al calendario' },
};

export function destinoDeAlerta(tipo, proyectoId) {
  const destino = DESTINO_ALERTA[tipo];
  if (!destino) return null;
  return { ruta: destino.ruta ?? `/proyectos/${proyectoId}/${destino.seccion}`, etiqueta: destino.etiqueta };
}

// Qué necesita: las alertas altas y críticas del proyecto, con la decisión
// que piden y dónde se resuelven.
function queNecesita(atenciones, proyectoId) {
  const necesarias = atenciones
    .filter((item) => item.prioridad === 'critica' || item.prioridad === 'alta')
    .map((item) => {
      // La ruta de la alerta ya lleva el elemento (?entregable=, ?actividad=…);
      // si no, la sección que la resuelve.
      const seccion = destinoDeAlerta(item.tipo, proyectoId);
      const destino = seccion ? { ...seccion, ruta: item.target?.path ?? seccion.ruta, destacar: destacarDeAtencion(item) } : null;
      // En pantalla, como instrucción corta: sin el punto final del informe.
      return { tipo: item.tipo, prioridad: item.prioridad, texto: item.titulo, detalle: decisionRequerida(item).replace(/\.$/, ''), destino };
    });
  return recortar(necesarias);
}

export function resumenDeProyecto(dataOriginal, proyecto, opciones = {}) {
  return resumenDeProyectoSeguro(datosSeguros(dataOriginal), proyecto, opciones);
}

function resumenDeProyectoSeguro(data, proyecto, { hoy, desde, atenciones = null, planCapacidad, saludes = null } = {}) {
  const salud = saludes?.get(proyecto.id) ?? evaluarSaludProyecto(data, proyecto.id, hoy, planCapacidad ? { planCapacidad } : {});
  saludes?.set(proyecto.id, salud);
  // Un proyecto en pausa se nombra así: su salud no se juzga mientras espera.
  // Sin plan no hay con qué decir que va bien.
  const enPausa = proyectoEnPausa(proyecto);
  const nivel = enPausa ? 'pausa' : salud.sinPlan && salud.nivelSalud === 'estable' ? 'sin-plan' : salud.nivelSalud;
  const dicha = { ...salud, nivelSalud: nivel };
  const propias = (atenciones ?? calcularAtenciones(data, hoy)).filter((item) => item.proyectoId === proyecto.id);
  const causas = enPausa ? [] : causasDeProyecto(data, proyecto, hoy);
  const avisos = enPausa ? [] : avisosDelEquipo(data, proyecto.id, hoy);
  return {
    proyectoId: proyecto.id,
    nombre: String(proyecto.nombre ?? '').trim() || 'Proyecto sin nombre',
    codigo: proyecto.codigo ?? '',
    color: proyecto.color ?? null,
    icono: proyecto.icono ?? null,
    deadline: fechaValida(proyecto.deadline) ? proyecto.deadline : null,
    etapaEstudio: proyecto.etapaEstudio ?? 'inicio',
    enPausa,
    salud: {
      nivel,
      label: enPausa ? 'En pausa' : nivel === 'sin-plan' ? 'Sin plan' : salud.nivelSaludLabel,
      puntaje: salud.puntaje,
      avance: salud.avance,
      // Lo principal solo cuando no va bien: con «Bien» no hay nada que nombrar.
      principal: conMotivo(nivel) ? salud.principal?.label ?? null : null,
      factor: conMotivo(nivel) ? salud.principal?.id ?? null : null,
      accionSiguiente: salud.accionSiguiente,
    },
    fechaFinal: fechaFinalFrenteAlPlan(proyecto),
    frase: fraseDeProyecto({ salud: dicha, proyecto, hoy }),
    detalleFrase: detalleDeFrase({ salud: dicha, proyecto, hoy }),
    piezasFrase: piezasDeFrase({ salud: dicha, proyecto, hoy }),
    paso: queHaPasado(data, proyecto, desde, hoy),
    viene: queViene(data, proyecto, hoy),
    necesita: queNecesita(propias, proyecto.id),
    causas,
    // Solo lo que nombra a una actividad: "Va por detrás del plan" ya no se dice.
    causa: textoDeCausas(causas),
    avisos,
    trabado: avisos.some((aviso) => aviso.estado === 'trabada'),
  };
}

// La fecha final frente a la del plan aprobado. No hay historial de la fecha
// final: se compara con la que quedó guardada al aprobar el plan.
export function fechaFinalFrenteAlPlan(proyecto) {
  const actual = fechaValida(proyecto?.deadline) ? proyecto.deadline : null;
  const aprobada = fechaValida(proyecto?.cronogramaBaseline?.fechaFinal) ? proyecto.cronogramaBaseline.fechaFinal : null;
  const dias = actual && aprobada ? diffDays(aprobada, actual) : 0;
  return { actual, aprobada, dias };
}

const porFecha = (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
// En pausa, al final: no piden atención mientras esperan. Sin plan, antes de
// los que van bien.
const lugarPorEstado = (p) => (p.enPausa ? 3 : p.trabado ? 0 : p.salud.nivel === 'estable' ? 2 : p.salud.nivel === 'sin-plan' ? 1 : 0);
const porAtencion = (a, b) => lugarPorEstado(a) - lugarPorEstado(b) || a.salud.puntaje - b.salud.puntaje || porFecha(a, b);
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

// La lista única de Todos los proyectos, agrupada (dueño, 23 dic): por atención
// o por etapa del estudio. Dentro de cada grupo, primero lo que más atención pide.
const GRUPOS_ATENCION = [
  { id: 'atencion', titulo: 'Necesitan atención', niveles: ['critico', 'comprometido', 'vigilado'] },
  { id: 'sin-plan', titulo: 'Sin plan', niveles: ['sin-plan'] },
  { id: 'bien', titulo: 'Van bien', niveles: ['estable'] },
  { id: 'pausa', titulo: 'En pausa', niveles: ['pausa'] },
];
export function gruposDeCartera(proyectos, agrupar = 'atencion') {
  const ordenados = [...proyectos].sort(porAtencion);
  const grupos = agrupar === 'etapa'
    ? ETAPAS_ESTUDIO.map((id) => ({ id, titulo: ETAPA_ESTUDIO_LABEL[id], proyectos: ordenados.filter((p) => p.etapaEstudio === id) }))
    // Quien dijo "Trabada" sube el proyecto; el estado que calcula la app sigue igual.
    : GRUPOS_ATENCION.map(({ id, titulo, niveles }) => ({ id, titulo, proyectos: ordenados.filter((p) => (p.trabado ? id === 'atencion' : niveles.includes(p.salud.nivel))) }));
  const puestos = new Set(grupos.flatMap((g) => g.proyectos));
  const sueltos = ordenados.filter((p) => !puestos.has(p));
  return [...grupos, { id: 'otros', titulo: agrupar === 'etapa' ? 'Sin etapa' : 'Otros', proyectos: sueltos }].filter((g) => g.proyectos.length);
}

// La cartera: todos los proyectos no finalizados (pausados incluidos), sus indicadores y lo de cada
// uno.
// Lo que no depende del periodo ni del orden (datos normalizados, plan de
// capacidad, alertas y salud de cada proyecto) se guarda por objeto de datos y
// día: ampliar la semana o cambiar «Ordenar por» no lo recalcula. Los datos de
// la app son inmutables (cada cambio crea un objeto nuevo).
const bases = new WeakMap();
function baseDelResumen(dataOriginal, hoy) {
  const guardable = dataOriginal && typeof dataOriginal === 'object';
  const previa = guardable ? bases.get(dataOriginal) : null;
  // Además del objeto, cada colección: si alguien reasigna una en el mismo
  // objeto (data.micros = […]), se recalcula.
  const partes = guardable ? Object.values(dataOriginal) : [];
  if (previa?.hoy === hoy && previa.partes.length === partes.length && previa.partes.every((parte, i) => parte === partes[i])) return previa;
  const data = datosSeguros(dataOriginal ?? {});
  // La capacidad del equipo es la misma para todos y para las alertas: se
  // calcula una vez (mismas 4 semanas desde el lunes de hoy).
  const planCapacidad = contextoCapacidad(data, hoy);
  const base = { hoy, partes, data, planCapacidad, atenciones: calcularAtenciones(data, hoy, { planCapacidad }), saludes: new Map() };
  if (guardable) bases.set(dataOriginal, base);
  return base;
}

// Cómo va cada proyecto con cliente, sin armar su resumen: Map(id -> { nivel,
// principal }).
export function saludDeProyectos(dataOriginal, hoy) {
  const { data, planCapacidad, saludes } = baseDelResumen(dataOriginal, hoy);
  return new Map(proyectosConCliente(proyectosOperativos(data.proyectos ?? [])).map((proyecto) => {
    if (proyectoEnPausa(proyecto)) return [proyecto.id, { nivel: 'pausa', principal: null }];
    const salud = saludes.get(proyecto.id) ?? evaluarSaludProyecto(data, proyecto.id, hoy, planCapacidad ? { planCapacidad } : {});
    saludes.set(proyecto.id, salud);
    return [proyecto.id, { nivel: salud.nivelSalud, principal: salud.nivelSalud === 'estable' ? null : salud.principal?.label ?? null }];
  }));
}

// Quién tiene más trabajo que días en las próximas cuatro semanas, desde cuándo
// y en qué proyectos: es de la persona, no baja el estado de sus proyectos.
function sobrecargasPorPersona(data, planCapacidad) {
  const porPersona = new Map();
  for (const { responsableId, semana, proyectos } of planCapacidad.sobrecargas) {
    const actual = porPersona.get(responsableId) ?? { responsableId, semanas: [], proyectoIds: new Set() };
    actual.semanas.push(semana);
    for (const p of proyectos) if (p.dias > 0) actual.proyectoIds.add(p.proyectoId);
    porPersona.set(responsableId, actual);
  }
  return [...porPersona.values()]
    .map((item) => ({ ...item, semanas: item.semanas.sort(), proyectoIds: [...item.proyectoIds], persona: data.responsables.find((r) => r.id === item.responsableId) }))
    .filter((item) => item.persona)
    .sort((a, b) => a.semanas[0].localeCompare(b.semanas[0]) || String(a.persona.nombre).localeCompare(String(b.persona.nombre), 'es'));
}

export function resumenOperativo(dataOriginal, { hoy, desde = null, orden = 'atencion' } = {}) {
  const { data, planCapacidad, atenciones, saludes } = baseDelResumen(dataOriginal, hoy);
  // Una fecha elegida inválida se ignora; una futura se acota a hoy.
  const referencia = fechaValida(desde)
    ? { desde: desde > hoy ? hoy : desde, origen: 'elegida', reunionId: null }
    : fechaDeReferencia(data, hoy);
  // Los frentes internos no son parte de la cartera con clientes: se leen
  // en su propia ficha, en Hoy, en el calendario y en la carga.
  const proyectos = proyectosConCliente(proyectosOperativos(data.proyectos ?? []))
    .map((proyecto) => resumenDeProyectoSeguro(data, proyecto, { hoy, desde: referencia.desde, atenciones, planCapacidad, saludes }));
  const conteo = { estable: 0, vigilado: 0, comprometido: 0, critico: 0, pausa: 0, 'sin-plan': 0 };
  for (const proyecto of proyectos) conteo[proyecto.salud.nivel] = (conteo[proyecto.salud.nivel] ?? 0) + 1;
  // Todo lo que pasó en la cartera, no solo lo terminado: los indicadores
  // cuentan las mismas líneas que muestra «Qué pasó» en cada proyecto.
  const sobrecargas = moduloActivo(data.ajustes, 'equipo') ? sobrecargasPorPersona(data, planCapacidad) : [];
  // Indicadores (dueño, 22 dic): cifra y rótulo, no una frase; un cero no se
  // muestra. `ids`: los proyectos que cuenta cada cifra, para dejarlos
  // en la lista; `hechos` son los movimientos contados de cada uno.
  const contar = (sirve, etiqueta, tono) => {
    const ids = proyectos.filter(sirve).map((p) => p.proyectoId);
    return ids.length ? { valor: ids.length, etiqueta, tono, ids } : null;
  };
  const deNivel = (nivel, etiqueta, tono) => contar((p) => p.salud.nivel === nivel, etiqueta, tono);
  const deHechos = (filtro, etiqueta) => {
    const contados = proyectos.map((p) => [p.proyectoId, p.paso.hechos.filter(filtro)]).filter(([, hechos]) => hechos.length);
    return contados.length ? {
      valor: contados.reduce((total, [, hechos]) => total + hechos.length, 0), etiqueta,
      ids: contados.map(([id]) => id), hechos: Object.fromEntries(contados),
    } : null;
  };
  const entregable = (...cambios) => (h) => h.tipo === 'entregable' && cambios.includes(h.cambio);
  const estado = [
    { valor: proyectos.length, etiqueta: 'Proyectos' },
    // Con una respuesta "Trabada" no se dice a la vez que va bien.
    contar((p) => p.salud.nivel === 'estable' && !p.trabado, 'Van bien', 'ok'),
    contar((p) => p.trabado, 'Trabados', 'warn'),
    deNivel('vigilado', 'En observación', 'warn'),
    deNivel('comprometido', 'En riesgo', 'danger'),
    deNivel('critico', 'En situación crítica', 'danger'),
    deNivel('sin-plan', 'Sin plan'),
    deNivel('pausa', 'En pausa'),
    sobrecargas.length ? {
      valor: sobrecargas.length, etiqueta: 'Personas con sobrecarga', tono: 'danger',
      ids: [...new Set(sobrecargas.flatMap((s) => s.proyectoIds))],
    } : null,
  ].filter(Boolean);
  const movimientos = [
    deHechos((h) => h.tipo === 'terminado', 'Actividades terminadas'),
    deHechos(entregable('entregado'), 'Entregas'),
    deHechos(entregable('aprobado'), 'Entregables aprobados'),
    deHechos(entregable('en_revision'), 'Enviados a revisión'),
    deHechos(entregable('en_curso', 'pendiente', 'otro'), 'Cambios en entregables'),
    deHechos((h) => h.tipo === 'etapa', 'Cambios de etapa'),
    deHechos((h) => h.tipo === 'fecha', 'Fechas movidas'),
  ].filter(Boolean);
  return {
    hoy,
    referencia,
    indicadores: { estado, movimientos },
    sobrecargas,
    conteo,
    proyectos: ordenarResumen(proyectos, orden, Array.isArray(data.ajustes.ordenResumenOperativo) ? data.ajustes.ordenResumenOperativo : []),
  };
}
