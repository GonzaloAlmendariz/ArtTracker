// Reunión de estatus — lectura de la reunión semanal (los lunes) del área.
//
// Una reunión no es una entrada de bitácora: es la sesión donde el equipo
// recorre los proyectos aprobados. Lo que se persiste son las notas por proyecto
// (entradas de bitácora tipo `reunion` que comparten `reunionId`); esta capa las
// vuelve a leer como sesiones para que la subtab tenga su propia unidad de
// trabajo. Lectura pura: no muta datos.
import { bloquesBitacora, expandirSecciones, fragmentosInline, leerCierre, textoPlano } from './bitacora-format.js';
import { diffDays, entregableCerrado, fmtLargo, lunesDe, rangoMicro, ROL_LABEL } from './domain.js';
import { proyectoAprobado, proyectosOperativos } from './project-lifecycle.js';
import { compromisosDeCartera, compromisosDeEntrada, faltasDeCompromiso, fechaEscrita, viernesDeLaSemana } from './compromisos.js';
import { horaDeTexto } from './lineas-de-nota.js';
import { fechasDeTexto, SIGUE_A_LA_ANTERIOR } from './transcripcion.js';
import { momentoDeTexto } from './momento-dia.js';
import { esperaEnTexto } from './espera-en-texto.js';

// Agrupa las notas por sesión. Las entradas de tipo `reunion` registradas una a
// una desde la bitácora no tienen `reunionId` y quedan fuera a propósito: no
// nacieron de una sesión del área.
//
// Dos clases de sesión: la reunión de estatus (la de los lunes) y la reunión
// particular (F4c), que se reconoce porque sus notas llevan `titulo`. Las
// sesiones registradas antes no lo tienen y siguen siendo de estatus.
export function sesionesDeReunion(data) {
  const porSesion = new Map();
  for (const entrada of data?.bitacora ?? []) {
    if (entrada?.tipo !== 'reunion' || !entrada.reunionId) continue;
    const sesion = porSesion.get(entrada.reunionId) ?? {
      id: entrada.reunionId,
      fecha: entrada.fecha,
      autorId: entrada.autorId ?? null,
      tipo: 'estatus',
      titulo: null,
      fuente: null,
      notas: [],
    };
    sesion.notas.push(entrada);
    const titulo = String(entrada.titulo ?? '').trim();
    if (titulo && !sesion.titulo) {
      sesion.tipo = 'particular';
      sesion.titulo = titulo;
    }
    if (entrada.fuente && !sesion.fuente) sesion.fuente = String(entrada.fuente);
    // La fecha de la sesión es la más temprana de sus notas: editar una nota
    // suelta a otro día no debe mover la reunión entera.
    if (entrada.fecha < sesion.fecha) sesion.fecha = entrada.fecha;
    porSesion.set(entrada.reunionId, sesion);
  }
  return [...porSesion.values()]
    .map((sesion) => ({
      ...sesion,
      proyectoIds: [...new Set(sesion.notas.map((nota) => nota.proyectoId))],
    }))
    .sort((a, b) => (a.fecha === b.fecha ? b.id.localeCompare(a.id) : b.fecha.localeCompare(a.fecha)));
}

// Cómo se nombra una sesión en el historial y en el acta.
export const nombreDeSesion = (sesion) => (sesion?.tipo === 'particular'
  ? `Reunión particular: ${sesion.titulo}`
  : 'Reunión de estatus');

// Solo las reuniones de estatus: son las que miden la cobertura de la cartera
// y las que la reunión siguiente retoma. Una reunión particular trata un tema
// y no dice nada de los proyectos que no tocó.
export const sesionesDeEstatus = (data) => sesionesDeReunion(data).filter((sesion) => sesion.tipo === 'estatus');

// Lo que la reunión de estatus recorre: proyectos en curso con fecha de
// aprobación. Los no aprobados pueden conversarse, pero no cuentan como
// cartera por revisar.
const proyectosAprobadosEnCurso = (data) => proyectosOperativos(data?.proyectos).filter(proyectoAprobado);

// Lectura ejecutiva de la subtab: ritmo de la reunión y qué tan completa fue
// la última pasada por los proyectos aprobados.
// `sesiones` y los totales son de estatus; `historial` junta ambas clases,
// de la más reciente a la más antigua, para la lista de la subtab.
export function resumenReuniones(data) {
  const historial = sesionesDeReunion(data);
  const sesiones = historial.filter((sesion) => sesion.tipo === 'estatus');
  const aprobados = proyectosAprobadosEnCurso(data);
  const ultima = sesiones[0] ?? null;
  const cubiertosUltima = ultima
    ? ultima.proyectoIds.filter((id) => aprobados.some((proyecto) => proyecto.id === id)).length
    : 0;
  return {
    sesiones,
    historial,
    particulares: historial.length - sesiones.length,
    total: sesiones.length,
    ultima,
    proyectosAprobados: aprobados.length,
    cubiertosUltima,
    // Sin proyectos aprobados no hay nada que cubrir; 0 % sería un dato falso.
    coberturaUltima: aprobados.length ? Math.round((cubiertosUltima / aprobados.length) * 100) : null,
    notasTotales: sesiones.reduce((suma, sesion) => suma + sesion.notas.length, 0),
  };
}

