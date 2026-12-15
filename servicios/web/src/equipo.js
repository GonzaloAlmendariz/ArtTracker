// Vista del equipo (tanda 3 del plan del equipo): GET /api/equipo/vista.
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
  if (ruta !== '/api/equipo/vista') return json({ ok: false, error: 'No existe.' }, 404);
  if (request.method !== 'GET') return json({ ok: false, error: 'Método no permitido.' }, 405);
  const leido = await leer(bucketDe(env));
  const datos = leido ? JSON.parse(leido.texto) : null;
  const rol = rolDeUsuario(usuario);
  if (rol !== 'coordinacion' && !leerEspacio(datos).equipoAbierto) {
    return json({ ok: false, codigo: 'equipo_cerrado', error: 'La vista del equipo todavía no está abierta.' }, 403);
  }
  return json({ ok: true, rol, datos: datos ? vistaEquipo(datos) : null });
}
