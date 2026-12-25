// Chat del equipo (versión 2, tanda 8): rutas /api/chat/*.
//
//   GET  /api/chat                 canales que ves, con no leídos y el último
//                                  mensaje, quién eres y con quién puedes
//                                  abrir un directo
//   GET  /api/chat/mensajes        ?canal=…&antes=… mensajes de un canal
//   GET  /api/chat/buscar          ?texto=… mensajes que dicen eso, en los
//                                  canales que ves
//   POST /api/chat/mensajes        { canal, texto, respondeA?, urgente?, marca? } escribe
//   POST /api/chat/leido           { canal, hasta?, vistos? } marca leído hasta ese mensaje
//   POST /api/chat/borrar          { id } borra un mensaje propio
//   GET  /api/chat/vivo            WebSocket: llegan los mensajes al instante
//   POST /api/chat/tarea           { canal, texto } «/tarea …»: deja el
//                                  pendiente (coordinación) o la propuesta
//                                  (equipo, decisión C8) y publica el mensaje
//                                  con su tarjeta
//   POST /api/chat/observacion     { canal, mensajeId } guarda un mensaje como
//                                  observación del proyecto (equipo: propuesta)
//   POST /api/chat/reaccion        { mensajeId, emoji } pone o quita tu reacción
//   POST /api/chat/avatar          { rasgos } guarda (null: quita) tu avatar de píxeles
//   POST /api/chat/recordar        { canal, texto, respondeA?, marca? }
//                                  «/recordar …»: avisa a cada persona
//                                  nombrada (Novedades; por correo si lo manda
//                                  coordinación y Gmail está conectado,
//                                  gmail.js) y publica el mensaje
//   POST /api/chat/confirmar       { mensajeId } «Confirmo» de un recordatorio
//   POST /api/chat/reavisar        { mensajeId } quien mandó un recordatorio vuelve a
//                                  avisar a quien no confirmó (sin correo)
//   …    /api/chat/avisos, /aviso  avisos con la app cerrada (avisos-telefono.js)
//   POST /api/chat/estado          { canal, preguntaId, opcion, nota } responde
//                                  un «/estado»: queda en la bitácora del
//                                  proyecto y en el chat
//
// Quién entra: coordinación siempre; el equipo, como en su vista, solo con
// «Abrir la app al equipo» encendido y si su sesión corresponde a una
// persona del equipo. Canales: «General», uno por proyecto sin cerrar y los
// directos. Un directo lo leen solo sus miembros, coordinación incluida
// (decisión C7 del dueño, 15 dic 2026: «Privados»).
import { enlaceDirecto } from '../../../app/src/lib/entrada.js';
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { canalDirecto, canalValido, chatDO, esCanalProyecto, MAX_TEXTO_CHAT, miembrosDeDirecto, VIGENCIA_CONEXION_MS } from './chat-do.js';
import { rolDeUsuario } from './equipo.js';
import { personaDelDueno, quienEs } from '../../../app/src/lib/identidad.js';
import { leerEspacio } from '../../../app/src/lib/espacio.js';
import { proyectoFinalizado } from '../../../app/src/lib/project-lifecycle.js';
import { esTarea, leerTarea, lineaDeCompromiso, piezaDeTarea } from '../../../app/src/lib/chat-tareas.js';
import { avatarValido, claveDeAvatar, DUENO_COORDINACION } from '../../../app/src/lib/avatar-pixeles.js';
import { notaDeObservacion, observacionPosible, resumenDeObservacion } from '../../../app/src/lib/chat-observacion.js';
import { esEstado, notaDeBitacora, traePiezaReservada, proyectoDePregunta, puedeResponder, aCargoDe, respuestaValida, textoDeRespuesta } from '../../../app/src/lib/chat-estado.js';
import { personasNombradas, piezaComoTexto } from '../../../app/src/lib/chat-piezas.js';
import { novedadesDeMencion } from '../../../app/src/lib/chat-mencion.js';
import { feriadosSet, hoyISO } from '../../../app/src/lib/domain.js';
import { faltanConfirmar, hastaElSiguienteHabil } from '../../../app/src/lib/chat-para-mi.js';
import { crearServicio } from '../../../app/src/lib/operaciones/servicio.js';
import { avisosDelCambio } from '../../../app/src/lib/chat-avisos.js';
import { MINUTOS_PARA_EDITAR } from '../../../app/src/lib/chat-editar.js';
import { claveVisible } from '../../../app/src/lib/chat-reacciones.js';
import { esMarca } from '../../../app/src/lib/chat-marcas.js';
import { almacenR2 } from './modulos.js';
import { correoDeRecordatorio, entregasDelPlan, esRecordar, leerRecordatorio, novedadesDeRecordatorio, recordatorioAlDia, sinComando, todoEnviado } from '../../../app/src/lib/chat-recordar.js';
import { avisarCambio, guardarNovedades, marcarConfirmada } from './novedades.js';
import { enviarOGuardar } from './correos-programados.js';
import { POR_QUE_NO_SALIO } from './gmail.js';
import { cuandoSale } from '../../../app/src/lib/horario-correo.js';
import { avisoParaTelefono } from '../../../app/src/lib/chat-aviso-telefono.js';
import { avisarDeMensaje, direccionValida, enviarAvisosEnEspera, llaveDeAvisos } from './avisos-telefono.js';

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

function mismoOrigen(request) {
  const sitio = request.headers.get('sec-fetch-site');
  if (sitio) return sitio === 'same-origin';
  const origen = request.headers.get('origin');
  return !origen || origen === new URL(request.url).origin;
}

