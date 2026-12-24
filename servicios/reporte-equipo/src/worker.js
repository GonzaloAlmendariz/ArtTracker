// Servicio del reporte diario del equipo (Cloudflare Worker + KV).
//
// ArtTracker publica cada día la «hoja» de cada persona —sus proyectos y
// tareas— y cada persona abre su enlace propio (/r/<token>) para contar qué
// hizo. ArtTracker trae los reportes con la clave del dueño. El servicio no
// decide nada: guarda lo que llega y lo entrega.
//
// Claves en KV:
//   hoja:<fecha>                 lo publicado por ArtTracker para ese día
//   rep:<fecha>:<responsableId>  el reporte de una persona ese día
//   avisado:<fecha>              el aviso al teléfono ya salió
import { paginaFormulario, paginaInicio } from './formulario.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOKEN = /^[a-f0-9]{32}$/;
// `reprogramada`: un evento (macro de un día) que no ocurrió y se movió.
export const AVANCES = Object.freeze(['avance', 'terminada', 'trabada', 'nada', 'reprogramada']);
export const ESTADOS_ENTREGABLE = Object.freeze(['en_curso', 'en_revision', 'entregado']);
const DIA_MS = 86400000;
const TTL_HOJA = 40 * 24 * 3600;
const TTL_REPORTE = 180 * 24 * 3600;
const MAX_CUERPO = 256 * 1024;

const texto = (valor, max) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');
const lista = (valor) => (Array.isArray(valor) ? valor : []);

