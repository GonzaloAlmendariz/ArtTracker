// Las piezas comunes de los correos que salen desde el Gmail de coordinación
// (recordatorios y devoluciones). Van con tablas y estilos en línea, sin
// imágenes: es lo que respetan Gmail y Outlook. Sin React.
import { fechaLlana } from './novedades.js';

export const escapar = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaDe = (iso) => DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const HEX = /^#[0-9a-f]{6}$/i;

// La hoja de calendario del correo: mes, día y día de la semana.
export const hojaDeFecha = (iso) => `<table role="presentation" cellpadding="0" cellspacing="0" width="68" style="border-collapse:separate;border:1px solid #CFDDD6;border-radius:12px;background:#FFFFFF;text-align:center">
<tr><td style="background:#134E4A;color:#FFFFFF;font-size:12px;line-height:16px;font-weight:600;padding:4px 0;border-radius:11px 11px 0 0">${fechaLlana(iso).split(' de ')[1].slice(0, 3)}</td></tr>
<tr><td style="font-size:28px;line-height:32px;font-weight:700;color:#1F2A27;padding:6px 0 0">${Number(iso.slice(8))}</td></tr>
<tr><td style="font-size:12px;line-height:16px;color:#5B6B66;padding:0 0 7px">${diaDe(iso)}</td></tr>
</table>`;
export const colorSeguro = (color) => (HEX.test(color ?? '') ? color : '#134E4A');

// La hoja del correo: la marca y de qué trata arriba, el contenido y un botón.
// `cuerpo` llega ya escapado. Opcionales: `previo`, lo que la bandeja muestra
// junto al asunto; `segundo` ({ boton, enlace }), otro botón más discreto; y
// `pie`, una línea bajo la hoja.
export const marcoDeCorreo = ({ asunto, etiqueta, cuerpo, boton, enlace, previo = '', segundo = null, pie = '' }) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapar(asunto)}</title></head>
<body style="margin:0;padding:0;background:#EAF1ED">${previo ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapar(previo)}${'&#8199;&#847; '.repeat(60)}</div>` : ''}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#EAF1ED;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;text-align:left">
<tr><td style="padding:0 6px 12px"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td style="font-size:15px;line-height:20px;font-weight:700;color:#134E4A">ArtTracker</td><td align="right" style="font-size:13px;line-height:20px;color:#5B6B66">${escapar(etiqueta)}</td></tr></table></td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #D6E2DC;border-radius:16px;padding:26px 24px 24px">
${cuerpo}
<a href="${escapar(enlace)}" style="display:block;background:#134E4A;color:#FFFFFF;text-align:center;text-decoration:none;font-size:16px;line-height:22px;font-weight:600;padding:12px 16px;border-radius:10px">${escapar(boton)}</a>${segundo ? `
<a href="${escapar(segundo.enlace)}" style="display:block;margin-top:10px;background:#E4EDE8;color:#134E4A;text-align:center;text-decoration:none;font-size:16px;line-height:22px;font-weight:600;padding:12px 16px;border-radius:10px">${escapar(segundo.boton)}</a>` : ''}
</td></tr>${pie ? `
<tr><td align="center" style="padding:14px 12px 0;font-size:13px;line-height:19px;color:#5B6B66">${escapar(pie)}</td></tr>` : ''}</table>
</td></tr></table></body></html>`;
