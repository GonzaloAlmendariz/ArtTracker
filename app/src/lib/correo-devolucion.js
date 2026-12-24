// El correo que recibe quien corrige una entrega devuelta (dueño, 22 dic: «como
// nos aseguramos que les llegue una notificación de correo electrónico?»): qué
// volvió, para cuándo y un botón a las observaciones, que se leen en la app
// (dueño, 22 dic: «mucho más sencillo ya que estamos describiendo todo en los
// comentarios»). Y el del visto bueno (dueño,
// 22 dic: «o tiene que subsanar o ya acabó su chamba en ese lado y ya puede
// respirar tranquilo»). Y el que recibe coordinación cuando el equipo envía una
// versión (dueño, 22 dic: «a mí tendría que llegar […] cuando ellos o envían su
// borrador […] o envían una versión subsanada»). Salen del Gmail de coordinación (servicios/web/src/devoluciones.js). Sin React.
import { colorSeguro, diaDe, escapar, hojaDeFecha, marcoDeCorreo } from './correo-html.js';
import { responsablesDeEntregable } from './domain.js';
import { enlaceNuevoEnGoogleCalendar } from './google-calendar.js';
import { normalizarAdjuntos } from './adjuntos.js';
import { correccionLlana, fechaLlana } from './novedades.js';
import { cicloDe, correccionEnviada, observacionesAVerificar } from './revision.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// Quien envió esa versión y quienes tienen el producto a cargo, activos.
function quienesLoReciben(datos, entregable, ronda) {
  const activas = new Set(lista(datos.responsables).filter((r) => r?.id && r.estado !== 'retirado').map((r) => r.id));
  const envio = lista(entregable.rondas)[ronda - 1]?.enviadoPor;
  return [...new Set([envio, ...responsablesDeEntregable(entregable)])].filter((id) => activas.has(id));
}

// La devolución vigente de un producto: { proyecto, entregable, ronda, plazo,
// observaciones: [texto], para: [personaId] }; null si no está devuelto.
export function devolucionVigente(datos, proyectoId, entregableId) {
  const proyecto = lista(datos?.proyectos).find((p) => p?.id === proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e?.id === entregableId);
  if (!entregable || cicloDe(entregable).fase !== 'comentarios') return null;
  const devuelta = observacionesAVerificar(entregable);
  if (!devuelta) return null;
  return {
    proyecto,
    entregable,
    ronda: devuelta.ronda,
    plazo: devuelta.plazo,
    observaciones: devuelta.observaciones.map((o) => o.texto),
    para: quienesLoReciben(datos, entregable, devuelta.ronda),
  };
}

// El visto bueno vigente: { proyecto, entregable, ronda, para }; null si la
// última versión no lo tiene (o se deshizo).
export function vistoBuenoVigente(datos, proyectoId, entregableId) {
  const proyecto = lista(datos?.proyectos).find((p) => p?.id === proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e?.id === entregableId);
  const rondas = lista(entregable?.rondas);
  if (rondas.at(-1)?.resultado !== 'visto_bueno' || !['visto_bueno', 'entregado'].includes(cicloDe(entregable).fase)) return null;
  return { proyecto, entregable, ronda: rondas.length, para: quienesLoReciben(datos, entregable, rondas.length) };
}

// En qué va la entrega: lo hecho con su visto, lo de ahora resaltado.
const recorrido = (pasos, ahora, terminado = false) => `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0 22px;table-layout:fixed"><tr>${pasos.map((paso, i) => {
  const [fondo, tinta] = i < ahora ? ['#CFE3DA', '#134E4A'] : i === ahora ? ['#134E4A', '#FFFFFF'] : ['#EDF2EF', '#5B6B66'];
  return `<td align="center" valign="top" style="font-size:12px;line-height:16px;color:${i === ahora ? '#134E4A' : '#5B6B66'};font-weight:${i === ahora ? 700 : 400}"><div style="width:26px;height:26px;line-height:26px;border-radius:13px;margin:0 auto 6px;background:${fondo};color:${tinta};font-size:13px;font-weight:700">${i < ahora || terminado ? '&#10003;&#65038;' : i + 1}</div>${paso}</td>`;
}).join('')}</tr></table>`;

