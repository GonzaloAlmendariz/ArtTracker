// Bandeja de novedades (versión 2, tanda 10): rutas /api/novedades/*, las
// bandejas guardadas y el aviso que deja cada guardado.
//
//   GET  /api/novedades               tus novedades (las tuyas y, si coordinas,
//                                     las de coordinación), cuántas sin leer y
//                                     tus preferencias
//   POST /api/novedades/leido         { ids } marca leídas solo esas; { hasta? }
//                                     todo hasta ese instante (sin nada, todo)
//   POST /api/novedades/preferencias  { correoDiario } enciende o apaga tu
//                                     resumen por correo
//   GET  /api/novedades/resumen       cómo se verá tu correo de hoy
//   POST /api/novedades/reunion-terminada  { reunionId } ya puede salir lo que
//                                     cambió en esa reunión (novedades-reunion.js)
//
// Quién entra: como en el chat, coordinación siempre y el equipo solo con
// «Abrir la app al equipo» encendido y una sesión que sea de una persona.
//
// Almacén: una bandeja por destinatario en novedades/bandejas/<para>.json (las
// MAX_EN_BANDEJA más nuevas de los últimos DIAS_EN_BANDEJA días; leerla es una
// sola lectura) y el estado de cada lector en novedades/estado/<lector>.json
// ({ leidoHasta, leidas, correoDiario, ultimoCorreo }): `leidas` son las
// abiertas una por una, posteriores a `leidoHasta`. El estado vive fuera de los
// datos para que el equipo, que no edita los datos, pueda marcar leído y
// apagar su correo.
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { conMencionesAlDia, quienEnElChat } from './chat.js';
import { rolDeUsuario } from './equipo.js';
import { guardarParaDespues, marcarTerminada, sinLoDeReunion } from './novedades-reunion.js';
import { correoConfigurado } from './correo.js';
import { quienEs } from '../../../app/src/lib/identidad.js';
import {
  encargosRetirados, juntarPlazos, novedadesDelCambio, novedadesQueSeRetiran, normalizarNovedad, PARA_COORDINACION,
} from '../../../app/src/lib/novedades.js';
import { TIPOS_DE_REUNION } from '../../../app/src/lib/novedades-reunion.js';
import { resumenDelDia } from '../../../app/src/lib/resumen-diario.js';
import { diaEnZona } from '../../../app/src/lib/operaciones/reloj.js';

export const PREFIJO_BANDEJAS = 'novedades/bandejas/';
export const PREFIJO_ESTADO = 'novedades/estado/';
export const MAX_EN_BANDEJA = 200;
export const DIAS_EN_BANDEJA = 60;
const REINTENTOS = 4;

const CABECERAS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex',
  'content-type': 'application/json; charset=utf-8',
};
const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
const falla = (estado, codigo, error) => json({ ok: false, codigo, error }, estado);
const lista = (v) => (Array.isArray(v) ? v : []);

export const claveBandeja = (para) => `${PREFIJO_BANDEJAS}${encodeURIComponent(para)}.json`;
export const claveEstado = (lector) => `${PREFIJO_ESTADO}${encodeURIComponent(lector)}.json`;

async function leerJson(bucket, clave) {
  const objeto = await bucket.get(clave);
  if (!objeto) return { valor: null, etag: null };
  try { return { valor: JSON.parse(await objeto.text()), etag: objeto.httpEtag }; } catch { return { valor: null, etag: objeto.httpEtag }; }
}

// Lee, cambia y escribe con la condición del etag; reintenta si otro escribió.
export async function actualizarJson(bucket, clave, cambiar) {
  for (let intento = 0; intento < REINTENTOS; intento += 1) {
    // eslint-disable-next-line no-await-in-loop
    const { valor, etag } = await leerJson(bucket, clave);
    const nuevo = cambiar(valor);
    const onlyIf = new Headers(etag ? { 'if-match': etag } : { 'if-none-match': '*' });
    // eslint-disable-next-line no-await-in-loop
    const r = await bucket.put(clave, JSON.stringify(nuevo), { onlyIf, httpMetadata: { contentType: 'application/json' } });
    if (r) return nuevo;
  }
  throw new Error(`No se pudo actualizar ${clave}: muchos cambios a la vez.`);
}

