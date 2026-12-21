// Reunión de estatus de proyectos: el recorrido semanal (los lunes) por los
// proyectos en marcha. Esta capa solo lee y arma texto; nada de lo que ofrece
// cambia datos por sí solo. La nota que se escribe en la reunión sigue siendo
// la única fuente de verdad: un tema sugerido solo se vuelve parte de ella
// cuando alguien pulsa «Añadir a la nota» y guarda la reunión.
//
// Vive aparte de `reuniones.js` porque lee las alertas de `attention.js`, que
// a su vez importa `reuniones.js`.
import { calcularAtenciones } from './attention.js';
import { esCompromisoDeEjemplo, fragmentosInline, textoPlano } from './bitacora-format.js';
import { addDays, hoyISO, lunesDe, responsableIdsOperativosProyecto, responsablesDeActividad } from './domain.js';
import { miPerfil } from './enfoque.js';
import { aCargoDe, jefeDirecto } from './jerarquia.js';
import { coordinadoresDeProyecto, fechasClaveDeProyecto } from './fechas-clave.js';
import { proyectosOperativos } from './project-lifecycle.js';
import { proyectoEnMarcha } from './proyecto-en-marcha.js';
import { arrastrarCompromisos } from './reuniones.js';

export const TITULO_REUNION_ESTATUS = 'Reunión de estatus de proyectos';
export const LIMITE_TEMAS = 5;

// Quién está en la reunión según la estructura del equipo (U36): preside la
// persona a quien uno responde y participan uno y quienes le responden. Caso
// del dueño: la jefa de proyectos preside y participa el equipo cuantitativo
// (la reunión de la jefa con el cualitativo no le compete). Sin perfil ni
// estructura no hay equipo y la reunión recorre todo, como antes.
export function equipoDeLaReunion(data) {
  const { yo } = miPerfil(data);
  if (!yo) return null;
  const personas = (data?.responsables ?? []).filter((persona) => persona.estado !== 'retirado');
  const presideId = jefeDirecto(data, yo.id);
  const ids = new Set([yo.id, ...aCargoDe(data, yo.id)]);
  if (!presideId && ids.size === 1) return null;
  return {
    preside: personas.find((persona) => persona.id === presideId) ?? null,
    integrantes: personas.filter((persona) => ids.has(persona.id)),
    ids,
  };
}

// Un proyecto es del equipo si alguien del equipo tiene una función en él o
// una macro o micro a su cargo.
// Un proyecto sin nadie asignado (ni funciones ni macros o micros con
// responsable) no es «de otro equipo»: todavía no es de nadie, y se muestra
// con los propios para que no quede escondido en «De otros equipos».
export function proyectoDelEquipo(data, proyecto, ids) {
  const operativos = responsableIdsOperativosProyecto(proyecto);
  if (operativos.some((id) => ids.has(id))) return true;
  const actividades = [...(data?.macros ?? []), ...(data?.micros ?? [])].filter((actividad) => actividad.proyectoId === proyecto.id);
  if (actividades.some((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id)))) return true;
  return operativos.length === 0 && actividades.every((actividad) => responsablesDeActividad(actividad).length === 0);
}

// Lo que se recorre: los proyectos en marcha. Los que aún no empiezan no se
// pierden; se ofrecen aparte, plegados.
export function proyectosDelRecorrido(data, { equipo = null, hoy = hoyISO() } = {}) {
  const operativos = proyectosOperativos(data?.proyectos);
  const propios = equipo ? operativos.filter((proyecto) => proyectoDelEquipo(data, proyecto, equipo.ids)) : operativos;
  return {
    enMarcha: propios.filter((proyecto) => proyectoEnMarcha(data, proyecto, hoy)),
    porEmpezar: propios.filter((proyecto) => !proyectoEnMarcha(data, proyecto, hoy)),
    otros: equipo ? operativos.filter((proyecto) => !propios.includes(proyecto)) : [],
  };
}

// Plazo en pocas palabras, para leerlo de pasada durante la reunión.
export function plazoCompacto(dias) {
  if (!Number.isFinite(dias)) return '';
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  if (dias === -1) return 'venció ayer';
  if (dias < 0) return `venció hace ${Math.abs(dias)} días`;
  return `en ${dias} días`;
}

