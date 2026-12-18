// «Cómo van»: qué decir cuando preguntan «¿cómo van tus
// proyectos?». Por proyecto, una frase que se dice en diez segundos y, al
// abrirla, cuatro bloques: cómo va, qué pasó desde la última reunión de
// estatus, qué viene en dos semanas y qué necesita. Todo sale de los datos
// ya registrados; con los mismos datos, dice siempre lo mismo.
import {
  entregableCerrado,
  addDays, diffDays, ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL, fmtCorto, rangoMicro,
} from './domain.js';
import { contextoCapacidad, evaluarSaludProyecto } from './project-health.js';
import { calcularAtenciones, destacarDeAtencion } from './attention.js';
import { decisionRequerida } from './committee-planning.js';
import { lineasDeHistorial } from './historial-actividad.js';
import { leerMotivo } from './motivo-cambio.js';
import { proyectoEnPausa, proyectosOperativos } from './project-lifecycle.js';
import { lecturaDeProyecto, sesionesDeEstatus } from './reuniones.js';
import { proyectosConCliente } from './frentes.js';

export const HORIZONTE_DIAS = 14;
export const DIAS_SIN_REUNION = 7;
const TOPE_POR_BLOQUE = 6;

export const ORDENES_RESUMEN = Object.freeze([
  { id: 'atencion', label: 'Lo que necesita atención' },
  { id: 'fecha', label: 'Fecha final' },
  { id: 'etapa', label: 'Etapa del estudio' },
  { id: 'mio', label: 'Mi orden' },
]);

// Cómo se dice la salud en voz alta.
const SALUD_DICHA = {
  estable: 'Va bien',
  vigilado: 'Va con observaciones',
  comprometido: 'Está en riesgo',
  critico: 'Está en situación crítica',
  pausa: 'Está en pausa',
};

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

const nombre = (texto) => `«${String(texto ?? '').trim() || 'sin nombre'}»`;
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
  const principal = !['estable', 'pausa'].includes(salud.nivelSalud) && salud.principal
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
    const confirmado = actividad.estado === 'hecha' ? String(actividad.realizacion?.confirmadoEn ?? '').slice(0, 10) : '';
    if (dentro(confirmado, desde, hoy)) hechos.push({ fecha: confirmado, tipo: 'terminado', texto: `Se terminó ${nombre(actividad.nombre)}` });
    // Solo el historial del periodo: formatear todo es caro con carteras grandes.
    const historial = Array.isArray(actividad.historial)
      ? actividad.historial.filter((entrada) => String(entrada?.cuando ?? '').slice(0, 10) >= desde)
      : [];
    if (!historial.length) continue;
    for (const linea of lineasDeHistorial({ ...actividad, historial }, { fmtFecha: (iso) => (iso ? fmtCorto(iso) : iso) })) {
      const dia = String(linea.cuando).slice(0, 10);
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
      const dia = String(cambio?.fecha ?? '').slice(0, 10);
      if (!dentro(dia, desde, hoy) || !cambio.de || !cambio.a) continue;
      hechos.push({
        fecha: dia,
        tipo: 'fecha',
        texto: `Se movió la entrega de ${nombre(entregable.nombre)}: del ${fmtCorto(cambio.de)} al ${fmtCorto(cambio.a)}`,
        detalle: cambio.motivo ? textoDelMotivo(cambio.motivo) : null,
      });
    }
    const transiciones = lista(entregable.transiciones);
    const ultima = [...transiciones].reverse().find((t) => dentro(String(t.fecha ?? '').slice(0, 10), desde, hoy));
    if (!ultima) continue;
    hechos.push({
      fecha: String(ultima.fecha).slice(0, 10),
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
  return { ...recortar(hechos), conversado };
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
    if (entregableCerrado(entregable) || entregable.porDefinir) continue;
    if (dentro(entregable.fecha, hoy, hasta)) proximos.push({ fecha: entregable.fecha, texto: `Entrega de ${nombre(entregable.nombre)}` });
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
      return { prioridad: item.prioridad, texto: item.titulo, detalle: decisionRequerida(item).replace(/\.$/, ''), destino };
    });
  return recortar(necesarias);
}

