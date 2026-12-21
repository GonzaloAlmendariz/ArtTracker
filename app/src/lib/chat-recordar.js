// «/recordar» en el chat (21 dic): un recordatorio a personas del equipo.
// Ej.: «/recordar para @[21 dic](fecha:2026-12-21) está pendiente:
//       @[Ulises](persona:u1) @[Forms](entregable:p1/e1) y @[Gabriel](persona:g1) …»
//
// Cada persona nombrada recibe el aviso en Novedades y en el chat, con un
// solo botón: «Confirmo». Quien lo manda ve quién confirmó. El día de la
// fecha, a primera hora, el chat lo vuelve a recordar.
//
// Lo que va después de cada persona (entregables o proyectos) es suyo, hasta
// la siguiente persona. La fecha es la que se escribió con $ o, si no hay,
// la de entrega de cada entregable. Lo usan el servidor y la app. Sin React.
import { partesDeMensaje, piezaComoTexto } from './chat-piezas.js';
import { fechaLlana } from './novedades.js';

export const COMANDO_RECORDAR = /^\s*\/recordar\b\s*/i;
export const MAX_ITEMS_RECORDATORIO = 20;
// A qué hora del día de la fecha se vuelve a recordar (hora de la oficina).
export const HORA_RECORDATORIO = '09:00';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9._:-]{1,80}$/;
const recortar = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

export const esRecordar = (texto) => COMANDO_RECORDAR.test(String(texto ?? ''));
export const sinComando = (texto) => String(texto ?? '').replace(COMANDO_RECORDAR, '');

const responsablesDe = (e) => [...new Set([...lista(e?.responsableIds), e?.responsableId].filter(Boolean))];

// Lee un «/recordar …» y devuelve a quién y qué:
//   { para: [personaId], items: [{ personaId, proyectoId?, entregableId?, nombre?, fecha? }] }
// o { error }. `datos` (opcional) da nombres y fechas de los entregables y
// descarta personas o entregables que ya no existen.
export function leerRecordatorio(texto, { datos = null } = {}) {
  const partes = partesDeMensaje(sinComando(texto)).filter((p) => p.tipo === 'pieza');
  const activas = datos ? new Set(lista(datos.responsables).filter((r) => r?.id && r.estado !== 'retirado').map((r) => r.id)) : null;
  const proyectos = new Map(lista(datos?.proyectos).map((p) => [p.id, p]));
  const fecha = partes.find((p) => p.clase === 'fecha' && ISO.test(p.valor))?.valor ?? null;

  const items = [];
  const sueltos = []; // entregables nombrados antes de cualquier persona
  let persona = null;
  let conAlgo = false;
  const cerrarPersona = () => {
    if (persona && !conAlgo) items.push({ personaId: persona, ...(fecha ? { fecha } : {}) });
  };
  for (const p of partes) {
    if (p.clase === 'persona') {
      if (!ID.test(p.valor) || (activas && !activas.has(p.valor))) continue;
      cerrarPersona();
      persona = p.valor;
      conAlgo = false;
    } else if (p.clase === 'entregable' || p.clase === 'proyecto') {
      const [proyectoId, entregableId = null] = p.clase === 'proyecto' ? [p.valor] : p.valor.split('/');
      if (!ID.test(proyectoId ?? '') || (entregableId && !ID.test(entregableId))) continue;
      const proyecto = proyectos.get(proyectoId);
      const entregable = entregableId ? lista(proyecto?.entregables).find((e) => e.id === entregableId) : null;
      if (datos && (!proyecto || (entregableId && !entregable))) continue;
      const item = {
        proyectoId,
        ...(entregableId ? { entregableId } : {}),
        nombre: recortar(entregable?.nombre ?? proyecto?.nombre ?? p.texto, 120),
      };
      const dia = fecha ?? (ISO.test(entregable?.fecha ?? '') ? entregable.fecha : null);
      if (dia) item.fecha = dia;
      if (persona) { items.push({ personaId: persona, ...item }); conAlgo = true; } else sueltos.push({ item, entregable });
    }
  }
  cerrarPersona();
  // Sin persona nombrada antes, el entregable se le recuerda a sus responsables.
  for (const { item, entregable } of sueltos) {
    for (const id of responsablesDe(entregable)) {
      if (!activas || activas.has(id)) items.push({ personaId: id, ...item });
    }
  }
  const vistos = new Set();
  const unicos = items.filter((i) => {
    const clave = `${i.personaId}|${i.proyectoId ?? ''}|${i.entregableId ?? ''}`;
    return !vistos.has(clave) && vistos.add(clave);
  }).slice(0, MAX_ITEMS_RECORDATORIO);
  if (!unicos.length) return { error: 'Nombra con @ a quién se lo recuerdas.' };
  return { para: [...new Set(unicos.map((i) => i.personaId))], items: unicos };
}