// Proyectos aprobados que la última sesión no tocó: el pendiente accionable de
// la subtab, no un adorno del resumen.
export function proyectosSinCubrir(data) {
  const sesiones = sesionesDeEstatus(data);
  const ultima = sesiones[0] ?? null;
  const aprobados = proyectosAprobadosEnCurso(data);
  if (!ultima) return aprobados;
  return aprobados.filter((proyecto) => !ultima.proyectoIds.includes(proyecto.id));
}

// Lo último que se acordó de cada proyecto en una reunión anterior. Es el
// insumo del ritual: al escribir la nota de esta semana hay que poder ver si lo
// comprometido la semana pasada se cumplió. `excluyendo` deja fuera la sesión
// que se está completando para no mostrarle al usuario su propio texto.
export function notasPreviasPorProyecto(data, { excluyendo = null } = {}) {
  const previas = new Map();
  // Las sesiones vienen de la más reciente a la más antigua: la primera que
  // toca un proyecto es la que vale.
  for (const sesion of sesionesDeEstatus(data)) {
    if (sesion.id === excluyendo) continue;
    for (const nota of sesion.notas) {
      if (previas.has(nota.proyectoId)) continue;
      previas.set(nota.proyectoId, { texto: nota.texto, fecha: sesion.fecha, sesionId: sesion.id, entradaId: nota.id });
    }
  }
  return previas;
}

// Los `- [ ]` de una nota son compromisos: quién hace qué y para cuándo. Son lo
// que la reunión siguiente tiene que revisar, así que se leen aparte del texto.
export function compromisosDeNota(texto) {
  return bloquesBitacora(texto)
    .filter((bloque) => bloque.tipo === 'tareas')
    .flatMap((bloque) => bloque.items);
}

// Lo que sigue abierto en una nota, con su índice (el mismo que usan
// `alternarCompromiso` y `anotarEnCompromiso`). Lee igual que el resto de la
// app: un cierre en la línea («Listo») o un «Arrastrado» ya no está pendiente.
export function pendientesDeNota(texto) {
  return compromisosDeEntrada({ id: 'nota', texto })
    .filter((compromiso) => !compromiso.completada && !compromiso.arrastrado)
    .map((compromiso) => ({ indice: compromiso.indice, texto: compromiso.texto }));
}

// Arrastra a la nota de esta semana los compromisos que siguen abiertos, sin
// repetir los que ya se escribieron a mano.
export function arrastrarCompromisos(texto = '', items = []) {
  const base = String(texto).replace(/\s+$/, '');
  const yaPresentes = new Set(compromisosDeNota(base).map((item) => item.texto.trim()));
  const nuevos = items.filter((item) => !yaPresentes.has(String(item).trim()));
  if (!nuevos.length) return texto;
  const lineas = nuevos.map((item) => `- [ ] ${item}`).join('\n');
  return base ? `${base}\n\n${lineas}` : lineas;
}

// ¿La semana en curso ya tiene sesión? El ritual es semanal; saber si falta
// vale más que el total histórico.
export function haySesionEnLaSemana(data, hoyIso) {
  const lunes = lunesDe(hoyIso);
  return sesionesDeEstatus(data).some((sesion) => lunesDe(sesion.fecha) === lunes);
}

// El acta en texto plano, para pegarla en un correo sin pasar por un exportador.
// Se proyecta a texto legible —viñetas con `•`, compromisos con `☐`/`☑`— en vez
// de volcar el formato ligero: quien recibe el correo no tiene por qué leer
// `**` ni `- [ ]`, igual que no los ve en pantalla.
export function actaComoTexto(sesion, data) {
  if (!sesion) return '';
  const proyectoDe = (id) => (data?.proyectos ?? []).find((item) => item.id === id);
  const autor = (data?.responsables ?? []).find((item) => item.id === sesion.autorId);
  const encabezado = [
    `${nombreDeSesion(sesion)} — ${fmtLargo(sesion.fecha)}`,
    autor ? `Registró: ${autor.nombre}${ROL_LABEL[autor.rol] ? ` (${ROL_LABEL[autor.rol]})` : ''}` : null,
    `${sesion.notas.length} ${sesion.notas.length === 1 ? 'proyecto' : 'proyectos'}`,
  ].filter(Boolean).join('\n');
  const cuerpo = sesion.notas.map((nota) => {
    const proyecto = proyectoDe(nota.proyectoId);
    const titulo = proyecto ? `${proyecto.nombre} — ${proyecto.codigo}` : 'Proyecto no disponible';
    return `${titulo}\n${'—'.repeat(titulo.length)}\n${textoPlano(nota.texto)}`;
  }).join('\n\n');
  return `${encabezado}\n\n${cuerpo}\n`;
}

// Lo conversado sobre un proyecto, para leerlo desde su ficha sin ir a la
// bitácora: la última línea «Estado:» que se escribió (en una reunión o en
// cualquier nota) y lo que sigue comprometido. Una nota posterior sin estado
// no borra el último dicho, y un «Estado:» vacío de plantilla no cuenta.
const LINEA_ESTADO = /^\*\*Estado:\*\*\s*(.*)$/;

