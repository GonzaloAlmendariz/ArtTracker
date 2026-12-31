// Bandeja de novedades (versión 2, tanda 10): qué cambió que le importa a
// cada persona, dicho en una frase. Lógica pura: la usan el servidor, que
// compara los datos antes y después de cada guardado y escribe las novedades
// (servicios/web/src/novedades.js), y la app, que las muestra.
//
// Novedad: { id, en, para, tipo, texto, detalle?, proyectoId?, proyecto?,
//            ruta?, autor?, objetivo? { tipo, id }, cambios? [{ texto, … }] }
//   para  id de la persona que la recibe, o PARA_COORDINACION: la bandeja que
//         lee quien coordina (una sola, la compartan una o varias personas).
//   tipo  uno de TIPOS_NOVEDAD.
//
// Quién recibe qué (lenguaje llano hacia el equipo, como en Tu espacio):
//   · a quien se asigna un producto o una actividad: «Te asignaron …»
//   · a quien hace el producto: vuelve con observaciones, tiene visto bueno,
//     cambia su plazo o alguien escribe en su conversación
//   · a coordinación: alguien del equipo manda una versión para revisar,
//     avisa que terminó una actividad, escribe en una conversación o deja una propuesta en la bandeja
//   · lo encargado o movido en una reunión sale junto, al terminarla
//     (novedades-reunion.js)
// Nunca a quien hizo el cambio.
import { entregableCerrado, entregableEntregado, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { lecturaDelPedido, pedidosDePlazo } from './pedidos-de-plazo.js';
import { cicloDe, correccionEnviada } from './revision.js';
import { rutaActividad, rutaProducto } from './que-te-toca.js';
import { listasParaEmpezar } from './cadena-del-equipo.js';

export const PARA_COORDINACION = 'coordinacion';
export const TIPOS_NOVEDAD = Object.freeze([
  'asignado', 'observaciones', 'visto_bueno', 'para_revisar', 'plazo', 'comentario', 'propuesta', 'drive', 'mencion', 'pregunta', 'recordatorio', 'correo', 'terminada', 'empezar', 'reunion',
]);
export const MAX_TEXTO_NOVEDAD = 240;
export const MAX_DETALLE_NOVEDAD = 280;
// Un guardado grande (importar un cronograma) no inunda la bandeja.
export const MAX_NOVEDADES_POR_CAMBIO = 60;

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const recortar = (v, largo) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, largo) : '');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// «17 de diciembre»; sin fecha válida, «sin fecha».
export function fechaLlana(iso) {
  if (!ISO.test(iso ?? '')) return 'sin fecha';
  const [, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]}`;
}

// «del 10 al 17 de diciembre» o «del 28 de diciembre al 4 de enero».
export function rangoLlano(antes, despues) {
  if (ISO.test(antes ?? '') && ISO.test(despues ?? '') && antes.slice(0, 7) === despues.slice(0, 7)) {
    return `del ${Number(antes.slice(8))} al ${fechaLlana(despues)}`;
  }
  return `del ${fechaLlana(antes)} al ${fechaLlana(despues)}`;
}

// «3 de 4 observaciones corregidas», según lo que marcó quien envió.
export const correccionLlana = ({ marcadas, total }) => `${marcadas} de ${total} ${total === 1 ? 'observación corregida' : 'observaciones corregidas'}`;

// Las entregas que se avisan en pantalla a quien coordina: sin leer, llegadas
// después de `desde` y que siguen esperando su revisión, una por producto. Si los
// datos en pantalla aún no traen la versión, la entrega sale en la vuelta siguiente.
export function entregasPorAvisar(novedades, data, desde = '') {
  const productos = new Map(entregablesPlanos(data).map(({ e }) => [e.id, e]));
  const vistas = new Set();
  return [...lista(novedades)].sort((a, b) => String(b.en).localeCompare(String(a.en))).filter((n) => {
    const e = productos.get(n?.objetivo?.id);
    if (n?.tipo !== 'para_revisar' || n.leida || n.en <= desde || !e || vistas.has(e.id) || cicloDe(e).fase !== 'listo') return false;
    vistas.add(e.id);
    return true;
  });
}

const rutaValida = (ruta) => (typeof ruta === 'string' && ruta.startsWith('/') && !ruta.startsWith('//') ? ruta.slice(0, 300) : null);

export function normalizarNovedad(n) {
  if (!n || typeof n !== 'object') return null;
  const texto = recortar(n.texto, MAX_TEXTO_NOVEDAD);
  const en = typeof n.en === 'string' && !Number.isNaN(Date.parse(n.en)) ? n.en : null;
  if (!texto || !en || !TIPOS_NOVEDAD.includes(n.tipo)) return null;
  const para = recortar(n.para, 80);
  if (!para) return null;
  const detalle = recortar(n.detalle, MAX_DETALLE_NOVEDAD);
  const ruta = rutaValida(n.ruta);
  const cambios = lista(n.cambios).slice(0, MAX_NOVEDADES_POR_CAMBIO).flatMap((c) => (recortar(c?.texto, 1) ? [{
    texto: recortar(c.texto, MAX_TEXTO_NOVEDAD),
    ...(recortar(c.detalle, 1) ? { detalle: recortar(c.detalle, MAX_DETALLE_NOVEDAD) } : {}),
    ...(ISO.test(c.de ?? '') && ISO.test(c.a ?? '') ? { de: c.de, a: c.a } : {}),
    ...(rutaValida(c.ruta) ? { ruta: rutaValida(c.ruta) } : {}),
    ...(recortar(c.proyectoId, 80) ? { proyectoId: recortar(c.proyectoId, 80) } : {}),
    ...(recortar(c.proyecto, 120) ? { proyecto: recortar(c.proyecto, 120) } : {}),
  }] : []));
  return {
    id: recortar(n.id, 80) || `${en}-${Math.random().toString(36).slice(2, 8)}`,
    en,
    para,
    tipo: n.tipo,
    texto,
    ...(detalle ? { detalle } : {}),
    ...(recortar(n.proyectoId, 80) ? { proyectoId: recortar(n.proyectoId, 80) } : {}),
    ...(recortar(n.proyecto, 120) ? { proyecto: recortar(n.proyecto, 120) } : {}),
    ...(ruta ? { ruta } : {}),
    ...(recortar(n.autor, 120) ? { autor: recortar(n.autor, 120) } : {}),
    ...(n.objetivo?.id ? { objetivo: { tipo: recortar(n.objetivo.tipo, 40), id: recortar(String(n.objetivo.id), 120) } } : {}),
    // Un plazo: la fecha de antes y la de ahora.
    ...(ISO.test(n.de ?? '') && ISO.test(n.a ?? '') ? { de: n.de, a: n.a } : {}),
    // Un recordatorio ya confirmado (cuándo).
    ...(typeof n.confirmada === 'string' && !Number.isNaN(Date.parse(n.confirmada)) ? { confirmada: n.confirmada } : {}),
    ...(cambios.length ? { cambios } : {}),
  };
}

const porId = (items) => new Map(lista(items).filter((x) => x?.id).map((x) => [x.id, x]));
const entregablesPlanos = (data) => lista(data?.proyectos).flatMap((p) => lista(p.entregables).map((e) => ({ p, e })));
const activas = (data) => new Set(lista(data?.responsables).filter((r) => r?.id && r.estado !== 'retirado').map((r) => r.id));
const nombreDe = (data, id) => lista(data?.responsables).find((r) => r.id === id)?.nombre ?? null;
const nombreEnt = (e) => recortar(e?.nombre ?? e?.titulo, 120) || 'Un producto';
const nombreAct = (a) => recortar(a?.nombre ?? a?.titulo, 120) || 'Una actividad';

// Las novedades que deja un guardado. `autor`: { personaId, nombre, rol }
// (rol 'coordinacion' | 'equipo'); `en`: instante del guardado.
export function novedadesDelCambio(antes, despues, { autor = {}, en = new Date().toISOString() } = {}) {
  if (!antes || !despues || antes === despues) return [];
  const yo = autor?.personaId ?? null;
  const autorNombre = autor?.nombre ?? (yo ? nombreDe(despues, yo) : null);
  const deCoordinacion = (autor?.rol ?? 'coordinacion') === 'coordinacion';
  const personas = activas(despues);
  const salida = [];
  const sumar = (para, n) => {
    if (!para || para === yo) return;
    if (para === PARA_COORDINACION ? deCoordinacion : !personas.has(para)) return;
    salida.push({ en, para, autor: autorNombre, ...n });
  };
  const sumarA = (ids, n) => { for (const id of new Set(ids)) sumar(id, n); };

  // Productos (entregables).
  const previos = new Map(entregablesPlanos(antes).map(({ e }) => [e.id, e]));
  for (const { p, e } of entregablesPlanos(despues)) {
    const a = previos.get(e.id);
    const base = { proyectoId: p.id, proyecto: p.nombre, ruta: rutaProducto(p.id, e.id), objetivo: { tipo: 'entregable', id: e.id } };
    const nombre = nombreEnt(e);
    const quienes = responsablesDeEntregable(e);
    const antesQuienes = a ? responsablesDeEntregable(a) : [];
    const nuevos = quienes.filter((id) => !antesQuienes.includes(id));
    sumarA(nuevos, { ...base, tipo: 'asignado', texto: `Te asignaron "${nombre}"`, ...(!e.porDefinir && ISO.test(e.fecha ?? '') ? { detalle: `Para el ${fechaLlana(e.fecha)}` } : {}) });
    if (!a) continue;
    const viejos = quienes.filter((id) => antesQuienes.includes(id));
    // Deshacer un "ya no aplica" no es volver a mandarlo ni a devolverlo.
    const cicloAntes = cicloDe({ ...a, noAplica: null });
    const ciclo = cicloDe(e);
    const rondasAntes = lista(a.rondas).length;
    const rondas = lista(e.rondas).length;
    if (ciclo.fase === 'comentarios' && (cicloAntes.fase !== 'comentarios' || rondas !== rondasAntes)) {
      sumarA(viejos, {
        ...base, tipo: 'observaciones', texto: `"${nombre}" volvió con observaciones`,
        ...(ciclo.plazo ? { detalle: `Corregir para el ${fechaLlana(ciclo.plazo)}` } : (ciclo.comentarios ? { detalle: ciclo.comentarios } : {})),
      });
    }
    if (ciclo.fase === 'visto_bueno' && cicloAntes.fase !== 'visto_bueno') {
      sumarA(viejos, { ...base, tipo: 'visto_bueno', texto: `"${nombre}" tiene visto bueno` });
    }
    if (entregableEntregado(e) && !entregableCerrado(a) && ciclo.fase !== 'visto_bueno') {
      sumarA(viejos, { ...base, tipo: 'visto_bueno', texto: `"${nombre}" quedó entregado` });
    }
    if (ciclo.fase === 'listo' && (cicloAntes.fase !== 'listo' || rondas !== rondasAntes)) {
      const correccion = correccionEnviada(e);
      const quien = autorNombre ?? 'Alguien del equipo';
      sumar(PARA_COORDINACION, {
        ...base, tipo: 'para_revisar',
        texto: correccion ? `${quien} mandó la versión corregida de "${nombre}"` : `${quien} mandó "${nombre}" para revisar`,
        ...(rondas > 1 ? { detalle: [`Versión ${rondas}`, correccion?.marcadas ? correccionLlana(correccion) : null].filter(Boolean).join(', ') } : {}),
      });
    }
    // Lo que estaba "por definir" guarda una fecha provisional que nadie ve.
    if (a.porDefinir && !e.porDefinir && ISO.test(e.fecha ?? '') && !entregableCerrado(e)) {
      sumarA(viejos, { ...base, tipo: 'plazo', texto: `"${nombre}" ya tiene fecha`, detalle: `Para el ${fechaLlana(e.fecha)}`, a: e.fecha });
    } else if (!e.porDefinir && ISO.test(a.fecha ?? '') && ISO.test(e.fecha ?? '') && a.fecha !== e.fecha && !entregableCerrado(e)) {
      sumarA(viejos, { ...base, tipo: 'plazo', texto: `Cambió el plazo de "${nombre}"`, detalle: `Pasó ${rangoLlano(a.fecha, e.fecha)}`, de: a.fecha, a: e.fecha });
    }
    const vistos = new Set(lista(a.conversacion).map((m) => m?.id));
    for (const m of lista(e.conversacion)) {
      if (!m?.id || vistos.has(m.id) || m.borradoEn || !recortar(m.texto, 10)) continue;
      const quien = m.autorId ? nombreDe(despues, m.autorId) : autorNombre;
      const n = { ...base, tipo: 'comentario', texto: `${quien ?? 'Alguien'} escribió sobre "${nombre}"`, detalle: recortar(m.texto, MAX_DETALLE_NOVEDAD), autor: quien };
      sumarA(quienes.filter((id) => id !== m.autorId), n);
      sumar(PARA_COORDINACION, n);
    }
  }

  // Actividades (macros y micros).
  const nombresProyecto = new Map(lista(despues.proyectos).map((p) => [p.id, p.nombre]));
  for (const [kind, coleccion] of [['macro', 'macros'], ['micro', 'micros']]) {
    const previas = porId(antes[coleccion]);
    for (const act of lista(despues[coleccion])) {
      if (!act?.id) continue;
      const a = previas.get(act.id);
      const base = {
        proyectoId: act.proyectoId, proyecto: nombresProyecto.get(act.proyectoId),
        ...(act.proyectoId ? { ruta: rutaActividad(act.proyectoId, kind, act.id) } : {}),
        objetivo: { tipo: kind, id: act.id },
      };
      const quienes = responsablesDeActividad(act);
      const antesQuienes = a ? responsablesDeActividad(a) : [];
      // Las micros guardan fecha y días; su fin se calcula (rangoMicro).
      const finDe = (x) => (kind === 'micro' ? (ISO.test(x.fecha ?? '') ? rangoMicro(x).fin : null) : x.fin ?? null);
      // Una actividad nueva entera (importar un cronograma) no avisa una por
      // una; la que se encargó en una nota, sí.
      if (!a && act.origen?.entradaId) {
        const fin = finDe(act);
        sumarA(quienes, { ...base, tipo: 'asignado', texto: `Te asignaron la actividad "${nombreAct(act)}"`, ...(ISO.test(fin ?? '') ? { detalle: `Para el ${fechaLlana(fin)}` } : {}) });
      }
      if (a) {
        sumarA(quienes.filter((id) => !antesQuienes.includes(id)), { ...base, tipo: 'asignado', texto: `Te asignaron la actividad "${nombreAct(act)}"` });
        const finAntes = finDe(a);
        const fin = finDe(act);
        if (ISO.test(finAntes ?? '') && ISO.test(fin ?? '') && finAntes !== fin && act.estado !== 'hecha') {
          sumarA(quienes.filter((id) => antesQuienes.includes(id)), {
            ...base, tipo: 'plazo', texto: `Cambió la fecha de "${nombreAct(act)}"`, detalle: `Ahora termina el ${fechaLlana(fin)} (antes, el ${fechaLlana(finAntes)})`, de: finAntes, a: fin,
          });
        }
      }
    }
  }

  // Lo que el equipo avisa que terminó: lo cierra coordinación.
  for (const [kind, coleccion] of [['macro', 'macros'], ['micro', 'micros']]) {
    const previas = porId(antes[coleccion]);
    for (const act of lista(despues[coleccion])) {
      const a = previas.get(act?.id);
      if (!a || !act.avisoListo || a.avisoListo || act.estado === 'hecha') continue;
      sumar(PARA_COORDINACION, {
        tipo: 'terminada', texto: `${autorNombre ?? 'Alguien del equipo'} terminó "${nombreAct(act)}"`,
        proyectoId: act.proyectoId, proyecto: nombresProyecto.get(act.proyectoId),
        ruta: rutaActividad(act.proyectoId, kind, act.id), objetivo: { tipo: kind, id: act.id },
      });
    }
  }

  // «Todavía falta»: vuelve a quien avisó, con lo que falta.
  for (const [kind, coleccion] of [['macro', 'macros'], ['micro', 'micros']]) {
    const previas = porId(antes[coleccion]);
    for (const act of lista(despues[coleccion])) {
      const a = previas.get(act?.id);
      if (!a?.avisoListo || act.avisoListo || !act.devuelta?.en || a.devuelta?.en === act.devuelta.en) continue;
      sumar(a.avisoListo.por, {
        tipo: 'observaciones', texto: `Todavía falta en "${nombreAct(act)}"`, ...(act.devuelta.texto ? { detalle: act.devuelta.texto } : {}),
        proyectoId: act.proyectoId, proyecto: nombresProyecto.get(act.proyectoId),
        ruta: rutaActividad(act.proyectoId, kind, act.id), objetivo: { tipo: kind, id: act.id },
      });
    }
  }

  // Se cerró lo que iba antes: quien sigue ya puede empezar.
  for (const s of listasParaEmpezar(antes, despues)) {
    sumarA(s.quienes, {
      tipo: 'empezar', texto: `Ya puedes empezar "${recortar(s.nombre, 120)}"`, detalle: `Se cerró "${recortar(s.tras, 120)}"`,
      proyectoId: s.proyectoId, proyecto: nombresProyecto.get(s.proyectoId),
      ruta: rutaActividad(s.proyectoId, ...s.clave.split(':')), objetivo: { tipo: s.clave.split(':')[0], id: s.clave.slice(s.clave.indexOf(':') + 1) },
    });
  }

  // Un pedido de más plazo que no se aceptó: se le dice a quien lo hizo. El
  // aceptado ya le llega como cambio de fecha.
  const pedidosAntes = new Map(pedidosDePlazo(antes).map((p) => [p.pedidoId, p]));
  for (const p of pedidosDePlazo(despues)) {
    if (p.estado !== 'descartada' || p.retirado || pedidosAntes.get(p.pedidoId)?.estado !== 'pendiente') continue;
    const e = p.tipo === 'entregable';
    const pieza = e ? entregablesPlanos(despues).find((x) => x.e.id === p.id)?.e : lista(despues[`${p.tipo}s`]).find((x) => x.id === p.id);
    if (!pieza) continue;
    sumar(p.autorId, {
      tipo: 'plazo', texto: `"${e ? nombreEnt(pieza) : nombreAct(pieza)}" conserva su fecha`,
      detalle: p.respuesta ?? `Se pidió pasarla al ${fechaLlana(p.fecha)}`,
      proyectoId: p.proyectoId, proyecto: nombresProyecto.get(p.proyectoId),
      ruta: e ? rutaProducto(p.proyectoId, p.id) : rutaActividad(p.proyectoId, p.tipo, p.id), objetivo: { tipo: p.tipo, id: p.id },
    });
  }

  // Propuestas nuevas en la bandeja de coordinación.
  const propuestasAntes = new Set(lista(antes.propuestas).map((p) => p?.id));
  for (const p of lista(despues.propuestas)) {
    if (!p?.id || propuestasAntes.has(p.id) || (p.estado && p.estado !== 'pendiente')) continue;
    const pedido = lecturaDelPedido(despues, p);
    if (pedido) {
      const cambio = rangoLlano(pedido.antes, pedido.fecha);
      sumar(PARA_COORDINACION, {
        tipo: 'propuesta', texto: `${pedido.persona?.nombre ?? autorNombre ?? 'Alguien del equipo'} ${pedido.que} para ${pedido.correccion ? 'la corrección de ' : ''}"${recortar(pedido.nombre, 120)}"`,
        detalle: `${cambio[0].toUpperCase()}${cambio.slice(1)}${pedido.motivo ? `: ${pedido.motivo}` : ''}`,
        ...(pedido.proyecto ? { proyectoId: pedido.proyecto.id, proyecto: pedido.proyecto.nombre } : {}),
        objetivo: { tipo: 'propuesta', id: p.id }, ruta: '/panorama/hoy',
      });
      continue;
    }
    // El resumen guarda sus fechas como 2027-01-14.
    const que = recortar(String(p.titulo ?? p.resumen ?? '').replace(/\b\d{4}-\d{2}-\d{2}\b/g, (f) => fechaLlana(f)), 200);
    sumar(PARA_COORDINACION, {
      tipo: 'propuesta', texto: que ? `Propuesta nueva: ${que}` : 'Llegó una propuesta nueva',
      objetivo: { tipo: 'propuesta', id: p.id }, ruta: '/panorama/hoy',
    });
  }

  return salida.slice(0, MAX_NOVEDADES_POR_CAMBIO).map(normalizarNovedad).filter(Boolean);
}

// Una fecha que cambia varias veces antes de que se lea es un solo aviso, con la
// fecha que la persona conocía y la última. Si vuelve a la que conocía, no queda
// ninguno. `previas`: su bandeja; `leidoHasta`: hasta dónde leyó; `leidas`: las
// que abrió una por una.
export function juntarPlazos(nuevas, previas, { leidoHasta = null, leidas = [] } = {}) {
  const deLoMismo = (a, b) => a.tipo === 'plazo' && a.objetivo?.id === b.objetivo?.id && a.objetivo?.tipo === b.objetivo?.tipo && a.de && a.a;
  const quedan = [...lista(previas)];
  const salida = [];
  for (const n of lista(nuevas)) {
    const i = n.tipo === 'plazo' && n.de ? quedan.findIndex((p) => deLoMismo(p, n) && !(leidoHasta && p.en <= leidoHasta) && !leidas.includes(p.id)) : -1;
    if (i < 0) { salida.push(n); continue; }
    const [previa] = quedan.splice(i, 1);
    if (previa.de === n.a) continue;
    salida.push({ ...n, de: previa.de, detalle: n.objetivo.tipo === 'entregable' ? `Pasó ${rangoLlano(previa.de, n.a)}` : `Ahora termina el ${fechaLlana(n.a)} (antes, el ${fechaLlana(previa.de)})` });
  }
  return [...salida, ...quedan];
}

// Lo que se encargó en una nota y ya no está (se deshizo la nota): su aviso
// sobra. Devuelve [{ para, id }].
export function encargosRetirados(antes, despues) {
  const salida = [];
  for (const coleccion of ['macros', 'micros']) {
    const quedan = porId(despues?.[coleccion]);
    for (const act of lista(antes?.[coleccion])) {
      if (!act?.origen?.entradaId || quedan.has(act.id)) continue;
      for (const para of new Set(responsablesDeActividad(act))) salida.push({ para, id: act.id });
    }
  }
  return salida;
}

// Lo que deja de valer con un guardado: quien avisó que terminó retiró su
// aviso, quien pidió más plazo retiró su pedido, o se deshizo una devolución,
// un visto bueno o una asignación. Esas novedades salen de la bandeja donde
// están (`para`; sin él, la de coordinación), en vez de decir algo que ya no
// es cierto.
export function novedadesQueSeRetiran(antes, despues) {
  const fuera = [];
  for (const [kind, coleccion] of [['macro', 'macros'], ['micro', 'micros']]) {
    const nuevas = porId(despues?.[coleccion]);
    for (const a of lista(antes?.[coleccion])) {
      const act = a?.avisoListo ? nuevas.get(a.id) : null;
      if (act && !act.avisoListo && act.estado !== 'hecha' && act.devuelta?.en === a.devuelta?.en) fuera.push({ tipo: 'terminada', objetivo: { tipo: kind, id: a.id } });
    }
  }
  // Se reabrió lo que iba antes: quien sigue todavía no puede empezar.
  for (const s of listasParaEmpezar(despues, antes)) fuera.push({ tipo: 'empezar', para: s.quienes, objetivo: { tipo: s.clave.split(':')[0], id: s.clave.slice(s.clave.indexOf(':') + 1) } });
  // Se deshizo una devolución, un visto bueno, un envío o una asignación.
  const quedan = porId(entregablesPlanos(despues).map(({ e }) => e));
  for (const { e: a } of entregablesPlanos(antes)) {
    const e = quedan.get(a.id);
    const objetivo = { tipo: 'entregable', id: a.id };
    const quienes = responsablesDeEntregable(a);
    const sinEl = quienes.filter((id) => !e || !responsablesDeEntregable(e).includes(id));
    if (sinEl.length) fuera.push({ tipo: 'asignado', para: sinEl, objetivo });
    if (!e) continue;
    const [rondasAntes, rondas] = [lista(a.rondas), lista(e.rondas)];
    const era = rondasAntes.at(-1)?.resultado;
    if (era && rondas.length === rondasAntes.length && !rondas.at(-1).resultado) fuera.push({ tipo: era === 'visto_bueno' ? 'visto_bueno' : 'observaciones', para: quienes, objetivo });
    if (rondas.length < rondasAntes.length && cicloDe(a).fase === 'listo') fuera.push({ tipo: 'para_revisar', objetivo });
    if (entregableCerrado(a) && !entregableCerrado(e) && era !== 'visto_bueno') fuera.push({ tipo: 'visto_bueno', para: quienes, objetivo });
  }
  for (const [kind, coleccion] of [['macro', 'macros'], ['micro', 'micros']]) {
    const siguen = porId(despues?.[coleccion]);
    for (const a of lista(antes?.[coleccion])) {
      const act = siguen.get(a?.id);
      const sinElla = responsablesDeActividad(a).filter((id) => !act || !responsablesDeActividad(act).includes(id));
      if (sinElla.length) fuera.push({ tipo: 'asignado', para: sinElla, objetivo: { tipo: kind, id: a.id } });
    }
  }
  const previas = porId(antes?.propuestas);
  for (const p of lista(despues?.propuestas)) {
    if (p?.retirada && previas.get(p.id) && !previas.get(p.id).retirada) fuera.push({ tipo: 'propuesta', objetivo: { tipo: 'propuesta', id: p.id } });
  }
  return fuera;
}

// Novedades de una lectura de Drive contra la anterior: archivos nuevos por
// carpeta, en una frase por carpeta («Ana agregó 3 archivos a 3. Trabajo de
// campo»). `para`: a quiénes avisar (ids y/o PARA_COORDINACION).
export function novedadesDeDrive(anterior, lectura, { proyecto, para = [], en = new Date().toISOString() } = {}) {
  if (!anterior || !lectura || anterior.raizId !== lectura.raizId || lectura.incompleto || anterior.incompleto) return [];
  const archivos = (l) => [
    ...lista(l.carpetas).flatMap((c) => lista(c.archivos).map((f) => ({ ...f, carpeta: c.nombre ?? `Carpeta ${c.numero}` }))),
    ...lista(l.fueraDelMapa).map((f) => ({ ...f, carpeta: lista(f.ruta)[0] ?? 'la carpeta del proyecto' })),
  ];
  const previos = new Map(archivos(anterior).map((f) => [f.id, f]));
  const grupos = new Map();
  for (const f of archivos(lectura)) {
    const a = previos.get(f.id);
    const clase = !a ? 'nuevo' : (f.modificado && a.modificado && f.modificado !== a.modificado ? 'cambio' : null);
    if (!clase) continue;
    const quien = recortar(f.modificadoPor, 80) || null;
    const clave = `${clase}|${f.carpeta}|${quien ?? ''}`;
    if (!grupos.has(clave)) grupos.set(clave, { clase, carpeta: f.carpeta, quien, archivos: [] });
    grupos.get(clave).archivos.push(f);
  }
  const salida = [];
  for (const g of grupos.values()) {
    const n = g.archivos.length;
    const que = g.clase === 'nuevo'
      ? `${n === 1 ? 'agregó un archivo' : `agregó ${n} archivos`} a ${g.carpeta}`
      : `${n === 1 ? 'cambió un archivo' : `cambió ${n} archivos`} en ${g.carpeta}`;
    const texto = `${g.quien ?? 'Alguien'} ${que}`;
    const detalle = g.archivos.slice(0, 4).map((f) => f.nombre).join(', ') + (n > 4 ? ` y ${n - 4} más` : '');
    for (const destino of new Set(para)) {
      salida.push({
        en, para: destino, tipo: 'drive', texto, detalle,
        proyectoId: proyecto?.id, proyecto: proyecto?.nombre,
        ...(proyecto?.id ? { ruta: `/proyectos/${encodeURIComponent(proyecto.id)}/insumos-entregables` } : {}),
        ...(g.quien ? { autor: g.quien } : {}),
      });
    }
  }
  return salida.slice(0, MAX_NOVEDADES_POR_CAMBIO).map(normalizarNovedad).filter(Boolean);
}

// Quiénes siguen un proyecto: las personas que hacen alguno de sus productos
// o actividades, más coordinación.
export function interesadosEnProyecto(data, proyectoId) {
  const ids = new Set([PARA_COORDINACION]);
  const p = lista(data?.proyectos).find((x) => x.id === proyectoId);
  for (const e of lista(p?.entregables)) for (const id of responsablesDeEntregable(e)) ids.add(id);
  for (const a of [...lista(data?.macros), ...lista(data?.micros)]) {
    if (a?.proyectoId === proyectoId) for (const id of responsablesDeActividad(a)) ids.add(id);
  }
  const vivas = activas(data);
  return [...ids].filter((id) => id === PARA_COORDINACION || vivas.has(id));
}

// Agrupa por día de la bandeja: [{ dia, titulo, novedades }], de lo más nuevo
// a lo más viejo. `diaDe(iso)` da el día local (AAAA-MM-DD).
export function agruparPorDia(novedades, { hoy, diaDe }) {
  const ayer = ISO.test(hoy ?? '') ? new Date(Date.parse(`${hoy}T12:00:00Z`) - 86400000).toISOString().slice(0, 10) : null;
  const grupos = new Map();
  for (const n of [...lista(novedades)].sort((a, b) => String(b.en).localeCompare(String(a.en)))) {
    const dia = diaDe(n.en);
    if (!grupos.has(dia)) grupos.set(dia, []);
    grupos.get(dia).push(n);
  }
  return [...grupos.entries()].map(([dia, items]) => ({
    dia,
    titulo: dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : fechaLlana(dia).replace(/^./, (c) => c.toUpperCase()),
    novedades: items,
  }));
}