const activas = (datos) => lista(datos?.responsables).filter((r) => r?.id && r.estado !== 'retirado');
const proyectosDelChat = (datos) => lista(datos?.proyectos).filter((p) => p?.id && !proyectoFinalizado(p));

// Quién llama en el chat: su clave de autor y lector, y qué ve.
export function quienEnElChat(datos, usuario) {
  const rol = rolDeUsuario(usuario);
  const yo = usuario?.abierto ? { personaId: null, nombre: null, correo: usuario.correo ?? null } : quienEs(datos, usuario);
  const coordinacion = rol === 'coordinacion';
  if (!coordinacion && !leerEspacio(datos).equipoAbierto) return { error: falla(403, 'equipo_cerrado', 'El chat se abre al equipo junto con la app.') };
  if (!coordinacion && !yo.personaId) return { error: falla(403, 'sin_persona', 'Tu acceso no corresponde a una persona del equipo.') };
  const clave = yo.personaId ? `p:${yo.personaId}` : `c:${yo.correo ?? 'coordinacion'}`;
  return {
    rol,
    clave,
    personaId: yo.personaId ?? null,
    nombre: yo.nombre ?? (coordinacion ? 'Coordinación' : null),
  };
}

// Tras un guardado: los avisos del trabajo en el canal de cada proyecto
// («Ulises agregó una observación a la bitácora: …»). Nunca hace fallar el
// guardado. Se apagan con ajustes.chat.avisos = false.
export async function avisarEnElChat(env, antes, despues, usuario) {
  try {
    if (!env?.CHAT || !antes || !despues || despues?.ajustes?.chat?.avisos === false) return 0;
    const quien = quienEnElChat(despues, usuario);
    if (quien.error) return 0;
    const avisos = avisosDelCambio(antes, despues, { autor: { nombre: quien.nombre } })
      .filter((a) => puedeEnCanal(despues, quien, a.canal));
    const chat = chatDO(env.CHAT);
    for (const a of avisos) {
      // eslint-disable-next-line no-await-in-loop
      await chat.pedir({
        op: 'publicar', canal: a.canal, texto: a.texto, aviso: true, entrega: a.entrega ?? null,
        autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
      });
    }
    return avisos.length;
  } catch (e) {
    console.error('No se pudieron publicar los avisos en el chat:', e);
    return 0;
  }
}

// Lo que el chat guarda en los datos del proyecto, a nombre de quien escribe. Una
// propuesta del equipo llega también a Novedades de coordinación.
function servicioDe(env, usuario, quien) {
  const base = almacenR2(bucketDe(env), { quien: { correo: usuario?.correo ?? null, personaId: quien.personaId, nombre: quien.nombre } });
  const leidos = new Map();
  return crearServicio({
    almacen: {
      leer: async () => {
        const r = await base.leer();
        leidos.set(r.version, r.datos);
        return r;
      },
      escribir: async (pedido) => {
        const r = await base.escribir(pedido);
        await avisarCambio(env, leidos.get(pedido.versionAnterior), pedido.datos, usuario);
        return r;
      },
    },
  });
}

// A quiénes nombró con @ un mensaje y pueden leerlo. En un directo de dos no hace
// falta: ahí todo es para la otra persona.
function nombradosQueVen(datos, canal, texto) {
  if (miembrosDeDirecto(canal)?.length === 2) return [];
  const ids = new Set(activas(datos).map((r) => r.id));
  return personasNombradas(texto).filter((id) => ids.has(id) && puedeEnCanal(datos, { personaId: id }, canal));
}

// Las menciones ya vistas en el chat no quedan pendientes en Novedades, y las de
// un mensaje borrado salen. Si el chat no responde, la bandeja sigue igual.
export async function conMencionesAlDia(env, lector, novedades) {
  const ids = novedades.filter((n) => n.tipo === 'mencion' && n.objetivo?.tipo === 'mensaje').map((n) => n.objetivo.id);
  if (!ids.length || !env.CHAT) return novedades;
  try {
    const r = await chatDO(env.CHAT).pedir({ op: 'vistosPor', lector, ids });
    const vistos = new Set(r.vistos);
    const fuera = new Set(r.fuera);
    const deMencion = (n) => n.tipo === 'mencion' && n.objetivo?.tipo === 'mensaje';
    return novedades.filter((n) => !(deMencion(n) && fuera.has(n.objetivo.id)))
      .map((n) => (deMencion(n) && vistos.has(n.objetivo.id) ? { ...n, leida: true } : n));
  } catch (e) {
    console.error('No se pudo revisar qué menciones ya se leyeron:', e);
    return novedades;
  }
}

// ¿Puede leer y escribir en este canal?
export function puedeEnCanal(datos, quien, canal) {
  if (!canalValido(canal)) return false;
  if (canal === 'general') return true;
  if (esCanalProyecto(canal)) return proyectosDelChat(datos).some((p) => `p:${p.id}` === canal);
  const miembros = miembrosDeDirecto(canal);
  const ids = new Set(activas(datos).map((r) => r.id));
  if (!miembros.every((id) => ids.has(id))) return false;
  return miembros.includes(quien.personaId);
}

const nombreDeCanal = (datos, quien, canal) => {
  if (canal === 'general') return 'General';
  if (esCanalProyecto(canal)) return proyectosDelChat(datos).find((p) => `p:${p.id}` === canal)?.nombre ?? 'Proyecto';
  const nombres = new Map(activas(datos).map((r) => [r.id, r.nombre]));
  const otros = miembrosDeDirecto(canal).filter((id) => id !== quien.personaId);
  return otros.map((id) => nombres.get(id) ?? 'Alguien').join(', ');
};