// El equipo trabaja en Lima (UTC−5, sin horario de verano).
export const fechaLima = (ms = Date.now()) => new Date(ms - 5 * 3600000).toISOString().slice(0, 10);
export const instanteLima = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-05:00`);

const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const error = (mensaje, estado) => json({ ok: false, error: mensaje }, estado);
const html = (cuerpo) => new Response(cuerpo, {
  headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'x-robots-tag': 'noindex',
    'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  },
});

function iguales(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}
const esDueno = (request, env) => {
  const clave = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  return Boolean(env.CLAVE_DUENO) && iguales(clave, env.CLAVE_DUENO);
};

async function leerJson(request) {
  const crudo = await request.text();
  if (crudo.length > MAX_CUERPO) throw new RangeError('El envío es demasiado grande.');
  return JSON.parse(crudo);
}

// ── Hojas (las publica ArtTracker) ──────────────────────────────────────────
function limpiarHoja(hoja) {
  if (!ISO.test(hoja?.fecha ?? '')) return null;
  const proyectos = lista(hoja.proyectos).slice(0, 80).map((p) => ({
    id: texto(p?.id, 80), nombre: texto(p?.nombre, 160), codigo: texto(p?.codigo, 40), color: texto(p?.color, 20),
  })).filter((p) => p.id && p.nombre);
  const personas = lista(hoja.personas).slice(0, 60).map((persona) => ({
    token: texto(persona?.token, 32).toLowerCase(),
    responsableId: texto(persona?.responsableId, 80),
    nombre: texto(persona?.nombre, 80),
    cargo: texto(persona?.cargo, 60),
    funciones: Object.fromEntries(Object.entries(persona?.funciones ?? {}).slice(0, 80)
      .map(([id, lista_]) => [texto(id, 80), lista(lista_).slice(0, 8).map((f) => texto(f, 40)).filter(Boolean)])
      .filter(([id, l]) => id && l.length)),
    tareas: lista(persona?.tareas).slice(0, 80).map((t) => ({
      clave: texto(t?.clave, 160),
      tipo: texto(t?.tipo, 20),
      titulo: texto(t?.titulo, 400),
      proyectoId: texto(t?.proyectoId, 80) || null,
      plazo: texto(t?.plazo, 60),
      fin: ISO.test(t?.fin ?? '') ? t.fin : '',
      vencida: Boolean(t?.vencida),
      evento: Boolean(t?.evento),
      igualA: texto(t?.igualA, 160) || null,
      fase: t?.fase?.id ? { id: texto(t.fase.id, 80), nombre: texto(t.fase.nombre, 120) } : null,
      macro: t?.macro?.id ? { id: texto(t.macro.id, 80), nombre: texto(t.macro.nombre, 200) } : null,
      companeros: lista(t?.companeros).slice(0, 12).map((n) => texto(n, 80)).filter(Boolean),
      entregables: lista(t?.entregables).slice(0, 20).map((e) => ({
        id: texto(e?.id, 80), nombre: texto(e?.nombre, 200), fecha: ISO.test(e?.fecha ?? '') ? e.fecha : '',
        estado: texto(e?.estado, 20), estadoTexto: texto(e?.estadoTexto, 40),
        // Ciclo de revisión (lib/revision.js de ArtTracker): fase, ronda,
        // comentarios del dueño y plazo de corrección.
        ciclo: e?.ciclo ? {
          fase: texto(e.ciclo.fase, 20),
          ronda: Math.max(0, Math.min(20, Number(e.ciclo.ronda) || 0)),
          comentarios: texto(e.ciclo.comentarios, 4000),
          plazo: ISO.test(e.ciclo.plazo ?? '') ? e.ciclo.plazo : null,
          fechaRevision: ISO.test(e.ciclo.fechaRevision ?? '') ? e.ciclo.fechaRevision : null,
        } : null,
      })).filter((e) => e.id && e.nombre),
    })).filter((t) => t.clave && t.titulo),
  })).filter((persona) => TOKEN.test(persona.token) && persona.responsableId && persona.nombre);
  const equipo = TOKEN.test(texto(hoja.equipo, 32).toLowerCase()) ? texto(hoja.equipo, 32).toLowerCase() : '';
  return { fecha: hoja.fecha, horaLimite: HORA.test(hoja.horaLimite ?? '') ? hoja.horaLimite : '17:40', equipo, obligatorio: hoja.obligatorio === true, proyectos, personas };
}

async function publicarHojas(request, env) {
  const cuerpo = await leerJson(request);
  const hojas = lista(cuerpo?.hojas).slice(0, 14).map(limpiarHoja).filter(Boolean);
  // Las fechas que ya no traen hoja (un día que dejó de tocar) se borran:
  // así nadie reporta un día que el dueño quitó.
  for (const fecha of lista(cuerpo?.quitar).filter((f) => ISO.test(f)).slice(0, 14)) {
    await env.REPORTES.delete(`hoja:${fecha}`);
  }
  for (const hoja of hojas) {
    await env.REPORTES.put(`hoja:${hoja.fecha}`, JSON.stringify({ ...hoja, publicadaEn: new Date().toISOString() }), { expirationTtl: TTL_HOJA });
  }
  return json({ ok: true, publicadas: hojas.map((hoja) => hoja.fecha) });
}

async function leerHoja(env, fecha) {
  const crudo = await env.REPORTES.get(`hoja:${fecha}`);
  return crudo ? JSON.parse(crudo) : null;
}

// ── Reportes ────────────────────────────────────────────────────────────────
async function listarReportes(env, desde) {
  const salida = [];
  let cursor;
  do {
    const pagina = await env.REPORTES.list({ prefix: 'rep:', cursor });
    for (const { name } of pagina.keys) {
      const fecha = name.slice(4, 14);
      if (fecha < desde) continue;
      const crudo = await env.REPORTES.get(name);
      if (crudo) salida.push(JSON.parse(crudo));
    }
    cursor = pagina.list_complete ? undefined : pagina.cursor;
  } while (cursor);
  return salida.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
}

// El último reporte de la persona en la semana anterior a hoy.
async function reporteAnterior(env, responsableId, ahoraMs) {
  for (let i = 1; i <= 7; i += 1) {
    const crudo = await env.REPORTES.get(`rep:${fechaLima(ahoraMs - i * DIA_MS)}:${responsableId}`);
    if (crudo) return JSON.parse(crudo);
  }
  return null;
}

// Lo que ve la persona al abrir su enlace: la hoja de hoy y lo que ya envió.
async function hojaDePersona(env, token, ahoraMs) {
  const fecha = fechaLima(ahoraMs);
  const hoja = await leerHoja(env, fecha);
  const persona = hoja?.personas.find((p) => p.token === token);
  if (!persona) {
    // ¿El enlace existe pero hoy no le toca? Se busca en los próximos días.
    for (let i = 1; i <= 7; i += 1) {
      const otra = await leerHoja(env, fechaLima(ahoraMs + i * DIA_MS));
      const encontrada = otra?.personas.find((p) => p.token === token);
      if (encontrada) return { ok: true, hoyNoToca: true, fecha, nombre: encontrada.nombre, proximo: otra.fecha };
    }
    return null;
  }
  const crudo = await env.REPORTES.get(`rep:${fecha}:${persona.responsableId}`);
  const anterior = await reporteAnterior(env, persona.responsableId, ahoraMs);
  const idsConTareas = new Set(persona.tareas.map((t) => t.proyectoId).filter(Boolean));
  return {
    ok: true,
    fecha,
    horaLimite: hoja.horaLimite,
    // Sin exigir todas las tareas, se puede enviar el reporte a medias.
    obligatorio: hoja.obligatorio === true,
    nombre: persona.nombre,
    cargo: persona.cargo ?? '',
    funciones: persona.funciones ?? {},
    // Lo que contó de cada tarea la última vez: continuidad sin memoria.
    tareas: persona.tareas.map((tarea) => {
      const previo = anterior?.tareas.find((t) => t.clave === tarea.clave);
      return previo ? { ...tarea, anterior: { fecha: anterior.fecha, avance: previo.avance, nota: previo.nota } } : tarea;
    }),
    // Primero los proyectos donde tiene tareas; luego el resto de la cartera
    // activa, por si trabajó en algo que no estaba en su lista.
    proyectos: [...hoja.proyectos].sort((a, b) => Number(idsConTareas.has(b.id)) - Number(idsConTareas.has(a.id))
      || a.nombre.localeCompare(b.nombre, 'es')),
    reporte: crudo ? JSON.parse(crudo) : null,
  };
}

// Enlace del equipo: quiénes reportan hoy y si ya enviaron. Cada ficha lleva
// el enlace personal de esa persona; quien abre el enlace elige quién es.
async function personasDelEquipo(env, token, ahoraMs) {
  const fecha = fechaLima(ahoraMs);
  const hoja = await leerHoja(env, fecha);
  if (!hoja || hoja.equipo !== token) {
    for (let i = 1; i <= 7; i += 1) {
      const otra = await leerHoja(env, fechaLima(ahoraMs + i * DIA_MS));
      if (otra?.equipo === token) return { ok: true, hoyNoToca: true, fecha, proximo: otra.fecha };
    }
    return null;
  }
  const personas = [];
  for (const persona of hoja.personas) {
    const crudo = await env.REPORTES.get(`rep:${fecha}:${persona.responsableId}`);
    const reporte = crudo ? JSON.parse(crudo) : null;
    personas.push({ token: persona.token, nombre: persona.nombre, cargo: persona.cargo ?? '', tareas: persona.tareas.length, enviadoEn: reporte?.enviadoEn ?? null });
  }
  return { ok: true, fecha, horaLimite: hoja.horaLimite, personas: personas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) };
}

async function guardarReporte(request, env, token, ahoraMs) {
  const fecha = fechaLima(ahoraMs);
  const hoja = await leerHoja(env, fecha);
  const persona = hoja?.personas.find((p) => p.token === token);
  if (!persona) return error('No hay un reporte habilitado hoy para este enlace.', 404);
  const cuerpo = await leerJson(request);
  if (cuerpo?.fecha !== fecha) return error('La fecha cambió durante el llenado. Es necesario recargar la página.', 409);

  const tareasPorClave = new Map(persona.tareas.map((t) => [t.clave, t]));
  const proyectosValidos = new Set(hoja.proyectos.map((p) => p.id));
  const tareas = [];
  for (const respuesta of lista(cuerpo.tareas).slice(0, 80)) {
    const tarea = tareasPorClave.get(respuesta?.clave);
    if (!tarea || !AVANCES.includes(respuesta?.avance)) continue;
    const nota = texto(respuesta.nota, 1000);
    if (respuesta.avance === 'trabada' && !nota) return error(`Falta indicar qué se espera en "${tarea.titulo}".`, 422);
    if (respuesta.avance === 'reprogramada' && !tarea.evento) continue;
    if (respuesta.avance === 'reprogramada' && !nota) return error(`Falta indicar la nueva fecha de "${tarea.titulo}".`, 422);
    tareas.push({ clave: tarea.clave, titulo: tarea.titulo, tipo: tarea.tipo, proyectoId: tarea.proyectoId, avance: respuesta.avance, nota });
  }
  const extras = lista(cuerpo.extras).slice(0, 40)
    .map((extra) => ({ proyectoId: proyectosValidos.has(extra?.proyectoId) ? extra.proyectoId : null, nota: texto(extra?.nota, 1500) }))
    .filter((extra) => extra.nota);
  const proyectos = [...new Set(lista(cuerpo.proyectos).filter((id) => proyectosValidos.has(id)))];
  // Estado informado de los entregables de sus tareas (no cambia ArtTracker).
  const entregablesValidos = new Map();
  for (const tarea of persona.tareas) for (const e of tarea.entregables ?? []) entregablesValidos.set(e.id, { ...e, tareaClave: tarea.clave });
  const entregables = lista(cuerpo.entregables).slice(0, 40)
    .filter((e) => entregablesValidos.has(e?.id) && ESTADOS_ENTREGABLE.includes(e?.estado))
    .map((e) => ({ id: e.id, nombre: entregablesValidos.get(e.id).nombre, tareaClave: entregablesValidos.get(e.id).tareaClave, estado: e.estado }));
  const general = texto(cuerpo.general, 2000);
  if (!tareas.length && !extras.length && !general && !entregables.length) return error('El reporte no contiene información.', 422);

  const clave = `rep:${fecha}:${persona.responsableId}`;
  const previo = JSON.parse((await env.REPORTES.get(clave)) ?? 'null');
  const enviadoEn = new Date(ahoraMs).toISOString();
  const reporte = {
    fecha,
    responsableId: persona.responsableId,
    nombre: persona.nombre,
    enviadoEn,
    primeroEn: previo?.primeroEn ?? previo?.enviadoEn ?? enviadoEn,
    envios: (previo?.envios ?? 0) + 1,
    aTiempo: ahoraMs <= instanteLima(fecha, hoja.horaLimite),
    proyectos,
    tareas,
    entregables,
    extras,
    general,
  };
  await env.REPORTES.put(clave, JSON.stringify(reporte), { expirationTtl: TTL_REPORTE });
  return json({ ok: true, reporte });
}

// ── Producto listo para revisión ─────────────────────────────────────────────
// El aviso sale en el momento, sin esperar al reporte del día: ArtTracker lo
// trae, abre la ronda de revisión y avisa al dueño.
async function avisarListo(request, env, token, ahoraMs) {
  const fecha = fechaLima(ahoraMs);
  const hoja = await leerHoja(env, fecha);
  const persona = hoja?.personas.find((p) => p.token === token);
  if (!persona) return error('No hay un reporte habilitado hoy para este enlace.', 404);
  const cuerpo = await leerJson(request);
  const tarea = persona.tareas.find((t) => (t.entregables ?? []).some((e) => e.id === cuerpo?.entregableId));
  const entregable = tarea?.entregables.find((e) => e.id === cuerpo.entregableId);
  if (!entregable) return error('Este producto no está entre las tareas de hoy.', 404);
  const aviso = {
    fecha,
    enviadoEn: new Date(ahoraMs).toISOString(),
    responsableId: persona.responsableId,
    nombre: persona.nombre,
    entregableId: entregable.id,
    entregable: entregable.nombre,
    tareaClave: tarea.clave,
    proyectoId: tarea.proyectoId,
  };
  await env.REPORTES.put(`aviso:${fecha}:${persona.responsableId}:${entregable.id}`, JSON.stringify(aviso), { expirationTtl: TTL_REPORTE });
  return json({ ok: true, aviso });
}

async function listarAvisos(env, desde) {
  const salida = [];
  let cursor;
  do {
    const pagina = await env.REPORTES.list({ prefix: 'aviso:', cursor });
    for (const { name } of pagina.keys) {
      if (name.slice(6, 16) < desde) continue;
      const crudo = await env.REPORTES.get(name);
      if (crudo) salida.push(JSON.parse(crudo));
    }
    cursor = pagina.list_complete ? undefined : pagina.cursor;
  } while (cursor);
  return salida.sort((a, b) => a.enviadoEn.localeCompare(b.enviadoEn));
}

// ── Aviso al teléfono (opcional) ────────────────────────────────────────────
// Si AVISO_NTFY tiene la dirección de un tema de ntfy.sh, a la hora límite
// llega al teléfono quién reportó y quién no, aunque la Mac esté apagada.
export function textoAviso(hoja, reportes) {
  const enviaron = new Set(reportes.map((r) => r.responsableId));
  const si = hoja.personas.filter((p) => enviaron.has(p.responsableId)).map((p) => p.nombre);
  const no = hoja.personas.filter((p) => !enviaron.has(p.responsableId)).map((p) => p.nombre);
  if (!no.length) return `Reportes completos: ${si.join(', ')}.`;
  if (!si.length) return `Ningún reporte recibido. Pendientes: ${no.join(', ')}.`;
  return `Recibidos: ${si.join(', ')}. Pendientes: ${no.join(', ')}.`;
}

export async function avisarSiToca(env, ahoraMs = Date.now(), fetchImpl = fetch) {
  if (!env.AVISO_NTFY) return { avisado: false, motivo: 'sin-destino' };
  const fecha = fechaLima(ahoraMs);
  const hoja = await leerHoja(env, fecha);
  if (!hoja?.personas.length) return { avisado: false, motivo: 'sin-hoja' };
  if (ahoraMs < instanteLima(fecha, hoja.horaLimite)) return { avisado: false, motivo: 'temprano' };
  if (await env.REPORTES.get(`avisado:${fecha}`)) return { avisado: false, motivo: 'ya-avisado' };
  const reportes = (await listarReportes(env, fecha)).filter((r) => r.fecha === fecha);
  const respuesta = await fetchImpl(env.AVISO_NTFY, {
    method: 'POST',
    headers: { Title: 'Reporte diario del equipo', Tags: 'clipboard' },
    body: textoAviso(hoja, reportes),
  });
  // Rechazado: no se marca como avisado y sale en la siguiente revisión.
  if (respuesta && respuesta.ok === false) return { avisado: false, motivo: 'rechazado' };
  await env.REPORTES.put(`avisado:${fecha}`, '1', { expirationTtl: 3 * 24 * 3600 });
  return { avisado: true };
}

// ── Rutas ───────────────────────────────────────────────────────────────────
export async function atender(request, env, ahoraMs = Date.now()) {
  const url = new URL(request.url);
  const ruta = url.pathname.replace(/\/+$/, '') || '/';
  try {
    if (ruta.startsWith('/api/dueno/')) {
      if (!esDueno(request, env)) return error('La clave del servicio no es correcta.', 401);
      if (ruta === '/api/dueno/estado' && request.method === 'GET') {
        return json({ ok: true, hoy: fechaLima(ahoraMs), avisoTelefono: Boolean(env.AVISO_NTFY) });
      }
      if (ruta === '/api/dueno/hojas' && request.method === 'PUT') return await publicarHojas(request, env);
      if (ruta === '/api/dueno/avisos' && request.method === 'GET') {
        const desde = url.searchParams.get('desde');
        const inicio = ISO.test(desde ?? '') ? desde : fechaLima(ahoraMs - 7 * DIA_MS);
        return json({ ok: true, avisos: await listarAvisos(env, inicio) });
      }
      if (ruta === '/api/dueno/reportes' && request.method === 'GET') {
        const desde = url.searchParams.get('desde');
        const inicio = ISO.test(desde ?? '') ? desde : fechaLima(ahoraMs - 7 * DIA_MS);
        return json({ ok: true, reportes: await listarReportes(env, inicio) });
      }
      return error('Ruta no encontrada.', 404);
    }

    const listo = ruta.match(/^\/api\/r\/([a-f0-9]{32})\/listo$/);
    if (listo && request.method === 'POST') return await avisarListo(request, env, listo[1], ahoraMs);
    const api = ruta.match(/^\/api\/r\/([a-f0-9]{32})$/);
    if (api) {
      if (request.method === 'GET') {
        const hoja = await hojaDePersona(env, api[1], ahoraMs);
        return hoja ? json(hoja) : error('Este enlace no existe o fue desactivado. Debe solicitarse uno nuevo a coordinación.', 404);
      }
      if (request.method === 'POST') return await guardarReporte(request, env, api[1], ahoraMs);
      return error('Método no permitido.', 405);
    }

    const equipo = ruta.match(/^\/api\/equipo\/([a-f0-9]{32})$/);
    if (equipo && request.method === 'GET') {
      const lista = await personasDelEquipo(env, equipo[1], ahoraMs);
      return lista ? json(lista) : error('Este enlace del equipo no existe o fue reemplazado. Debe solicitarse el nuevo a coordinación.', 404);
    }
    if (/^\/equipo\/[a-f0-9]{32}$/.test(ruta) && request.method === 'GET') return html(paginaFormulario());
    const pagina = ruta.match(/^\/r\/([a-f0-9]{32})$/);
    if (pagina && request.method === 'GET') return html(paginaFormulario());
    if (ruta === '/' && request.method === 'GET') return html(paginaInicio());
    // Ejemplo con datos ficticios: se llena en el navegador y no guarda nada.
    if (ruta === '/demo' && request.method === 'GET') return html(paginaFormulario());
    return error('Ruta no encontrada.', 404);
  } catch (falla) {
    if (falla instanceof SyntaxError) return error('El envío no se pudo leer.', 400);
    if (falla instanceof RangeError) return error(falla.message, 413);
    return error('Se produjo un error en el servicio. El envío puede reintentarse en unos minutos.', 500);
  }
}

export default {
  fetch: (request, env) => atender(request, env),
  scheduled: (_evento, env, ctx) => ctx.waitUntil(avisarSiToca(env)),
};