// Fechas clave que todavía importan en la reunión: abiertas o vencidas. Lo ya
// cumplido (la aprobación, lo entregado) es historia y se lee en la ficha.
export function fechasClaveDelRecorrido(data, proyecto, hoy = hoyISO()) {
  return fechasClaveDeProyecto(data, proyecto, hoy)
    .filter((item) => item.estado !== 'cumplida')
    .map((item) => ({ ...item, plazo: plazoCompacto(item.dias) }));
}

// Qué línea escribe cada tipo de alerta al añadirla a la nota:
// - `pendiente` (casilla «- [ ]»): lo que pide que alguien actúe y todavía no
//   tiene dueño en ninguna nota — un control bloqueado o fuera de fecha, un
//   riesgo expuesto o con revisión vencida, funciones sin asignar.
// - `estado` (se suma a «**Estado:**»): lo que describe dónde está el proyecto
//   — plazos de fecha final y entregables, desviaciones del plan, actividades
//   atrasadas, dependencias tardías y lo que ya es un compromiso o un
//   seguimiento en otra nota (repetirlo como casilla lo contaría dos veces).
const LINEA_POR_TIPO = {
  control: 'pendiente',
  riesgo: 'pendiente',
  gobernanza: 'pendiente',
};
export const lineaDeTema = (tipo) => LINEA_POR_TIPO[tipo] ?? 'estado';

const LARGO_MAXIMO_TEMA = 90;
const recortar = (texto) => (texto.length > LARGO_MAXIMO_TEMA
  ? `${texto.slice(0, LARGO_MAXIMO_TEMA - 1).trimEnd()}…`
  : texto);

// El texto que entra a la nota: el título de la alerta sin el nombre del
// proyecto (la nota ya es de ese proyecto). Un seguimiento de bitácora no
// tiene título propio, así que se nombra por lo que dice la entrada.
function textoDeTema(alerta, proyecto) {
  if (alerta.tipo === 'bitacora') {
    const prefijo = `${proyecto?.nombre ?? 'Proyecto'} · `;
    const cuerpo = String(alerta.detalle ?? '').startsWith(prefijo)
      ? alerta.detalle.slice(prefijo.length)
      : String(alerta.detalle ?? '');
    const resumen = textoPlano(cuerpo, { unaLinea: true }).replace(/\s+/g, ' ').trim();
    return recortar(`${alerta.titulo}: ${resumen || 'sin texto'}`);
  }
  const sufijo = proyecto?.nombre ? `: ${proyecto.nombre}` : null;
  const titulo = sufijo && alerta.titulo.endsWith(sufijo)
    ? alerta.titulo.slice(0, -sufijo.length)
    : alerta.titulo;
  return recortar(titulo.trim());
}

// Temas sugeridos por proyecto: sus alertas, en el orden de prioridad que ya
// trae `calcularAtenciones`, como mucho `limite` por proyecto. Se calcula una
// sola vez para todo el recorrido.
// «Tema para reunión» (plan de notas): lo que en una reunión anterior se dejó
// para conversar después. Aparece cuando llega su fecha (o siempre, si no la
// tiene), durante 60 días; más viejo ya no es un tema, es historia.
const LINEA_TEMA = /^\s*(?:[-*]\s+)?\*\*Tema para reuni[oó]n:\*\*\s*(.*)$/;
export function temasDeNotas(data, hoy = hoyISO()) {
  const porProyecto = new Map();
  const desde = addDays(hoy, -60);
  for (const entrada of data?.bitacora ?? []) {
    if (!entrada?.proyectoId || !entrada.texto || !entrada.fecha || entrada.fecha >= hoy || entrada.fecha < desde) continue;
    String(entrada.texto).split('\n').forEach((linea, indice) => {
      const resto = linea.match(LINEA_TEMA)?.[1];
      if (!resto?.trim()) return;
      const fecha = fragmentosInline(resto).find((f) => f.tipo === 'referencia' && f.clase === 'fecha')?.valor?.slice(0, 10) ?? null;
      if (fecha && fecha > hoy) return;
      const texto = textoPlano(resto, { unaLinea: true });
      // Ya conversado: una nota posterior del mismo proyecto lo recoge.
      const conversado = (data.bitacora ?? []).some((otra) => otra.proyectoId === entrada.proyectoId
        && otra.fecha > entrada.fecha && textoPlano(otra.texto ?? '').includes(texto));
      if (conversado) return;
      const lista = porProyecto.get(entrada.proyectoId) ?? [];
      lista.push({
        id: `tema:${entrada.id}:${indice}`, tipo: 'tema-de-nota', prioridad: 'media', origen: 'nota',
        texto, linea: 'tema', fecha, dias: null, ejemplos: [],
      });
      porProyecto.set(entrada.proyectoId, lista);
    });
  }
  return porProyecto;
}