const recortarBandeja = (items, ahora) => {
  const limite = new Date(ahora - DIAS_EN_BANDEJA * 86400000).toISOString();
  const vistos = new Set();
  return items
    .filter((n) => n && n.en >= limite && !vistos.has(n.id) && vistos.add(n.id))
    .sort((a, b) => b.en.localeCompare(a.en))
    .slice(0, MAX_EN_BANDEJA);
};

// Guarda novedades en la bandeja de cada destinatario. Nunca lanza: avisar no
// puede hacer fallar el guardado que ya ocurrió. Devuelve cuántas guardó.
export async function guardarNovedades(bucket, novedades, { ahora = Date.now() } = {}) {
  const porPara = new Map();
  for (const n of lista(novedades).map(normalizarNovedad).filter(Boolean)) {
    if (!porPara.has(n.para)) porPara.set(n.para, []);
    porPara.get(n.para).push(n);
  }
  let guardadas = 0;
  for (const [para, nuevas] of porPara) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const leido = nuevas.some((n) => n.tipo === 'plazo') ? await leerEstado(bucket, `p:${para}`) : {};
      // eslint-disable-next-line no-await-in-loop
      await actualizarJson(bucket, claveBandeja(para), (previa) => ({
        novedades: recortarBandeja(juntarPlazos(nuevas, previa?.novedades, leido), ahora),
      }));
      guardadas += nuevas.length;
    } catch (e) {
      console.error('No se pudieron guardar las novedades:', e);
    }
  }
  return guardadas;
}

// Quita de una bandeja las novedades que ya no valen (un aviso o un pedido que
// su autor retiró). Nunca lanza.
export async function retirarNovedades(bucket, para, fuera) {
  const clave = (n) => `${n?.tipo}|${n?.objetivo?.tipo}|${n?.objetivo?.id}`;
  const quitar = new Set(lista(fuera).map(clave));
  try {
    const { valor } = await leerJson(bucket, claveBandeja(para));
    if (!lista(valor?.novedades).some((n) => quitar.has(clave(n)))) return true;
    await actualizarJson(bucket, claveBandeja(para), (previa) => ({ novedades: lista(previa?.novedades).filter((n) => !quitar.has(clave(n))) }));
    return true;
  } catch (e) {
    console.error('No se pudieron retirar las novedades:', e);
    return false;
  }
}

// Marca como confirmadas las novedades de un «/recordar» (las que apuntan al
// mensaje `mensajeId`) en la bandeja de `para`. Nunca lanza.
export async function marcarConfirmada(bucket, para, mensajeId, en) {
  try {
    await actualizarJson(bucket, claveBandeja(para), (previa) => ({
      novedades: lista(previa?.novedades).map((n) => (n?.tipo === 'recordatorio' && n.objetivo?.id === mensajeId ? { ...n, confirmada: en } : n)),
    }));
    return true;
  } catch (e) {
    console.error('No se pudo marcar el recordatorio como confirmado:', e);
    return false;
  }
}

// Las novedades de varias bandejas juntas, de la más nueva a la más vieja.
export async function leerBandejas(bucket, paras) {
  const todas = [];
  for (const para of new Set(paras)) {
    // eslint-disable-next-line no-await-in-loop
    const { valor } = await leerJson(bucket, claveBandeja(para));
    todas.push(...lista(valor?.novedades));
  }
  return todas.sort((a, b) => String(b.en).localeCompare(String(a.en)));
}

// Quien coordina y además está en el equipo lee dos bandejas llenas a la vez.
const MAX_LEIDAS = MAX_EN_BANDEJA * 2;
const idsLeidas = (v) => lista(v).filter((id) => typeof id === 'string' && id && id.length <= 80).slice(-MAX_LEIDAS);

export async function leerEstado(bucket, lector) {
  const { valor } = await leerJson(bucket, claveEstado(lector));
  return {
    leidoHasta: typeof valor?.leidoHasta === 'string' ? valor.leidoHasta : null,
    leidas: idsLeidas(valor?.leidas),
    correoDiario: valor?.correoDiario !== false,
    ultimoCorreo: typeof valor?.ultimoCorreo === 'string' ? valor.ultimoCorreo : null,
  };
}

export const cambiarEstado = (bucket, lector, cambio) => actualizarJson(bucket, claveEstado(lector), (previo) => ({ ...(previo ?? {}), ...cambio }));