// Siguiente paso: el consejo del factor principal. Si es la sobrecarga del
// equipo, dice a quién le sobra trabajo y en qué semana; el consejo general
// se repetía igual en cada proyecto que comparte a esa persona.
export function siguientePaso(data, salud, proyectoId = null) {
  const pico = salud.principal?.id === 'capacidad' ? salud.capacidad?.pico : null;
  const persona = pico && (data.responsables ?? []).find((persona) => persona.id === pico.responsableId)?.nombre;
  if (!persona) return salud.accionSiguiente;
  const dias = Math.round(pico.exceso * 10) / 10;
  const cantidad = `${String(dias).replace('.', ',')} ${dias === 1 ? 'día' : 'días'}`;
  // Qué le toca en este proyecto esa semana: dos proyectos que comparten a
  // la persona decían exactamente lo mismo y no se sabía qué mover.
  const finSemana = addDays(pico.semana, 6);
  const suyas = proyectoId ? [
    ...actividadesDe(data, proyectoId).macros.map((macro) => ({ nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin, responsableId: macro.responsableId, estado: macro.estado })),
    ...actividadesDe(data, proyectoId).micros.filter((micro) => fechaValida(micro.fecha)).map((micro) => ({ nombre: micro.nombre, ...rangoMicro(micro), responsableId: micro.responsableId, estado: micro.estado })),
  ].filter((item) => item.responsableId === pico.responsableId && item.estado !== 'hecha'
    && fechaValida(item.inicio) && fechaValida(item.fin) && item.inicio <= finSemana && item.fin >= pico.semana) : [];
  const nombres = suyas.map((item) => nombre(item.nombre));
  const aqui = nombres.length === 0 ? ''
    : nombres.length === 1 ? `; aquí le toca ${nombres[0]}`
      : nombres.length === 2 ? `; aquí le tocan ${nombres[0]} y ${nombres[1]}`
        : `; aquí le tocan ${nombres[0]} y ${nombres.length - 1} más`;
  const consejo = nombres.length === 1
    ? 'pásala a quien tenga días libres o muévela si puede esperar'
    : 'pasa actividades a quien tenga días libres o mueve las que pueden esperar';
  return `${persona} tiene ${cantidad} de más la semana del ${fmtCorto(pico.semana)}${aqui}: ${consejo}.`;
}

export function resumenDeProyecto(dataOriginal, proyecto, opciones = {}) {
  return resumenDeProyectoSeguro(datosSeguros(dataOriginal), proyecto, opciones);
}

function resumenDeProyectoSeguro(data, proyecto, { hoy, desde, atenciones = null, planCapacidad, saludes = null } = {}) {
  const salud = saludes?.get(proyecto.id) ?? evaluarSaludProyecto(data, proyecto.id, hoy, planCapacidad ? { planCapacidad } : {});
  saludes?.set(proyecto.id, salud);
  // Un proyecto en pausa se nombra así: su salud no se juzga mientras espera.
  const enPausa = proyectoEnPausa(proyecto);
  const propias = (atenciones ?? calcularAtenciones(data, hoy)).filter((item) => item.proyectoId === proyecto.id);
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
      nivel: enPausa ? 'pausa' : salud.nivelSalud,
      label: enPausa ? 'En pausa' : salud.nivelSaludLabel,
      puntaje: salud.puntaje,
      avance: salud.avance,
      // Lo principal solo cuando no va bien: con «Bien» no hay nada que nombrar.
      principal: !enPausa && !['estable', 'pausa'].includes(salud.nivelSalud) ? salud.principal?.label ?? null : null,
      accionSiguiente: siguientePaso(data, salud, proyecto.id),
    },
    fechaFinal: fechaFinalFrenteAlPlan(proyecto),
    frase: fraseDeProyecto({ salud: enPausa ? { ...salud, nivelSalud: 'pausa' } : salud, proyecto, hoy }),
    detalleFrase: detalleDeFrase({ salud: enPausa ? { ...salud, nivelSalud: 'pausa' } : salud, proyecto, hoy }),
    piezasFrase: piezasDeFrase({ salud: enPausa ? { ...salud, nivelSalud: 'pausa' } : salud, proyecto, hoy }),
    paso: queHaPasado(data, proyecto, desde, hoy),
    viene: queViene(data, proyecto, hoy),
    necesita: queNecesita(propias, proyecto.id),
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
// En pausa, al final: no piden atención mientras esperan.
const porAtencion = (a, b) => Number(Boolean(a.enPausa)) - Number(Boolean(b.enPausa)) || a.salud.puntaje - b.salud.puntaje || porFecha(a, b);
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

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

// Rótulos de grupo cuando el orden los tiene (fecha final: el mes de cierre;
// etapa: la etapa del estudio). Con «atención» o «Mi orden» no hay grupos: el
// orden es la jerarquía. Los proyectos llegan ya ordenados y cada grupo
// conserva ese orden.
export function gruposDelResumen(proyectos, orden, hoy) {
  if (orden !== 'fecha' && orden !== 'etapa') return null;
  const clave = (p) => {
    if (orden === 'etapa') return p.etapaEstudio;
    if (!p.deadline) return 'sin-fecha';
    return p.deadline < hoy ? 'vencida' : p.deadline.slice(0, 7);
  };
  const titulo = (id) => {
    if (orden === 'etapa') return ETAPA_ESTUDIO_LABEL[id] ?? 'Sin etapa registrada';
    if (id === 'sin-fecha') return 'Sin fecha final';
    if (id === 'vencida') return 'Fecha final vencida';
    const [anio, mes] = id.split('-').map(Number);
    const nombre = MESES_LARGOS[mes - 1];
    return anio === Number(hoy.slice(0, 4)) ? `Cierran en ${nombre}` : `Cierran en ${nombre} de ${anio}`;
  };
  const grupos = [];
  for (const proyecto of proyectos) {
    const id = clave(proyecto);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.id === id) ultimo.proyectos.push(proyecto);
    else grupos.push({ id, titulo: titulo(id), proyectos: [proyecto] });
  }
  return grupos;
}

