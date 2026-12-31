// Los correos que esperan su hora (22 dic 2026, pedido del dueño). Lo que va al
// equipo fuera del horario de trabajo sale a las 8:00 a. m. del siguiente día de
// trabajo (app/src/lib/horario-correo.js), y lo que Gmail no aceptó se reintenta
// solo. Los envía la tarea programada (programado.js), cada 10 minutos.
//
// Pendiente: { id, tipo, personaId, salir, creado, avisado?, … } con lo que cada
// tipo necesita para armar el correo al enviarlo, con los datos de ese momento:
// lo que ya no corresponde (se corrigió, se deshizo, se confirmó) no sale.
import { salidaDelCorreo } from '../../../app/src/lib/horario-correo.js';
import { PARA_COORDINACION } from '../../../app/src/lib/novedades.js';
import { conexionGmail, enviarPorGmail, POR_QUE_NO_SALIO } from './gmail.js';
import { actualizarJson, guardarNovedades } from './novedades.js';

export const CLAVE_PENDIENTES = 'correos/pendientes.json';
export const REINTENTO_MS = 30 * 60_000;
const RESERVA_MS = 15 * 60_000;
export const MAX_POR_VUELTA = 10;
export const DIAS_PENDIENTE = 7;

const lista = (v) => (Array.isArray(v) ? v : []);
const iso = (ms) => new Date(ms).toISOString();
// La entrega recibida no espera. Los pedidos de fecha sí salen en horario, como
// lo del equipo (dueño, 30 dic).
const salidaDe = (tipo, datos, ahora) => (tipo === 'entrega' ? ahora : salidaDelCorreo(datos, ahora));

export async function leerPendientes(bucket) {
  const o = await bucket.get(CLAVE_PENDIENTES);
  if (!o) return [];
  try { return lista(JSON.parse(await o.text()).pendientes); } catch { return []; }
}
const cambiarPendientes = (bucket, cambio) => actualizarJson(bucket, CLAVE_PENDIENTES, (previo) => ({ pendientes: cambio(lista(previo?.pendientes)) }));

