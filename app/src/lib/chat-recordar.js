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
import { entregableCerrado } from './domain.js';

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

// Lo escrito a mano en el recordatorio, sin las líneas que solo enumeran a
// quién, qué y para cuándo («Para 23 dic: Ulises Forms y Gabriel Base»).
const DE_ENLACE = new Set(['para', 'el', 'la', 'los', 'las', 'y', 'e', 'de', 'del', 'a', 'esta', 'estan', 'pendiente', 'pendientes']);
export function loEscrito(texto) {
  return sinComando(texto).split('\n').filter((linea) => {
    const suelto = partesDeMensaje(linea).filter((p) => p.tipo !== 'pieza').map((p) => p.texto ?? p.url ?? '').join(' ');
    const palabras = suelto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    return palabras.some((p) => !DE_ENLACE.has(p));
  }).map((linea) => partesDeMensaje(linea).map((p) => (p.tipo === 'texto' || p.tipo === 'pieza' ? p.texto : p.url ?? '')).join('').trim())
    .join('\n').trim();
}

const escapar = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaDe = (iso) => DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const HEX = /^#[0-9a-f]{6}$/i;

// La hoja de calendario del correo: mes, día y día de la semana.
const hojaDeFecha = (iso) => `<table role="presentation" cellpadding="0" cellspacing="0" width="68" style="border-collapse:separate;border:1px solid #CFDDD6;border-radius:12px;background:#FFFFFF;text-align:center">
<tr><td style="background:#134E4A;color:#FFFFFF;font-size:12px;line-height:16px;font-weight:600;padding:4px 0;border-radius:11px 11px 0 0">${fechaLlana(iso).split(' de ')[1].slice(0, 3)}</td></tr>
<tr><td style="font-size:28px;line-height:32px;font-weight:700;color:#1F2A27;padding:6px 0 0">${Number(iso.slice(8))}</td></tr>
<tr><td style="font-size:12px;line-height:16px;color:#5B6B66;padding:0 0 7px">${diaDe(iso)}</td></tr>
</table>`;