const proyectosACargo = (datos, quien) => proyectosDelChat(datos).filter((p) => aCargoDe(p).includes(quien.personaId)).map((p) => p.id);

// Los canales que puede leer. Un directo es solo de sus miembros.
async function idsQueVe(datos, quien, chat) {
  const { canales: directos } = await chat.pedir({ op: 'directos', persona: quien.personaId });
  return [
    'general',
    ...proyectosDelChat(datos).map((p) => `p:${p.id}`),
    ...directos.filter((canal) => puedeEnCanal(datos, quien, canal)),
  ];
}

async function canalesDe(datos, quien, chat) {
  const ids = await idsQueVe(datos, quien, chat);
  const dia = hoyISO();
  const { canales: resumen } = await chat.pedir({
    op: 'resumen', lector: quien.clave, canales: ids, personaId: quien.personaId, dia, hasta: hastaElSiguienteHabil(dia, feriadosSet(datos)), entregas: entregasDelPlan(datos),
    activos: activas(datos).map((r) => r.id), feriados: [...feriadosSet(datos)],
    aCargo: proyectosACargo(datos, quien),
  });
  return ids.map((id) => ({
    id,
    tipo: id === 'general' ? 'general' : esCanalProyecto(id) ? 'proyecto' : 'directo',
    nombre: nombreDeCanal(datos, quien, id),
    ...(esCanalProyecto(id) ? { proyectoId: id.slice(2) } : {}),
    ...(miembrosDeDirecto(id) ? { miembros: miembrosDeDirecto(id) } : {}),
    noLeidos: resumen[id]?.noLeidos ?? 0,
    ...(resumen[id]?.leidoHasta ? { leidoHasta: resumen[id].leidoHasta } : {}),
    ...(resumen[id]?.porVer ? { porVer: resumen[id].porVer } : {}),
    ...(resumen[id]?.urgentes ? { urgentes: resumen[id].urgentes } : {}),
    ...(resumen[id]?.paraMi ? { paraMi: resumen[id].paraMi, mio: resumen[id].mio } : {}),
    ...(resumen[id]?.sinRespuesta ? { sinRespuesta: resumen[id].sinRespuesta } : {}),
    ...(resumen[id]?.ultimo ? { ultimo: resumen[id].ultimo } : {}),
  }));
}

// Quién es hoy el dueño de un equipo con avisos; null si ya no entra al chat.
const quienDelEquipo = (datos, equipo) => {
  const quien = quienEnElChat(datos, equipo.usuario);
  return quien.error || quien.clave !== equipo.lector ? null : quien;
};
const avisar = (chat, datos, mensaje, opciones) => avisarDeMensaje(chat, datos, mensaje, {
  ...opciones,
  verDe: (equipo, canal) => {
    const quien = quienDelEquipo(datos, equipo);
    return quien && puedeEnCanal(datos, quien, canal) ? { personaId: quien.personaId, aCargo: proyectosACargo(datos, quien) } : null;
  },
});

// Los avisos que esperaron a las 7:00 a. m. (programado.js).
export async function avisosDeLaManana(env, datos, { fetchImpl, ahora = Date.now() } = {}) {
  if (!env.CHAT || !datos) return 0;
  const chat = chatDO(env.CHAT);
  return enviarAvisosEnEspera(chat, datos, {
    fetchImpl, ahora,
    cuentaDe: async (equipo) => {
      const quien = quienDelEquipo(datos, equipo);
      return quien ? (await canalesDe(datos, quien, chat)).reduce((n, c) => n + (c.paraMi ?? 0), 0) : 0;
    },
  });
}

async function cuerpoJson(request) {
  try { return JSON.parse((await request.text()) || '{}'); } catch { return null; }
}

