// Chat que entiende el trabajo (versión 2, tanda 9): en un mensaje, «@»
// nombra a una persona, «#» un proyecto o un entregable y «$» una fecha. Se
// escribe de corrido; al elegir del menú, el cuadro muestra «@Diana Rivas» y
// al enviar se guarda como pieza enlazada, con el mismo formato de las notas
// en vivo: @[Diana Rivas](persona:<id>). Los enlaces de Drive se ven como
// tarjeta que dice de qué proyecto y entregable son, si la app lo sabe.
// Sin React.
import { sugerenciasDeFecha } from './fechas-naturales.js';
import { normalizar } from './piezas-de-corrido.js';
import { fechaDeEntrega, fmtCorto } from './domain.js';

export const CLASES_CHAT = ['persona', 'proyecto', 'entregable', 'fecha'];
const PIEZA = /@\[([^\]\n]*)\]\((persona|proyecto|entregable|actividad|fecha|tarea|propuesta|estado|nota|archivo):([^)\n]*)\)/g;
const ENLACE = /https?:\/\/[^\s<>()]+[^\s<>().,;:!?¿¡"'»]/g;
const MAX_OPCIONES = 6;
const lista = (v) => (Array.isArray(v) ? v : []);

export const piezaComoTexto = (clase, valor, etiqueta) =>
  `@[${String(etiqueta).replace(/[\]\n]/g, ' ').trim()}](${clase}:${String(valor).replace(/[)\n]/g, '').trim()})`;

// Qué es un enlace de Google Drive: tipo e id del archivo o carpeta.
export function enlaceDeDrive(url) {
  let dir;
  try { dir = new URL(url); } catch { return null; }
  const host = dir.hostname;
  if (!/(^|\.)(drive|docs)\.google\.com$/.test(host)) return null;
  const ruta = dir.pathname;
  const id = ruta.match(/\/(?:folders|d)\/([\w-]{10,})/)?.[1] ?? dir.searchParams.get('id');
  if (!id || !/^[\w-]{10,}$/.test(id)) return null;
  const tipo = /\/folders\//.test(ruta) ? 'Carpeta'
    : /^\/document\//.test(ruta) ? 'Documento'
      : /^\/spreadsheets\//.test(ruta) ? 'Hoja de cálculo'
        : /^\/presentation\//.test(ruta) ? 'Presentación'
          : /^\/forms\//.test(ruta) ? 'Formulario'
            : 'Archivo';
  return { id, clase: tipo, url: dir.toString() };
}

// El texto de un mensaje en partes: texto, piezas y enlaces (de Drive o no).
export function partesDeMensaje(texto = '') {
  const cadena = String(texto ?? '');
  const marcas = [];
  for (const m of cadena.matchAll(PIEZA)) {
    marcas.push({ desde: m.index, hasta: m.index + m[0].length, parte: { tipo: 'pieza', clase: m[2], valor: m[3], texto: m[1] } });
  }
  for (const m of cadena.matchAll(ENLACE)) {
    if (marcas.some((x) => m.index < x.hasta && m.index + m[0].length > x.desde)) continue;
    const drive = enlaceDeDrive(m[0]);
    marcas.push({ desde: m.index, hasta: m.index + m[0].length, parte: drive ? { tipo: 'drive', ...drive } : { tipo: 'enlace', url: m[0] } });
  }
  marcas.sort((a, b) => a.desde - b.desde);
  const partes = [];
  let i = 0;
  for (const { desde, hasta, parte } of marcas) {
    if (desde > i) partes.push({ tipo: 'texto', texto: cadena.slice(i, desde) });
    partes.push(parte);
    i = hasta;
  }
  if (i < cadena.length) partes.push({ tipo: 'texto', texto: cadena.slice(i) });
  return partes;
}

// El mensaje en texto legible (vista previa, avisos). Lo ya nombrado va sin su
// signo, igual que en el mensaje: «Diana», «Encuesta».
export function textoLegible(texto = '') {
  const cuerpo = String(texto ?? '').replace(/^\s*\/tarea\b\s*/i, 'Pendiente: ').replace(/^\s*\/estado\b\s*/i, '¿Cómo va? ');
  return partesDeMensaje(cuerpo).map((p) => {
    if (p.tipo === 'pieza' && (p.clase === 'tarea' || p.clase === 'propuesta')) return '';
    if (p.tipo === 'pieza' && p.clase === 'nota') return `"${p.texto}"`;
    if (p.tipo === 'pieza') return p.texto;
    if (p.tipo === 'drive') return 'enlace de Drive';
    if (p.tipo === 'enlace') return p.url;
    return p.texto;
  }).join('').trim();
}

// Lo que se está escribiendo tras «@», «#» o «$» justo antes del cursor
// (hasta tres palabras), o null si no hay menú que abrir.
export function consultaEnCurso(texto = '', cursor = String(texto).length) {
  const antes = String(texto).slice(0, cursor);
  const m = antes.match(/(^|[\s(])([@#$])([^\s@#$]{0,40}(?: [^\s@#$]{1,40}){0,2})$/);
  if (!m) return null;
  return { disparador: m[2], consulta: m[3], desde: m.index + m[1].length, hasta: cursor };
}

const coincide = (etiqueta, aguja) => {
  if (!aguja) return true;
  const nombre = normalizar(etiqueta);
  return nombre.startsWith(aguja) || nombre.includes(` ${aguja}`) || nombre.includes(aguja);
};
const puntaje = (etiqueta, aguja) => {
  const nombre = normalizar(etiqueta);
  return nombre.startsWith(aguja) ? 0 : nombre.includes(` ${aguja}`) ? 1 : 2;
};

// Opciones del menú para cada disparador.
//   @ personas · # proyectos y entregables · $ fechas
// Lo que ya nombra el mensaje (21 dic, dueño: «si en el recordatorio indico
// que es para hoy y pongo entregas, por defecto que sean las cosas que
// cierran hoy… esa lógica hay que tenerla en cuenta»). Las sugerencias suben
// lo que encaja con lo ya escrito: con una $fecha, los entregables que
// vencen ese día y sus responsables; con una @persona, sus entregables
// abiertos; con un #entregable, su responsable y su fecha.
export function contextoDePiezas(texto, piezas = []) {
  const contexto = { fechas: [], personas: [], entregables: [] };
  for (const r of rangosDePiezas(texto, piezas)) {
    const valor = /\]\([a-z]+:([^)]+)\)/.exec(r.pieza.token ?? '')?.[1];
    if (!valor) continue;
    if (r.clase === 'fecha') contexto.fechas.push(valor);
    if (r.clase === 'persona') contexto.personas.push(valor);
    if (r.clase === 'entregable') contexto.entregables.push(valor);
  }
  return contexto;
}

const abierto = (e) => !['aprobado', 'entregado'].includes(e?.estado) && !e?.noAplica;
const responsablesDe = (e) => [...new Set([...(Array.isArray(e?.responsableIds) ? e.responsableIds : []), e?.responsableId].filter(Boolean))];

export function opcionesDePieza(disparador, consulta, { personas = [], proyectos = [], hoy, proyectoId = null, dentroDe = null, contexto = null, respondeA = null } = {}) {
  const aguja = normalizar(consulta);
  const fechasDichas = new Set(contexto?.fechas ?? []);
  const personasDichas = new Set(contexto?.personas ?? []);
  const entregablesDichos = new Set(contexto?.entregables ?? []);
  const todosLosEntregables = lista(proyectos).filter((p) => p?.id && !p.archivado)
    .flatMap((p) => lista(p.entregables).filter((e) => e?.id && e?.nombre).map((e) => ({ p, e })));
  if (disparador === '@') {
    // Primero quien responde por lo que ya se nombró (entregables dichos o
    // que vencen en la fecha dicha), sin repetir a quien ya está.
    const cercanas = new Set(todosLosEntregables
      .filter(({ p, e }) => entregablesDichos.has(`${p.id}/${e.id}`) || (fechasDichas.has(e.fecha) && abierto(e)))
      .flatMap(({ e }) => responsablesDe(e)));
    // Dentro de un proyecto, luego su gente: quien lo lleva, quien responde por
    // una entrega y a quien se le contesta. Nadie sale de la lista.
    const propio = proyectoId ? lista(proyectos).find((p) => p?.id === proyectoId) : null;
    const suyas = new Set(propio ? [...lista(propio.responsableIds), ...lista(propio.entregables).filter(abierto).flatMap(responsablesDe), respondeA] : []);
    const lugar = (p) => (cercanas.has(p.id) ? 0 : suyas.has(p.id) ? 1 : 2);
    const grupoDe = (p) => ['Responsables', 'En este proyecto', suyas.size ? 'Resto del equipo' : null][lugar(p)];
    const orden = lista(personas)
      .filter((p) => p?.id && p?.nombre && coincide(p.nombre, aguja) && (aguja || !personasDichas.has(p.id)))
      .sort((a, b) => lugar(a) - lugar(b) || (b.id === respondeA) - (a.id === respondeA) || puntaje(a.nombre, aguja) - puntaje(b.nombre, aguja));
    return (aguja ? orden.slice(0, MAX_OPCIONES) : orden)
      .map((p) => ({ clase: 'persona', valor: p.id, etiqueta: p.nombre, visible: `@${p.nombre}`, ...(grupoDe(p) ? { grupo: grupoDe(p) } : {}) }));
  }
  if (disparador === '#') {
    const activos = lista(proyectos).filter((p) => p?.id && p?.nombre && !p.archivado);
    const conEntregables = (p) => lista(p.entregables).some((e) => e?.id && e?.nombre);
    const entregableComoOpcion = (p, e) => ({
      clase: 'entregable', valor: `${p.id}/${e.id}`, etiqueta: e.nombre, detalle: `Entregable de ${p.nombre}`, proyectoId: p.id,
      visible: `#${e.nombre}`,
    });
    // Dentro de un proyecto (21 dic, dueño: «que la selección del proyecto
    // sea más sencilla y que dentro de eso se pueda escoger mejor el
    // entregable»): primero el proyecto entero y debajo todos sus entregables.
    if (dentroDe) {
      const p = activos.find((x) => x.id === dentroDe);
      if (!p) return [];
      const propio = coincide(p.nombre, aguja) || !aguja
        ? [{ clase: 'proyecto', valor: p.id, etiqueta: p.nombre, detalle: 'Todo el proyecto', visible: `#${p.nombre}` }]
        : [];
      const suyos = lista(p.entregables).filter((e) => e?.id && e?.nombre && coincide(e.nombre, aguja))
        .sort((a, b) => (aguja ? puntaje(a.nombre, aguja) - puntaje(b.nombre, aguja) : 0))
        .map((e) => entregableComoOpcion(p, e));
      return [...propio, ...suyos];
    }
    // Lo que encaja con lo ya escrito va arriba: entregables abiertos que
    // vencen en la fecha dicha o de las personas nombradas.
    const encajan = todosLosEntregables
      .filter(({ p, e }) => !entregablesDichos.has(`${p.id}/${e.id}`) && abierto(e)
        && (fechasDichas.has(e.fecha) || responsablesDe(e).some((id) => personasDichas.has(id)))
        && coincide(e.nombre, aguja))
      .sort((a, b) => (fechasDichas.has(b.e.fecha) - fechasDichas.has(a.e.fecha)) || String(a.e.fecha ?? '9').localeCompare(String(b.e.fecha ?? '9')))
      .slice(0, MAX_OPCIONES)
      .map(({ p, e }) => ({
        ...entregableComoOpcion(p, e),
        detalle: [fechaDeEntrega(e) ? `Vence el ${fmtCorto(e.fecha)}` : null, p.nombre].filter(Boolean).join(', '),
        grupo: fechasDichas.size === 1 && fechasDichas.has(e.fecha) ? `Vencen el ${fmtCorto(e.fecha)}` : 'De las personas nombradas',
      }));
    const yaPuestos = new Set(encajan.map((o) => o.valor));
    // Sin escribir nada: las tres entregas más próximas del proyecto del canal y
    // debajo los proyectos (el suyo primero); cada uno se abre para elegir otra.
    if (!aguja) {
      const proximas = todosLosEntregables
        .filter(({ p, e }) => p.id === proyectoId && abierto(e) && fechaDeEntrega(e) && !yaPuestos.has(`${p.id}/${e.id}`) && !entregablesDichos.has(`${p.id}/${e.id}`))
        .sort((a, b) => a.e.fecha.localeCompare(b.e.fecha))
        .slice(0, 3)
        .map(({ p, e }) => ({ ...entregableComoOpcion(p, e), detalle: `${hoy && e.fecha < hoy ? 'Venció' : 'Vence'} el ${fmtCorto(e.fecha)}`, grupo: 'Próximas entregas' }));
      return [...encajan, ...proximas, ...[...activos]
        .sort((a, b) => (a.id === proyectoId ? -1 : b.id === proyectoId ? 1 : 0))
        .map((p) => ({ clase: 'proyecto', valor: p.id, etiqueta: p.nombre, detalle: 'Proyecto', visible: `#${p.nombre}`, abre: conEntregables(p) }))];
    }
    const deProyectos = activos.filter((p) => coincide(p.nombre, aguja) || coincide(p.codigo ?? '', aguja))
      .map((p) => ({ clase: 'proyecto', valor: p.id, etiqueta: p.nombre, detalle: 'Proyecto', visible: `#${p.nombre}`, abre: conEntregables(p), orden: puntaje(p.nombre, aguja) }));
    // Los entregables del proyecto del canal van primero.
    const deEntregables = activos.flatMap((p) => lista(p.entregables)
      .filter((e) => e?.id && e?.nombre && coincide(e.nombre, aguja))
      .map((e) => ({ ...entregableComoOpcion(p, e), orden: puntaje(e.nombre, aguja) + (p.id === proyectoId ? -0.5 : 0.5) })));
    return [...encajan, ...deProyectos.sort((a, b) => a.orden - b.orden), ...deEntregables.filter((o) => !yaPuestos.has(o.valor)).sort((a, b) => a.orden - b.orden)]
      .slice(0, MAX_OPCIONES + 2)
      .map(({ orden, ...o }) => o);
  }
  if (disparador === '$') {
    const fechas = aguja ? sugerenciasDeFecha(aguja, hoy) : ['hoy', 'mañana', 'viernes', 'lunes'].flatMap((d) => sugerenciasDeFecha(d, hoy).slice(0, 1));
    // Con un #entregable ya nombrado, su fecha de entrega va primero.
    const deEntregables = aguja ? [] : todosLosEntregables
      .filter(({ p, e }) => entregablesDichos.has(`${p.id}/${e.id}`) && e.fecha)
      .map(({ e }) => ({ valor: e.fecha, etiqueta: fmtCorto(e.fecha), detalle: `Entrega de ${e.nombre}`, grupo: 'Fecha de lo nombrado' }));
    const vistas = new Set();
    return [...deEntregables, ...fechas].filter((f) => !vistas.has(f.valor) && vistas.add(f.valor)).slice(0, MAX_OPCIONES)
      .map((f) => ({ clase: 'fecha', valor: f.valor, etiqueta: f.etiqueta, detalle: f.detalle, visible: `$${f.etiqueta}`, ...(f.grupo ? { grupo: f.grupo } : {}) }));
  }
  return [];
}

// Pone la opción elegida en lugar de lo escrito y la recuerda para el envío.
// Ya elegida, la pieza queda sin su signo (21 dic, dueño: «una vez ya está
// mencionado no tiene que tenerlo»): la cápsula dice que es una pieza.
export function ponerPieza(texto, enCurso, opcion) {
  const antes = String(texto).slice(0, enCurso.desde);
  const despues = String(texto).slice(enCurso.hasta).replace(/^ /, '');
  const visible = opcion.etiqueta ?? opcion.visible;
  const nuevo = `${antes}${visible} ${despues}`;
  return {
    texto: nuevo,
    cursor: antes.length + visible.length + 1,
    pieza: { visible, clase: opcion.clase, en: antes.length, token: piezaComoTexto(opcion.clase, opcion.valor, opcion.etiqueta) },
  };
}

// Dónde está cada pieza elegida dentro de lo escrito: donde se puso (o la
// vez más cercana a ese lugar, si lo de antes cambió de largo). Dos con el
// mismo nombre van cada una en la suya; si el nombre está una sola vez (se
// borró una y se eligió otra), vale la última. Las más largas se buscan primero para que
// «@Ana María» no quede partida por «@Ana». Lo usan el envío y las cápsulas
// que se dibujan en el cuadro mientras se escribe.
export function rangosDePiezas(texto, piezas = []) {
  const escrito = String(texto ?? '');
  const ordenadas = lista(piezas).filter((p) => p?.visible).reverse().sort((a, b) => b.visible.length - a.visible.length);
  const rangos = [];
  for (const p of ordenadas) {
    const libres = [];
    for (let j = escrito.indexOf(p.visible); j >= 0; j = escrito.indexOf(p.visible, j + 1)) {
      if (!rangos.some((r) => j < r.hasta && j + p.visible.length > r.desde)) libres.push(j);
    }
    if (!libres.length) continue;
    const i = Number.isFinite(p.en) ? libres.reduce((a, b) => (Math.abs(b - p.en) < Math.abs(a - p.en) ? b : a)) : libres[0];
    rangos.push({ desde: i, hasta: i + p.visible.length, pieza: p, clase: p.clase ?? /\]\(([a-z]+):/.exec(p.token ?? '')?.[1] ?? null });
  }
  return rangos.sort((a, b) => a.desde - b.desde);
}

// Al enviar: cada pieza elegida que sigue en el texto pasa a su forma
// enlazada (si se borró, queda como texto).
export function textoConPiezas(texto, piezas = []) {
  const escrito = String(texto ?? '');
  let salida = '';
  let desde = 0;
  for (const r of rangosDePiezas(escrito, piezas)) {
    salida += escrito.slice(desde, r.desde) + r.pieza.token;
    desde = r.hasta;
  }
  return salida + escrito.slice(desde);
}

// Una pieza se borra entera, como en el editor de notas: Retroceso justo
// después de ella (o dentro) o Suprimir justo antes. Devuelve el texto y el
// cursor nuevos, o null si la tecla no toca ninguna pieza.
export function borrarPiezaEntera(texto, piezas, cursor, tecla) {
  const r = rangosDePiezas(texto, piezas).find((x) => (tecla === 'Backspace' ? cursor > x.desde && cursor <= x.hasta : cursor >= x.desde && cursor < x.hasta));
  if (!r) return null;
  const escrito = String(texto ?? '');
  return { texto: escrito.slice(0, r.desde) + escrito.slice(r.hasta), cursor: r.desde };
}

// A quiénes nombra un mensaje (para avisarles más adelante).
export const personasNombradas = (texto) => [...new Set(partesDeMensaje(texto)
  .filter((p) => p.tipo === 'pieza' && p.clase === 'persona').map((p) => p.valor))];

// De qué proyecto y entregable es un archivo o carpeta de Drive, si la app
// lo sabe: carpeta raíz del proyecto o archivo guardado en una versión.
export function contextoDeDrive(id, proyectos = []) {
  if (!id) return null;
  for (const p of lista(proyectos)) {
    if (typeof p?.driveUrl === 'string' && p.driveUrl.includes(id)) return { proyecto: p.nombre, proyectoId: p.id };
    for (const e of lista(p?.entregables)) {
      const rondas = lista(e?.rondas);
      const i = rondas.findIndex((r) => r?.archivo?.id === id);
      if (i >= 0) return { proyecto: p.nombre, proyectoId: p.id, entregable: e.nombre, entregableId: e.id, version: i + 1, nombre: rondas[i].archivo.nombre ?? null };
    }
  }
  return null;
}
