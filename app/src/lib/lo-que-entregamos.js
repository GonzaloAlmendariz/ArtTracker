// «Lo que entregamos» (tanda 3 del plan del equipo): la lista de lo que el
// proyecto promete entregar, anotada al crear o aprobar el proyecto, antes que
// el cronograma. La lista dice qué se entrega; el cronograma, cómo se llega.
//
// Cada fila es un entregable de siempre (proyecto.entregables) con campos
// propios de la lista:
//   enLista           true: se anotó en la lista
//   clase             'cliente' | 'interno' (el campo de siempre del ciclo de
//                     revisión: «para quién» es su clase)
//   tipo              id de un tipo de Ajustes del espacio (tiposEntregable)
//   referencia        a la propuesta o los términos de referencia («Producto 2»)
//   porDefinir        true mientras su fecha no está definida (la fecha
//                     guardada es provisional: el cierre del proyecto)
//   fechaComprometida la fecha prometida al cliente, aparte del fin de la
//                     actividad que lo produce (tanda 4 la usa para avisar)
//
// Un entregable sin macro ni micro sale como «Sin actividad que lo produzca»
// y se une a una o se crea la macro que lo produce. Se mantiene la regla: una
// macro con micros no recibe entregables. Lógica pura: (data) => data.
import { esFrente } from './frentes.js';
import { diasLaborables, fmtCorto, hoyISO, macroTieneMicros, rangoMicro, uid } from './domain.js';
import { anioCercano, MES_DE, MES_PATRON } from './fechas-naturales.js';
import { leerEspacio } from './espacio.js';
import { proyectoAprobado, proyectoFinalizado } from './project-lifecycle.js';
import { addMacro, crearSerieDeEntregas } from './mutators.js';
import { claseDe } from './revision.js';
import { fechasDeSerie } from './serie-entregas.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v, max = 160) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const sinTildes = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
export const PARA_QUIEN = Object.freeze([
  Object.freeze({ id: 'cliente', nombre: 'Cliente' }),
  Object.freeze({ id: 'interno', nombre: 'Interno' }),
]);