export function temasSugeridosPorProyecto(data, hoy = hoyISO(), { limite = LIMITE_TEMAS, atenciones = null } = {}) {
  const proyectos = new Map((data?.proyectos ?? []).map((proyecto) => [proyecto.id, proyecto]));
  // Primero lo que el equipo dejó dicho para esta reunión; después las alertas.
  const porProyecto = new Map([...temasDeNotas(data, hoy)].filter(([id]) => proyectos.has(id)));
  for (const alerta of atenciones ?? calcularAtenciones(data, hoy)) {
    if (!alerta.proyectoId || !proyectos.has(alerta.proyectoId)) continue;
    const lista = porProyecto.get(alerta.proyectoId) ?? [];
    if (lista.length >= limite) continue;
    const texto = textoDeTema(alerta, proyectos.get(alerta.proyectoId));
    // Dos alertas que dirían lo mismo en la nota se ofrecen una vez.
    if (lista.some((tema) => tema.texto === texto)) continue;
    lista.push({
      id: alerta.id,
      tipo: alerta.tipo,
      prioridad: alerta.prioridad,
      origen: alerta.origen,
      texto,
      linea: lineaDeTema(alerta.tipo),
      fecha: alerta.fecha ?? null,
      dias: Number.isFinite(alerta.dias) ? alerta.dias : null,
      // Para mostrar debajo del tema cuáles son («Trabajo de campo, Piloto… y 3
      // más»). No entra a la nota: el texto del tema sigue siendo el mismo.
      ejemplos: Array.isArray(alerta.ejemplos) ? alerta.ejemplos : [],
    });
    porProyecto.set(alerta.proyectoId, lista);
  }
  return porProyecto;
}

// «Trabajo de campo, Piloto en Lima Norte y 7 más»: los primeros nombres de un
// tema que agrupa varias cosas.
export function resumenDeEjemplos(ejemplos = [], mostrar = 2) {
  const lista = ejemplos.filter(Boolean);
  if (lista.length === 0) return '';
  const visibles = lista.slice(0, mostrar);
  const resto = lista.length - visibles.length;
  if (resto > 0) return `${visibles.join(', ')} y ${resto} más`;
  return visibles.length > 1 ? `${visibles.slice(0, -1).join(', ')} y ${visibles.at(-1)}` : visibles[0];
}

// Un tema cuenta como añadido si su texto ya está en la nota, lo haya puesto
// el botón o escrito alguien a mano.
export function temaEnNota(texto, tema) {
  return Boolean(tema?.texto) && String(texto ?? '').includes(tema.texto);
}

const LINEA_ESTADO = /^(\*\*Estado:\*\*)(.*)$/;