export function lecturaDeProyecto(data, proyectoId) {
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  let estado = null;
  for (const nota of notas) {
    const linea = String(nota.texto).split('\n')
      .map((texto) => texto.match(LINEA_ESTADO)?.[1]?.trim())
      .find(Boolean);
    if (!linea) continue;
    estado = {
      texto: textoPlano(linea, { unaLinea: true }),
      fecha: nota.fecha,
      entradaId: nota.id,
      reunionId: nota.reunionId ?? null,
    };
    break;
  }
  const compromisosAbiertos = compromisosDeCartera(data, { soloAbiertos: true })
    .filter((compromiso) => compromiso.proyectoId === proyectoId)
    .sort((a, b) => {
      if (a.fecha && b.fecha) return a.fecha.localeCompare(b.fecha);
      if (a.fecha) return -1;
      if (b.fecha) return 1;
      return 0;
    });
  const sueltos = compromisosAbiertos
    .map((compromiso) => ({ ...compromiso, faltas: faltasDeCompromiso(compromiso) }))
    .filter((compromiso) => compromiso.faltas.length);
  return { estado, compromisosAbiertos, sueltos };
}

// Lo que una nota dice que ya se envió y el entregable todavía no refleja. Una
// línea «**Enviado:**» (o «**Enviado (viernes 14):**») que nombra entregables
// como pieza deja cada uno por confirmar. Nunca cambia el estado por sí sola:
// confirmar es una acción explícita desde el proyecto. Vale la mención más
// reciente, y lo ya entregado no se vuelve a ofrecer.
const LINEA_ENVIADO = /^\*\*Enviado[^*\n]*:\*\*(.*)$/;

export function enviosPorConfirmar(data, proyectoId) {
  const proyecto = (data?.proyectos ?? []).find((item) => item.id === proyectoId);
  if (!proyecto) return [];
  const pendientes = new Map((proyecto.entregables ?? [])
    .filter((entregable) => !entregableCerrado(entregable))
    .map((entregable) => [entregable.id, entregable]));
  const vistos = new Map();
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  for (const nota of notas) {
    for (const linea of String(nota.texto).split('\n')) {
      const resto = linea.match(LINEA_ENVIADO)?.[1];
      if (!resto) continue;
      for (const pieza of fragmentosInline(resto)) {
        if (pieza.tipo !== 'referencia' || pieza.clase !== 'entregable') continue;
        const entregable = pendientes.get(pieza.valor);
        if (!entregable || vistos.has(entregable.id)) continue;
        vistos.set(entregable.id, {
          entregableId: entregable.id,
          nombre: entregable.nombre,
          estado: entregable.estado,
          fecha: nota.fecha,
          entradaId: nota.id,
        });
      }
    }
  }
  return [...vistos.values()];
}

// Reuniones que el acta dejó acordadas («**Reunión acordada:** con campo — el
// jueves») y todavía no están en el calendario. Como con los envíos, se
// ofrecen y no se aplican: agendar es una acción explícita. La clave es la nota
// y la línea, así una misma reunión nunca se agenda dos veces. Sin cuándo no
// se inventa una fecha: se muestra, pero no se puede agendar.
export const LINEA_REUNION_ACORDADA = /^\*\*Reuni[oó]n(?: acordada)?:\*\*(.*)$/;

export function reunionesPorAgendar(data, proyectoId) {
  const agendadas = new Set((data?.eventos ?? []).map((evento) => evento.origenReunion?.clave).filter(Boolean));
  const salida = [];
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  for (const nota of notas) {
    String(nota.texto).split('\n').forEach((linea, indice) => {
      const resto = linea.match(LINEA_REUNION_ACORDADA)?.[1];
      const clave = `${nota.id}:${indice}`;
      if (!resto?.trim() || agendadas.has(clave)) return;
      const piezas = fragmentosInline(resto);
      const de = (clase) => piezas.filter((f) => f.tipo === 'referencia' && f.clase === clase).map((f) => f.valor);
      const plazo = de('plazo')[0];
      // El título sin la fecha ni la hora dichas, que van en su campo.
      const titulo = nombreLimpio(piezas
        .filter((f) => f.tipo !== 'referencia')
        .map((f) => f.texto)
        .join(''), { fechaNota: nota.fecha, quitarHora: true });
      const escrita = de('fecha')[0] || plazo ? null : fechaEscrita(piezas, nota.fecha);
      salida.push({
        clave,
        entradaId: nota.id,
        titulo: titulo || 'Reunión acordada',
        fecha: de('fecha')[0]
          ?? ((plazo ?? escrita?.valor) === 'esta-semana' ? viernesDeLaSemana(nota.fecha) : null)
          ?? (escrita?.clase === 'fecha' ? escrita.valor : null),
        // La hora dicha en la línea («a las 3pm»), si la hay: el evento se
        // agenda a esa hora (plan de notas, U4).
        ...(() => { const hora = horaDeTexto(textoPlano(resto, { unaLinea: true })); return hora ? { hora } : {}; })(),
        responsableIds: de('persona'),
      });
    });
  }
  return salida;
}

// Lo que el acta dice del cronograma, leído contra el plan y sin moverlo:
// - un «**Hito:**» que nombra una macro o micro y una fecha: cuánto difiere lo
//   dicho de lo planificado (vale lo último que se dijo de esa actividad);
// - una «**Dependencia:**» externa con su fecha que condiciona una actividad:
//   si llega después de que la actividad empiece, es un riesgo.
// Ajustar el cronograma sigue siendo una decisión explícita en el cronograma.
const LINEA_HITO = /^\*\*Hito:\*\*(.*)$/;
const LINEA_DEPENDENCIA = /^\*\*Dependencia:\*\*(.*)$/;

