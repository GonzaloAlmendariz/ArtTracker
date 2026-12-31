// Lo que el servidor hace solo, cada 10 minutos (cron de wrangler.toml;
// versión 2, tanda 10):
//
//   1. Mira Drive por turnos: lee la carpeta de UN proyecto en marcha (el que
//      lleva más tiempo sin leerse, si pasaron TURNO_DRIVE_MIN minutos) y deja
//      en la bandeja de quienes lo siguen los archivos nuevos o cambiados. Uno
//      por vez porque un Worker gratis tiene 50 peticiones por ejecución.
//   2. Manda el resumen diario por correo a quien le toque: en sus días de
//      trabajo, desde la hora en que empieza su jornada, una vez por día, si lo
//      tiene encendido y si hay algo pendiente. Como mucho MAX_CORREOS_POR_VUELTA
//      por ejecución; los demás salen en la siguiente. (Apagado: la app no
//      envía correos, decisión C9.)
//   4. El día de la fecha de un «/recordar», desde HORA_RECORDATORIO, lo
//      vuelve a decir en el chat (una vez) y lo deja en Novedades de quien
//      aún no confirmó.
//   5. Envía los correos que esperaban su hora o que Gmail no aceptó
//      (correos-programados.js).
//   3. Deja la pregunta semanal (versión 2, tanda 12) en la bandeja de cada
//      persona a quien se le pregunta, una vez por semana, cuando sale.
//   6. Deja en la bandeja de cada persona, en un solo aviso, lo que cambió en
//      una reunión que terminó (novedades-reunion.js).
import { bucketDe } from './almacen-do.js';
import { leer } from './datos.js';
import { lecturaDeProyecto, modoDrive } from './drive.js';
import { entornoDrive } from './drive-conexion.js';
import { enviarPendientes } from './correos-programados.js';
import { correoPendienteDeCoordinacion, correoPendienteDeEntrega, correoPendienteDePedido } from './devoluciones.js';
import { avisosDeLaManana, correoPendienteDeRecordatorio } from './chat.js';
import { correoConfigurado, enviarCorreo } from './correo.js';
import {
  bandejasDe, cambiarEstado, conLeidas, guardarNovedades, leerBandejas, leerEstado,
} from './novedades.js';
import { enviarReuniones } from './novedades-reunion.js';
import { interesadosEnProyecto, novedadesDeDrive } from '../../../app/src/lib/novedades.js';
import { resumenDelDia, tocaResumen } from '../../../app/src/lib/resumen-diario.js';
import { proyectosEnMarcha } from '../../../app/src/lib/que-te-toca.js';
import { carpetaIdDeUrl } from '../../../app/src/lib/drive-mapa.js';
import { leerEspacio } from '../../../app/src/lib/espacio.js';
import { normalizarCorreo } from '../../../app/src/lib/identidad.js';
import { diaEnZona, ZONA_NEGOCIO } from '../../../app/src/lib/operaciones/reloj.js';
import { chatDO } from './chat-do.js';
import { entregasDelPlan, HORA_RECORDATORIO, itemsDe, listaDeNombres, recordatorioAlDia, textoDelDia } from '../../../app/src/lib/chat-recordar.js';
import { preguntaVigente, proyectosDePregunta, textoSalida } from '../../../app/src/lib/pregunta-semanal.js';

export const CLAVE_TURNOS_DRIVE = 'novedades/drive-turnos.json';
export const TURNO_DRIVE_MIN = 60;
export const MAX_CORREOS_POR_VUELTA = 3;

const lista = (v) => (Array.isArray(v) ? v : []);

export function horaEnZona(instante, zona = ZONA_NEGOCIO) {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instante);
  const valor = (tipo) => partes.find((p) => p.type === tipo)?.value ?? '00';
  return `${valor('hour')}:${valor('minute')}`;
}

async function leerJson(bucket, clave) {
  const o = await bucket.get(clave);
  if (!o) return null;
  try { return JSON.parse(await o.text()); } catch { return null; }
}