// El correo que recibe una persona nombrada (sale del Gmail de coordinación):
// lo suyo junto a su fecha, lo escrito a mano y un botón al chat. Impersonal y
// corto. Va con tablas y estilos en línea, sin imágenes: es lo que respetan
// Gmail y Outlook. Devuelve { asunto, texto, html }.
export function correoDeRecordatorio({ recordatorio, personaId, texto = '', autor = null, datos = null, enlace }) {
  const mios = itemsDe(recordatorio, personaId);
  const proyectos = new Map(lista(datos?.proyectos).map((p) => [p.id, p]));
  const cosas = mios.filter((i) => i.nombre);
  const fechas = fechasDe({ items: mios });
  const una = fechas.length === 1 && mios.every((i) => i.fecha) ? fechas[0] : null;
  const nombres = listaDeNombres(cosas.map((i) => i.nombre));
  const asunto = [nombres ? `Recordatorio: ${nombres}` : 'Recordatorio', una ? `para el ${fechaLlana(una)}` : ''].filter(Boolean).join(', ');
  const proyectoDe = (i) => (i.entregableId ? proyectos.get(i.proyectoId) ?? null : null);
  const escrito = loEscrito(texto);

  const entrada = cosas.length
    ? `${cosas.length === 1 ? 'Está pendiente' : 'Están pendientes'}${una ? ` para el ${fechaLlana(una)}` : ''}:`
    : una ? `Hay un pendiente para el ${fechaLlana(una)}.` : 'Hay un recordatorio en ArtTracker.';
  const plano = [
    entrada,
    ...cosas.map((i) => {
      const detalle = [proyectoDe(i)?.nombre, !una && i.fecha ? `para el ${fechaLlana(i.fecha)}` : null].filter(Boolean).join(', ');
      return `- ${i.nombre}${detalle ? ` (${detalle})` : ''}`;
    }),
    ...(escrito ? ['', escrito] : []),
    '',
    `Confirmar en ArtTracker: ${enlace}`,
    '',
  ].join('\n');

  // Un bloque por fecha, en orden; lo que no tiene fecha, al final.
  const grupos = [...fechas, null]
    .map((fecha) => ({ fecha, cosas: cosas.filter((i) => (i.fecha ?? null) === fecha) }))
    .filter((g) => g.cosas.length || (g.fecha && !cosas.length));
  const cosaHtml = (i, n) => {
    const p = proyectoDe(i);
    const punto = p ? `<span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${HEX.test(p.color ?? '') ? p.color : '#134E4A'};margin-right:7px"></span>` : '';
    return `<div style="${n ? 'margin-top:14px' : ''}"><div style="font-size:19px;line-height:25px;font-weight:700;color:#1F2A27">${escapar(i.nombre)}</div>${p ? `<div style="font-size:14px;line-height:20px;color:#5B6B66;margin-top:3px">${punto}${escapar(p.nombre)}</div>` : ''}</div>`;
  };
  const bloques = grupos.map((g) => `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 24px"><tr>
${g.fecha ? `<td width="68" valign="top">${hojaDeFecha(g.fecha)}</td><td width="18"></td>` : ''}
<td valign="middle">${g.cosas.length ? g.cosas.map(cosaHtml).join('') : `<div style="font-size:19px;line-height:25px;font-weight:700;color:#1F2A27">Pendiente para el ${escapar(diaDe(g.fecha))}</div>`}</td>
</tr></table>`).join('\n');
  const nota = escrito ? `<div style="margin:0 0 24px;padding:16px 18px;background:#F1F6F3;border-radius:12px;font-size:15px;line-height:23px;color:#1F2A27">${autor ? `<div style="font-size:13px;line-height:18px;font-weight:600;color:#134E4A;margin-bottom:4px">${escapar(autor)}</div>` : ''}${escapar(escrito).replaceAll('\n', '<br>')}</div>` : '';

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapar(asunto)}</title></head>
<body style="margin:0;padding:0;background:#EAF1ED">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#EAF1ED;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;text-align:left">
<tr><td style="padding:0 6px 12px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td style="font-size:15px;line-height:20px;font-weight:700;color:#134E4A">ArtTracker</td><td align="right" style="font-size:13px;line-height:20px;color:#5B6B66">Recordatorio</td></tr></table></td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #D6E2DC;border-radius:16px;padding:26px 24px 24px">
${bloques}${nota}
<a href="${escapar(enlace)}" style="display:block;background:#134E4A;color:#FFFFFF;text-align:center;text-decoration:none;font-size:16px;line-height:22px;font-weight:600;padding:12px 16px;border-radius:10px">Confirmar en ArtTracker</a>
</td></tr></table>
</td></tr></table></body></html>`;
  return { asunto, texto: plano, html };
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

// ── Editor de «/recordar» (21 dic, dueño: «sigue sin habilitarse un editor
// profesional cuando le doy a recordar») ──────────────────────────────────
// El editor arma { fecha, filas: [{ personaId, nombre, cosas: [{ proyectoId,
// entregableId?, nombre }] }] } y esto lo vuelve el texto con piezas que lee
// leerRecordatorio: «Para 23 dic: Bruno Informe y Diana Base».
export function lineaDeRecordatorio({ fecha = null, fechaEtiqueta = null, filas = [] }) {
  const personas = lista(filas).filter((f) => f?.personaId).map((f) => [
    piezaComoTexto('persona', f.personaId, f.nombre ?? 'Persona'),
    ...lista(f.cosas).map((c) => (c.entregableId
      ? piezaComoTexto('entregable', `${c.proyectoId}/${c.entregableId}`, c.nombre)
      : piezaComoTexto('proyecto', c.proyectoId, c.nombre))),
  ].join(' '));
  if (!personas.length) return '';
  const juntas = personas.length === 1 ? personas[0] : `${personas.slice(0, -1).join(', ')} y ${personas.at(-1)}`;
  return ISO.test(fecha ?? '') ? `Para ${piezaComoTexto('fecha', fecha, fechaEtiqueta ?? fecha)}: ${juntas}` : juntas;
}

// El mensaje completo: el saludo (opcional) y debajo la línea. Las piezas del
// saludo van como texto: a quién, qué y para cuándo los dice solo el editor
// (una fecha o una persona en el saludo cambiaba el recordatorio).
export function textoDelEditor({ saludo = '', ...resto }) {
  const linea = lineaDeRecordatorio(resto);
  const arriba = partesDeMensaje(String(saludo ?? ''))
    .map((p) => (p.tipo === 'texto' ? p.texto : p.tipo === 'pieza' ? p.texto : p.url ?? ''))
    .join('').trim();
  return `/recordar ${[arriba, linea].filter(Boolean).join('\n')}`;
}

// Abierto mientras no se entregó (uno aprobado aún puede faltar enviarlo).
const abiertoEnt = (e) => !entregableCerrado(e);

// Lo que conviene ofrecer para una persona: sus entregables abiertos (los que
// vencen en la fecha elegida primero, luego por fecha) y, al buscar, también
// los de otros y los proyectos.
export function opcionesParaPersona({ proyectos = [], personaId = null, fecha = null, consulta = '', ya = [] }) {
  const aguja = String(consulta ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const coincide = (t) => !aguja || String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(aguja);
  const tomadas = new Set(lista(ya).map((c) => `${c.proyectoId}/${c.entregableId ?? ''}`));
  const salida = [];
  for (const p of lista(proyectos)) {
    for (const e of lista(p.entregables)) {
      if (!abiertoEnt(e) || tomadas.has(`${p.id}/${e.id}`)) continue;
      const suyo = Boolean(personaId) && responsablesDe(e).includes(personaId);
      if (!suyo && !aguja) continue;
      if (!coincide(e.nombre) && !coincide(p.nombre)) continue;
      salida.push({ proyectoId: p.id, entregableId: e.id, nombre: e.nombre, proyecto: p.nombre, fecha: ISO.test(e.fecha ?? '') ? e.fecha : null, suyo, venceEse: Boolean(fecha) && e.fecha === fecha });
    }
  }
  salida.sort((a, b) => (b.venceEse - a.venceEse) || (b.suyo - a.suyo) || String(a.fecha ?? '9').localeCompare(String(b.fecha ?? '9')));
  const proyectosOk = aguja ? lista(proyectos).filter((p) => !tomadas.has(`${p.id}/`) && coincide(p.nombre))
    .map((p) => ({ proyectoId: p.id, nombre: p.nombre, esProyecto: true })) : [];
  return [...salida.slice(0, 12), ...proyectosOk.slice(0, 4)];
}

// Con una fecha elegida: lo abierto que vence ese día, con sus responsables,
// para sumarlo de un toque.
export function vencenEse({ proyectos = [], fecha = null, personas = [] }) {
  if (!ISO.test(fecha ?? '')) return [];
  const activas = new Map(lista(personas).map((p) => [p.id, p.nombre]));
  const salida = [];
  for (const p of lista(proyectos)) {
    for (const e of lista(p.entregables)) {
      if (e.fecha !== fecha || !abiertoEnt(e)) continue;
      for (const id of responsablesDe(e)) {
        if (activas.has(id)) salida.push({ personaId: id, persona: activas.get(id), proyectoId: p.id, entregableId: e.id, nombre: e.nombre });
      }
    }
  }
  return salida;
}

// Cuántas cosas cuenta el servidor: cada persona sin nada vale una.
export const itemsDelEditor = (filas) => lista(filas).reduce((n, f) => n + Math.max(lista(f.cosas).length, 1), 0);

// Suma una cosa a la persona (creando su fila si falta), sin repetir y sin
// pasar de MAX_ITEMS_RECORDATORIO (lo que el servidor guarda).
export function sumarCosa(filas, { personaId, persona, ...cosa }) {
  const fila0 = lista(filas).find((f) => f.personaId === personaId);
  const suma = !fila0 ? 1 : cosa.proyectoId && lista(fila0.cosas).length ? 1 : 0;
  if (itemsDelEditor(filas) + suma > MAX_ITEMS_RECORDATORIO) return filas;
  const lista2 = lista(filas).map((f) => ({ ...f, cosas: [...lista(f.cosas)] }));
  let fila = lista2.find((f) => f.personaId === personaId);
  if (!fila) { fila = { personaId, nombre: persona, cosas: [] }; lista2.push(fila); }
  const clave = (c) => `${c.proyectoId}/${c.entregableId ?? ''}`;
  if (cosa.proyectoId && !fila.cosas.some((c) => clave(c) === clave(cosa))) {
    fila.cosas.push({ proyectoId: cosa.proyectoId, ...(cosa.entregableId ? { entregableId: cosa.entregableId } : {}), nombre: cosa.nombre });
  }
  return lista2;
}