function actividadDelPlan(data, proyectoId, clase, id) {
  if (clase === 'macro') {
    const macro = (data?.macros ?? []).find((item) => item.id === id && item.proyectoId === proyectoId);
    return macro ? { nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin, estado: macro.estado, responsableIds: macro.responsableIds ?? [] } : null;
  }
  const micro = (data?.micros ?? []).find((item) => item.id === id && item.proyectoId === proyectoId);
  return micro ? { nombre: micro.nombre, inicio: micro.fecha, fin: rangoMicro(micro).fin, estado: micro.estado, responsableIds: micro.responsableIds ?? [] } : null;
}

export function cronogramaDicho(data, proyectoId) {
  const hitos = new Map();
  const dependencias = new Map();
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  for (const nota of notas) {
    for (const linea of String(nota.texto).split('\n')) {
      const hito = linea.match(LINEA_HITO)?.[1];
      const dependencia = linea.match(LINEA_DEPENDENCIA)?.[1];
      const resto = hito ?? dependencia;
      if (!resto) continue;
      const piezas = fragmentosInline(resto);
      const actividad = piezas.find((f) => f.tipo === 'referencia' && (f.clase === 'macro' || f.clase === 'micro'));
      const fecha = piezas.find((f) => f.tipo === 'referencia' && f.clase === 'fecha')?.valor;
      if (!actividad || !fecha) continue;
      const plan = actividadDelPlan(data, proyectoId, actividad.clase, actividad.valor);
      if (!plan) continue;
      const base = { actividadId: actividad.valor, clase: actividad.clase, nombre: plan.nombre };
      if (hito !== undefined && !hitos.has(actividad.valor)) {
        hitos.set(actividad.valor, {
          ...base, fechaDicha: fecha, fechaPlan: plan.fin, diferencia: diffDays(plan.fin, fecha),
          entradaId: nota.id, fecha: nota.fecha,
        });
      }
      if (dependencia !== undefined && !dependencias.has(actividad.valor)) {
        const texto = piezas.filter((f) => f.tipo !== 'referencia').map((f) => f.texto).join('').replace(/\s+/g, ' ').trim();
        dependencias.set(actividad.valor, {
          ...base, texto, fechaExterna: fecha, inicioPlan: plan.inicio,
          llegaTarde: plan.estado !== 'hecha' && fecha > plan.inicio,
          dias: diffDays(plan.inicio, fecha),
          entradaId: nota.id, fecha: nota.fecha,
        });
      }
    }
  }
  return { hitos: [...hitos.values()], dependencias: [...dependencias.values()] };
}

// Roles que el acta nombra y el proyecto todavía no tiene: una línea
// «**Rol:**» con una @persona que no figura en proyecto.asignaciones. No se
// traduce el texto a una función del proyecto; se ofrece ir a Roles y
// asignarla allí, que es el único lugar donde cambia quién cubre qué. Vale lo
// último que se dijo de cada persona.
const LINEA_ROL = /^\*\*Rol:\*\*(.*)$/;

export function rolesPorAsignar(data, proyectoId) {
  const proyecto = (data?.proyectos ?? []).find((item) => item.id === proyectoId);
  if (!proyecto) return [];
  const asignadas = new Set((proyecto.asignaciones ?? []).map((asignacion) => asignacion?.responsableId).filter(Boolean));
  const personas = new Map((data?.responsables ?? []).map((persona) => [persona.id, persona]));
  const vistos = new Map();
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  for (const nota of notas) {
    for (const linea of String(nota.texto).split('\n')) {
      const resto = linea.match(LINEA_ROL)?.[1];
      if (!resto?.trim()) continue;
      const piezas = fragmentosInline(resto);
      const texto = piezas
        .filter((f) => f.tipo !== 'referencia')
        .map((f) => f.texto)
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^[\s—–,;:-]+|[\s—–,;:-]+$/g, '');
      for (const pieza of piezas) {
        if (pieza.tipo !== 'referencia' || pieza.clase !== 'persona') continue;
        const persona = personas.get(pieza.valor);
        if (!persona || persona.estado === 'retirado' || asignadas.has(persona.id) || vistos.has(persona.id)) continue;
        vistos.set(persona.id, {
          responsableId: persona.id,
          nombre: persona.nombre,
          texto,
          entradaId: nota.id,
          fecha: nota.fecha,
        });
      }
    }
  }
  return [...vistos.values()];
}

// Acuerdos y coordinaciones externas que dijo el acta de un proyecto, del más
// reciente al más antiguo. Se leen tal cual se escribieron (con sus personas y
// fechas), sin convertirlos en otra cosa: son memoria de lo acordado y de con
// quién de fuera se coordina.
const LINEAS_DEL_ACTA = {
  acuerdo: /^\*\*Acuerdos?:\*\*(.*)$/,
  coordinacion: /^\*\*Coordinaci[oó]n:\*\*(.*)$/,
};

