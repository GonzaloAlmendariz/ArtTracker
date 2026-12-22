// Correo al devolver una entrega o darle el visto bueno (22 dic 2026, pedido del dueño).
//
//   POST /api/devoluciones/correo { proyectoId, entregableId, ronda, tipo?, solo? }
//     → { ok, enviados: [nombre], faltan: [{ id, nombre }], porque }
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
import { conexionGmail, enviarPorGmail, POR_QUE_NO_SALIO } from './gmail.js';
import { correoValido } from './calendario-google.js';
import { personaDelDueno, quienEs } from '../../../app/src/lib/identidad.js';
import { correoDeDevolucion, correoDeEntregaRecibida, correoDeVistoBueno, devolucionVigente, entregaRecibida, vistoBuenoVigente } from '../../../app/src/lib/correo-devolucion.js';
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

export async function rutaDevoluciones(request, env, usuario, ruta, { fetchImpl } = {}) {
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
  const devolucion = (esVistoBueno ? vistoBuenoVigente : devolucionVigente)(datos, cuerpo?.proyectoId, cuerpo?.entregableId);
  if (!devolucion || devolucion.ronda !== cuerpo.ronda) return falla(409, 'sin_devolver', esVistoBueno ? 'Esa entrega ya no tiene visto bueno.' : 'Esa entrega ya no figura como devuelta.');

  // Quien entra con el enlace del dueño puede no estar atado a su persona.
  const yo = quienEs(datos, usuario).personaId ?? personaDelDueno(datos, [usuario.correo].filter(Boolean));
  const autor = datos.responsables.find((r) => r.id === yo)?.nombre ?? null;
  const solo = Array.isArray(cuerpo.solo) ? new Set(cuerpo.solo) : null;
  const personas = devolucion.para.filter((id) => id !== yo && (!solo || solo.has(id)))
    .map((id) => datos.responsables.find((r) => r.id === id));
  if (!personas.length) return json({ ok: true, enviados: [], faltan: [], porque: 'la entrega no tiene a nadie más a cargo' });

  const conCorreo = personas.filter((p) => p.correo);
  const sinCorreo = personas.filter((p) => !p.correo);
  const enlace = `${new URL(request.url).origin}/#${rutaProducto(devolucion.proyecto.id, devolucion.entregable.id)}`;
  const correo = (esVistoBueno ? correoDeVistoBueno : correoDeDevolucion)({ ...devolucion, autor, enlace });
  const r = await enviarPorGmail(env, bucket, conCorreo.map((p) => ({ personaId: p.id, para: p.correo, ...correo })), fetchImpl ? { fetchImpl } : {});
  const enviados = new Set(r?.enviados ?? []);
  const nombres = (lista) => lista.map((p) => p.nombre).join(' y ');
  const porque = [
    !r ? 'Falta conectar Gmail en Ajustes › Accesos.' : null,
    r?.fallidos.length ? POR_QUE_NO_SALIO[r.motivo] ?? 'Conviene revisar su correo en Equipo.' : null,
    sinCorreo.length ? `Falta agregar en Equipo el correo de ${nombres(sinCorreo)}.` : null,
  ].filter(Boolean).join(' ');
  return json({
    ok: true,
    enviados: personas.filter((p) => enviados.has(p.id)).map((p) => p.nombre),
    faltan: personas.filter((p) => !enviados.has(p.id)).map((p) => ({ id: p.id, nombre: p.nombre })),
    ...(porque ? { porque } : {}),
  });
}

// Tras un guardado del equipo: un correo a coordinación por cada versión que
// acaba de enviar. Va a la persona de coordinación en Equipo o, si no tiene
// correo, a la cuenta de Gmail conectada. Nunca lanza: el aviso ya está en
// Novedades y en el chat.
export async function avisarEntrega(env, antes, despues, usuario, { origen, fetchImpl } = {}) {
  try {
    if (!antes || !despues || usuario?.abierto || rolDeUsuario(usuario) === 'coordinacion') return null;
    const yo = quienEs(despues, usuario);
    const entregas = novedadesDelCambio(antes, despues, { autor: { personaId: yo.personaId, rol: 'equipo' } })
      .filter((n) => n.tipo === 'para_revisar')
      .map((n) => entregaRecibida(despues, n.proyectoId, n.objetivo.id))
      .filter(Boolean);
    if (!entregas.length) return null;
    const bucket = bucketDe(env);
    const conexion = await conexionGmail(bucket);
    if (!conexion) return null;
    const editores = String(env.EDITORES ?? '').split(',').map((c) => c.trim()).filter(Boolean).slice(0, 1);
    const duenoId = personaDelDueno(despues, editores);
    const para = despues.responsables.find((r) => r.id === duenoId)?.correo || conexion.correo;
    if (!para) return null;
    return await enviarPorGmail(env, bucket, entregas.map((entrega) => ({
      personaId: duenoId ?? 'coordinacion',
      para,
      responderA: yo.correo,
      ...correoDeEntregaRecibida({
        ...entrega, autor: yo.nombre, puedeResponder: correoValido(yo.correo), enlace: `${origen}/#${rutaProducto(entrega.proyecto.id, entrega.entregable.id)}`,
      }),
    })), fetchImpl ? { fetchImpl } : {});
  } catch (e) {
    console.error('No se pudo avisar por correo de la entrega:', e);
    return null;
  }
}