export function conLeidas(novedades, { leidoHasta = null, leidas = [] } = {}) {
  const una = new Set(leidas);
  return novedades.map((n) => ({ ...n, leida: Boolean((leidoHasta && n.en <= leidoHasta) || una.has(n.id)) }));
}

async function quitarRetirados(bucket, retirados) {
  for (const para of new Set(retirados.map((r) => r.para))) {
    const ids = new Set(retirados.filter((r) => r.para === para).map((r) => r.id));
    const sobra = (n) => n?.tipo === 'asignado' && ids.has(n.objetivo?.id);
    // eslint-disable-next-line no-await-in-loop
    const { valor } = await leerJson(bucket, claveBandeja(para));
    if (!lista(valor?.novedades).some(sobra)) continue;
    // eslint-disable-next-line no-await-in-loop
    await actualizarJson(bucket, claveBandeja(para), (previa) => ({ novedades: lista(previa?.novedades).filter((n) => !sobra(n)) }));
  }
}

// Lo que deja un guardado en las bandejas. `usuario`: quien guardó (la sesión).
export async function avisarCambio(env, antes, despues, usuario, { ahora = Date.now() } = {}) {
  try {
    if (!antes || !despues) return 0;
    const yo = usuario?.abierto ? { personaId: null, nombre: null } : quienEs(despues, usuario);
    const autor = { personaId: yo.personaId, nombre: yo.nombre, rol: rolDeUsuario(usuario) };
    const bucket = bucketDe(env);
    await quitarRetirados(bucket, encargosRetirados(antes, despues));
    const deReunion = await guardarParaDespues(bucket, antes, despues, { autor, ahora });
    const fuera = novedadesQueSeRetiran(antes, despues);
    // Cada una sale de la bandeja donde está: la de quien la recibió o, sin
    // `para`, la de coordinación.
    const porBandeja = new Map();
    for (const { para = [PARA_COORDINACION], ...n } of fuera) for (const quien of para) porBandeja.set(quien, [...(porBandeja.get(quien) ?? []), n]);
    for (const [quien, suyas] of porBandeja) await retirarNovedades(bucket, quien, suyas);
    const todas = novedadesDelCambio(antes, despues, { autor, en: new Date(ahora).toISOString() });
    const novedades = deReunion ? todas.filter((n) => !TIPOS_DE_REUNION.has(n.tipo)) : await sinLoDeReunion(bucket, todas);
    if (!novedades.length) return 0;
    return await guardarNovedades(bucket, novedades, { ahora });
  } catch (e) {
    console.error('No se pudieron preparar las novedades del guardado:', e);
    return 0;
  }
}

// Bandejas que lee quien llama: la suya y, si coordina, la de coordinación.
export const bandejasDe = (quien) => [
  ...(quien.personaId ? [quien.personaId] : []),
  ...(quien.rol === 'coordinacion' ? [PARA_COORDINACION] : []),
];

async function cuerpoJson(request) {
  try { return JSON.parse((await request.text()) || '{}'); } catch { return null; }
}

function mismoOrigen(request) {
  const sitio = request.headers.get('sec-fetch-site');
  if (sitio) return sitio === 'same-origin';
  const origen = request.headers.get('origin');
  return !origen || origen === new URL(request.url).origin;
}