export function lineasDelActa(data, proyectoId, tipo, { limite = 3 } = {}) {
  const patron = LINEAS_DEL_ACTA[tipo];
  if (!patron) return [];
  const salida = [];
  const notas = (data?.bitacora ?? [])
    .filter((entrada) => entrada?.proyectoId === proyectoId && entrada.texto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id)));
  for (const nota of notas) {
    String(nota.texto).split('\n').forEach((linea, indice) => {
      const resto = linea.match(patron)?.[1];
      if (!resto?.trim()) return;
      const piezas = fragmentosInline(resto);
      salida.push({
        clave: `${nota.id}:${indice}`,
        texto: textoPlano(resto, { unaLinea: true }).trim(),
        responsableIds: piezas.filter((f) => f.tipo === 'referencia' && f.clase === 'persona').map((f) => f.valor),
        fechaDicha: piezas.find((f) => f.tipo === 'referencia' && f.clase === 'fecha')?.valor ?? null,
        entradaId: nota.id,
        fecha: nota.fecha,
      });
    });
    if (salida.length >= limite) break;
  }
  return salida.slice(0, limite);
}

// Lo que el «@» ofrece del cronograma de un proyecto: sus macros y micros.
export function actividadesDeProyecto(data, proyectoId) {
  return [
    ...(data?.macros ?? []).filter((item) => item.proyectoId === proyectoId)
      .map((item) => ({ clase: 'macro', id: item.id, nombre: item.nombre })),
    ...(data?.micros ?? []).filter((item) => item.proyectoId === proyectoId)
      .map((item) => ({ clase: 'micro', id: item.id, nombre: item.nombre })),
  ];
}

// «Revisar lo acordado»: lo que se escribió rápido durante la reunión, leído
// como propuestas para el plan. Propone las líneas que comprometen a alguien:
// un pendiente abierto con una acción (/), una persona (@), una fecha o un
// plazo ($), o una línea suelta con alguno de ellos. Las líneas que informan
// (Estado, Rol, Hito, Reunión acordada…) no son tareas y no se proponen; una
// Decisión, un Acuerdo o una Coordinación solo si nombran una acción. Lo ya
// cumplido o pasado a otra reunión tampoco. Solo propone: nada se crea hasta
// que el dueño la marque y confirme.
const PIEZAS_QUE_NO_VAN_AL_NOMBRE = new Set(['persona', 'responsable', 'fecha', 'plazo', 'estado', 'macro', 'micro', 'entregable']);
const CONTINUA_LA_FRASE = /^\s*(?:de|del|para|con|sobre|en)\s+\p{L}/iu;

// Etiqueta del tipo de línea, sin tildes ni mayúsculas: «**Reunión acordada:**».
const ETIQUETA_DE_LINEA = /^\s*(?:[-*]\s+(?:\[[ xX]\]\s+)?)?\*\*([^*\n]+?):\*\*/;
const sinTildes = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const LINEAS_QUE_INFORMAN = new Set(['estado', 'enviado', 'reunion', 'reunion acordada', 'dependencia', 'rol', 'hito', 'tema para reunion']);

// «el viernes» antes de la fecha ya resuelta es cómo se dijo, no parte del
// nombre: la fecha va en su propio campo.
const DIA_DICHO = /\s*(?:(?:el|este|el próximo|el proximo)\s+)?(?:lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|hoy|pasado mañana|mañana|manana)\s*$/i;
// Al sacar a la persona o la fecha del nombre, la palabra que las unía queda
// colgando («Revisar la base con para el»): se va con ellas.
const CONECTOR_COLGANTE = /\s+(?:con|para|por|a|al|de|del|el|la|los|las|y|e|hasta|antes de|antes del|junto a|junto con|desde|en)\s*$/i;

function sinConectorAlFinal(texto) {
  let actual = texto.replace(/[\s,;:—–-]+$/, '');
  for (let vuelta = 0; vuelta < 4; vuelta += 1) {
    const siguiente = ` ${actual}`.replace(CONECTOR_COLGANTE, '').slice(1).replace(/[\s,;:—–-]+$/, '');
    if (siguiente === actual) break;
    actual = siguiente;
  }
  return actual;
}

function nombreDeAcuerdo(fragmentos) {
  let texto = '';
  fragmentos.forEach((fragmento, indice) => {
    // La etiqueta del tipo de línea («Acuerdo:») no es parte de lo acordado.
    if (indice === 0 && fragmento.tipo === 'negrita' && /:\s*$/.test(fragmento.texto)) return;
    // Una actividad o entregable que la frase completa («#Terminar la
    // codificación de la base») es parte del nombre, no solo su lugar (U15 del
    // loop de ingreso).
    const siguiente = fragmentos[indice + 1];
    if (fragmento.tipo === 'referencia' && ['macro', 'micro', 'entregable'].includes(fragmento.clase)
      && siguiente?.tipo === 'texto' && CONTINUA_LA_FRASE.test(siguiente.texto)) {
      texto += fragmento.texto;
      return;
    }
    if (fragmento.tipo === 'referencia' && PIEZAS_QUE_NO_VAN_AL_NOMBRE.has(fragmento.clase)) {
      texto = `${sinConectorAlFinal(texto)} `;
      return;
    }
    texto += fragmento.tipo === 'texto' && fragmentos[indice + 1]?.clase === 'fecha'
      ? fragmento.texto.replace(DIA_DICHO, ' ')
      : fragmento.texto;
  });
  const limpio = sinConectorAlFinal(texto
    .replace(/^\s*-\s*\[[ xX]\]\s*/, '')
    .replace(/^\s*[-*]\s+/, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;.])/g, '$1')
    .replace(/^[\s,;:—–-]+/, ''));
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : '';
}