// Envía ahora o deja guardado. `correos`: [{ pendiente: { id, tipo, personaId, … },
// correo: { para, asunto, texto, html, responderA? } }]. Devuelve null si Gmail no
// está conectado, o { enviados, programados, fallidos: [personaId], salida, motivo? }.
export async function enviarOGuardar(env, bucket, datos, correos, { fetchImpl, ahora = Date.now() } = {}) {
  if (!(await conexionGmail(bucket))) return null;
  if (!correos.length) return { enviados: [], programados: [], fallidos: [] };
  const salida = salidaDe(correos[0].pendiente.tipo, datos, ahora);
  const personas = correos.map((c) => c.pendiente.personaId);
  const espera = salida > ahora;
  const ids = new Set(correos.map((c) => c.pendiente.id));
  const r = espera ? { enviados: [], fallidos: [...ids] }
    : await enviarPorGmail(env, bucket, correos.map((c) => ({ ...c.correo, personaId: c.pendiente.id })), { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
  if (!r) return null;
  const quedan = new Set(r.fallidos);
  // Uno por entrega, versión y persona: pedirlo otra vez reemplaza al guardado.
  const nuevos = correos.filter((c) => quedan.has(c.pendiente.id))
    .map((c) => ({ ...c.pendiente, creado: iso(ahora), salir: iso(espera ? salida : ahora + REINTENTO_MS) }));
  let guardado = true;
  try {
    if (nuevos.length || (await leerPendientes(bucket)).some((p) => ids.has(p.id))) {
      await cambiarPendientes(bucket, (previos) => [...previos.filter((p) => !ids.has(p.id)), ...nuevos]);
    }
  } catch (e) {
    console.error('No se pudieron guardar los correos pendientes:', e);
    guardado = false;
  }
  if (espera && guardado) return { enviados: [], programados: personas, fallidos: [], salida };
  const deQuien = (lote) => correos.filter((c) => lote.includes(c.pendiente.id)).map((c) => c.pendiente.personaId);
  return { enviados: deQuien(r.enviados), programados: [], fallidos: deQuien(r.fallidos), reintenta: guardado, ...(espera ? { motivo: 'sin_guardar' } : r.motivo ? { motivo: r.motivo } : {}) };
}

// Los que ya tocan. `armar`: { [tipo]: (pendiente, datos, { ahora }) → { para, asunto,
// texto, html, de, ruta } o null si ya no corresponde }. `de` y `ruta`: de qué trata
// y a dónde lleva el aviso si falla.
export async function enviarPendientes(env, bucket, datos, { armar, fetchImpl, ahora = Date.now() } = {}) {
  const resultado = { enviados: 0, fallidos: 0, descartados: 0 };
  if (!datos || !(await conexionGmail(bucket))) return resultado;
  const toca = (p) => p.salir <= iso(ahora);
  if (!(await leerPendientes(bucket)).some(toca)) return resultado;
  // Se apartan antes de enviar, y se envía solo lo que apartó esta vuelta: si dos
  // se cruzan, no sale dos veces.
  let listos = [];
  const reserva = iso(ahora + RESERVA_MS);
  await cambiarPendientes(bucket, (previos) => {
    listos = previos.filter(toca).slice(0, MAX_POR_VUELTA);
    const ids = new Set(listos.map((p) => p.id));
    return previos.map((p) => (ids.has(p.id) ? { ...p, salir: reserva } : p));
  });

  const vencidos = iso(ahora - DIAS_PENDIENTE * 86_400_000);
  const cambios = new Map(); // id → null (sale de la lista) o lo que cambia
  const avisos = [];
  for (const p of listos) {
    const salida = salidaDe(p.tipo, datos, ahora);
    if (salida > ahora) { cambios.set(p.id, { salir: iso(salida) }); continue; } // la tarea se atrasó y ya es tarde
    let correo = null;
    try {
      // eslint-disable-next-line no-await-in-loop
      if (p.creado > vencidos) correo = await armar[p.tipo]?.(p, datos, { ahora });
    } catch (e) {
      // El chat no respondió (se reinicia al publicar): este sale en la vuelta
      // siguiente. Sin apartarlo, los ya enviados volverían a salir.
      console.error(`No se pudo armar el correo ${p.id}:`, e);
      cambios.set(p.id, { salir: iso(ahora) });
      continue;
    }
    if (!correo) { cambios.set(p.id, null); resultado.descartados += 1; continue; }
    // eslint-disable-next-line no-await-in-loop
    const r = await enviarPorGmail(env, bucket, [{ ...correo, personaId: p.personaId }], { ahora, ...(fetchImpl ? { fetchImpl } : {}) });
    if (r?.enviados.length) { cambios.set(p.id, null); resultado.enviados += 1; continue; }
    resultado.fallidos += 1;
    cambios.set(p.id, { salir: iso(salidaDe(p.tipo, datos, ahora + REINTENTO_MS)), avisado: true });
    if (!p.avisado && !['entrega', 'pedido'].includes(p.tipo)) {
      const nombre = lista(datos.responsables).find((x) => x.id === p.personaId)?.nombre ?? 'alguien del equipo';
      avisos.push({
        id: `correo-${p.id}`, en: iso(ahora), para: PARA_COORDINACION, tipo: 'correo',
        texto: `No salió el correo a ${nombre}`,
        detalle: [correo.de, POR_QUE_NO_SALIO[r?.motivo] ?? 'Conviene revisar su correo en Equipo.', 'Se vuelve a intentar solo.'].filter(Boolean).join(' '),
        ...(p.proyectoId ? { proyectoId: p.proyectoId } : {}), ruta: correo.ruta,
      });
    }
  }
  // Si mientras tanto se pidió de nuevo (otra hora de salida), se respeta ese pedido.
  await cambiarPendientes(bucket, (previos) => previos.flatMap((p) => {
    if (!cambios.has(p.id) || p.salir !== reserva) return [p];
    const cambio = cambios.get(p.id);
    return cambio ? [{ ...p, ...cambio }] : [];
  }));
  if (avisos.length) await guardarNovedades(bucket, avisos, { ahora });
  return resultado;
}
