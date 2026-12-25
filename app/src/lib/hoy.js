// «Hoy» (núcleo simple, dic 2026): lo que hay que atender en el día, en un
// solo lugar. Reúne lo que antes repartían Por revisar, Esperas y
// Fechas clave, y lo dice en una frase. Función pura: la misma lectura sirve a
// la pantalla y, más adelante, a la API o a un resumen de la mañana.
import { addDays, bloqueoFinalizacionActividad, derivarEventosCalendario, diffDays, entregableCerrado, fechaDeEntrega, fmtCorto, hoyISO, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { bandejaRevision, cicloDe, diaEnFrase } from './revision.js';
import { esDeQuienElabora, pasoDeRevision, pasosDelProducto } from './pasos-del-producto.js';
import { esperaActiva, loQueEsperoDeOtros } from './esperas.js';
import { proyectoEnPausa, proyectosOperativos } from './project-lifecycle.js';
import { actividadAvisada } from './que-te-toca.js';
import { esperandoConformidad } from './operaciones/consultas.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

function contar(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

// Entregables al cliente de los próximos `dias` (incluye hoy) y los ya
// vencidos sin entregar, de los proyectos en marcha.
export function entregasDeLaSemana(data, hoy = hoyISO(), dias = 7) {
  const limite = addDays(hoy, dias - 1);
  const items = [];
  for (const proyecto of proyectosOperativos(lista(data?.proyectos))) {
    for (const entregable of lista(proyecto.entregables)) {
      if (entregableCerrado(entregable) || entregable?.porDefinir || !entregable?.fecha || entregable.fecha > limite) continue;
      items.push({
        id: `${proyecto.id}:${entregable.id}`,
        proyecto: { id: proyecto.id, nombre: proyecto.nombre, codigo: proyecto.codigo, color: proyecto.color ?? '', icono: proyecto.icono },
        entregableId: entregable.id,
        entregable,
        nombre: entregable.nombre,
        fecha: entregable.fecha,
        dias: diffDays(hoy, entregable.fecha),
        vencida: entregable.fecha < hoy,
      });
    }
  }
  return items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
}

export function resumenDeHoy(data, hoy = hoyISO()) {
  const bandeja = bandejaRevision(data, hoy);
  const porRevisar = [...bandeja.esperando, ...bandeja.revisando];
  const correccionesVencidas = bandeja.vencidas;
  const esperas = loQueEsperoDeOtros(data, hoy);
  const esperasVencidas = esperas.filter((item) => item.vencida);
  const entregas = entregasDeLaSemana(data, hoy);
  const entregasAtrasadas = entregas.filter((item) => item.vencida);

  const partes = [];
  if (porRevisar.length) partes.push(contar(porRevisar.length, 'producto por revisar', 'productos por revisar'));
  if (correccionesVencidas.length) partes.push(contar(correccionesVencidas.length, 'corrección con plazo vencido', 'correcciones con plazo vencido'));
  if (esperasVencidas.length) partes.push(contar(esperasVencidas.length, 'espera sin respuesta a tiempo', 'esperas sin respuesta a tiempo'));
  const proximas = entregas.length - entregasAtrasadas.length;
  if (entregasAtrasadas.length) partes.push(contar(entregasAtrasadas.length, 'entrega atrasada', 'entregas atrasadas'));
  if (proximas) partes.push(contar(proximas, 'entrega esta semana', 'entregas esta semana'));

  const frase = partes.length
    ? `${partes.slice(0, -1).join(', ')}${partes.length > 1 ? ' y ' : ''}${partes.at(-1)}.`
    : 'Nada urgente: no hay productos por revisar, esperas vencidas ni entregas esta semana.';

  return {
    hoy,
    fecha: fmtCorto(hoy),
    frase,
    porRevisar,
    correccionesVencidas,
    esperas,
    esperasVencidas,
    entregas,
    total: porRevisar.length + correccionesVencidas.length + esperasVencidas.length + entregas.length,
  };
}

// Hoy por urgencia (oleada 2 de estética, dic 2026): una sola lista ordenada
// por tiempo (Atrasado → Hoy → Próximos días → Sin fecha), sin duplicados. El
// tipo pasa al icono y a la línea gris; el color queda solo para lo atrasado.
// Suma lo que antes solo se veía en el Plan (micros vencidas o de hoy) y la
// agenda del día, que antes solo estaba en el Calendario.
export const GRUPOS_URGENCIA = Object.freeze([
  { id: 'atrasado', titulo: 'Atrasado' },
  { id: 'hoy', titulo: 'Hoy' },
  // Hasta seis días después de hoy: un martes incluye el lunes siguiente.
  { id: 'semana', titulo: 'Próximos días' },
  { id: 'sinFecha', titulo: 'Sin fecha' },
]);

// En qué va un producto que ya pasó por revisión: sin esto, uno devuelto al
// equipo se leía en Hoy como listo para entregar (22 dic 2026).
function enQueVa(entregable, hoy) {
  const ciclo = cicloDe(entregable);
  if (ciclo.fase === 'comentarios') return ciclo.plazo ? `en subsanación, hasta ${diaEnFrase(ciclo.plazo, hoy)}` : 'en subsanación';
  return ciclo.fase === 'visto_bueno' ? 'con visto bueno, falta enviarlo' : null;
}

// De quién es lo que falta. Con visto bueno, quien lo hizo ya terminó (dueño,
// 23 dic): queda enviarlo, que es del responsable de ese paso o de coordinación.
function quienLoTiene(data, { proyecto, entregable }) {
  if (cicloDe(entregable).fase !== 'visto_bueno') return responsablesDeEntregable(entregable);
  const pasos = pasosDelProducto(data, proyecto.id, entregable);
  const envio = pasos.find((mi) => mi.id === entregable.microId);
  if (envio && !esDeQuienElabora(envio, pasos, entregable)) return responsablesDeActividad(envio);
  return [data?.ajustes?.miResponsableId].filter(Boolean);
}

// «Hace 12 días»: en Hoy, bajo el título «Atrasado», no hace falta decir más.
const haceDias = (dias) => `Hace ${dias} ${dias === 1 ? 'día' : 'días'}`;

function grupoPorFecha(fecha, hoy, limite) {
  if (!fecha) return 'sinFecha';
  if (fecha < hoy) return 'atrasado';
  if (fecha === hoy) return 'hoy';
  return fecha <= limite ? 'semana' : null;
}

export function urgenciasDeHoy(data, hoy = hoyISO()) {
  const limite = addDays(hoy, 6);
  const operativos = new Map(proyectosOperativos(lista(data?.proyectos)).map((p) => [p.id, p]));
  // El plan de un proyecto en pausa no pide nada, igual que en Mi día y Por
  // revisar. Lo que se espera de otros sí: puede ser lo que lo tiene en pausa.
  const enPausa = new Set(lista(data?.proyectos).filter(proyectoEnPausa).map((p) => p.id));
  const grupos = Object.fromEntries(GRUPOS_URGENCIA.map((g) => [g.id, []]));
  const vistos = new Set();
  const poner = (grupo, item) => {
    if (!grupo || vistos.has(item.clave) || (item.tipo !== 'espera' && enPausa.has(item.proyectoId))) return;
    vistos.add(item.clave);
    grupos[grupo].push({ ...item, grupo });
  };

  // 1. Revisión: lo que te toca ver ahora es de hoy; una corrección con plazo
  //    vencido, atrasada.
  const bandeja = bandejaRevision(data, hoy);
  for (const item of bandeja.vencidas) {
    poner('atrasado', {
      clave: `entregable:${item.id}`, tipo: 'revision', proyectoId: item.proyecto.id,
      titulo: `Corregir: ${item.entregable.nombre}`, detalle: 'corrección con plazo vencido',
      fecha: item.ciclo.plazo ?? null, aviso: 'Plazo vencido', tono: 'vencido', ruta: '/panorama/revisiones',
    });
  }
  // El paso «Revisión» del plan es este mismo trabajo: no se lista dos veces.
  const yaEnRevision = new Set();
  // Actividades cuyo producto o paso ya está en la lista: es el mismo trabajo.
  const yaALaVista = new Set();
  const macroDeMicro = new Map(lista(data?.micros).map((mi) => [mi.id, mi.macroId]));
  const productoALaVista = (e) => {
    const macroId = e.macroId ?? macroDeMicro.get(e.microId);
    if (macroId) yaALaVista.add(`macro:${macroId}`);
  };
  for (const item of [...bandeja.esperando, ...bandeja.revisando]) {
    const paso = pasoDeRevision(pasosDelProducto(data, item.proyecto.id, item.entregable), item.entregable);
    if (paso) yaEnRevision.add(paso.id);
    productoALaVista(item.entregable);
    const fecha = fechaDeEntrega(item.entregable);
    const atraso = fecha && fecha < hoy ? diffDays(fecha, hoy) : 0;
    poner('hoy', {
      clave: `entregable:${item.id}`, tipo: 'revision', proyectoId: item.proyecto.id,
      titulo: `Revisar: ${item.entregable.nombre}`,
      detalle: item.ciclo.ronda > 1 ? `versión ${item.ciclo.ronda}` : null,
      fecha,
      aviso: atraso ? `Atrasada ${atraso} ${atraso === 1 ? 'día' : 'días'}` : null, tono: atraso ? 'vencido' : 'revision',
      responsableIds: [item.enviadoPor].filter(Boolean), accion: 'Revisar', ruta: '/panorama/revisiones',
    });
  }

  // 2. Lo que esperas de otros, por la fecha en que debía llegar.
  for (const item of loQueEsperoDeOtros(data, hoy)) {
    const grupo = grupoPorFecha(item.hasta, hoy, limite);
    poner(grupo, {
      clave: `espera:${item.id}`, tipo: 'espera', proyectoId: item.proyectoId,
      titulo: item.que ?? item.destraba ?? 'Respuesta pendiente',
      detalle: item.de ? `a la espera de ${item.de}` : 'sin indicar de quién',
      fecha: item.hasta ?? null,
      aviso: item.vencida ? 'Debía llegar' : null, tono: item.vencida ? 'vencido' : 'espera',
      responsableIds: item.responsableIds,
      espera: {
        kind: item.kind, actividadId: item.actividadId, insumoId: item.insumoId, entradaId: item.entradaId, compromisoId: item.compromisoId,
        de: item.de, que: item.que, desde: item.desde, hasta: item.hasta, destraba: item.destraba,
      },
      ruta: '/panorama/esperas',
    });
  }

  // 3. Entregas al cliente (las que ya están en revisión salieron arriba).
  for (const item of entregasDeLaSemana(data, hoy)) {
    if (item.fecha <= hoy) {
      productoALaVista(item.entregable);
      // «Entregado» también cierra el paso que lo lleva.
      if (item.entregable.microId) yaALaVista.add(`micro:${item.entregable.microId}`);
    }
    poner(grupoPorFecha(item.fecha, hoy, limite), {
      clave: `entregable:${item.id}`, tipo: 'entregable', proyectoId: item.proyecto.id,
      titulo: item.nombre, detalle: enQueVa(item.entregable, hoy), fecha: item.fecha,
      responsableIds: quienLoTiene(data, item),
      aviso: item.vencida ? `Atrasada ${-item.dias} ${-item.dias === 1 ? 'día' : 'días'}` : null,
      avisoCorto: item.vencida ? haceDias(-item.dias) : null,
      tono: item.vencida ? 'vencido' : null,
      lote: { tipo: 'entregable', proyectoId: item.proyecto.id, entregableId: item.entregableId },
      ruta: `/proyectos/${encodeURIComponent(item.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(item.entregableId)}`,
    });
  }

  // 4. Actividades del plan: micros vencidas, de hoy o que cierran esta
  //    semana, y macros vencidas. Lo que espera a otro ya salió como espera.
  //    Una macro vencida no se repite si lo que le falta ya está en la lista
  //    (dueño, 23 dic: la misma entrega salía dos y tres veces).
  const macros = new Map(lista(data?.macros).map((m) => [m.id, m]));
  for (const [kind, coleccion] of [['micro', data?.micros], ['macro', data?.macros]]) {
    for (const a of lista(coleccion)) {
      if (!operativos.has(a.proyectoId) || a.estado === 'hecha' || esperaActiva(a) || yaEnRevision.has(a.id)
        || yaALaVista.has(`${kind}:${a.id}`)) continue;
      const { inicio, fin } = kind === 'micro' && a.fecha ? rangoMicro(a) : { inicio: a.inicio, fin: a.fin };
      if (!fin) continue;
      let grupo = null;
      if (fin < hoy) grupo = 'atrasado';
      else if (kind === 'micro' && inicio <= hoy && hoy <= fin) grupo = 'hoy';
      else if (kind === 'micro' && inicio <= limite) grupo = 'semana';
      // Quien la hizo ya avisó que terminó: es de hoy, para cerrarla.
      const avisada = actividadAvisada(a);
      if (avisada) grupo = 'hoy';
      if (!grupo) continue;
      if (kind === 'micro' && a.macroId && grupo !== 'semana') yaALaVista.add(`macro:${a.macroId}`);
      const dias = fin < hoy && !avisada ? diffDays(fin, hoy) : 0;
      const madre = kind === 'micro' ? macros.get(a.macroId) : null;
      poner(grupo, {
        clave: `${kind}:${a.id}`, tipo: 'actividad', proyectoId: a.proyectoId,
        // El detalle es la actividad madre por su nombre; «micro de …» y «macro»
        // sueltos eran vocabulario interno en la línea de lectura (18 dic).
        titulo: a.nombre, detalle: madre ? madre.nombre : null,
        fecha: grupo === 'semana' ? inicio : fin,
        aviso: avisada ? 'Por cerrar' : dias ? `Vencida hace ${dias} ${dias === 1 ? 'día' : 'días'}` : null,
        avisoCorto: avisada ? 'Por cerrar' : dias ? haceDias(dias) : null,
        tono: avisada ? 'revision' : dias ? 'vencido' : null,
        avisada,
        lote: { tipo: kind, id: a.id, inicio: a.inicio ?? null, entregablesPendientes: bloqueoFinalizacionActividad(data, kind, a.id).pendientes.length },
        responsableIds: avisada ? [a.avisoListo.por] : lista(a.responsableIds).length ? a.responsableIds : [a.responsableId].filter(Boolean),
        ruta: `/proyectos/${encodeURIComponent(a.proyectoId)}/plan-trabajo?actividad=${encodeURIComponent(`${kind}:${a.id}`)}`,
      });
    }
  }

  const porFecha = (a, b) => String(a.fecha ?? '9999').localeCompare(String(b.fecha ?? '9999')) || a.titulo.localeCompare(b.titulo, 'es');
  for (const g of Object.values(grupos)) g.sort(porFecha);

  return { hoy, grupos, total: Object.values(grupos).reduce((suma, g) => suma + g.length, 0), agenda: agendaDelDia(data, hoy) };
}

// Agenda del día: eventos y reuniones del calendario. Las actividades y los
// entregables de hoy ya están en la lista de al lado (21 dic 2026).
export function agendaDelDia(data, hoy = hoyISO()) {
  if (!data?.proyectos) return [];
  return derivarEventosCalendario(data)
    .filter((e) => e.estado !== 'cancelado' && e.fechaInicio <= hoy && hoy <= e.fechaFin
      && !['macro', 'micro', 'etapa', 'entregable'].includes(e.sourceKind) && (e.sourceKind === 'evento' || e.fechaInicio === e.fechaFin))
    .sort((a, b) => Number(b.todoElDia) - Number(a.todoElDia) || String(a.horaInicio).localeCompare(String(b.horaInicio)))
    .map((e) => ({ id: e.id, titulo: e.titulo, hora: e.todoElDia ? null : e.horaInicio, proyectoId: e.proyectoId, tipo: e.tipo, eventoId: e.sourceKind === 'evento' ? e.sourceId : null }));
}

// Salida rápida en lote desde Hoy (dic 2026): lo que mató el uso real fue el
// plan desactualizado, así que lo vencido se cierra, se mueve o se da por
// «ya no aplica» de a varios. Devuelve los pedidos para
// operaciones/aplicarLote (todo o nada). Las actividades se cierran con
// vencidos.resolver, que lleva con ellas sus entregables pendientes; un
// entregable suelto solo se marca entregado o se mueve.
export function pedidosDeLote(items = [], accion, fecha = null) {
  const actividades = [];
  const pedidos = [];
  for (const item of items) {
    const l = item?.lote;
    if (!l) continue;
    if (accion === 'hecha' || accion === 'no_aplica') {
      if (l.tipo === 'entregable') {
        if (accion === 'hecha') pedidos.push({ op: 'entregable.cambiar_estado', args: { proyectoId: l.proyectoId, entregableId: l.entregableId, estado: 'entregado' } });
      } else {
        actividades.push({ tipo: l.tipo, id: l.id, accion, ...(accion === 'no_aplica' ? { motivo: 'Ya no aplica (desde Hoy)' } : {}) });
      }
    } else if (accion === 'mover' && fecha) {
      if (l.tipo === 'entregable') {
        pedidos.push({ op: 'entregable.mover_fecha', args: { proyectoId: l.proyectoId, entregableId: l.entregableId, fecha, motivo: 'Movido desde Hoy' } });
      } else if (l.tipo === 'micro') {
        pedidos.push({ op: 'actividad.mover', args: { tipo: 'micro', id: l.id, fecha, motivo: 'Movido desde Hoy' } });
      } else {
        pedidos.push({ op: 'actividad.mover', args: { tipo: 'macro', id: l.id, fin: fecha, ...(l.inicio && l.inicio > fecha ? { inicio: fecha } : {}), motivo: 'Movido desde Hoy' } });
      }
    }
  }
  if (actividades.length) {
    const cerrarEntregables = items.some((i) => i?.lote && i.lote.tipo !== 'entregable' && i.lote.entregablesPendientes > 0);
    pedidos.unshift({ op: 'vencidos.resolver', args: { items: actividades, ...(cerrarEntregables ? { cerrarEntregables: true } : {}) } });
  }
  return pedidos;
}

// Cuántos entregables pendientes se cierran junto con las actividades.
export function entregablesQueSeCierran(items = []) {
  return items.reduce((n, i) => n + (i?.lote && i.lote.tipo !== 'entregable' ? i.lote.entregablesPendientes ?? 0 : 0), 0);
}

// Un toque desde Hoy (dic 2026, pedido del dueño: la app se quedó atrás
// porque decir «ya lo entregué» costaba tres pasos). Lo que cierra la fila:
// un entregable pasa a entregado; una actividad vencida se resuelve como en
// el lote (arrastra sus entregables); una del día se marca hecha.
export function pedidosRapidos(item, accion = 'hecha', fecha = null, { falta = '' } = {}) {
  const l = item?.lote;
  if (!l) return [];
  if (accion === 'devolver') return [{ op: 'actividad.todavia_falta', args: { tipo: l.tipo, id: l.id, ...(falta.trim() ? { falta: falta.trim() } : {}) } }];
  if (accion === 'hecha' && l.tipo !== 'entregable' && item.grupo !== 'atrasado') {
    return [{ op: 'actividad.marcar_hecha', args: { tipo: l.tipo, id: l.id } }];
  }
  return pedidosDeLote([item], accion, fecha);
}

export function textoRapido(item) {
  return item?.lote?.tipo === 'entregable' ? 'Entregado' : 'Hecho';
}

// «Fue otro día»: la última transición del entregable se fecha el día que de verdad ocurrió. Igual que al registrar
// una entrega desde una nota (mutators.js).
export function fecharCierre(data, item, dia) {
  const l = item?.lote;
  if (!l || !dia) return data;
  const sello = `${dia}T12:00:00.000Z`;
  const fechar = (sub) => {
    if (!Array.isArray(sub.transiciones) || !sub.transiciones.length) return sub;
    const transiciones = [...sub.transiciones];
    transiciones[transiciones.length - 1] = { ...transiciones.at(-1), fecha: sello };
    return { ...sub, transiciones };
  };
  if (l.tipo === 'entregable') {
    return {
      ...data,
      proyectos: data.proyectos.map((p) => (p.id !== l.proyectoId ? p : {
        ...p, entregables: p.entregables.map((e) => (e.id === l.entregableId ? fechar(e) : e)),
      })),
    };
  }
  // Las actividades no guardan fecha de cierre propia: solo los entregables.
  return data;
}

// Esperando conformidad (dic 2026): lo entregado al cliente cuya conformidad
// no está anotada. En Hoy solo lo de las últimas semanas: lo más antiguo se
// da por cerrado y sigue a la vista en cada proyecto.
export const DIAS_CONFORMIDAD_EN_HOY = 45;
export function conformidadesPendientes(data, hoy = hoyISO(), { dias = DIAS_CONFORMIDAD_EN_HOY } = {}) {
  return esperandoConformidad(data, { hoy })
    .filter((e) => e.diasEsperando == null || e.diasEsperando <= dias)
    .map((e) => ({
      clave: `conformidad:${e.id}`, proyectoId: e.proyectoId, titulo: e.nombre,
      entregadoEl: e.entregadoEl ?? null, diasEsperando: e.diasEsperando ?? null,
      // Hasta cuándo comenta el cliente, si se anotó (lib/con-el-cliente.js).
      hasta: e.clienteHasta ?? null,
    }));
}

export function pedidoConformidad(item, fecha = null) {
  return [{ op: 'entregable.registrar_conformidad', args: { proyectoId: item.proyectoId, entregableId: item.clave.replace(/^conformidad:/, ''), ...(fecha ? { fecha } : {}) } }];
}