// El nombre que propone la app para lo que nace de una nota (dueño, 1 oct: «que
// termine en 30sept es algo que yo escribí, pero ¿necesita estar allí?»). La
// fecha, la persona y la hora ya van en sus campos; el nombre queda con la
// acción: sin fechas escritas a mano («30sept», «para el 30 set», «mañana»),
// sin la hora si se pide, sin relleno al inicio («Queda pendiente», «Hay que»)
// y sin punto final. El dueño lo puede ajustar antes de crear.
const RELLENO_INICIAL = /^(?:(?:queda(?:n)?|qued[oó])\s+pendiente(?:s)?(?:\s+(?:que|de))?|pendiente(?:s)?\s*:|falta(?:n)?(?:\s+que)?|hay\s+que|(?:tenemos|tiene|tienen|tengo)\s+que|se\s+debe(?:n)?|debe(?:mos|n)?|tiene(?:n)?(?:\s+hasta)?\s+para|va(?:n)?\s+a|se\s+compromete(?:n)?\s+a|queda(?:n)?\s+en|(?:adicionalmente|además|ademas|pero|en\s+paralelo|con\s+ello|luego|después|despues|y|de\s+tal\s+(?:forma|manera)\s+que|para\s+luego|una\s+vez\s+que),?)\s+/i;
// Lo que sobra en un nombre del plan (loop de ingreso, U6): la hora límite
// dicha (va en su campo), paréntesis vacíos tras quitar una fecha, «entre y»
// cuando se quitaron las dos fechas y «el día» suelto al final.
const MOMENTO_DICHO = /\s*(?:\bhasta\s+)?\b(?:a\s+primera\s+hora|al\s+medio\s?d[ií]a|al\s+mediod[ií]a|por\s+la\s+mañana|en\s+la\s+mañana|al\s+final\s+del\s+d[ií]a|al\s+inicio)\b/gi;
// Un nombre largo se corta en la primera cláusula que sigue: «Preparar el
// material de campo y tenerlo finalizado para que…» es «Preparar el material
// de campo».
const CORTE_DE_CLAUSULA = /,\s|\s+y\s+(?=\p{L}+(?:ar|er|ir)(?:lo|la|los|las)?\b)|\s+y\s+ver\s|\s+para\s+que\s|\s+para\s+su\s|\s+que\s|\s+de\s+tal\s+forma\s/u;
const DIA_SUELTO_INICIAL = /^(?:hoy|pasado\s+mañana|pasado\s+manana|mañana|manana)\b[\s,]*/i;
const HORA_DICHA = /\s*(?:\ba\s+las\s+)?\b\d{1,2}(?:[:.]\d{2})?\s*(?:a\.?\s?m\.?|p\.?\s?m\.?|hrs?\b|h\b)|\s*\ba\s+las\s+\d{1,2}(?:[:.]\d{2})?\b/gi;
export function nombreLimpio(texto = '', { fechaNota = null, quitarHora = false } = {}) {
  let actual = String(texto).replace(/\s+/g, ' ').trim();
  if (quitarHora) actual = actual.replace(HORA_DICHA, ' ');
  // Las fechas escritas, de la última a la primera, con la palabra que las unía.
  if (fechaNota) {
    // Un paréntesis que da el plazo («(debería estar lista para el 15 de
    // octubre)») habla de la fecha, que va en su campo: sale entero (U30 del
    // loop del reporte del día).
    actual = actual.replace(/\s*\([^()]*\)/g, (parentesis) => (fechasDeTexto(parentesis, fechaNota).length ? ' ' : parentesis));
    for (const hallada of fechasDeTexto(actual, fechaNota).reverse()) {
      const antes = sinConectorAlFinal(actual.slice(0, hallada.inicio).replace(DIA_DICHO, ' '));
      actual = `${antes} ${actual.slice(hallada.fin)}`;
    }
  }
  actual = actual.replace(MOMENTO_DICHO, ' ').replace(/\s*\(\s*(?:para|de|el|la|del)?\s*\)/gi, ' ')
    .replace(/\s+entre\s+y\s+/gi, ' y ').replace(/\s+el\s+d[ií]a\s*$/i, '');
  let limpio = sinConectorAlFinal(actual.replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').trim())
    .replace(/^[\s,;:—–-]+/, '');
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    const siguiente = limpio.replace(DIA_SUELTO_INICIAL, '').replace(RELLENO_INICIAL, '');
    if (siguiente === limpio) break;
    limpio = siguiente;
  }
  if (limpio.length > 70) {
    const corte = limpio.slice(20).search(CORTE_DE_CLAUSULA);
    if (corte >= 0) limpio = limpio.slice(0, corte + 20);
  }
  limpio = limpio.replace(/[\s.…]+$/, '').replace(/[\s,;:—–-]+$/, '').trim();
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : '';
}