// El proyecto con Drive al que le toca: el que lleva más tiempo sin mirarse.
export function proyectoDelTurno(datos, turnos, ahora) {
  const candidatos = proyectosEnMarcha(datos).filter((p) => carpetaIdDeUrl(p.driveUrl));
  const limite = ahora - TURNO_DRIVE_MIN * 60_000;
  return candidatos
    .map((p) => ({ p, visto: Date.parse(turnos?.[p.id] ?? '') || 0 }))
    .filter((x) => x.visto <= limite)
    .sort((a, b) => a.visto - b.visto)[0]?.p ?? null;
}

export async function revisarDrive(envBase, datos, { ahora = Date.now(), fetchImpl } = {}) {
  const bucket = bucketDe(envBase);
  // Con la conexión hecha desde la app, si la hay (drive-conexion.js).
  const env = await entornoDrive(envBase, bucket);
  if (!modoDrive(env) || !datos) return { leido: null };
  const turnos = (await leerJson(bucket, CLAVE_TURNOS_DRIVE)) ?? {};
  const proyecto = proyectoDelTurno(datos, turnos, ahora);
  if (!proyecto) return { leido: null };
  let avisadas = 0;
  const r = await lecturaDeProyecto(bucket, env, {
    proyecto,
    ajustes: datos.ajustes,
    forzar: true,
    ahora,
    ...(fetchImpl ? { fetchImpl } : {}),
    alRenovar: async (anterior, lectura) => {
      const novedades = novedadesDeDrive(anterior, lectura, {
        proyecto, para: interesadosEnProyecto(datos, proyecto.id), en: new Date(ahora).toISOString(),
      });
      avisadas = await guardarNovedades(bucket, novedades, { ahora });
    },
  });
  const vigentes = new Set(proyectosEnMarcha(datos).map((p) => p.id));
  const limpios = Object.fromEntries(Object.entries(turnos).filter(([id]) => vigentes.has(id)));
  await bucket.put(CLAVE_TURNOS_DRIVE, JSON.stringify({ ...limpios, [proyecto.id]: new Date(ahora).toISOString() }));
  return { leido: proyecto.id, avisadas, error: r.error?.codigo ?? null };
}

// A quiénes se les puede mandar el resumen: cada persona activa con correo
// (el equipo solo con la app abierta al equipo) y los correos de
// coordinación (EDITORES) que no son de una persona. Mismas claves de lector
// que la app (chat.js › quienEnElChat).
export function destinatariosDelResumen(datos, env) {
  const editores = String(env.EDITORES ?? '').split(',').map((c) => normalizarCorreo(c)).filter(Boolean);
  const equipoAbierto = leerEspacio(datos).equipoAbierto;
  const salida = [];
  const conPersona = new Set();
  for (const p of lista(datos?.responsables)) {
    const correo = normalizarCorreo(p?.correo);
    if (!p?.id || p.estado === 'retirado' || !correo) continue;
    const coordina = editores.includes(correo);
    if (!coordina && !equipoAbierto) continue;
    conPersona.add(correo);
    salida.push({ lector: `p:${p.id}`, correo, personaId: p.id, nombre: p.nombre ?? null, rol: coordina ? 'coordinacion' : 'equipo' });
  }
  for (const correo of editores) {
    if (!conPersona.has(correo)) salida.push({ lector: `c:${correo}`, correo, personaId: null, nombre: null, rol: 'coordinacion' });
  }
  return salida;
}

