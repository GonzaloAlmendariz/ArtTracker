// El correo que recibe quien corrige una entrega devuelta (dueño, 22 dic: «como
// nos aseguramos que les llegue una notificación de correo electrónico?»): qué
// volvió, para cuándo y un botón a las observaciones, que se leen en la app
// (dueño, 22 dic: «mucho más sencillo ya que estamos describiendo todo en los
// comentarios»). Sale del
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
  const cuantas = observaciones.length === 1 ? '1 observación' : `${observaciones.length} observaciones`;
  const frase = `${autor ? `${autor} dejó ${cuantas}` : `Hay ${cuantas}`}${cuando ? `, por corregir ${cuando}` : ''}.`;
  const texto = [`${nombre} (${proyecto.nombre})`, frase, '', `Ver las observaciones: ${enlace}`, ''].join('\n');
  const cuerpo = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 24px"><tr>
${plazo ? `<td width="68" valign="top">${hojaDeFecha(plazo)}</td><td width="18"></td>` : ''}
<td valign="middle"><div style="font-size:19px;line-height:25px;font-weight:700;color:#1F2A27">${escapar(nombre)}</div><div style="font-size:14px;line-height:20px;color:#5B6B66;margin-top:3px"><span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${colorSeguro(proyecto.color)};margin-right:7px"></span>${escapar(proyecto.nombre)}</div></td>
</tr></table><div style="margin:0 0 24px;font-size:15px;line-height:23px;color:#1F2A27">${escapar(frase)}</div>`;
  return { asunto, texto, html: marcoDeCorreo({ asunto, etiqueta: 'Entrega devuelta', cuerpo, boton: 'Ver las observaciones', enlace }) };
}