// Compara nombres sin tildes, mayúsculas ni espacios de más: «Revisar  la
// base» y «revisar la Base» son la misma actividad.
export const nombreComparable = (nombre) => sinTildes(nombre).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Una línea que solo nombra una macro o micro que ya existe (#) y una fecha
// ($), con a lo más un verbo de cambio («Pasar #Campo al $20 oct», «#Informe
// $3 nov»), no es trabajo nuevo: es su nueva fecha. En una macro, la fecha
// dicha es su nuevo fin; si queda antes del inicio, la macro entera se corre
// con la misma duración. En una micro, es su nuevo día.
const VERBOS_DE_CAMBIO = /^(?:(?:se\s+)?(?:mover|mueve|mueven|movemos|pasar|pasa|pasan|pasamos|reprogramar|reprograma|reprograman|reprogramamos|postergar|posterga|postergan|postergamos|adelantar|adelanta|adelantan|adelantamos|correr|corre|corren|corremos|cambiar|cambia|confirmar|confirma|confirmamos|queda|quedo|termina|terminar|cierra|cerrar|va|nueva|entrega|entregar))?(?:\s+(?:la|el))?(?:\s+(?:fecha|fin|entrega|cierre))?(?:\s+(?:de|para))?$/;

// Lo que queda alrededor del verbo al leer «pasa al lunes», «se posterga al
// viernes 23»: artículos, días y números no cambian lo que se dice.
const sinRelleno = (texto) => texto
  .replace(/\b(?:el|la|los|las|al|a|para|hasta|ya)\b/g, ' ')
  .replace(/\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|manana)\b|\d+/g, ' ')
  .replace(/\s+/g, ' ').trim();

// Una actividad del plan que la nota da por terminada («Ya se terminó la
// #limpieza», «La #codificación quedó lista»): se propone marcarla hecha
// (U9b del loop de ingreso).
const VERBOS_DE_HECHO = /^(?:(?:ya\s+)?(?:se\s+)?(?:termino|terminaron|completo|completaron|cerro|cerraron|culmino|culminaron|hizo)|(?:quedo|quedaron|esta|estan|ya\s+esta)\s+list[oa]s?|terminamos|completamos|culminamos)(?:\s|$)/;
function propuestaDeHecha(fragmentos, primera, macros, micros, indice) {
  const refMicro = primera('micro');
  const refMacro = primera('macro');
  const micro = refMicro && micros.get(refMicro.valor);
  const macro = !micro && refMacro && macros.get(refMacro.valor);
  const actividad = micro || macro;
  if (!actividad || actividad.estado === 'hecha') return null;
  const sinEtiqueta = fragmentos.filter((f) => !(f.tipo === 'negrita' && /:\s*$/.test(f.texto)));
  // El verbo al inicio y, a lo más, unas palabras que acompañan al nombre
  // («la etapa de #Encuestas»).
  const dicho = sinRelleno(sinTildes(nombreDeAcuerdo(sinEtiqueta)));
  const verbo = dicho.match(VERBOS_DE_HECHO)?.[0] ?? null;
  if (!verbo || dicho.slice(verbo.length).trim().split(/\s+/).filter(Boolean).length > 3) return null;
  return {
    id: `linea-${indice}`, linea: indice, tipo: 'hecha',
    kind: micro ? 'micro' : 'macro', actividadId: actividad.id, nombre: actividad.nombre,
    macroId: micro ? actividad.macroId : actividad.id, etapaId: actividad.etapaId ?? null,
    responsableId: null,
    responsableIds: Array.isArray(actividad.responsableIds) && actividad.responsableIds.length
      ? actividad.responsableIds : [actividad.responsableId].filter(Boolean),
    faltan: [],
  };
}

function propuestaDeMoverFecha(fragmentos, primera, macros, micros, indice) {
  const fecha = primera('fecha');
  if (!fecha?.valor) return null;
  const refMicro = primera('micro');
  const refMacro = primera('macro');
  const micro = refMicro && micros.get(refMicro.valor);
  const macro = !micro && refMacro && macros.get(refMacro.valor);
  const actividad = micro || macro;
  if (!actividad) return null;
  // Sin la etiqueta del tipo de línea («Acuerdo:»), vaya donde vaya.
  const sinEtiqueta = fragmentos.filter((f) => !(f.tipo === 'negrita' && /:\s*$/.test(f.texto)));
  const resto = sinTildes(nombreDeAcuerdo(sinEtiqueta));
  if (!VERBOS_DE_CAMBIO.test(resto) && !VERBOS_DE_CAMBIO.test(sinRelleno(resto))) return null;
  const base = {
    id: `linea-${indice}`,
    linea: indice,
    tipo: 'mover',
    kind: micro ? 'micro' : 'macro',
    actividadId: actividad.id,
    nombre: actividad.nombre,
    macroId: micro ? actividad.macroId : actividad.id,
    etapaId: actividad.etapaId ?? null,
    responsableId: null,
    faltan: [],
  };
  if (micro) {
    return { ...base, antes: { inicio: actividad.fecha, fin: actividad.fecha, dias: actividad.dias ?? 1 }, inicio: fecha.valor, fin: fecha.valor, dias: actividad.dias ?? 1 };
  }
  // Dos fechas en la línea («#Campo del $1 oct al $20 oct»): el rango nuevo.
  const fechas = fragmentos.filter((f) => f.tipo === 'referencia' && f.clase === 'fecha' && f.valor).map((f) => f.valor);
  if (fechas.length >= 2) {
    const [inicio, fin] = [fechas[0], fechas[1]].sort();
    return { ...base, antes: { inicio: actividad.inicio, fin: actividad.fin }, inicio, fin, dias: null };
  }
  const fin = fecha.valor;
  const duracion = actividad.inicio && actividad.fin ? diasEntreIso(actividad.inicio, actividad.fin) : 0;
  const inicio = actividad.inicio && actividad.inicio <= fin ? actividad.inicio : sumarDiasIso(fin, -duracion);
  return { ...base, antes: { inicio: actividad.inicio, fin: actividad.fin }, inicio, fin, dias: null };
}