// La cartera: todos los proyectos no finalizados (pausados incluidos), la frase de apertura y lo de cada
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
  const conteo = { estable: 0, vigilado: 0, comprometido: 0, critico: 0, pausa: 0 };
  for (const proyecto of proyectos) conteo[proyecto.salud.nivel] = (conteo[proyecto.salud.nivel] ?? 0) + 1;
  const partes = [
    conteo.estable && `${conteo.estable} ${conteo.estable === 1 ? 'va bien' : 'van bien'}`,
    conteo.vigilado && `${conteo.vigilado} con observaciones`,
    conteo.comprometido && `${conteo.comprometido} en riesgo`,
    conteo.critico && `${conteo.critico} en situación crítica`,
    conteo.pausa && `${conteo.pausa} ${conteo.pausa === 1 ? 'está' : 'están'} en pausa`,
  ].filter(Boolean);
  const listaPartes = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0] ?? '';
  // Todo lo que pasó en la cartera, no solo lo terminado: la apertura resume
  // las mismas líneas que muestra «Qué pasó» en cada proyecto.
  const hechos = proyectos.flatMap((p) => p.paso.items);
  const contar = (filtro) => hechos.filter(filtro).length;
  const entregables = (cambio) => contar((h) => h.tipo === 'entregable' && h.cambio === cambio);
  const plural = (n, uno, varios) => n && `${n} ${n === 1 ? uno : varios}`;
  const todosIgual = { estable: 'van bien', vigilado: 'tienen observaciones', comprometido: 'están en riesgo', critico: 'están en situación crítica', pausa: 'están en pausa' };
  const unoSolo = { estable: 'va bien', vigilado: 'tiene observaciones', comprometido: 'está en riesgo', critico: 'está en situación crítica', pausa: 'está en pausa' };
  const nivelUnico = partes.length === 1 ? Object.keys(conteo).find((nivel) => conteo[nivel] === proyectos.length) : null;
  // «A tu cargo» y no «en curso»: los pausados también cuentan. Es un
  // titular: sin punto final.
  const apertura = proyectos.length === 0
    ? 'No tienes proyectos a tu cargo'
    : proyectos.length === 1
      ? `Tienes 1 proyecto a tu cargo y ${unoSolo[proyectos[0].salud.nivel]}`
      : nivelUnico
        ? `Tienes ${proyectos.length} proyectos a tu cargo y ${proyectos.length === 2 ? 'ambos' : 'todos'} ${todosIgual[nivelUnico]}`
        : `Tienes ${proyectos.length} proyectos a tu cargo: ${listaPartes}`;
  const piezas = [
    plural(contar((h) => h.tipo === 'terminado'), 'actividad terminada', 'actividades terminadas'),
    plural(entregables('entregado'), 'entrega', 'entregas'),
    plural(entregables('aprobado'), 'entregable aprobado', 'entregables aprobados'),
    plural(entregables('en_revision'), 'entregable enviado a revisión', 'entregables enviados a revisión'),
    plural(entregables('en_curso') + entregables('pendiente') + entregables('otro'), 'cambio en entregables', 'cambios en entregables'),
    plural(contar((h) => h.tipo === 'etapa'), 'cambio de etapa', 'cambios de etapa'),
    plural(contar((h) => h.tipo === 'fecha'), 'fecha movida', 'fechas movidas'),
  ].filter(Boolean);
  const desdeTexto = piezas.length > 1 ? `${piezas.slice(0, -1).join(', ')} y ${piezas.at(-1)}` : piezas[0] ?? '';
  return {
    hoy,
    referencia,
    apertura,
    // En el teléfono las casillas de salud van justo debajo y ya dicen el
    // reparto: el titular se queda con el total.
    aperturaCorta: proyectos.length > 1 && !nivelUnico ? `Tienes ${proyectos.length} proyectos a tu cargo` : apertura,
    // Mismo punto de partida que dicen los bloques («desde la reunión del …»).
    avanceDesde: desdeTexto
      ? `${referencia.origen === 'reunion' ? 'Desde la reunión del' : 'Desde el'} ${fmtCorto(referencia.desde)}: ${desdeTexto}`
      : null,
    // Lo mismo sin el «Desde el …»: la vista lo dice junto al periodo.
    movimientos: desdeTexto || null,
    conteo,
    proyectos: ordenarResumen(proyectos, orden, Array.isArray(data.ajustes.ordenResumenOperativo) ? data.ajustes.ordenResumenOperativo : []),
  };
}