// Responde las rutas /api/novedades/*; null si la ruta no es suya.
export async function rutaNovedades(request, env, usuario, ruta, { ahora = Date.now() } = {}) {
  if (ruta !== '/api/novedades' && !ruta.startsWith('/api/novedades/')) return null;
  const bucket = bucketDe(env);
  const leido = await leer(bucket);
  const datos = leido ? JSON.parse(leido.texto) : null;
  const quien = quienEnElChat(datos, usuario);
  if (quien.error) return quien.error;
  const metodo = request.method;

  if (ruta === '/api/novedades') {
    if (metodo !== 'GET') return falla(405, 'metodo', 'Método no permitido.');
    const estado = await leerEstado(bucket, quien.clave);
    const novedades = await conMencionesAlDia(env, quien.clave, conLeidas(await leerBandejas(bucket, bandejasDe(quien)), estado));
    return json({
      ok: true,
      novedades,
      noLeidas: novedades.filter((n) => !n.leida).length,
      preferencias: { correoDiario: estado.correoDiario },
      correo: { configurado: correoConfigurado(env) },
    });
  }

  if (ruta === '/api/novedades/leido') {
    if (metodo !== 'POST') return falla(405, 'metodo', 'Método no permitido.');
    if (!mismoOrigen(request)) return falla(403, 'no_permitida', 'Solo la propia app puede marcar leído.');
    const cuerpo = await cuerpoJson(request);
    if (!cuerpo) return falla(400, 'invalida', 'JSON no válido.');
    // Una por una: solo las que se abrieron, sin tocar las anteriores.
    if (Array.isArray(cuerpo.ids)) {
      const guardado = await actualizarJson(bucket, claveEstado(quien.clave), (previo) => ({
        ...(previo ?? {}), leidas: idsLeidas([...new Set([...idsLeidas(previo?.leidas), ...idsLeidas(cuerpo.ids)])]),
      }));
      const novedades = await conMencionesAlDia(env, quien.clave, conLeidas(await leerBandejas(bucket, bandejasDe(quien)), guardado));
      return json({ ok: true, leidas: guardado.leidas, noLeidas: novedades.filter((n) => !n.leida).length });
    }
    const tope = new Date(ahora).toISOString();
    const pedido = typeof cuerpo.hasta === 'string' && !Number.isNaN(Date.parse(cuerpo.hasta)) ? new Date(cuerpo.hasta).toISOString() : tope;
    const hasta = pedido > tope ? tope : pedido;
    // Marcar leído nunca vuelve atrás: el máximo se calcula contra lo leído en
    // cada intento de la escritura condicional (dos pestañas a la vez).
    const guardado = await actualizarJson(bucket, claveEstado(quien.clave), (previo) => {
      const anterior = typeof previo?.leidoHasta === 'string' ? previo.leidoHasta : null;
      return { ...(previo ?? {}), leidoHasta: anterior && anterior > hasta ? anterior : hasta };
    });
    const { leidoHasta } = guardado;
    const novedades = await conMencionesAlDia(env, quien.clave, conLeidas(await leerBandejas(bucket, bandejasDe(quien)), guardado));
    return json({ ok: true, leidoHasta, noLeidas: novedades.filter((n) => !n.leida).length });
  }

  if (ruta === '/api/novedades/preferencias') {
    if (metodo !== 'POST') return falla(405, 'metodo', 'Método no permitido.');
    if (!mismoOrigen(request)) return falla(403, 'no_permitida', 'Solo la propia app puede cambiar tus avisos.');
    const cuerpo = await cuerpoJson(request);
    if (!cuerpo || typeof cuerpo.correoDiario !== 'boolean') return falla(400, 'invalida', 'Indica correoDiario: true o false.');
    await cambiarEstado(bucket, quien.clave, { correoDiario: cuerpo.correoDiario });
    return json({ ok: true, preferencias: { correoDiario: cuerpo.correoDiario } });
  }

  if (ruta === '/api/novedades/reunion-terminada') {
    if (metodo !== 'POST') return falla(405, 'metodo', 'Método no permitido.');
    if (!mismoOrigen(request) || quien.rol !== 'coordinacion') return falla(403, 'no_permitida', 'Solo coordinación termina una reunión.');
    const cuerpo = await cuerpoJson(request);
    if (typeof cuerpo?.reunionId !== 'string') return falla(400, 'invalida', 'Indica reunionId.');
    await marcarTerminada(bucket, cuerpo.reunionId, ahora);
    return json({ ok: true });
  }

  if (ruta === '/api/novedades/resumen') {
    if (metodo !== 'GET') return falla(405, 'metodo', 'Método no permitido.');
    const estado = await leerEstado(bucket, quien.clave);
    const novedades = await conMencionesAlDia(env, quien.clave, conLeidas(await leerBandejas(bucket, bandejasDe(quien)), estado));
    const hoy = diaEnZona(new Date(ahora));
    const resumen = resumenDelDia(datos, {
      personaId: quien.personaId, nombre: quien.nombre, coordinacion: quien.rol === 'coordinacion', novedades: novedades.filter((n) => !n.leida && n.tipo !== 'mencion'), hoy,
      urlApp: new URL('/', request.url).href,
    });
    return json({ ok: true, ...resumen });
  }

  return falla(404, 'no_existe', 'No existe esa ruta.');
}