const diaUtc = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const diasEntreIso = (a, b) => Math.round((diaUtc(b) - diaUtc(a)) / 86400000);
const sumarDiasIso = (iso, dias) => new Date(diaUtc(iso) + dias * 86400000).toISOString().slice(0, 10);

// `fechaNota`: el día en que se escribió la nota; ancla «esta semana» a su
// viernes, igual que los compromisos.
export function propuestasDeAcuerdos(texto = '', data = {}, hoy, { fechaNota = hoy } = {}) {
  const macros = new Map((data.macros ?? []).map((macro) => [macro.id, macro]));
  const micros = new Map((data.micros ?? []).map((micro) => [micro.id, micro]));
  // La última línea que propuso algo: «Con ello…» o «De tal forma que…» la
  // siguen (U7 del loop de ingreso).
  let lineaAnterior = null;
  // Un ítem bajo «### Decisiones» se lee como su línea «Decisión:».
  return expandirSecciones(texto).split('\n').flatMap((linea, indice) => {
    const fragmentos = fragmentosInline(linea);
    const piezas = fragmentos.filter((fragmento) => fragmento.tipo === 'referencia');
    const primera = (clase) => piezas.find((pieza) => pieza.clase === clase) ?? null;
    const accion = primera('accion');
    const persona = primera('persona');
    const fecha = primera('fecha');
    const plazo = primera('plazo');
    const colectivo = primera('responsable');
    const etiqueta = sinTildes(linea.match(ETIQUETA_DE_LINEA)?.[1] ?? '');
    // Cumplido (casilla marcada, «Listo», «Verificado») o pasado a otra
    // reunión: ya no es algo por hacer.
    if (/^\s*[-*]\s+\[[xX]\]/.test(linea)) return [];
    const cierre = leerCierre(primera('estado')?.valor);
    if (cierre?.cierra || cierre?.valor === 'arrastrado') return [];
    const mover = propuestaDeMoverFecha(fragmentos, primera, macros, micros, indice);
    if (mover) return [mover];
    const hecha = propuestaDeHecha(fragmentos, primera, macros, micros, indice);
    if (hecha) return [hecha];
    if (etiqueta && LINEAS_QUE_INFORMAN.has(etiqueta)) return [];
    if (etiqueta && !accion) return [];
    // En un pendiente abierto, una fecha escrita a mano también lo compromete.
    const escrita = fecha || plazo ? null : fechaEscrita(fragmentos, fechaNota);
    const pendienteAbierto = /^\s*[-*]\s+\[ \]/.test(linea);
    if (!accion && !persona && !fecha && !plazo && !colectivo && !(pendienteAbierto && escrita)) return [];
    const nombre = nombreLimpio(nombreDeAcuerdo(fragmentos), { fechaNota });
    if (!nombre) return [];
    const micro = primera('micro');
    const macroNombrada = primera('macro');
    const macroId = (micro && micros.get(micro.valor)?.macroId)
      || (macroNombrada && macros.has(macroNombrada.valor) ? macroNombrada.valor : null);
    const tipo = macroId ? 'micro' : 'macro';
    // Sin día, «esta semana» es su viernes; los demás plazos no inventan fecha.
    const fin = fecha?.valor
      ?? ((plazo?.valor ?? escrita?.valor) === 'esta-semana' ? viernesDeLaSemana(fechaNota) : null)
      ?? (escrita?.clase === 'fecha' ? escrita.valor : null);
    const responsableColectivo = persona ? null : colectivo?.valor ?? null;
    // La hora límite y la espera dichas en la línea viajan al plan (U6).
    const plano = textoPlano(linea.replace(/@\[[^\]\n]*\]\(estado:[^)\n]*\)/g, ''), { unaLinea: true });
    const momento = momentoDeTexto(plano);
    const espera = cierre?.valor === 'esperando'
      ? esperaEnTexto(plano, { equipo: (data.responsables ?? []).map((item) => item?.nombre).filter(Boolean) })
      : null;
    const propuesta = {
      id: `linea-${indice}`,
      linea: indice,
      nombre,
      tipo,
      macroId,
      etapaId: macroId ? macros.get(macroId)?.etapaId ?? null : null,
      responsableId: persona?.valor ?? null,
      // Una micro dura un día: el que se dijo. Una macro va de hoy a la fecha
      // dicha; si la fecha ya pasó, empieza ese mismo día.
      inicio: tipo === 'micro' ? fin : (fin && hoy && fin < hoy ? fin : hoy ?? null),
      fin,
      dias: tipo === 'micro' ? 1 : null,
      ...(momento ? { momento } : {}),
      ...(espera ? { espera: { de: espera.de ?? '', que: nombre } } : {}),
      ...(lineaAnterior !== null && SIGUE_A_LA_ANTERIOR.test(sinTildes(plano)) ? { despuesDeLinea: lineaAnterior } : {}),
    };
    lineaAnterior = indice;
    const faltan = [
      !propuesta.fin && 'fecha',
      !propuesta.responsableId && responsableColectivo !== 'equipo' && 'responsable',
      tipo === 'macro' && 'fase',
    ].filter(Boolean);
    return [{ ...propuesta, ...(responsableColectivo ? { responsableColectivo } : {}), faltan }];
  });
}