export async function mandarResumenes(env, datos, { ahora = Date.now(), fetchImpl, urlApp = env.URL_APP ?? '' } = {}) {
  if (!correoConfigurado(env) || !datos) return { enviados: 0 };
  const bucket = bucketDe(env);
  const instante = new Date(ahora);
  const momento = { dia: diaEnZona(instante), hora: horaEnZona(instante) };
  let enviados = 0;
  for (const d of destinatariosDelResumen(datos, env)) {
    if (enviados >= MAX_CORREOS_POR_VUELTA) break;
    if (!tocaResumen(datos, d.personaId, momento)) continue; // sin leer nada si aún no es su hora
    // eslint-disable-next-line no-await-in-loop
    const estado = await leerEstado(bucket, d.lector);
    if (!estado.correoDiario || !tocaResumen(datos, d.personaId, momento, { ultimoCorreo: estado.ultimoCorreo })) continue;
    // eslint-disable-next-line no-await-in-loop
    const novedades = conLeidas(await leerBandejas(bucket, bandejasDe(d)), estado).filter((n) => !n.leida && n.tipo !== 'mencion'); // una mención se avisa solo en la app
    const resumen = resumenDelDia(datos, {
      personaId: d.personaId, nombre: d.nombre, coordinacion: d.rol === 'coordinacion', novedades, hoy: momento.dia, urlApp,
    });
    if (!resumen.vacio) {
      // eslint-disable-next-line no-await-in-loop
      const r = await enviarCorreo(env, { para: d.correo, asunto: resumen.asunto, texto: resumen.texto, html: resumen.html }, fetchImpl ? { fetchImpl } : {});
      if (!r.enviado) {
        console.error(`Resumen diario sin enviar (${r.motivo}).`);
        continue; // se reintenta en la siguiente vuelta
      }
      enviados += 1;
    }
    // Hecho por hoy, con o sin correo (sin nada pendiente no se manda).
    // eslint-disable-next-line no-await-in-loop
    await cambiarEstado(bucket, d.lector, { ultimoCorreo: momento.dia });
  }
  return { enviados };
}

// La pregunta semanal en la bandeja: cuando sale, una novedad para cada
// persona activa con correo (con la app abierta al equipo) que participa en
// algún proyecto en marcha. La marca de la semana evita repetirla.
export const PREFIJO_PREGUNTA = 'novedades/pregunta-semanal/';
export async function avisarPreguntaSemanal(env, datos, { ahora = Date.now() } = {}) {
  if (!datos || !leerEspacio(datos).equipoAbierto) return { avisadas: 0 };
  const vigente = preguntaVigente(datos, new Date(ahora));
  if (!vigente) return { avisadas: 0 };
  const bucket = bucketDe(env);
  const marca = `${PREFIJO_PREGUNTA}${vigente.semana}`;
  if (await bucket.head(marca)) return { avisadas: 0 };
  const en = new Date(ahora).toISOString();
  const novedades = [];
  for (const p of lista(datos.responsables)) {
    if (!p?.id || p.estado === 'retirado' || !normalizarCorreo(p.correo)) continue;
    const proyectos = proyectosDePregunta(datos, p.id);
    if (!proyectos.length) continue;
    novedades.push({
      id: `pregunta-${vigente.semana}-${p.id}`,
      en, para: p.id, tipo: 'pregunta',
      texto: proyectos.length === 1 ? `¿Cómo va tu parte en ${proyectos[0].nombre} esta semana?` : '¿Cómo va tu parte en tus proyectos esta semana?',
      detalle: `Responde en Mi día antes de la reunión de estatus, ${textoSalida(vigente.cierra)}.`,
      ruta: '/equipo/tu-espacio',
    });
  }
  const avisadas = novedades.length ? await guardarNovedades(bucket, novedades, { ahora }) : 0;
  await bucket.put(marca, en);
  return { avisadas };
}

