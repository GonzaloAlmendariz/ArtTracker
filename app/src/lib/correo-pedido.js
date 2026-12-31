// El correo que recibe coordinación cuando alguien del equipo pide otra fecha
// (dueño, 30 dic: «siento que se podría notificar mejor y mostrar mejor»): quién,
// qué, de qué fecha a cuál y por qué. Se responde en la app. Sale del Gmail de
// coordinación (servicios/web/src/devoluciones.js). Sin React.
import { colorSeguro, diaDe, escapar, marcoDeCorreo } from './correo-html.js';
import { fechaLlana, rangoLlano } from './novedades.js';

// → { asunto, texto, html }
export function correoDePedido({ persona, proyecto, nombre, correccion, antes, fecha, que, motivo, puedeResponder = false, enlace }) {
  const quien = persona?.nombre ?? 'Alguien del equipo';
  const pieza = `${correccion ? 'Corrección de ' : ''}${nombre || 'Entrega'}`;
  const cambio = antes ? rangoLlano(antes, fecha) : `al ${fechaLlana(fecha)}`;
  const asunto = `${quien} ${que}: ${pieza}`;
  const titular = `${quien} ${que}`;
  const deCuando = `${cambio[0].toUpperCase()}${cambio.slice(1)}`;
  const pie = puedeResponder && persona ? `Para escribirle a ${quien}, responde este correo.` : '';
  const cuerpo = `${proyecto ? `<div style="font-size:14px;line-height:20px;color:#5B6B66"><span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${colorSeguro(proyecto.color)};margin-right:7px"></span>${escapar(proyecto.nombre)}</div>` : ''}
<div style="font-size:22px;line-height:29px;font-weight:700;color:#1F2A27;margin:4px 0 20px">${escapar(pieza)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 20px;background:#F1F6F3;border-radius:12px;border-collapse:separate"><tr>
<td valign="middle" style="padding:16px"><div style="font-size:16px;line-height:22px;font-weight:700;color:#1F2A27">${escapar(titular)}</div><div style="font-size:14px;line-height:20px;color:#3D4B46;margin-top:2px">${deCuando}</div>${motivo ? `<div style="font-size:14px;line-height:21px;color:#1F2A27;margin-top:10px">Motivo: ${escapar(motivo)}</div>` : ''}</td>
</tr></table>`;
  return {
    asunto,
    texto: [
      `${pieza}${proyecto ? ` (${proyecto.nombre})` : ''}`, `${titular}, ${cambio} (${diaDe(fecha)}).`, ...(motivo ? [`Motivo: ${motivo}`] : []),
      '', `Revisar el pedido: ${enlace}`, ...(pie ? ['', pie] : []), '',
    ].join('\n'),
    html: marcoDeCorreo({ asunto, etiqueta: 'Pedido de fecha', cuerpo, boton: 'Revisar el pedido', enlace, previo: `${deCuando}${motivo ? `. ${motivo}` : ''}`, pie }),
  };
}
