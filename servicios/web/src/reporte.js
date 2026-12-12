// Puente al servicio del reporte diario del equipo (servicios/reporte-equipo/) para la
// app web. En Electron la clave del dueño vive cifrada en la Mac; aquí vive
// como secreto del Worker y nunca llega al navegador ni al JSON de datos.
//
//   REPORTE_URL    dirección del servicio (https://…workers.dev)
//   REPORTE_CLAVE  clave del dueño (npx wrangler secret put REPORTE_CLAVE)
//   REPORTE        opcional: service binding al Worker del reporte. Entre dos
//                  Workers de la misma cuenta en workers.dev, fetch directo
//                  falla (error 1042); con el binding no.
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_BYTES = 5 * 1024 * 1024;

export const reporteConfigurado = (env) => Boolean((env.REPORTE || env.REPORTE_URL) && env.REPORTE_CLAVE);

async function pedir(env, metodo, ruta, cuerpo) {
  const base = String(env.REPORTE_URL || 'https://reporte.interno').replace(/\/+$/, '');
  const peticion = new Request(`${base}${ruta}`, {
    method: metodo,
    redirect: 'error',
    headers: { authorization: `Bearer ${env.REPORTE_CLAVE}`, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  try {
    const respuesta = await (env.REPORTE ? env.REPORTE.fetch(peticion) : fetch(peticion));
    const texto = await respuesta.text();
    if (texto.length > MAX_BYTES) return { ok: false, error: 'El servicio respondió con demasiados datos.' };
    let datos = null;
    try { datos = JSON.parse(texto); } catch { datos = null; }
    if (respuesta.status === 401) return { ok: false, error: 'La clave del servicio del reporte (REPORTE_CLAVE) no es correcta.' };
    if (!respuesta.ok || !datos?.ok) return { ok: false, error: datos?.error || `El servicio respondió ${respuesta.status}.` };
    return datos;
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servicio del reporte.' };
  }
}

const sinConfigurar = { ok: false, error: 'El servicio del reporte no está configurado en el servidor (REPORTE_URL y REPORTE_CLAVE).' };

export async function estadoReporte(env) {
  if (!reporteConfigurado(env)) return { ok: true, configurado: false, url: '' };
  const prueba = await pedir(env, 'GET', '/api/dueno/estado');
  return { ok: true, configurado: prueba.ok, url: env.REPORTE_URL || '', avisoTelefono: Boolean(prueba.avisoTelefono), error: prueba.ok ? '' : prueba.error };
}

export async function publicarHojas(env, paquete) {
  if (!reporteConfigurado(env)) return sinConfigurar;
  const hojas = Array.isArray(paquete?.hojas) ? paquete.hojas.slice(0, 14) : [];
  const quitar = Array.isArray(paquete?.quitar) ? paquete.quitar.filter((f) => ISO.test(f)).slice(0, 14) : [];
  return pedir(env, 'PUT', '/api/dueno/hojas', { hojas, quitar });
}

export async function leerDelReporte(env, tipo, desde) {
  if (!reporteConfigurado(env)) return sinConfigurar;
  const fecha = ISO.test(desde ?? '') ? desde : '';
  return pedir(env, 'GET', `/api/dueno/${tipo}${fecha ? `?desde=${fecha}` : ''}`);
}