// ---------------------------------------------------------------- pegar
// Una línea por entregable, como viene en la propuesta:
//   «Producto 2: Informe final, 15/03/2027»
//   «- Base de datos depurada (interno)»
//   «3. Reporte de avance – por definir»
const VINETA = /^\s*(?:[-*•·–]|\d{1,2}[.)])\s+/;
const REFERENCIA = /^\s*((?:producto|entregable|prod\.?|p)\s*n?[°º.]?\s*\d{1,2})\s*[:.\-–—)]\s*/i;
const FECHA_FIN = /[\s,;:\-–—(]+(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\)?\s*$/;
const ISO_FIN = /[\s,;:\-–—(]+(\d{4}-\d{2}-\d{2})\)?\s*$/;
// «Informe final, 15 de marzo de 2027», «Base de datos (20 ene)».
let fechaConMes = null;
const FECHA_CON_MES = () => (fechaConMes ??= new RegExp(`[\\s,;:\\-–—(]+(?:(?:el|para el|al)\\s+)?(\\d{1,2})[º°]?\\s+(?:de\\s+)?(${MES_PATRON})\\.?(?:,?\\s+(?:del?\\s+)?(\\d{4}))?\\)?\\s*$`));
const POR_DEFINIR = /[\s,;:\-–—(]+(?:fecha\s+)?por\s+definir\)?\s*$/i;
const INTERNO = /\s*\((?:interno|uso interno)\)\s*|\s*[-–—,]\s*interno\s*$/i;

const PISTAS_TIPO = [
  ['instrumento', /instrumento|cuestionario|guia de|encuesta\b|formulario/],
  ['base-de-datos', /\bbase\b|base de datos|bbdd|dataset/],
  ['reporte-de-avance', /reporte.*(?:avance|semana|quincena|mes)|avance (?:de|del) campo|\b(?:semanal|quincenal|mensual)/],
  ['presentacion', /presentacion|exposicion|taller de resultados/],
  ['informe', /informe|documento final|resultados/],
];

export function tipoSugerido(data, nombre) {
  const tipos = leerEspacio(data).tiposEntregable;
  const n = sinTildes(nombre);
  for (const [id, re] of PISTAS_TIPO) if (re.test(n) && tipos.some((t) => t.id === id)) return id;
  return null;
}

const isoDe = (anio, mes, dia) => `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
// Sin año, el que la deja entre hoy y la fecha final del proyecto. Si ninguno
// cabe ahí, el más cercano.
function anioDeEntrega(dia, mes, hoy, fechaFinal) {
  const este = Number(hoy.slice(0, 4));
  const ultimo = ISO.test(fechaFinal ?? '') ? Number(fechaFinal.slice(0, 4)) : este - 1;
  for (let a = este; a <= ultimo; a += 1) {
    const fecha = isoDe(a, mes, dia);
    if (fecha >= hoy && fecha <= fechaFinal) return a;
  }
  return anioCercano(hoy, Number(mes), Number(dia)) ?? este;
}

const fechaDe = (dia, mes, anio, { hoy, fechaFinal } = {}) => {
  const a = anio ? (anio.length === 2 ? `20${anio}` : anio) : anioDeEntrega(dia, mes, hoy, fechaFinal);
  const iso = isoDe(a, mes, dia);
  const fecha = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== iso ? null : iso;
};

export function leerLineasEntregables(textoPegado, { data = null, hoy = hoyISO(), fechaFinal = null } = {}) {
  return String(textoPegado ?? '').normalize('NFC').split(/\r?\n/).flatMap((cruda) => {
    let linea = cruda.replace(VINETA, '').trim();
    if (!linea) return [];
    let referencia = '';
    const ref = linea.match(REFERENCIA);
    if (ref) {
      referencia = ref[1].replace(/\s+/g, ' ').replace(/^(?:prod\.?|p)(?=\s*n?[°º.]?\s*\d)/i, 'Producto ').replace(/\s+/g, ' ');
      referencia = referencia.charAt(0).toUpperCase() + referencia.slice(1);
      linea = linea.slice(ref[0].length);
    }
    let paraQuien = 'cliente';
    if (INTERNO.test(linea)) {
      paraQuien = 'interno';
      linea = linea.replace(INTERNO, ' ').trim();
    }
    let fecha = null;
    const iso = linea.match(ISO_FIN);
    const corta = !iso && linea.match(FECHA_FIN);
    const conMes = !iso && !corta && sinTildes(linea).match(FECHA_CON_MES());
    const isoValida = iso && fechaDe(iso[1].slice(8, 10), iso[1].slice(5, 7), iso[1].slice(0, 4));
    if (isoValida) {
      fecha = isoValida;
      linea = linea.slice(0, iso.index);
    } else if (corta) {
      fecha = fechaDe(corta[1], corta[2], corta[3], { hoy, fechaFinal });
      if (fecha) linea = linea.slice(0, corta.index);
    } else if (conMes) {
      fecha = fechaDe(conMes[1], MES_DE.get(conMes[2]), conMes[3], { hoy, fechaFinal });
      if (fecha) linea = linea.slice(0, conMes.index);
    } else if (POR_DEFINIR.test(linea)) {
      linea = linea.replace(POR_DEFINIR, '');
    }
    const nombre = texto(linea.replace(/[\s,;:\-–—]+$/, ''), 120);
    if (!nombre) return [];
    return [{ nombre, referencia, paraQuien, fecha, tipo: data ? tipoSugerido(data, nombre) : null }];
  });
}

// ---------------------------------------------------------------- anotar
const proyectoEditable = (d, proyectoId) => {
  const p = lista(d?.proyectos).find((x) => x.id === proyectoId);
  return p && !proyectoFinalizado(p) ? p : null;
};

// La fecha provisional de lo que está «por definir»: el cierre del proyecto
// o, si no tiene, hoy. Nunca se muestra; la lista dice «Por definir».
const fechaProvisional = (proyecto, hoy) => (ISO.test(proyecto?.deadline ?? '') ? proyecto.deadline : hoy);

const cambiarEntregables = (d, proyectoId, fn) => ({
  ...d,
  proyectos: d.proyectos.map((p) => (p.id === proyectoId ? { ...p, entregables: fn(lista(p.entregables)) } : p)),
});

function filaLimpia(d, fila) {
  const tipos = leerEspacio(d).tiposEntregable;
  return {
    nombre: texto(fila?.nombre, 120),
    paraQuien: fila?.paraQuien === 'interno' ? 'interno' : 'cliente',
    tipo: tipos.some((t) => t.id === fila?.tipo) ? fila.tipo : null,
    referencia: texto(fila?.referencia, 80),
    fecha: ISO.test(fila?.fecha ?? '') ? fila.fecha : null,
  };
}

// «Para quién» se guarda como la clase del entregable, que ya usan la
// anticipación y las ventanas de revisión.
export const paraQuienDe = (entregable) => claseDe(entregable);
const camposDeLista = (f) => ({
  enLista: true,
  clase: f.paraQuien,
  ...(f.tipo ? { tipo: f.tipo } : {}),
  ...(f.referencia ? { referencia: f.referencia } : {}),
});

export const anotarEntregables = ({ proyectoId, filas, hoy }) => (d) => {
  const proyecto = proyectoEditable(d, proyectoId);
  if (!proyecto) return d;
  const nuevos = lista(filas).map((fila) => filaLimpia(d, fila)).filter((f) => f.nombre).map((f) => ({
    id: uid('d'),
    nombre: f.nombre,
    fecha: f.fecha ?? fechaProvisional(proyecto, hoy),
    estado: 'pendiente',
    ...camposDeLista(f),
    ...(f.fecha ? {} : { porDefinir: true }),
    ...(f.fecha && f.paraQuien === 'cliente' ? { fechaComprometida: f.fecha } : {}),
  }));
  if (!nuevos.length) return d;
  return cambiarEntregables(d, proyectoId, (actuales) => [...actuales, ...nuevos]);
};

// Editar lo propio de la lista. La fecha solo se edita aquí mientras no tiene
// actividad: con actividad, la fecha es el fin de esa actividad.
export const editarDeLaLista = ({ proyectoId, entregableId, cambios }) => (d) => {
  if (!proyectoEditable(d, proyectoId)) return d;
  const proyecto = lista(d.proyectos).find((p) => p.id === proyectoId);
  const c = cambios ?? {};
  return cambiarEntregables(d, proyectoId, (actuales) => actuales.map((e) => {
    if (e.id !== entregableId) return e;
    const previo = { nombre: e.nombre, paraQuien: paraQuienDe(e), tipo: e.tipo, referencia: e.referencia, fecha: e.porDefinir ? null : e.fecha };
    const f = filaLimpia(d, { ...previo, ...c });
    const siguiente = { ...e, ...camposDeLista(f) };
    if (!f.tipo) delete siguiente.tipo;
    if (!f.referencia) delete siguiente.referencia;
    if (f.nombre) siguiente.nombre = f.nombre;
    if ('fecha' in c && !e.macroId && !e.microId) {
      if (f.fecha) {
        // Mover una fecha ya definida queda en su historial, como en el editor de siempre.
        if (!e.porDefinir && e.fecha !== f.fecha) {
          siguiente.cambiosFecha = [...lista(e.cambiosFecha), { de: e.fecha, a: f.fecha, fecha: new Date().toISOString() }];
        }
        siguiente.fecha = f.fecha;
        delete siguiente.porDefinir;
      } else {
        siguiente.fecha = fechaProvisional(proyecto, e.fecha);
        siguiente.porDefinir = true;
      }
    }
    if ('fecha' in c || 'paraQuien' in c) {
      const fecha = siguiente.porDefinir ? null : (e.fechaComprometida && (e.macroId || e.microId) ? e.fechaComprometida : siguiente.fecha);
      if (fecha && f.paraQuien === 'cliente') siguiente.fechaComprometida = fecha;
      else delete siguiente.fechaComprometida;
    }
    return siguiente;
  }));
};

// El tipo decide la pauta de revisión. Sirve para varios a la vez: el nombre
// lo propone y se acepta de un toque.
export const fijarTipo = ({ proyectoId, entregableIds, tipo }) => (d) => {
  if (!proyectoEditable(d, proyectoId) || (tipo && !leerEspacio(d).tiposEntregable.some((t) => t.id === tipo))) return d;
  const ids = new Set(lista(entregableIds));
  const cambia = (e) => ids.has(e.id) && (e.tipo ?? null) !== (tipo ?? null);
  if (!lista(lista(d.proyectos).find((p) => p.id === proyectoId)?.entregables).some(cambia)) return d;
  return cambiarEntregables(d, proyectoId, (actuales) => actuales.map((e) => {
    if (!cambia(e)) return e;
    const { tipo: _t, ...resto } = e;
    return tipo ? { ...resto, tipo } : resto;
  }));
};

// Los que no tienen tipo y su nombre lo dice, juntos por tipo: primero el grupo
// más grande. Lo cerrado ya no se revisa.
export function tiposPorProponer(data, entregables) {
  const grupos = new Map();
  for (const e of lista(entregables)) {
    if (e.tipo || e.noAplica || e.estado === 'entregado') continue;
    const tipo = tipoSugerido(data, e.nombre);
    if (tipo) grupos.set(tipo, [...(grupos.get(tipo) ?? []), e.id]);
  }
  return [...grupos].map(([tipo, ids]) => ({ tipo, nombre: nombreTipoEntregable(data, tipo), ids }))
    .sort((a, b) => b.ids.length - a.ids.length);
}

// ---------------------------------------------------------------- unir
// Las actividades que pueden producir un entregable: macros sin micros y micros.
export function actividadesParaEntregable(d, proyectoId) {
  const macros = lista(d?.macros).filter((m) => m.proyectoId === proyectoId);
  const micros = lista(d?.micros).filter((m) => m.proyectoId === proyectoId);
  const nombreMacro = new Map(macros.map((m) => [m.id, m.nombre]));
  return [
    ...macros.filter((m) => !macroTieneMicros(d, m.id)).map((m) => ({ kind: 'macro', id: m.id, nombre: m.nombre, fin: m.fin, detalle: `Macro, termina el ${fmtCorto(m.fin)}` })),
    ...micros.map((m) => {
      const { fin } = rangoMicro(m);
      return { kind: 'micro', id: m.id, nombre: m.nombre, fin, detalle: `Micro de "${nombreMacro.get(m.macroId) ?? 'su macro'}", termina el ${fmtCorto(fin)}` };
    }),
  ].sort((a, b) => a.fin.localeCompare(b.fin) || a.nombre.localeCompare(b.nombre, 'es'));
}

export const unirAActividad = ({ proyectoId, entregableId, kind, id }) => (d) => {
  if (!proyectoEditable(d, proyectoId)) return d;
  const actividad = actividadesParaEntregable(d, proyectoId).find((a) => a.kind === kind && a.id === id);
  if (!actividad) return d;
  return cambiarEntregables(d, proyectoId, (actuales) => actuales.map((e) => {
    if (e.id !== entregableId) return e;
    const { macroId: _m, microId: _mi, porDefinir: _p, ...resto } = e;
    return { ...resto, ...(kind === 'micro' ? { microId: id } : { macroId: id }), fecha: actividad.fin };
  }));
};

// Crear la macro que lo produce: termina en la fecha del entregable (o en la
// provisional, si está por definir) y empieza `diasAntes` días hábiles antes.
export const DIAS_MACRO_POR_DEFECTO = 5;
export function inicioSugerido(fin, diasAntes = DIAS_MACRO_POR_DEFECTO) {
  if (!ISO.test(fin ?? '')) return null;
  const desde = new Date(`${fin}T12:00:00Z`);
  desde.setUTCDate(desde.getUTCDate() - diasAntes * 2 - 4);
  const habiles = diasLaborables(desde.toISOString().slice(0, 10), fin);
  return habiles.at(-diasAntes) ?? habiles[0] ?? fin;
}

export const crearActividadQueLoProduce = ({ proyectoId, entregableId, etapaId, nombre, inicio, fin }) => (d) => {
  const proyecto = proyectoEditable(d, proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e.id === entregableId);
  if (!entregable || !ISO.test(inicio ?? '') || !ISO.test(fin ?? '') || inicio > fin) return d;
  const conMacro = addMacro({ proyectoId, etapaId: etapaId ?? null, nombre: texto(nombre, 120) || entregable.nombre, inicio, fin })(d);
  if (conMacro === d) return d;
  const macro = conMacro.macros.at(-1);
  return unirAActividad({ proyectoId, entregableId, kind: 'macro', id: macro.id })(conMacro);
};

// Una entrega que se repite (un reporte semanal) se anota una vez: crea su
// serie de micros en la macro elegida, cada una con su entregable en la lista.
export const anotarEntregaQueSeRepite = ({ proyectoId, macroId, nombre, desde, hasta, cadaSemanas = 1, paraQuien = 'cliente', tipo = null, referencia = '' }) => (d) => {
  if (!proyectoEditable(d, proyectoId)) return d;
  const fechas = fechasDeSerie({ desde, hasta, cadaSemanas });
  const antes = new Set(lista(lista(d.proyectos).find((p) => p.id === proyectoId)?.entregables).map((e) => e.id));
  const conSerie = crearSerieDeEntregas({ proyectoId, macroId, nombre, fechas, conEntregable: true, semanal: cadaSemanas === 1 })(d);
  if (conSerie === d) return d;
  const f = filaLimpia(d, { nombre, paraQuien, tipo, referencia });
  const serie = uid('serie');
  return cambiarEntregables(conSerie, proyectoId, (actuales) => actuales.map((e) => (antes.has(e.id) ? e : {
    ...e, ...camposDeLista(f), serie, ...(f.paraQuien === 'cliente' ? { fechaComprometida: e.fecha } : {}),
  })));
};

// ---------------------------------------------------------------- revisar
// Lo que la lista dice de un vistazo y el aviso de la ficha: aprobado el
// proyecto, «Falta definir lo que entregamos» mientras la lista esté vacía o
// algo siga por definir.
export function revisarLista(d, proyecto) {
  const entregables = lista(proyecto?.entregables).filter((e) => !e.noAplica);
  const sinActividad = entregables.filter((e) => !e.macroId && !e.microId);
  const porDefinir = entregables.filter((e) => e.porDefinir);
  const alCliente = entregables.filter((e) => paraQuienDe(e) === 'cliente');
  const aprobado = Boolean(proyecto) && proyectoAprobado(proyecto) && !proyectoFinalizado(proyecto);
  // Un frente interno no promete entregables a nadie: no falta definirlos.
  const faltaDefinir = aprobado && !esFrente(proyecto) && (entregables.length === 0 || porDefinir.length > 0);
  const motivo = !faltaDefinir ? ''
    : entregables.length === 0 ? 'Todavía no hay entregables anotados.'
      : porDefinir.length === 1 ? '1 entregable sigue con fecha por definir.'
        : `${porDefinir.length} entregables siguen con fecha por definir.`;
  return { entregables, sinActividad, porDefinir, alCliente, faltaDefinir, motivo };
}

export function nombreTipoEntregable(d, id) {
  if (!id) return '';
  return leerEspacio(d).tiposEntregable.find((t) => t.id === id)?.nombre ?? String(id);
}
