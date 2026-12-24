// Borrador del reporte de avance al cliente (tanda 7 del plan del equipo).
//
// El día que se configura en Ajustes del espacio (el de partida: viernes), la
// app arma, para un proyecto, un borrador en texto llano que coordinación
// revisa, edita y copia a su correo. La app nunca le escribe al cliente.
//
// Lleva solo lo que el cliente puede leer:
//   - el avance de campo por público (meta, efectivas y lo que falta);
//   - lo entregado en la semana y lo que ya tiene su conformidad;
//   - lo que está en revisión del cliente (entregado, sin conformidad);
//   - lo que viene, con la fecha COMPROMETIDA con el cliente (nunca la fecha
//     interna de trabajo);
//   - los cambios de fecha acordados en el cronograma oficial, con su motivo;
//   - lo que se espera del cliente (insumos y esperas a su nombre).
// Nunca lleva lo interno: responsables, carga, rondas y observaciones
// internas, entregables internos, presupuesto ni enlaces a correos.
//
// El texto sale de una plantilla que coordinación guarda una vez, con su tono
// y su cierre: {proyecto}, {cliente}, {semana}, {fecha}, {organizacion} y
// {avance} (el cuerpo que arma la app). Lógica pura.
import { addDays, entregableConConformidad, entregableEntregado, entregableNoAplica, fmtNumero, hoyISO } from './domain.js';
import { leerEspacio } from './espacio.js';
import { claseDe } from './revision.js';
import { esOficial } from './cronograma-oficial.js';
import { loQueEsperoDeOtros } from './esperas.js';
import { registrosDeCampo } from './operaciones/campo.js';
import { DIAS_LARGOS, MESES_LARGOS } from './selector-fecha.js';
import { diaDelRegistro } from './momento-dia.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const diaDe = (iso) => new Date(`${iso}T12:00:00`).getDay();
const sinTildes = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').trim();

// Cuánto hacia adelante se cuenta «lo que viene».
export const HORIZONTE_DIAS = 30;
const TOPE_PROXIMAS = 6;

export const PLANTILLA_REPORTE_CLIENTE = [
  'Estimados:',
  '',
  'Les compartimos el avance de {proyecto} de la semana {semana}.',
  '',
  '{avance}',
  '',
  'Quedamos atentos a sus comentarios.',
  '',
  'Saludos cordiales,',
  '{organizacion}',
].join('\n');

export const MARCAS_REPORTE_CLIENTE = Object.freeze(['proyecto', 'cliente', 'semana', 'fecha', 'organizacion', 'avance']);

// «12 de diciembre»; con año si no es el del reporte.
export function fechaEnPalabras(iso, anioBase = null) {
  if (!ISO.test(iso ?? '')) return '';
  const [anio, mes, dia] = iso.split('-').map(Number);
  return `${dia} de ${MESES_LARGOS[mes - 1]}${anioBase && anio !== anioBase ? ` de ${anio}` : ''}`;
}

// «del 7 al 11 de diciembre», «del 29 de diciembre al 2 de enero».
export function semanaEnPalabras(desde, hasta) {
  const [, mesA, diaA] = desde.split('-').map(Number);
  const [anioB, mesB, diaB] = hasta.split('-').map(Number);
  const anioA = Number(desde.slice(0, 4));
  if (anioA !== anioB) return `del ${fechaEnPalabras(desde)} de ${anioA} al ${fechaEnPalabras(hasta)} de ${anioB}`;
  if (mesA === mesB) return `del ${diaA} al ${diaB} de ${MESES_LARGOS[mesB - 1]}`;
  return `del ${fechaEnPalabras(desde)} al ${fechaEnPalabras(hasta)}`;
}

// La fecha del reporte: la próxima vez que llega el día configurado (hoy, si
// hoy es ese día). La semana que cuenta son los siete días que terminan ahí.
export function semanaDelReporte(data, hoy = hoyISO()) {
  const { dia } = leerEspacio(data).reporteCliente;
  let fecha = hoy;
  for (let i = 0; i < 7; i += 1) {
    const candidata = addDays(hoy, i);
    if (diaDe(candidata) === dia) { fecha = candidata; break; }
  }
  return { fecha, desde: addDays(fecha, -6), hasta: fecha, dia: DIAS_LARGOS[dia] };
}

// La fecha que se le dice al cliente: la comprometida. Un entregable sin
// actividad que lo produzca guarda su compromiso en su propia fecha (así lo
// anota «Lo que entregamos»). Uno unido a una macro o micro sin comprometida
// no tiene fecha para el cliente: no se inventa con la fecha de trabajo.
export function fechaParaElCliente(entregable) {
  if (!entregable || entregable.porDefinir) return null;
  if (ISO.test(entregable.fechaComprometida ?? '')) return entregable.fechaComprometida;
  if (!entregable.macroId && !entregable.microId && ISO.test(entregable.fecha ?? '')) return entregable.fecha;
  return null;
}