// El recordatorio también por correo, desde el Gmail de coordinación. Solo
// los que manda coordinación con su sesión: el correo sale a su nombre.
// Devuelve lo que conviene avisarle a quien lo mandó (o null); `correoEnHora` si
// solo dice a qué hora sale.
async function recordarPorCorreo({ env, usuario, quien, datos, recordatorio, mensajeId, texto, canal, origen, fetchImpl, ahora = Date.now() }) {
  if (!usuario?.editor || usuario.abierto || !bucketDe(env)) return null;
  const personas = new Map(activas(datos).map((r) => [r.id, r]));
  const para = recordatorio.para.filter((id) => id !== quien.personaId && personas.has(id));
  const conCorreo = para.filter((id) => personas.get(id).correo);
  const enlace = enlaceDirecto(origen, `/equipo/chat?canal=${encodeURIComponent(canal)}`);
  const r = await enviarOGuardar(env, bucketDe(env), datos, conCorreo.map((id) => {
    const { asunto, texto: enTexto, html } = correoDeRecordatorio({ recordatorio, personaId: id, texto, autor: quien.nombre, datos, enlace });
    const correo = { para: personas.get(id).correo, asunto, texto: enTexto, html };
    return { pendiente: { id: `recordatorio:${mensajeId}:${id}`, tipo: 'recordatorio', personaId: id, mensajeId, canal, correo }, correo };
  }), { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
  if (!r) return null; // Gmail sin conectar: queda solo en la app.
  const nombres = (ids) => ids.map((id) => personas.get(id).nombre).join(', ');
  const sinCorreo = para.filter((id) => !personas.get(id).correo);
  const problema = Boolean(r.fallidos.length || sinCorreo.length);
  const avisoCorreo = [
    r.programados.length ? `El correo a ${nombres(r.programados)} sale ${cuandoSale(r.salida, ahora)}` : null,
    r.fallidos.length ? `El recordatorio quedó en el chat, pero no salió por correo a ${nombres(r.fallidos)}. ${POR_QUE_NO_SALIO[r.motivo] ?? 'Conviene revisar su correo en Equipo.'}${r.reintenta ? ' Se vuelve a intentar solo.' : ''}` : null,
    sinCorreo.length ? `Sin correo en Equipo: ${nombres(sinCorreo)}.` : null,
  ].filter(Boolean).join(' ');
  return avisoCorreo ? { avisoCorreo, ...(problema ? {} : { correoEnHora: true }) } : null;
}

// El correo de un recordatorio que esperó su hora: no sale si el mensaje se
// borró, la persona ya confirmó o lo suyo ya se envió.
export async function correoPendienteDeRecordatorio(env, p, datos) {
  const para = activas(datos).find((r) => r.id === p.personaId)?.correo;
  if (!env.CHAT || !para) return null;
  const { mensaje } = await chatDO(env.CHAT).pedir({ op: 'ver', id: p.mensajeId });
  if (!mensaje || mensaje.borradoEn || mensaje.recordatorio?.confirmaron?.[p.personaId]) return null;
  if (todoEnviado(recordatorioAlDia(mensaje, entregasDelPlan(datos)), p.personaId)) return null;
  return { ...p.correo, para, de: 'Un recordatorio del chat.', ruta: `/equipo/chat?canal=${encodeURIComponent(p.canal)}` };
}

// Responde las rutas /api/chat/*; null si la ruta no es suya.
export async function rutaChat(request, env, usuario, ruta, { fetchImpl, ctx } = {}) {
  if (ruta !== '/api/chat' && !ruta.startsWith('/api/chat/')) return null;
  if (!env.CHAT) return falla(503, 'chat_no_disponible', 'El chat todavía no está disponible en este servidor.');
  const metodo = request.method;
  const leido = await leer(bucketDe(env));
  const datos = leido ? JSON.parse(leido.texto) : null;
  const quien = quienEnElChat(datos, usuario);
  if (quien.error) return quien.error;
  const chat = chatDO(env.CHAT);
  const url = new URL(request.url);
  // El aviso no demora la respuesta de quien escribe.
  const avisarDe = async (mensaje) => {
    const aviso = avisar(chat, datos, mensaje, { fetchImpl });
    if (ctx?.waitUntil) ctx.waitUntil(aviso); else await aviso;
  };

  if (ruta === '/api/chat/avisos' && metodo === 'GET') return json({ ok: true, clave: (await llaveDeAvisos(chat)).publica });
  if (ruta === '/api/chat/aviso' && metodo === 'GET') {
    const nombres = new Map(activas(datos).map((r) => [r.id, r.nombre]));
    return json({ ok: true, aviso: avisoParaTelefono(await canalesDe(datos, quien, chat), { personaId: quien.personaId, nombreDe: (id) => nombres.get(id) ?? null }) });
  }
  if (ruta === '/api/chat' && metodo === 'GET') {
    const personas = activas(datos)
      .filter((r) => r.id !== quien.personaId)
      .map((r) => ({ id: r.id, nombre: r.nombre, canal: quien.personaId ? canalDirecto([quien.personaId, r.id]) : null }));
    return json({
      ok: true,
      yo: { clave: quien.clave, claveVisible: claveVisible(quien.clave), personaId: quien.personaId, nombre: quien.nombre, rol: quien.rol },
      canales: await canalesDe(datos, quien, chat),
      personas,
      ...await (async () => {
        const r = await chat.pedir({ op: 'avatares', dueno: claveDeAvatar({ personaId: quien.personaId }) });
        // El avatar de coordinación es el de la persona del dueño: así sale en
        // su persona en el cronograma y los detalles, para todos.
        const avatares = { ...(r.avatares ?? {}) };
        // El enlace del dueño entra con el primer correo de EDITORES (enlaces.js):
        // solo ese cuenta, para no dar su dibujo a otra persona con acceso de edición.
        const duenoPersonaId = personaDelDueno(datos, String(env.EDITORES ?? '').split(',').map((c) => c.trim()).filter(Boolean).slice(0, 1));
        if (duenoPersonaId && !avatarValido(avatares[duenoPersonaId]) && avatarValido(avatares[DUENO_COORDINACION])) avatares[duenoPersonaId] = avatares[DUENO_COORDINACION];
        return { avatares, miAvatar: r.mios ?? null, duenoPersonaId };
      })(),
      maxTexto: MAX_TEXTO_CHAT,
    });
  }

  if (ruta === '/api/chat/vivo') {
    if (request.headers.get('upgrade') !== 'websocket') return falla(426, 'websocket', 'Esta ruta espera un WebSocket.');
    if (!mismoOrigen(request)) return falla(403, 'no_permitida', 'Solo la propia app puede conectarse.');
    const canales = (await canalesDe(datos, quien, chat)).filter((c) => c.tipo !== 'directo').map((c) => c.id);
    return chat.conectar(request, { personaId: quien.personaId, canales, hasta: Date.now() + VIGENCIA_CONEXION_MS });
  }

  if (ruta === '/api/chat/mensajes' && metodo === 'GET') {
    const canal = url.searchParams.get('canal') ?? '';
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes verlo.');
    const r = await chat.pedir({ op: 'listar', canal, antes: url.searchParams.get('antes') || null, limite: Number(url.searchParams.get('limite')) || 50 });
    return json({ ok: true, ...r });
  }

  if (ruta === '/api/chat/buscar' && metodo === 'GET') {
    const r = await chat.pedir({ op: 'buscar', canales: await idsQueVe(datos, quien, chat), consulta: url.searchParams.get('texto') ?? '' });
    return json({ ok: true, ...r });
  }

  if (metodo !== 'POST') return falla(405, 'metodo', 'Método no permitido.');
  if (!mismoOrigen(request)) return falla(403, 'no_permitida', 'Solo la propia app puede escribir en el chat.');
  const cuerpo = await cuerpoJson(request);
  if (!cuerpo) return falla(400, 'invalida', 'JSON no válido.');

  if (ruta === '/api/chat/avisos' || ruta === '/api/chat/avisos/quitar') {
    const direccion = direccionValida(cuerpo.direccion);
    if (!direccion) return falla(400, 'invalida', 'Este navegador no puede recibir avisos.');
    if (ruta === '/api/chat/avisos/quitar') await chat.pedir({ op: 'quitarEquipos', direcciones: [direccion] });
    else {
      // De la sesión, solo lo que dice quién es: con eso se revisa su acceso en cada aviso.
      const { correo = null, editor = false, abierto = false, personaId = null } = usuario;
      await chat.pedir({ op: 'guardarEquipo', direccion, lector: quien.clave, usuario: { correo, editor, abierto, personaId }, origen: url.origin });
    }
    return json({ ok: true });
  }
  if (ruta === '/api/chat/mensajes') {
    const canal = String(cuerpo.canal ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes escribir en él.');
    if (traePiezaReservada(cuerpo.texto)) return falla(400, 'invalida', 'Ese tipo de pieza solo la escribe la app al responder o crear un pendiente.');
    const r = await chat.pedir({
      op: 'publicar', canal, texto: cuerpo.texto,
      respondeA: typeof cuerpo.respondeA === 'string' && cuerpo.respondeA ? cuerpo.respondeA : null,
      urgente: cuerpo.urgente === true,
      marca: esMarca(cuerpo.marca) ? cuerpo.marca : null,
      envio: cuerpo.envio ?? null,
      autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
    });
    if (r.error) {
      const mensajes = { vacio: 'El mensaje está vacío.', largo: `Máximo ${MAX_TEXTO_CHAT} caracteres.`, respuesta: 'El mensaje al que respondes ya no está.' };
      return falla(400, r.error, mensajes[r.error] ?? 'No se pudo enviar.');
    }
    if (!r.repetido) {
      const menciones = novedadesDeMencion({ mensaje: r.mensaje, autor: quien, datos, nombrados: nombradosQueVen(datos, canal, r.mensaje.texto) });
      if (menciones.length && bucketDe(env)) await guardarNovedades(bucketDe(env), menciones);
      await avisarDe(r.mensaje);
    }
    return json({ ok: true, mensaje: r.mensaje });
  }
  if (ruta === '/api/chat/quitar-pregunta') {
    const r = await chat.pedir({ op: 'quitarPregunta', id: String(cuerpo.id ?? ''), lector: quien.clave });
    return r.error ? falla(404, 'no_encontrado', 'Ese mensaje ya no existe.') : json({ ok: true });
  }
  // Corregir un mensaje propio poco después de enviarlo (CH18).
  if (ruta === '/api/chat/editar') {
    const { mensaje } = await chat.pedir({ op: 'ver', id: String(cuerpo.id ?? '') });
    if (!mensaje || mensaje.borradoEn || !puedeEnCanal(datos, quien, mensaje.canal)) return falla(404, 'no_encontrado', 'Ese mensaje ya no existe.');
    const texto = String(cuerpo.texto ?? '');
    if (traePiezaReservada(texto) || esTarea(texto) || esRecordar(texto) || esEstado(texto)) return falla(400, 'invalida', 'Un pendiente, un recordatorio o un estado se envía como mensaje nuevo.');
    const r = await chat.pedir({ op: 'editar', id: mensaje.id, autorClave: quien.clave, texto });
    if (r.error) {
      const mensajes = {
        vacio: 'El mensaje está vacío.', largo: `Máximo ${MAX_TEXTO_CHAT} caracteres.`, ajeno: 'Solo quien lo escribió puede editarlo.',
        tarde: `Un mensaje se edita hasta ${MINUTOS_PARA_EDITAR} minutos después de enviarlo.`,
      };
      return falla(r.error === 'ajeno' ? 403 : 400, r.error, mensajes[r.error] ?? 'Ese mensaje no se puede editar.');
    }
    return json({ ok: true, mensaje: r.mensaje });
  }
  if (ruta === '/api/chat/tarea') {
    const canal = String(cuerpo.canal ?? '');
    const texto = String(cuerpo.texto ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes escribir en él.');
    if (!esTarea(texto)) return falla(400, 'invalida', 'Un pendiente empieza con /tarea.');
    if (traePiezaReservada(texto)) return falla(400, 'invalida', 'Ese tipo de pieza solo la escribe la app.');
    const tarea = leerTarea(texto, { canal, datos });
    if (tarea.error) return falla(400, 'invalida', tarea.error);
    // Responder y urgente valen también para un pendiente; se revisa antes de guardar.
    const respondeA = typeof cuerpo.respondeA === 'string' && cuerpo.respondeA ? cuerpo.respondeA : null;
    if (respondeA) {
      const { mensaje: original } = await chat.pedir({ op: 'ver', id: respondeA });
      if (!original || original.canal !== canal || original.borradoEn) return falla(400, 'respuesta', 'El mensaje al que respondes ya no está.');
    }
    // Un reintento con la misma clave no deja otro pendiente.
    const envio = cuerpo.envio ?? null;
    const apartado = await chat.pedir({ op: 'apartarEnvio', autorClave: quien.clave, envio });
    if (apartado.mensaje) return json({ ok: true, mensaje: apartado.mensaje });
    if (apartado.error) return falla(409, 'en_curso', 'El pendiente se está guardando. Espera un momento.');
    const publicar = (pieza) => chat.pedir({
      op: 'publicar', canal, texto: `${texto.trim()}\n${pieza}`, respondeA, urgente: cuerpo.urgente === true,
      marca: esMarca(cuerpo.marca) ? cuerpo.marca : null, envio,
      autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
    });
    if (apartado.pieza) {
      const publicado = await publicar(apartado.pieza);
      if (publicado.error) return falla(400, publicado.error, 'El pendiente se guardó, pero el mensaje no se pudo publicar.');
      return json({ ok: true, mensaje: publicado.mensaje });
    }
    const soltar = () => chat.pedir({ op: 'anotarEnvio', autorClave: quien.clave, envio });
    const linea = lineaDeCompromiso(tarea);
    const servicio = servicioDe(env, usuario, quien);
    const ctx = { autor: quien.nombre ?? 'Coordinación', autorId: quien.personaId, canal: 'sesion' };
    // Coordinación deja el pendiente directo en la bitácora del proyecto; el
    // equipo lo propone y llega a la bandeja de coordinación (C8).
    const pedido = usuario?.editor
      ? { op: 'nota.registrar', args: { proyectoId: tarea.proyectoId, texto: linea, tipo: 'avance' } }
      : {
        op: 'propuestas.crear',
        args: {
          origen: 'chat', tipo: 'operaciones', proyectoId: tarea.proyectoId,
          resumen: `${quien.nombre ?? 'Alguien del equipo'} propone un pendiente: ${tarea.titulo}`.slice(0, 300),
          operaciones: [{ op: 'nota.registrar', args: { proyectoId: tarea.proyectoId, texto: linea, tipo: 'avance' } }],
          evidencia: { de: quien.nombre ?? undefined, extracto: texto.slice(0, 1000) },
        },
      };
    let r;
    try {
      r = await servicio.ejecutar([pedido], ctx);
    } catch (e) {
      await soltar();
      return falla(e?.codigo === 'conflicto' ? 409 : 400, e?.codigo ?? 'invalida', e?.message ?? 'No se pudo dejar el pendiente.');
    }
    if (!r.ok) {
      await soltar();
      return falla(400, r.codigo ?? 'invalida', [].concat(r.errores ?? 'No se pudo dejar el pendiente.').join('; '));
    }
    const id = r.resultados?.[0]?.id ?? null;
    if (!id) return falla(500, 'sin_id', 'El pendiente se guardó, pero no se pudo enlazar con el mensaje.');
    const pieza = piezaDeTarea(usuario?.editor ? { entradaId: id } : { propuestaId: id });
    await chat.pedir({ op: 'anotarEnvio', autorClave: quien.clave, envio, pieza });
    const publicado = await publicar(pieza);
    if (publicado.error) return falla(400, publicado.error, 'El pendiente se guardó, pero el mensaje no se pudo publicar.');
    if (!publicado.repetido) await avisarDe(publicado.mensaje);
    return json({ ok: true, mensaje: publicado.mensaje, ...(usuario?.editor ? { entradaId: id } : { propuestaId: id }) });
  }
  if (ruta === '/api/chat/recordar') {
    const canal = String(cuerpo.canal ?? '');
    const texto = String(cuerpo.texto ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes escribir en él.');
    if (!esRecordar(texto)) return falla(400, 'invalida', 'Un recordatorio empieza con /recordar.');
    if (traePiezaReservada(texto)) return falla(400, 'invalida', 'Ese tipo de pieza solo la escribe la app.');
    const recordatorio = leerRecordatorio(texto, { datos });
    if (recordatorio.error) return falla(400, 'invalida', recordatorio.error);
    // En un directo solo se le recuerda a quien está en él.
    const miembros = miembrosDeDirecto(canal);
    if (miembros && recordatorio.para.some((id) => !miembros.includes(id))) {
      return falla(400, 'invalida', 'En un directo solo puedes recordarle a quien está en él.');
    }
    const publicado = await chat.pedir({
      op: 'publicar', canal, texto: sinComando(texto),
      respondeA: typeof cuerpo.respondeA === 'string' && cuerpo.respondeA ? cuerpo.respondeA : null,
      marca: esMarca(cuerpo.marca) ? cuerpo.marca : null,
      recordatorio,
      envio: cuerpo.envio ?? null,
      autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
    });
    if (publicado.error) {
      const mensajes = { vacio: 'Escribe qué recuerdas.', largo: `Máximo ${MAX_TEXTO_CHAT} caracteres.`, respuesta: 'El mensaje al que respondes ya no está.' };
      return falla(400, publicado.error, mensajes[publicado.error] ?? 'No se pudo enviar el recordatorio.');
    }
    // El mismo recordatorio enviado otra vez no vuelve a avisar a nadie.
    if (publicado.repetido) return json({ ok: true, mensaje: publicado.mensaje });
    const en = publicado.mensaje.en;
    const novedades = novedadesDeRecordatorio({
      recordatorio, mensaje: publicado.mensaje, autor: quien.nombre, datos,
      canalRuta: `/equipo/chat?canal=${encodeURIComponent(canal)}`, en,
    }).filter((n) => n.para !== quien.personaId);
    if (novedades.length && bucketDe(env)) await guardarNovedades(bucketDe(env), novedades);
    await avisarDe(publicado.mensaje);
    const delCorreo = await recordarPorCorreo({ env, usuario, quien, datos, recordatorio, mensajeId: publicado.mensaje.id, texto, canal, origen: url.origin, fetchImpl });
    return json({ ok: true, mensaje: publicado.mensaje, ...delCorreo });
  }
  if (ruta === '/api/chat/confirmar') {
    const { mensaje } = await chat.pedir({ op: 'ver', id: String(cuerpo.mensajeId ?? '') });
    if (!mensaje || mensaje.borradoEn || !puedeEnCanal(datos, quien, mensaje.canal)) return falla(404, 'no_encontrado', 'Ese recordatorio ya no existe.');
    if (!quien.personaId) return falla(403, 'no_permitida', 'Confirma la persona a quien se le recuerda.');
    const r = await chat.pedir({ op: 'confirmar', id: mensaje.id, persona: quien.personaId });
    if (r.error === 'ajeno') return falla(403, 'no_permitida', 'Ese recordatorio no es para ti.');
    if (r.error) return falla(400, 'invalida', 'Ese mensaje no es un recordatorio.');
    const en = r.mensaje.recordatorio?.confirmaron?.[quien.personaId] ?? new Date().toISOString();
    if (bucketDe(env)) await marcarConfirmada(bucketDe(env), quien.personaId, mensaje.id, en);
    return json({ ok: true, mensaje: r.mensaje });
  }
  if (ruta === '/api/chat/reavisar') {
    const { mensaje } = await chat.pedir({ op: 'ver', id: String(cuerpo.mensajeId ?? '') });
    if (!mensaje?.recordatorio || mensaje.borradoEn || !puedeEnCanal(datos, quien, mensaje.canal)) return falla(404, 'no_encontrado', 'Ese recordatorio ya no existe.');
    const dia = hoyISO();
    const recordatorio = recordatorioAlDia(mensaje, entregasDelPlan(datos));
    const nombres = new Map(activas(datos).map((r) => [r.id, r.nombre]));
    const faltan = faltanConfirmar({ ...mensaje, recordatorio }, { dia, hasta: hastaElSiguienteHabil(dia, feriadosSet(datos)) }).filter((id) => nombres.has(id));
    if (!faltan.length) return falla(400, 'invalida', 'No falta que nadie confirme.');
    const r = await chat.pedir({
      op: 'reavisar', id: mensaje.id, dia,
      texto: `Falta confirmar: ${faltan.map((id) => piezaComoTexto('persona', id, nombres.get(id))).join(' ')}`,
      autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
    });
    if (r.error === 'ajeno') return falla(403, 'no_permitida', 'Solo quien envió el recordatorio puede volver a avisar.');
    if (r.error === 'ya') return falla(400, 'invalida', 'Hoy ya se volvió a avisar.');
    if (r.error) return falla(400, r.error, 'No se pudo volver a avisar.');
    const novedades = novedadesDeRecordatorio({
      recordatorio: { ...recordatorio, para: faltan, items: recordatorio.items.filter((i) => !i.enviada) }, mensaje, autor: quien.nombre, datos,
      canalRuta: `/equipo/chat?canal=${encodeURIComponent(mensaje.canal)}`, en: r.mensaje.en,
    }).map((n) => ({ ...n, id: `${n.id}-otra-${dia}` }));
    if (bucketDe(env)) await guardarNovedades(bucketDe(env), novedades);
    await avisarDe(r.mensaje);
    return json({ ok: true, mensaje: r.mensaje, original: r.original });
  }
  if (ruta === '/api/chat/estado') {
    const canal = String(cuerpo.canal ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes escribir en él.');
    const { mensaje: pregunta } = await chat.pedir({ op: 'ver', id: String(cuerpo.preguntaId ?? '') });
    if (!pregunta || pregunta.canal !== canal || pregunta.borradoEn || !esEstado(pregunta.texto)) {
      return falla(404, 'no_encontrado', 'Esa pregunta ya no existe.');
    }
    const proyectoId = proyectoDePregunta(pregunta.texto, { canal });
    const proyecto = proyectosDelChat(datos).find((p) => p.id === proyectoId);
    if (!proyecto) return falla(400, 'invalida', 'La pregunta no dice de qué proyecto es.');
    if (!puedeResponder(proyecto, { personaId: quien.personaId, coordinacion: quien.rol === 'coordinacion' })) {
      return falla(403, 'no_permitida', 'Responde quien tiene a cargo el proyecto.');
    }
    const respuesta = respuestaValida({ opcion: cuerpo.opcion, nota: cuerpo.nota });
    if (respuesta.error) return falla(400, 'invalida', respuesta.error);
    const servicio = servicioDe(env, usuario, quien);
    try {
      const r = await servicio.ejecutar(
        [{ op: 'nota.registrar', args: { proyectoId, texto: notaDeBitacora(respuesta), tipo: 'avance' } }],
        { autor: quien.nombre ?? 'Coordinación', autorId: quien.personaId, canal: 'sesion' },
      );
      if (!r.ok) return falla(400, r.codigo ?? 'invalida', [].concat(r.errores ?? 'No se pudo guardar el estado.').join('; '));
    } catch (e) {
      return falla(e?.codigo === 'conflicto' ? 409 : 400, e?.codigo ?? 'invalida', e?.message ?? 'No se pudo guardar el estado.');
    }
    const publicado = await chat.pedir({
      op: 'publicar', canal, texto: textoDeRespuesta({ ...respuesta, preguntaId: pregunta.id }),
      autor: { clave: quien.clave, id: quien.personaId, nombre: quien.personaId ? null : quien.nombre },
    });
    if (publicado.error) return falla(400, publicado.error, 'El estado se guardó, pero el mensaje no se pudo publicar.');
    return json({ ok: true, mensaje: publicado.mensaje });
  }
  if (ruta === '/api/chat/observacion') {
    const canal = String(cuerpo.canal ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal o no puedes escribir en él.');
    const { mensaje } = await chat.pedir({ op: 'ver', id: String(cuerpo.mensajeId ?? '') });
    if (!mensaje || mensaje.canal !== canal) return falla(404, 'no_encontrado', 'Ese mensaje ya no existe.');
    const posible = observacionPosible(mensaje, { canal });
    if (posible.error) return falla(mensaje.observacion ? 409 : 400, mensaje.observacion ? 'ya' : 'invalida', posible.error);
    const { proyectoId } = posible;
    if (!proyectosDelChat(datos).some((p) => p.id === proyectoId)) return falla(400, 'invalida', 'Ese proyecto no está en el chat.');
    const autor = mensaje.autorId ? activas(datos).find((r) => r.id === mensaje.autorId)?.nombre ?? null : mensaje.autorNombre ?? 'Coordinación';
    const nota = { op: 'nota.registrar', args: { proyectoId, texto: notaDeObservacion({ texto: mensaje.texto, autor }), tipo: 'observacion' } };
    // Coordinación la deja en la bitácora; el equipo la propone (como /tarea, C8).
    const pedido = usuario?.editor ? nota : {
      op: 'propuestas.crear',
      args: {
        origen: 'chat', tipo: 'operaciones', proyectoId,
        resumen: resumenDeObservacion({ texto: mensaje.texto, quien: quien.nombre }),
        operaciones: [nota],
        evidencia: { de: quien.nombre ?? undefined, extracto: mensaje.texto.slice(0, 1000) },
      },
    };
    // Se reserva el mensaje antes de escribir: un segundo pedido a la vez recibe 409.
    const reserva = await chat.pedir({ op: 'reservarObservacion', id: mensaje.id });
    if (reserva.error) return falla(409, 'ya', 'Ese mensaje ya se guardó como observación.');
    const servicio = servicioDe(env, usuario, quien);
    let r;
    try {
      r = await servicio.ejecutar([pedido], { autor: quien.nombre ?? 'Coordinación', autorId: quien.personaId, canal: 'sesion' });
    } catch (e) {
      await chat.pedir({ op: 'liberarObservacion', id: mensaje.id });
      return falla(e?.codigo === 'conflicto' ? 409 : 400, e?.codigo ?? 'invalida', e?.message ?? 'No se pudo guardar la observación.');
    }
    if (!r.ok) {
      await chat.pedir({ op: 'liberarObservacion', id: mensaje.id });
      return falla(400, r.codigo ?? 'invalida', [].concat(r.errores ?? 'No se pudo guardar la observación.').join('; '));
    }
    const id = r.resultados?.[0]?.id ?? null;
    const marcado = await chat.pedir({ op: 'marcarObservacion', id: mensaje.id, observacion: usuario?.editor ? { entradaId: id } : { propuestaId: id } });
    if (marcado.error) return falla(409, 'ya', 'La observación se guardó, pero el mensaje no se pudo marcar.');
    return json({ ok: true, mensaje: marcado.mensaje });
  }
  if (ruta === '/api/chat/reaccion') {
    // Solo en mensajes de canales que puedes ver.
    const { mensaje } = await chat.pedir({ op: 'ver', id: String(cuerpo.mensajeId ?? '') });
    if (!mensaje || mensaje.borradoEn || !puedeEnCanal(datos, quien, mensaje.canal)) return falla(404, 'no_encontrado', 'Ese mensaje ya no existe.');
    const r = await chat.pedir({ op: 'reaccionar', id: mensaje.id, clave: quien.clave, emoji: String(cuerpo.emoji ?? '') });
    if (r.error === 'muchas') return falla(400, 'muchas', 'Ese mensaje ya tiene demasiadas reacciones distintas.');
    if (r.error) return falla(400, 'invalida', 'Elige un emoji.');
    return json({ ok: true, mensaje: r.mensaje });
  }
  if (ruta === '/api/chat/avatar') {
    // Cada quien arma el suyo con sus rasgos; rasgos null lo quita.
    const rasgos = cuerpo.rasgos ?? null;
    const r = await chat.pedir({ op: 'guardarAvatar', dueno: claveDeAvatar({ personaId: quien.personaId }), rasgos });
    if (r.error) return falla(400, 'invalida', 'Elige una opción de cada rasgo.');
    return json({ ok: true });
  }
  if (ruta === '/api/chat/leido') {
    const canal = String(cuerpo.canal ?? '');
    if (!puedeEnCanal(datos, quien, canal)) return falla(404, 'no_encontrado', 'No existe ese canal.');
    const r = await chat.pedir({
      op: 'leido', lector: quien.clave, canal, personaId: quien.personaId, aCargo: proyectosACargo(datos, quien),
      hasta: typeof cuerpo.hasta === 'string' ? cuerpo.hasta : null, vistos: Array.isArray(cuerpo.vistos) ? cuerpo.vistos : null,
    });
    if (r.error) return falla(400, 'invalida', 'No se pudo marcar como leído.');
    return json({ ok: true });
  }
  if (ruta === '/api/chat/borrar') {
    const r = await chat.pedir({ op: 'borrar', id: String(cuerpo.id ?? ''), autorClave: quien.clave });
    if (r.error === 'no_encontrado') return falla(404, 'no_encontrado', 'Ese mensaje ya no existe.');
    if (r.error) return falla(403, 'ajeno', 'Solo puedes borrar tus mensajes.');
    return json({ ok: true, mensaje: r.mensaje });
  }
  return falla(404, 'no_encontrado', 'No existe esa ruta del chat.');
}
