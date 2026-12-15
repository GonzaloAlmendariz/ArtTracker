// Envío de correos del servidor (versión 2, tanda 10): por ahora solo el
// resumen diario. Apagado hasta que el dueño conecte un servicio de envío;
// sin él, la app sigue mostrando las novedades y la vista previa del correo.
//
// Dos maneras, sin tocar el código para cambiar de una a otra:
//   · Cloudflare Email Service: un binding `send_email` llamado CORREO en
//     wrangler.toml, más la variable CORREO_DESDE (una dirección de un dominio
//     que el dueño haya sumado a Email Service).
//   · Un servicio por HTTP con clave (CORREO_PROVEEDOR = «resend»): secreto
//     CORREO_CLAVE y variable CORREO_DESDE (dirección verificada en ese
//     servicio).
// Ninguno funciona sin un dominio propio: es un paso del dueño (LEEME).
export const URL_RESEND = 'https://api.resend.com/emails';

const desde = (env) => (typeof env.CORREO_DESDE === 'string' && env.CORREO_DESDE.includes('@') ? env.CORREO_DESDE.trim() : null);

export function proveedorCorreo(env) {
  if (!desde(env)) return null;
  if (env.CORREO && typeof env.CORREO.send === 'function') return 'cloudflare';
  if (String(env.CORREO_PROVEEDOR ?? '').trim().toLowerCase() === 'resend' && env.CORREO_CLAVE) return 'resend';
  return null;
}

export const correoConfigurado = (env) => Boolean(proveedorCorreo(env));

// Manda un correo. Nunca lanza: devuelve { enviado, motivo? }.
export async function enviarCorreo(env, { para, asunto, texto, html }, { fetchImpl = fetch } = {}) {
  const proveedor = proveedorCorreo(env);
  if (!proveedor) return { enviado: false, motivo: 'sin_configurar' };
  if (typeof para !== 'string' || !para.includes('@')) return { enviado: false, motivo: 'sin_correo' };
  try {
    if (proveedor === 'cloudflare') {
      await env.CORREO.send({ from: desde(env), to: para, subject: asunto, text: texto, html });
      return { enviado: true };
    }
    const r = await fetchImpl(URL_RESEND, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.CORREO_CLAVE}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: desde(env), to: [para], subject: asunto, text: texto, html }),
    });
    if (!r.ok) return { enviado: false, motivo: `proveedor_${r.status}` };
    return { enviado: true };
  } catch (e) {
    console.error('No se pudo enviar el correo:', e);
    return { enviado: false, motivo: 'error' };
  }
}
