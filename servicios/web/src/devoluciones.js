// Correo al devolver una entrega o darle el visto bueno (22 dic 2026, pedido del dueño).
//
//   POST /api/devoluciones/correo { proyectoId, entregableId, ronda, tipo?, solo? }
//     → { ok, enviados: [nombre], programados: [nombre], cuando, faltan: [{ id, nombre }], reintenta, porque }
//
// Fuera del horario de trabajo queda programado (correos-programados.js).
//
// `tipo`: 'visto_bueno'; sin él, la devolución. La app lo pide después de
// guardar. Las observaciones, el plazo
// y a quién va se leen de lo guardado, nunca del pedido. `solo`: ids de quienes
// faltaron, para reintentar sin repetirle el correo a los demás. Solo
// coordinación con su sesión: el correo sale a su nombre.
//
// Y el correo a coordinación cuando el equipo envía una versión (avisarEntrega):
// lo manda el servidor tras guardar el envío, sin que coordinación tenga la app abierta.
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { rolDeUsuario } from './equipo.js';
import { enviarOGuardar } from './correos-programados.js';
import { conexionGmail, POR_QUE_NO_SALIO } from './gmail.js';
import { cuandoSale } from '../../../app/src/lib/horario-correo.js';
import { enlaceDirecto } from '../../../app/src/lib/entrada.js';
import { diaEnLima } from '../../../app/src/lib/momento-dia.js';
import { correoValido } from './calendario-google.js';
import { personaDelDueno, quienEs } from '../../../app/src/lib/identidad.js';
import { correoDeDevolucion, correoDeEntregaRecibida, correoDeVistoBueno, devolucionVigente, entregaRecibida, vistoBuenoVigente } from '../../../app/src/lib/correo-devolucion.js';
import { correoDePedido } from '../../../app/src/lib/correo-pedido.js';
import { lecturaDelPedido } from '../../../app/src/lib/pedidos-de-plazo.js';
import { novedadesDelCambio } from '../../../app/src/lib/novedades.js';
import { rutaProducto } from '../../../app/src/lib/que-te-toca.js';

const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
  status: estado,
  headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  },
});
const falla = (estado, codigo, error) => json({ ok: false, codigo, error }, estado);

function mismoOrigen(request) {
  const sitio = request.headers.get('sec-fetch-site');
  if (sitio) return sitio === 'same-origin';
  const origen = request.headers.get('origin');
  return !origen || origen === new URL(request.url).origin;
}

// El correo de una devolución o un visto bueno, si sigue vigente en esa versión.
// Un plazo que ya pasó cuando el correo sale no se repite en él.
function correoVigente(datos, { tipo, proyectoId, entregableId, ronda, autor, origen }, ahora) {
  const esVistoBueno = tipo === 'visto_bueno';
  const entrega = (esVistoBueno ? vistoBuenoVigente : devolucionVigente)(datos, proyectoId, entregableId);
  if (!entrega || entrega.ronda !== ronda) return null;
  const ruta = rutaProducto(entrega.proyecto.id, entrega.entregable.id);
  const plazo = entrega.plazo && entrega.plazo >= diaEnLima(ahora) ? entrega.plazo : null;
  return {
    entrega,
    ruta,
    de: `${esVistoBueno ? 'Visto bueno' : 'Observaciones'} de "${entrega.entregable.nombre || 'Entrega'}".`,
    ...(esVistoBueno ? correoDeVistoBueno : correoDeDevolucion)({ ...entrega, plazo, autor, enlace: enlaceDirecto(origen, ruta) }),
  };
}

// Lo mismo al salir de la lista de pendientes, a quien todavía le toca.
export function correoPendienteDeEntrega(p, datos, { ahora }) {
  const correo = correoVigente(datos, p, ahora);
  const persona = correo?.entrega.para.includes(p.personaId) && datos.responsables.find((r) => r.id === p.personaId);
  return persona?.correo ? { ...correo, para: persona.correo } : null;
}

// El de coordinación, mientras esa versión siga por revisar.
export function correoPendienteDeCoordinacion(p, datos) {
  return entregaRecibida(datos, p.proyectoId, p.entregableId)?.ronda === p.ronda ? p.correo : null;
}

