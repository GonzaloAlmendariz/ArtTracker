// Vista del equipo (tanda 3 del plan del equipo): GET /api/equipo/vista.
// También GET /api/equipo/preparacion (tanda 7): qué falta para abrir la app
// al equipo, solo coordinación; y GET /api/equipo/mio (versión 2, tanda 12):
// el reporte del día y la pregunta semanal de la persona de la sesión.
//
// Devuelve la lectura que arma vistaEquipo (app/src/lib/operaciones/consultas.js):
// el trabajo de todos, sin las vistas de gestión ni los secretos. La lectura y
// el guardado completos (/api/datos) siguen siendo solo de coordinación.
//
//   coordinación  siempre (es «Ver como equipo»: revisar lo que ve el equipo)
//   equipo        solo con «Abrir la app al equipo» encendido en Ajustes del
//                 espacio; apagado responde 403 con codigo «equipo_cerrado»
//
// El rol llega en usuario.rol («Entrar con Google»); sin él, quien edita es
// coordinación y quien solo consulta es equipo.
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { vistaEquipo } from '../../../app/src/lib/operaciones/consultas.js';
import { leerEspacio } from '../../../app/src/lib/espacio.js';
import { quienEs } from '../../../app/src/lib/identidad.js';
import { diaLima, registrarActividad } from './actividad.js';
import { equipoEntra, googleActivo } from './google.js';
import { rutinasDePersona } from '../../../app/src/lib/rutinas-equipo.js';

// Visitas (tanda 7, medidas de la prueba): la primera vez al día de Lima que
// alguien del equipo abre su vista queda una entrada «visita» en el registro
// de actividad. La marca visitas/<día>/<persona> evita escribir más de una.
export const PREFIJO_VISITAS = 'visitas/';
export async function registrarVisita(bucket, datos, usuario, { ahora = Date.now() } = {}) {
  try {
    const yo = quienEs(datos, usuario);
    if (!yo.personaId || !bucket) return false;
    const clave = `${PREFIJO_VISITAS}${diaLima(ahora)}/${yo.personaId}`;
    if (await bucket.head(clave)) return false;
    await bucket.put(clave, '1');
    await registrarActividad(bucket, {
      quien: { correo: yo.correo, personaId: yo.personaId, nombre: yo.nombre },
      canal: 'sesion', accion: 'visita', objetivo: { tipo: 'persona', id: yo.personaId }, resumen: 'Abrió la app',
    }, { ahora });
    return true;
  } catch (e) {
    console.error('No se pudo registrar la visita:', e);
    return false;
  }
}

const CABECERAS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex',
  'content-type': 'application/json; charset=utf-8',
};
const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });

export const rolDeUsuario = (usuario) => usuario?.rol ?? (usuario?.editor ? 'coordinacion' : 'equipo');

// Responde las rutas /api/equipo/*; null si la ruta no es suya.
export async function rutaEquipo(request, env, usuario, ruta) {
  if (ruta !== '/api/equipo' && !ruta.startsWith('/api/equipo/')) return null;
  if (ruta === '/api/equipo/operaciones') return null; // en worker.js, con las operaciones de sesión
  // Para la lista «Antes de abrir la app al equipo» (tanda 7): solo
  // coordinación, y solo si cada cosa está configurada, nunca sus valores.
  if (ruta === '/api/equipo/preparacion') {
    if (request.method !== 'GET') return json({ ok: false, error: 'Método no permitido.' }, 405);
    if (rolDeUsuario(usuario) !== 'coordinacion') return json({ ok: false, error: 'Solo coordinación.' }, 403);
    return json({ ok: true, accesoAbierto: usuario?.abierto === true, google: googleActivo(env), googleEquipo: equipoEntra(env) });
  }
  if (ruta === '/api/equipo/mio') return rutinasDeSesion(request, env, usuario);
  if (ruta !== '/api/equipo/vista') return json({ ok: false, error: 'No existe.' }, 404);
  if (request.method !== 'GET') return json({ ok: false, error: 'Método no permitido.' }, 405);
  const leido = await leer(bucketDe(env));
  const datos = leido ? JSON.parse(leido.texto) : null;
  const rol = rolDeUsuario(usuario);
  // Con el acceso abierto nadie entra como equipo (todos editan): la vista
  // del equipo solo se sirve como «Ver como equipo» de coordinación.
  if (rol !== 'coordinacion' && usuario?.abierto) {
    return json({ ok: false, codigo: 'acceso_abierto', error: 'Con el acceso abierto la app no se abre al equipo.' }, 403);
  }
  if (rol !== 'coordinacion' && !leerEspacio(datos).equipoAbierto) {
    return json({ ok: false, codigo: 'equipo_cerrado', error: 'La vista del equipo todavía no está abierta.' }, 403);
  }
  if (rol !== 'coordinacion' && datos) await registrarVisita(bucketDe(env), datos, usuario);
  return json({ ok: true, rol, datos: datos ? vistaEquipo(datos, { personaId: usuario?.abierto ? null : quienEs(datos, usuario).personaId }) : null });
}

// Lo suyo: el reporte del día y la pregunta semanal de quien llama. Solo de
// su persona; nunca los reportes ni las respuestas de otros.
async function rutinasDeSesion(request, env, usuario, { ahora = new Date() } = {}) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Método no permitido.' }, 405);
  const rol = rolDeUsuario(usuario);
  if (rol !== 'coordinacion' && usuario?.abierto) {
    return json({ ok: false, codigo: 'acceso_abierto', error: 'Con el acceso abierto la app no se abre al equipo.' }, 403);
  }
  const leido = await leer(bucketDe(env));
  const datos = leido ? JSON.parse(leido.texto) : null;
  if (rol !== 'coordinacion' && !leerEspacio(datos).equipoAbierto) {
    return json({ ok: false, codigo: 'equipo_cerrado', error: 'La vista del equipo todavía no está abierta.' }, 403);
  }
  const yo = datos ? quienEs(datos, usuario) : {};
  return json({ ok: true, personaId: yo.personaId ?? null, ...rutinasDePersona(datos, yo.personaId ?? null, ahora) });
}
