// El correo que recibe quien corrige una entrega devuelta (dueño, 22 dic: «como
// nos aseguramos que les llegue una notificación de correo electrónico?»): qué
// volvió, para cuándo y las observaciones, con un botón al producto. Sale del
// Gmail de coordinación (servicios/web/src/devoluciones.js). Sin React.
import { colorSeguro, escapar, hojaDeFecha, marcoDeCorreo } from './correo-html.js';
import { responsablesDeEntregable } from './domain.js';
import { fechaLlana } from './novedades.js';
import { cicloDe, observacionesAVerificar } from './revision.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// La devolución vigente de un producto: { proyecto, entregable, ronda, plazo,
// observaciones: [texto], para: [personaId] }; null si no está devuelto.
// `para`: quien envió esa versión y quienes tienen el producto a cargo, activos.
export function devolucionVigente(datos, proyectoId, entregableId) {
  const proyecto = lista(datos?.proyectos).find((p) => p?.id === proyectoId);
  const entregable = lista(proyecto?.entregables).find((e) => e?.id === entregableId);
  if (!entregable || cicloDe(entregable).fase !== 'comentarios') return null;
  const devuelta = observacionesAVerificar(entregable);
  if (!devuelta) return null;
  const activas = new Set(lista(datos.responsables).filter((r) => r?.id && r.estado !== 'retirado').map((r) => r.id));
  const envio = lista(entregable.rondas)[devuelta.ronda - 1]?.enviadoPor;
  return {
    proyecto,
    entregable,
    ronda: devuelta.ronda,
    plazo: devuelta.plazo,
    observaciones: devuelta.observaciones.map((o) => o.texto),
    para: [...new Set([envio, ...responsablesDeEntregable(entregable)])].filter((id) => activas.has(id)),
  };
}

// → { asunto, texto, html }
export function correoDeDevolucion({ proyecto, entregable, plazo, observaciones, autor = null, enlace }) {
  const nombre = entregable.nombre || 'Entrega';
  const cuando = plazo ? `para el ${fechaLlana(plazo)}` : '';
  const asunto = [`Observaciones: ${nombre}`, cuando].filter(Boolean).join(', ');
  const varias = observaciones.length > 1;
  const titulo = autor ? `Observaciones de ${autor}` : 'Observaciones';
  const texto = [
    `${nombre} (${proyecto.nombre}) volvió con observaciones${cuando ? `, por corregir ${cuando}` : ''}.`,
    '',
    `${titulo}:`,
    ...observaciones.map((o, i) => (varias ? `${i + 1}. ${o}` : o)),
    '',
    `Ver en ArtTracker: ${enlace}`,
    '',
  ].join('\n');

  const cabeza = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 24px"><tr>
${plazo ? `<td width="68" valign="top">${hojaDeFecha(plazo)}</td><td width="18"></td>` : ''}
<td valign="middle"><div style="font-size:19px;line-height:25px;font-weight:700;color:#1F2A27">${escapar(nombre)}</div><div style="font-size:14px;line-height:20px;color:#5B6B66;margin-top:3px"><span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${colorSeguro(proyecto.color)};margin-right:7px"></span>${escapar(proyecto.nombre)}</div>${cuando ? `<div style="font-size:14px;line-height:20px;color:#1F2A27;margin-top:3px">Por corregir ${cuando}</div>` : ''}</td>
</tr></table>`;
  const punto = (o, i) => `<tr>${varias ? `<td width="24" valign="top" style="font-size:15px;line-height:23px;font-weight:600;color:#134E4A;padding-top:${i ? 10 : 0}px">${i + 1}.</td>` : ''}<td valign="top" style="font-size:15px;line-height:23px;color:#1F2A27;padding-top:${i ? 10 : 0}px">${escapar(o).replaceAll('\n', '<br>')}</td></tr>`;
  const puntos = `<div style="margin:0 0 24px;padding:16px 18px;background:#F1F6F3;border-radius:12px"><div style="font-size:13px;line-height:18px;font-weight:600;color:#134E4A;margin-bottom:6px">${escapar(titulo)}</div><table role="presentation" cellpadding="0" cellspacing="0" width="100%">${observaciones.map(punto).join('')}</table></div>`;
  return { asunto, texto, html: marcoDeCorreo({ asunto, etiqueta: 'Entrega devuelta', cuerpo: `${cabeza}${puntos}`, boton: 'Ver en ArtTracker', enlace }) };
}