const encabezado = (proyecto, nombre, ronda) => `<div style="font-size:14px;line-height:20px;color:#5B6B66"><span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${colorSeguro(proyecto.color)};margin-right:7px"></span>${escapar(proyecto.nombre)}, versión ${ronda}</div>
<div style="font-size:22px;line-height:29px;font-weight:700;color:#1F2A27;margin-top:4px">${escapar(nombre)}</div>`;

// → { asunto, texto, html }
export function correoDeDevolucion({ proyecto, entregable, ronda, plazo, observaciones, autor = null, enlace }) {
  const nombre = entregable.nombre || 'Entrega';
  const cuando = plazo ? `para el ${diaDe(plazo)} ${fechaLlana(plazo)}` : '';
  const asunto = [`Observaciones: ${nombre}`, plazo ? `para el ${fechaLlana(plazo)}` : ''].filter(Boolean).join(', ');
  const cuantas = observaciones.length === 1 ? '1 observación' : `${observaciones.length} observaciones`;
  const titular = autor ? `${autor} dejó ${cuantas}` : `Hay ${cuantas}`;
  const entregar = `${enlace}${enlace.split('#').at(-1).includes('?') ? '&' : '?'}enviar=1`;
  const calendario = plazo ? enlaceNuevoEnGoogleCalendar({
    titulo: `Entregar: ${nombre}`, fecha: plazo, todoElDia: true, descripcion: `${proyecto.nombre}\n${enlace}`,
  }) : null;
  const pie = 'Las dudas se pueden responder en este mismo correo.';
  const texto = [
    `${nombre} (${proyecto.nombre}, versión ${ronda})`,
    `${titular}${cuando ? `, por corregir ${cuando}` : ''}.`,
    '',
    `Ver las observaciones: ${enlace}`,
    `Enviar versión corregida: ${entregar}`,
    ...(calendario ? [`Agregar al calendario: ${calendario}`] : []),
    '',
    pie,
    '',
  ].join('\n');
  const cuerpo = `${encabezado(proyecto, nombre, ronda)}
${recorrido(['Enviada', 'Observaciones', 'Nueva versión', 'Visto bueno'], 1)}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 20px;background:#F1F6F3;border-radius:12px;border-collapse:separate"><tr>
${plazo ? `<td width="68" style="padding:16px 0 16px 16px">${hojaDeFecha(plazo)}</td>` : ''}
<td valign="middle" style="padding:16px"><div style="font-size:16px;line-height:22px;font-weight:700;color:#1F2A27">${escapar(titular)}</div>${cuando ? `<div style="font-size:14px;line-height:20px;color:#3D4B46;margin-top:2px">Por corregir ${cuando}</div><a href="${escapar(calendario)}" style="display:inline-block;margin-top:6px;font-size:14px;line-height:20px;font-weight:600;color:#134E4A;text-decoration:none">Agregar al calendario &#8250;</a>` : ''}</td>
</tr></table>`;
  return {
    asunto,
    texto,
    html: marcoDeCorreo({
      asunto, etiqueta: 'Entrega devuelta', cuerpo, boton: 'Ver las observaciones', enlace,
      previo: `${titular}${cuando ? `, por corregir ${cuando}` : ''}.`,
      segundo: { boton: 'Enviar versión corregida', enlace: entregar },
      pie,
    }),
  };
}

// El del visto bueno: su parte de esa entrega terminó. → { asunto, texto, html }
export function correoDeVistoBueno({ proyecto, entregable, ronda, autor = null, enlace }) {
  const nombre = entregable.nombre || 'Entrega';
  const asunto = `Visto bueno: ${nombre}`;
  const titular = autor ? `${autor} dio el visto bueno` : 'Tiene visto bueno';
  const cierre = 'Tu parte de esta entrega ya está terminada. No queda nada pendiente.';
  const pasos = ronda > 1 ? ['Enviada', 'Observaciones', 'Corregida', 'Visto bueno'] : ['Enviada', 'Revisada', 'Visto bueno'];
  const cuerpo = `${encabezado(proyecto, nombre, ronda)}
${recorrido(pasos, pasos.length - 1, true)}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 20px;background:#F1F6F3;border-radius:12px;border-collapse:separate"><tr>
<td width="44" valign="middle" style="padding:16px 0 16px 16px"><div style="width:44px;height:44px;line-height:44px;border-radius:22px;background:#134E4A;color:#FFFFFF;font-size:22px;font-weight:700;text-align:center">&#10003;&#65038;</div></td>
<td valign="middle" style="padding:16px"><div style="font-size:16px;line-height:22px;font-weight:700;color:#1F2A27">${escapar(titular)}</div><div style="font-size:14px;line-height:20px;color:#3D4B46;margin-top:2px">${cierre}</div></td>
</tr></table>`;
  return {
    asunto,
    texto: [`${nombre} (${proyecto.nombre}, versión ${ronda})`, `${titular}. ${cierre}`, '', `Ver la entrega: ${enlace}`, ''].join('\n'),
    html: marcoDeCorreo({ asunto, etiqueta: 'Visto bueno', cuerpo, boton: 'Ver la entrega', enlace, previo: `${titular}. ${cierre}` }),
  };
}

const MAX_DESCRIPCION = 280;

// La versión que acaba de enviar el equipo, para quien la revisa.
// → { proyecto, entregable, ronda, correccion, descripcion, archivos }; null si
// ya no está por revisar.
export function entregaRecibida(datos, proyectoId, entregableId) {
  const proyecto = lista(datos?.proyectos).find((p) => p?.id === proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e?.id === entregableId);
  if (!entregable || cicloDe(entregable).fase !== 'listo') return null;
  const ultima = entregable.rondas.at(-1);
  const descripcion = String(ultima.cambios ?? '').trim();
  return {
    proyecto,
    entregable,
    ronda: entregable.rondas.length,
    correccion: correccionEnviada(entregable),
    descripcion: descripcion.length > MAX_DESCRIPCION ? `${descripcion.slice(0, MAX_DESCRIPCION).trimEnd()}…` : descripcion,
    archivos: normalizarAdjuntos(ultima.adjuntos).length || (ultima.archivo ? 1 : 0),
  };
}

// El que recibe quien revisa. → { asunto, texto, html }
export function correoDeEntregaRecibida({ proyecto, entregable, ronda, correccion, descripcion, archivos, autor = null, puedeResponder = false, enlace }) {
  const nombre = entregable.nombre || 'Entrega';
  const quien = autor ?? 'El equipo';
  const asunto = `${correccion ? 'Versión corregida' : 'Por revisar'}: ${nombre}`;
  const titular = correccion ? `${quien} envió la versión corregida` : `${quien} envió ${ronda > 1 ? 'una nueva versión' : 'su versión'}`;
  const datos = [
    correccion && correccion.marcadas !== null ? correccionLlana(correccion) : null,
    archivos ? (archivos === 1 ? '1 archivo' : `${archivos} archivos`) : null,
  ].filter(Boolean).join(', ');
  const pie = puedeResponder && autor ? `Al responder este correo le escribes a ${autor}.` : '';
  const pasos = correccion ? ['Observaciones', 'Corregida', 'Tu revisión', 'Visto bueno'] : ['Enviada', 'Tu revisión', 'Visto bueno'];
  const cuerpo = `${encabezado(proyecto, nombre, ronda)}
${recorrido(pasos, pasos.length - 2)}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 20px;background:#F1F6F3;border-radius:12px;border-collapse:separate"><tr>
<td style="padding:16px"><div style="font-size:16px;line-height:22px;font-weight:700;color:#1F2A27">${escapar(titular)}</div>${datos ? `<div style="font-size:14px;line-height:20px;color:#3D4B46;margin-top:2px">${datos}</div>` : ''}${descripcion ? `<div style="font-size:14px;line-height:21px;color:#1F2A27;margin-top:10px">${escapar(descripcion).replace(/\r?\n/g, '<br>')}</div>` : ''}</td>
</tr></table>`;
  return {
    asunto,
    texto: [
      `${nombre} (${proyecto.nombre}, versión ${ronda})`, `${titular}${datos ? `: ${datos}` : ''}.`, ...(descripcion ? ['', descripcion] : []),
      '', `Revisar la entrega: ${enlace}`, ...(pie ? ['', pie] : []), '',
    ].join('\n'),
    html: marcoDeCorreo({
      asunto, etiqueta: 'Por revisar', cuerpo, boton: 'Revisar la entrega', enlace, previo: `${titular}${datos ? `: ${datos}` : ''}.`, pie,
    }),
  };
}