// Lo que se guarda con el mensaje: solo campos conocidos y recortados.
export function recordatorioValido(r) {
  if (!r || typeof r !== 'object') return null;
  const items = lista(r.items).slice(0, MAX_ITEMS_RECORDATORIO).map((i) => ({
    personaId: ID.test(i?.personaId ?? '') ? i.personaId : null,
    ...(ID.test(i?.proyectoId ?? '') ? { proyectoId: i.proyectoId } : {}),
    ...(ID.test(i?.entregableId ?? '') ? { entregableId: i.entregableId } : {}),
    ...(recortar(i?.nombre, 120) ? { nombre: recortar(i.nombre, 120) } : {}),
    ...(ISO.test(i?.fecha ?? '') ? { fecha: i.fecha } : {}),
  })).filter((i) => i.personaId);
  if (!items.length) return null;
  return { para: [...new Set(items.map((i) => i.personaId))], items };
}

// Lo que le toca a una persona dentro del recordatorio.
export const itemsDe = (recordatorio, personaId) => lista(recordatorio?.items).filter((i) => i.personaId === personaId);

// Las fechas del recordatorio, sin repetir y en orden.
export const fechasDe = (recordatorio) => [...new Set(lista(recordatorio?.items).map((i) => i.fecha).filter(Boolean))].sort();

// «Forms y Base limpia», «Forms, Base y 2 más».
export function listaDeNombres(nombres) {
  const n = nombres.filter(Boolean);
  if (n.length <= 1) return n[0] ?? '';
  if (n.length <= 3) return `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
  return `${n.slice(0, 2).join(', ')} y ${n.length - 2} más`;
}

// «para hoy», «para mañana», «para el 23 de diciembre».
export function paraCuando(fecha, hoy) {
  if (!ISO.test(fecha ?? '')) return '';
  if (fecha === hoy) return 'para hoy';
  const manana = ISO.test(hoy ?? '') ? new Date(Date.parse(`${hoy}T12:00:00Z`) + 86400000).toISOString().slice(0, 10) : null;
  if (fecha === manana) return 'para mañana';
  return `para el ${fechaLlana(fecha)}`;
}

// La novedad que recibe cada persona nombrada: quién, qué y para cuándo, sin
// citar el mensaje.
export function novedadesDeRecordatorio({ recordatorio, mensaje, autor, datos = null, canalRuta = null, en }) {
  const proyectos = new Map(lista(datos?.proyectos).map((p) => [p.id, p]));
  return lista(recordatorio?.para).map((personaId) => {
    const mios = itemsDe(recordatorio, personaId);
    const nombres = mios.map((i) => i.nombre).filter(Boolean);
    const fechas = [...new Set(mios.map((i) => i.fecha).filter(Boolean))].sort();
    const proyectoIds = [...new Set(mios.map((i) => i.proyectoId).filter(Boolean))];
    const proyecto = proyectoIds.length === 1 ? proyectos.get(proyectoIds[0]) : null;
    // La fecha va escrita entera: «para hoy» dejaría de ser cierto mañana.
    const cuando = fechas.length ? `para el ${fechaLlana(fechas[0])}` : '';
    const detalle = [listaDeNombres(nombres), cuando].filter(Boolean).join(' · ');
    return {
      id: `recordar-${mensaje.id}-${personaId}`,
      en,
      para: personaId,
      tipo: 'recordatorio',
      texto: `${autor ?? 'Coordinación'} te recuerda`,
      ...(detalle ? { detalle: detalle.charAt(0).toUpperCase() + detalle.slice(1) } : {}),
      ...(proyecto ? { proyectoId: proyecto.id, proyecto: proyecto.nombre } : {}),
      ...(canalRuta ? { ruta: canalRuta } : {}),
      ...(autor ? { autor } : {}),
      objetivo: { tipo: 'mensaje', id: mensaje.id },
    };
  });
}

// El aviso del día de la fecha en el chat: las personas y lo suyo que vence
// hoy, como piezas (se ven como cápsulas).
export function textoDelDia(recordatorio, dia, nombres = new Map()) {
  const deHoy = lista(recordatorio?.items).filter((i) => i.fecha === dia);
  if (!deHoy.length) return null;
  const porPersona = new Map();
  for (const i of deHoy) {
    if (!porPersona.has(i.personaId)) porPersona.set(i.personaId, []);
    if (i.nombre) porPersona.get(i.personaId).push(i);
  }
  const partes = [...porPersona].map(([personaId, cosas]) => [
    piezaComoTexto('persona', personaId, nombres.get(personaId) ?? 'Persona'),
    ...cosas.map((i) => (i.entregableId
      ? piezaComoTexto('entregable', `${i.proyectoId}/${i.entregableId}`, i.nombre)
      : piezaComoTexto('proyecto', i.proyectoId, i.nombre))),
  ].join(' '));
  return `Vence hoy: ${partes.join(' · ')}`;
}