const enSemana = (valor, { desde, hasta }) => {
  const dia = diaDelRegistro(valor);
  return ISO.test(dia) && dia >= desde && dia <= hasta;
};

// Cuándo quedó entregado: la última transición a «entregado».
function entregadoEl(entregable) {
  const t = lista(entregable.transiciones).filter((x) => x?.a === 'entregado').at(-1);
  return diaDelRegistro(t?.fecha) || null;
}

// ── Campo ───────────────────────────────────────────────────────────────
// Una fila por público (segmento) y el total con la meta y lo que falta,
// todo hasta la fecha del reporte.
export function campoDelReporte(proyecto, hasta) {
  const registros = registrosDeCampo(proyecto).filter((r) => r.fecha <= hasta);
  const meta = Number.isFinite(proyecto?.campo?.meta) && proyecto.campo.meta > 0 ? proyecto.campo.meta : null;
  if (!registros.length && !meta) return null;
  const unidad = proyecto?.campo?.unidad?.trim() || 'efectivas';
  const porPublico = new Map();
  for (const r of registros) {
    const nombre = r.segmento?.trim();
    if (!nombre) continue;
    const clave = sinTildes(nombre);
    const fila = porPublico.get(clave) ?? { publico: nombre, efectivas: 0 };
    fila.efectivas += r.efectivas;
    porPublico.set(clave, fila);
  }
  const efectivas = registros.reduce((s, r) => s + r.efectivas, 0);
  return {
    unidad,
    filas: [...porPublico.values()].sort((a, b) => a.publico.localeCompare(b.publico, 'es')),
    total: { efectivas, meta, falta: meta ? Math.max(0, meta - efectivas) : null },
  };
}

function lineasDeCampo(campo) {
  if (!campo) return [];
  const { unidad, filas, total } = campo;
  const lineas = filas.map((f) => `- ${f.publico}: ${fmtNumero(f.efectivas)} ${unidad}`);
  const totalTexto = total.meta
    ? `- Total: ${fmtNumero(total.efectivas)} de ${fmtNumero(total.meta)} ${unidad}${total.falta ? `. Faltan ${fmtNumero(total.falta)}` : '. Meta cumplida'}`
    : `- Total: ${fmtNumero(total.efectivas)} ${unidad}`;
  return [...lineas, totalTexto];
}

// ── Cambios de fecha acordados ─────────────────────────────────────────
const CAMPOS_FECHA = new Set(['fin', 'fecha']);

function cambiosAcordados(data, proyecto, semana, anio) {
  const salida = [];
  // Entregables al cliente sin actividad: su propio registro de cambios.
  for (const e of lista(proyecto.entregables)) {
    if (claseDe(e) !== 'cliente' || entregableNoAplica(e)) continue;
    // Sus cambios son de su fecha guardada: si la comprometida es otra, esa
    // fecha es de trabajo y no se le cuenta al cliente.
    if (e.fechaComprometida && e.fechaComprometida !== e.fecha) continue;
    for (const c of lista(e.cambiosFecha)) {
      if (!c?.motivo || !enSemana(c.fecha, semana)) continue;
      salida.push({ en: c.fecha, texto: `${e.nombre}: pasó del ${fechaEnPalabras(c.de, anio)} al ${fechaEnPalabras(c.a, anio)}. ${c.motivo}` });
    }
  }
  // Actividades del cronograma oficial: cambios de fin con su motivo.
  for (const [kind, coleccion] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const actividad of lista(coleccion)) {
      if (actividad.proyectoId !== proyecto.id || !esOficial(actividad, { proyecto, kind })) continue;
      for (const entrada of lista(actividad.historial)) {
        if (!entrada?.motivo || !enSemana(entrada.cuando, semana)) continue;
        const cambio = lista(entrada.cambios).find((c) => CAMPOS_FECHA.has(c?.campo) && ISO.test(c.de ?? '') && ISO.test(c.a ?? ''));
        if (!cambio) continue;
        salida.push({ en: entrada.cuando, texto: `${actividad.nombre}: pasó del ${fechaEnPalabras(cambio.de, anio)} al ${fechaEnPalabras(cambio.a, anio)}. ${entrada.motivo}` });
      }
    }
  }
  return salida.sort((a, b) => String(a.en).localeCompare(String(b.en))).map((c) => c.texto.replace(/\s+/g, ' ').trim());
}