// Los «/recordar» que vencen hoy: un aviso en su canal, como respuesta al
// mensaje, y una novedad para quien todavía no confirmó. La fecha y lo enviado se
// miran en el plan de ahora, no en el del día en que se escribió.
export async function recordarDelDia(env, datos, { ahora = Date.now() } = {}) {
  if (!env.CHAT || !datos) return { recordados: 0 };
  const instante = new Date(ahora);
  if (horaEnZona(instante) < HORA_RECORDATORIO) return { recordados: 0 };
  const dia = diaEnZona(instante);
  const chat = chatDO(env.CHAT);
  const { mensajes: guardados = [] } = await chat.pedir({ op: 'recordatoriosDelDia', dia });
  const plan = entregasDelPlan(datos);
  const mensajes = guardados.map((m) => ({ ...m, recordatorio: recordatorioAlDia(m, plan) }))
    .filter((m) => m.recordatorio.items.some((i) => i.fecha === dia && !i.enviada));
  const nombres = new Map(lista(datos.responsables).map((r) => [r.id, r.nombre]));
  const en = instante.toISOString();
  let recordados = 0;
  for (const m of mensajes) {
    const texto = textoDelDia(m.recordatorio, dia, nombres);
    if (texto) {
      // eslint-disable-next-line no-await-in-loop
      const r = await chat.pedir({
        op: 'publicar', canal: m.canal, texto, aviso: true, respondeA: m.id,
        autor: { clave: m.autorClave, id: m.autorId ?? null, nombre: m.autorId ? null : (m.autorNombre ?? null) },
      });
      if (r.error) { console.error(`Recordatorio ${m.id} sin publicar (${r.error}).`); continue; }
    }
    const novedades = [];
    for (const personaId of m.recordatorio.para) {
      const deHoy = itemsDe(m.recordatorio, personaId).filter((i) => i.fecha === dia && !i.enviada);
      if (!deHoy.length || m.recordatorio.confirmaron?.[personaId]) continue;
      novedades.push({
        id: `recordar-${m.id}-${personaId}-${dia}`, en, para: personaId, tipo: 'recordatorio',
        texto: deHoy.some((i) => i.nombre) ? `Vence hoy: ${listaDeNombres(deHoy.map((i) => i.nombre).filter(Boolean))}` : 'Recordatorio para hoy',
        ruta: `/equipo/chat?canal=${encodeURIComponent(m.canal)}`,
        objetivo: { tipo: 'mensaje', id: m.id },
      });
    }
    // eslint-disable-next-line no-await-in-loop
    if (novedades.length) await guardarNovedades(bucketDe(env), novedades, { ahora });
    // Solo ya publicado: si la vuelta se corta antes, sale en la siguiente.
    // eslint-disable-next-line no-await-in-loop
    await chat.pedir({ op: 'marcarRecordado', id: m.id, dia });
    recordados += 1;
  }
  return { recordados };
}

export async function tareaProgramada(env, opciones = {}) {
  const leido = await leer(bucketDe(env));
  const datos = leido ? JSON.parse(leido.texto) : null;
  const resultado = {};
  try { resultado.drive = await revisarDrive(env, datos, opciones); } catch (e) { console.error('Drive programado:', e); }
  try { resultado.correo = await mandarResumenes(env, datos, opciones); } catch (e) { console.error('Resumen diario:', e); }
  try { resultado.pregunta = await avisarPreguntaSemanal(env, datos, opciones); } catch (e) { console.error('Pregunta semanal:', e); }
  try { resultado.reuniones = await enviarReuniones(env, datos, opciones); } catch (e) { console.error('Avisos de reuniones:', e); }
  try { resultado.recordar = await recordarDelDia(env, datos, opciones); } catch (e) { console.error('Recordatorios del día:', e); }
  try {
    resultado.pendientes = await enviarPendientes(env, bucketDe(env), datos, {
      ...opciones,
      armar: {
        devolucion: correoPendienteDeEntrega,
        visto_bueno: correoPendienteDeEntrega,
        entrega: correoPendienteDeCoordinacion,
        pedido: correoPendienteDePedido,
        recordatorio: (p, d) => correoPendienteDeRecordatorio(env, p, d),
      },
    });
  } catch (e) { console.error('Correos pendientes:', e); }
  try { resultado.avisos = await avisosDeLaManana(env, datos, opciones); } catch (e) { console.error('Avisos de la mañana:', e); }
  return resultado;
}