export async function rutaDevoluciones(request, env, usuario, ruta, { fetchImpl, ahora = Date.now() } = {}) {
  if (ruta !== '/api/devoluciones/correo') return null;
  if (request.method !== 'POST') return falla(405, 'metodo', 'Método no permitido.');
  if (!mismoOrigen(request)) return falla(403, 'no_permitida', 'Solo la propia app puede enviar el correo.');
  if (!usuario?.editor || usuario.abierto) return falla(403, 'no_permitida', 'Solo coordinación envía este correo.');
  let cuerpo;
  try { cuerpo = JSON.parse((await request.text()) || '{}'); } catch { return falla(400, 'invalida', 'JSON no válido.'); }
  const bucket = bucketDe(env);
  const leido = await leer(bucket);
  const datos = leido ? JSON.parse(leido.texto) : null;
  const esVistoBueno = cuerpo?.tipo === 'visto_bueno';
  const pedido = {
    tipo: esVistoBueno ? 'visto_bueno' : 'devolucion', proyectoId: cuerpo?.proyectoId, entregableId: cuerpo?.entregableId, ronda: cuerpo?.ronda,
    origen: new URL(request.url).origin,
  };
  const vigente = correoVigente(datos, pedido, ahora);
  if (!vigente) return falla(409, 'sin_devolver', esVistoBueno ? 'Esa entrega ya no tiene visto bueno.' : 'Esa entrega ya no figura como devuelta.');

  // Quien entra con el enlace del dueño puede no estar atado a su persona.
  const yo = quienEs(datos, usuario).personaId ?? personaDelDueno(datos, [usuario.correo].filter(Boolean));
  const autor = datos.responsables.find((r) => r.id === yo)?.nombre ?? null;
  const solo = Array.isArray(cuerpo.solo) ? new Set(cuerpo.solo) : null;
  const personas = vigente.entrega.para.filter((id) => id !== yo && (!solo || solo.has(id)))
    .map((id) => datos.responsables.find((r) => r.id === id));
  if (!personas.length) return json({ ok: true, enviados: [], faltan: [], porque: 'la entrega no tiene a nadie más a cargo' });

  const conCorreo = personas.filter((p) => p.correo);
  const sinCorreo = personas.filter((p) => !p.correo);
  const { asunto, texto, html } = correoVigente(datos, { ...pedido, autor }, ahora);
  const r = await enviarOGuardar(env, bucket, datos, conCorreo.map((p) => ({
    pendiente: { ...pedido, id: `${pedido.tipo}:${pedido.entregableId}:${pedido.ronda}:${p.id}`, personaId: p.id, autor },
    correo: { para: p.correo, asunto, texto, html },
  })), { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
  const enviados = new Set(r?.enviados ?? []);
  const programados = new Set(r?.programados ?? []);
  const cuando = programados.size ? cuandoSale(r.salida, ahora) : null;
  const nombres = (lista) => lista.map((p) => p.nombre).join(' y ');
  const faltan = personas.filter((p) => !enviados.has(p.id) && !programados.has(p.id));
  const porque = [
    // Para una pantalla abierta desde antes, que no lee `programados`.
    cuando && !faltan.length ? `sale ${cuando}` : null,
    !r ? 'Falta conectar Gmail en Ajustes › Accesos.' : null,
    r?.fallidos.length ? POR_QUE_NO_SALIO[r.motivo] ?? 'Conviene revisar su correo en Equipo.' : null,
    sinCorreo.length ? `Falta agregar en Equipo el correo de ${nombres(sinCorreo)}.` : null,
  ].filter(Boolean).join(' ');
  return json({
    ok: true,
    enviados: personas.filter((p) => enviados.has(p.id)).map((p) => p.nombre),
    ...(cuando ? { programados: personas.filter((p) => programados.has(p.id)).map((p) => p.nombre), cuando } : {}),
    faltan: faltan.map((p) => ({ id: p.id, nombre: p.nombre })),
    ...(r?.fallidos.length && r.reintenta ? { reintenta: true } : {}),
    ...(porque ? { porque } : {}),
  });
}

// A quién le llega lo de coordinación: su correo en Equipo o, si no tiene, la
// cuenta de Gmail conectada. Sin Gmail no hay a quién escribirle.
async function buzonDeCoordinacion(env, bucket, datos) {
  const conexion = await conexionGmail(bucket);
  const editores = String(env.EDITORES ?? '').split(',').map((c) => c.trim()).filter(Boolean).slice(0, 1);
  const duenoId = personaDelDueno(datos, editores);
  return { duenoId, para: conexion ? datos.responsables.find((r) => r.id === duenoId)?.correo || conexion.correo : null };
}

// Tras un guardado del equipo: un correo a coordinación por cada versión que
// acaba de enviar. Va a la persona de coordinación en Equipo o, si no tiene
// correo, a la cuenta de Gmail conectada, y sale a cualquier hora. Nunca lanza: el aviso ya está en
// Novedades y en el chat.
export async function avisarEntrega(env, antes, despues, usuario, { origen, fetchImpl, ahora = Date.now() } = {}) {
  try {
    if (!antes || !despues || usuario?.abierto || rolDeUsuario(usuario) === 'coordinacion') return null;
    const yo = quienEs(despues, usuario);
    const entregas = novedadesDelCambio(antes, despues, { autor: { personaId: yo.personaId, rol: 'equipo' } })
      .filter((n) => n.tipo === 'para_revisar')
      .map((n) => entregaRecibida(despues, n.proyectoId, n.objetivo.id))
      .filter(Boolean);
    if (!entregas.length) return null;
    const bucket = bucketDe(env);
    const { duenoId, para } = await buzonDeCoordinacion(env, bucket, despues);
    if (!para) return null;
    return await enviarOGuardar(env, bucket, despues, entregas.map((entrega) => {
      const { proyecto, entregable, ronda } = entrega;
      const { asunto, texto, html } = correoDeEntregaRecibida({
        ...entrega, autor: yo.nombre, puedeResponder: correoValido(yo.correo), enlace: enlaceDirecto(origen, rutaProducto(proyecto.id, entregable.id)),
      });
      const correo = { para, responderA: yo.correo, asunto, texto, html };
      return {
        pendiente: { id: `entrega:${entregable.id}:${ronda}`, tipo: 'entrega', personaId: duenoId ?? 'coordinacion', proyectoId: proyecto.id, entregableId: entregable.id, ronda, correo },
        correo,
      };
    }), { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
  } catch (e) {
    console.error('No se pudo avisar por correo de la entrega:', e);
    return null;
  }
}

// El correo de un pedido de fecha, si todavía espera respuesta.
function correoDelPedidoVigente(datos, { pedidoId, origen, responderA, para }) {
  const propuesta = (datos?.propuestas ?? []).find((p) => p.id === pedidoId);
  const pedido = propuesta && lecturaDelPedido(datos, propuesta);
  if (!pedido) return null;
  return { para, responderA, ...correoDePedido({ ...pedido, puedeResponder: correoValido(responderA), enlace: enlaceDirecto(origen, '/panorama/hoy') }) };
}
export const correoPendienteDePedido = (p, datos) => correoDelPedidoVigente(datos, p);

// Tras un guardado del equipo: un correo a coordinación por cada pedido de fecha
// (dueño, 30 dic). Fuera de horario espera a las 8:00 a. m., y si para entonces
// ya se respondió o se retiró, no sale. Nunca lanza.
export async function avisarPedido(env, antes, despues, usuario, { origen, fetchImpl, ahora = Date.now() } = {}) {
  try {
    if (!antes || !despues || usuario?.abierto || rolDeUsuario(usuario) === 'coordinacion') return null;
    const previas = new Set((antes.propuestas ?? []).map((p) => p.id));
    const nuevos = (despues.propuestas ?? []).filter((p) => !previas.has(p.id) && lecturaDelPedido(despues, p));
    if (!nuevos.length) return null;
    const bucket = bucketDe(env);
    const { duenoId, para } = await buzonDeCoordinacion(env, bucket, despues);
    if (!para) return null;
    const responderA = quienEs(despues, usuario).correo;
    return await enviarOGuardar(env, bucket, despues, nuevos.map((p) => {
      const pendiente = { id: `pedido:${p.id}`, tipo: 'pedido', personaId: duenoId ?? 'coordinacion', proyectoId: p.proyectoId, pedidoId: p.id, origen, responderA, para };
      return { pendiente, correo: correoDelPedidoVigente(despues, pendiente) };
    }), { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
  } catch (e) {
    console.error('No se pudo avisar por correo del pedido:', e);
    return null;
  }
}