// ── Lo que se espera del cliente ───────────────────────────────────────
function esperasDelCliente(data, proyecto, hoy, anio) {
  const cliente = sinTildes(proyecto.cliente);
  return loQueEsperoDeOtros(data, hoy)
    .filter((e) => e.proyectoId === proyecto.id)
    // Un insumo sin «de quién» se asume del cliente; con uno, solo si nombra al
    // cliente (no se le pide al cliente lo que debe un proveedor).
    .filter((e) => e.kind !== 'compromiso' && (
      (e.kind === 'insumo' && !e.de)
      || (e.de && ((cliente && sinTildes(e.de) === cliente) || /\bcliente\b/.test(sinTildes(e.de))))))
    .map((e) => {
      const para = e.hasta ? ` (lo necesitamos para el ${fechaEnPalabras(e.hasta, anio)})` : '';
      return `${e.que || 'Una respuesta'}${para}`;
    });
}

// El borrador: secciones con sus líneas, el cuerpo {avance} y el texto final.
export function reporteCliente(data, proyectoId, { hoy = hoyISO(), semana: semanaPedida = null } = {}) {
  const proyecto = lista(data?.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto) return null;
  const espacio = leerEspacio(data);
  const semana = semanaPedida ?? semanaDelReporte(data, hoy);
  const anio = Number(semana.hasta.slice(0, 4));
  const alCliente = lista(proyecto.entregables).filter((e) => claseDe(e) === 'cliente' && !entregableNoAplica(e));

  const entregados = alCliente
    .filter((e) => entregableEntregado(e) && enSemana(entregadoEl(e), semana))
    .map((e) => `${e.nombre}, entregado el ${fechaEnPalabras(entregadoEl(e), anio)}`);
  const conformes = alCliente
    .filter((e) => entregableConConformidad(e) && enSemana(e.conformidad.en, semana))
    .map((e) => `${e.nombre}, con su conformidad del ${fechaEnPalabras(diaDelRegistro(e.conformidad.en), anio)}`);
  const enRevision = alCliente
    // Entregado antes de esta semana (lo entregado después no existía aún).
    .filter((e) => entregableEntregado(e) && !entregableConConformidad(e) && !enSemana(entregadoEl(e), semana)
      && (!entregadoEl(e) || entregadoEl(e) <= semana.hasta))
    .map((e) => (entregadoEl(e) ? `${e.nombre}, entregado el ${fechaEnPalabras(entregadoEl(e), anio)}` : e.nombre));
  const limite = addDays(semana.hasta, HORIZONTE_DIAS);
  const pendientes = alCliente.filter((e) => !entregableEntregado(e));
  const conFecha = pendientes
    .map((e) => ({ e, fecha: fechaParaElCliente(e) }))
    // También lo que se entrega entre hoy y el día del reporte.
    .filter((x) => x.fecha && (x.fecha > semana.hasta || x.fecha >= hoy))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const proximas = (conFecha.filter((x) => x.fecha <= limite).length ? conFecha.filter((x) => x.fecha <= limite) : conFecha.slice(0, 1))
    .slice(0, TOPE_PROXIMAS)
    .map((x) => `${x.e.nombre}: ${fechaEnPalabras(x.fecha, anio)}`);
  const porDefinir = pendientes.filter((e) => e.porDefinir).map((e) => `${e.nombre}: fecha por definir`);

  const campo = campoDelReporte(proyecto, semana.hasta);
  const secciones = [
    { id: 'campo', titulo: `Avance de campo al ${fechaEnPalabras(semana.hasta, anio)}`, lineas: lineasDeCampo(campo) },
    { id: 'entregado', titulo: 'Entregado esta semana', lineas: [...entregados, ...conformes] },
    { id: 'revision', titulo: 'En su revisión', lineas: enRevision },
    { id: 'proximo', titulo: 'Próximas entregas', lineas: [...proximas, ...porDefinir] },
    { id: 'cambios', titulo: 'Cambios de fecha acordados', lineas: cambiosAcordados(data, proyecto, semana, anio) },
    { id: 'esperamos', titulo: 'Pendientes de su parte', lineas: esperasDelCliente(data, proyecto, hoy, anio) },
  ].filter((s) => s.lineas.length);
  const avance = secciones.length
    ? secciones.map((s) => [s.titulo, ...s.lineas.map((l) => (l.startsWith('- ') ? l : `- ${l}`))].join('\n')).join('\n\n')
    : 'Esta semana no hubo entregas ni cambios en el cronograma acordado.';

  const valores = {
    proyecto: proyecto.nombre ?? '',
    cliente: proyecto.cliente ?? '',
    semana: semanaEnPalabras(semana.desde, semana.hasta),
    fecha: fechaEnPalabras(semana.hasta),
    organizacion: espacio.organizacion,
    avance,
  };
  const texto = (espacio.reporteCliente.plantilla.trim() ? espacio.reporteCliente.plantilla : PLANTILLA_REPORTE_CLIENTE)
    .replace(/\{(\w+)\}/g, (marca, clave) => (Object.hasOwn(valores, clave) ? valores[clave] : marca))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return {
    proyectoId: proyecto.id,
    semana,
    asunto: `Avance de ${valores.proyecto}: semana ${valores.semana}`,
    secciones,
    campo,
    avance,
    texto,
  };
}