// Escribe el tema en la nota en edición. No guarda nada: devuelve el texto
// nuevo y quien llama decide. Si ya está, devuelve el mismo texto.
// - estado: completa la línea «**Estado:**» (vacía en la plantilla) o suma el
//   tema al final con «; »; sin esa línea, la crea al principio.
// - pendiente: ocupa el lugar del compromiso de ejemplo de la plantilla o se
//   suma al final como casilla, igual que los pendientes arrastrados.
export function anadirTemaANota(texto = '', tema) {
  const actual = String(texto ?? '');
  if (!tema?.texto || temaEnNota(actual, tema)) return actual;
  // Un tema dejado en otra nota se agrega como una línea más, para conversarlo.
  if (tema.linea === 'tema') return actual.trim() ? `${actual.replace(/\s+$/, '')}\n\n${tema.texto}` : tema.texto;
  if (tema.linea === 'pendiente') {
    const casilla = `- [ ] ${tema.texto}`;
    const lineas = actual.split('\n');
    const indice = lineas.findIndex((linea) => esCompromisoDeEjemplo(linea));
    if (indice >= 0) {
      lineas[indice] = casilla;
      return lineas.join('\n');
    }
    return arrastrarCompromisos(actual, [tema.texto]);
  }
  const lineas = actual.split('\n');
  const indice = lineas.findIndex((linea) => LINEA_ESTADO.test(linea));
  if (indice >= 0) {
    const [, etiqueta, resto] = lineas[indice].match(LINEA_ESTADO);
    const previo = resto.trim().replace(/[;.,\s]+$/, '');
    lineas[indice] = previo ? `${etiqueta} ${previo}; ${tema.texto}` : `${etiqueta} ${tema.texto}`;
    return lineas.join('\n');
  }
  const base = actual.replace(/^\s+/, '');
  return base ? `**Estado:** ${tema.texto}\n\n${base}` : `**Estado:** ${tema.texto}`;
}

// ── Evento semanal ───────────────────────────────────────────────────────
// La reunión se hace los lunes. Si hoy es lunes, empieza hoy.
export function proximoLunes(hoy = hoyISO()) {
  const lunes = lunesDe(hoy);
  return lunes === hoy ? hoy : addDays(lunes, 7);
}

// La serie ya programada, si existe: mismo título y repetición semanal. Las
// reuniones de estatus que armaba el comité (con agenda propia) no cuentan.
export function eventoEstatusSemanal(data) {
  const normalizar = (valor) => String(valor ?? '').trim().toLocaleLowerCase('es');
  const titulo = normalizar(TITULO_REUNION_ESTATUS);
  return (data?.eventos ?? []).find((evento) => (
    normalizar(evento?.titulo) === titulo
    && evento.recurrencia === 'semanal'
    && evento.estado !== 'cancelado'
    && !evento.origenComite
  )) ?? null;
}

const DIAS_PLURAL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

// «Programada los lunes 09:00»: lo que la sección muestra en vez de volver a
// ofrecer programarla.
export function etiquetaProgramacion(evento) {
  if (!evento?.fecha) return '';
  const [anio, mes, dia] = evento.fecha.split('-').map(Number);
  const nombre = DIAS_PLURAL[new Date(anio, mes - 1, dia).getDay()];
  return `Programada los ${nombre}${evento.horaInicio ? ` ${evento.horaInicio}` : ''}`;
}

// Participantes que se proponen: quienes coordinan proyectos en marcha, si esa
// función está asignada. Sin funciones formales no se adivina a nadie.
export function participantesSugeridos(data) {
  const activos = new Set((data?.responsables ?? [])
    .filter((persona) => persona?.estado !== 'retirado')
    .map((persona) => persona.id));
  // Con estructura (U36): quien preside y el equipo; sin ella, los
  // coordinadores de los proyectos en marcha, como antes.
  const equipo = equipoDeLaReunion(data);
  if (equipo) return [...new Set([equipo.preside?.id, ...equipo.integrantes.map((persona) => persona.id)].filter((id) => id && activos.has(id)))];
  const { enMarcha } = proyectosDelRecorrido(data);
  return [...new Set(enMarcha.flatMap(coordinadoresDeProyecto))].filter((id) => activos.has(id));
}

// Campos del evento recurrente para `addEvento`. La serie dura un año: sin
// fecha de fin la repetición no se proyecta en el calendario.
export function camposEventoEstatus({ fecha, horaInicio = '09:00', horaFin = '10:00', responsableIds = [] }) {
  return {
    titulo: TITULO_REUNION_ESTATUS,
    tipo: 'reunion',
    fecha,
    horaInicio,
    horaFin,
    proyectoId: null,
    responsableIds: [...new Set(responsableIds)],
    recurrencia: 'semanal',
    recurrenciaHasta: addDays(fecha, 364),
    descripcion: 'Recorrido semanal por los proyectos en marcha: estado, decisiones y próximos pasos. Las notas se registran en Gestión › Reuniones.',
  };
}
