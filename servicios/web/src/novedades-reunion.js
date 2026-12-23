// Lo que cambia en una reunión espera aquí a que termine, y sale en un solo
// aviso por persona (app/src/lib/novedades-reunion.js). Un archivo para todas:
// novedades/reuniones.json, { <reunionId>: { fecha, ultima, terminadaEn, autor, objetos } }.
import { bucketDe } from './almacen-do.js';
import {
  novedadesDeReunion, previosDelCambio, reunionDelCambio, tocaEnviarReunion,
} from '../../../app/src/lib/novedades-reunion.js';
import { actualizarJson, guardarNovedades } from './novedades.js';

export const CLAVE_REUNIONES = 'novedades/reuniones.json';

// Anota lo que tocó un guardado de reunión. Devuelve si hay reunión.
export async function guardarParaDespues(bucket, antes, despues, { autor, ahora }) {
  const reunion = reunionDelCambio(antes, despues);
  if (!reunion) return false;
  const previos = previosDelCambio(antes, despues);
  await actualizarJson(bucket, CLAVE_REUNIONES, (todas) => {
    const previa = todas?.[reunion.id];
    // Lo último que se escribió puede guardarse un momento después de terminar.
    const recienTerminada = previa?.terminadaEn && !tocaEnviarReunion(previa, ahora);
    const en = new Date(ahora).toISOString();
    return {
      ...(todas ?? {}),
      [reunion.id]: {
        fecha: previa?.fecha ?? reunion.fecha, autor, ultima: en, terminadaEn: recienTerminada ? en : null,
        // Manda lo primero que se vio: es como estaba al empezar.
        objetos: { ...previos, ...(previa?.objetos ?? {}) },
      },
    };
  });
  return true;
}

export const marcarTerminada = (bucket, reunionId, ahora) => actualizarJson(bucket, CLAVE_REUNIONES, (todas) => (todas?.[reunionId]
  ? { ...todas, [reunionId]: { ...todas[reunionId], terminadaEn: new Date(ahora).toISOString() } }
  : todas ?? {}));

// Lo llama la tarea de cada 10 minutos.
export async function enviarReuniones(env, datos, { ahora = Date.now() } = {}) {
  const bucket = bucketDe(env);
  const guardado = await bucket.get(CLAVE_REUNIONES);
  if (!guardado || !datos) return 0;
  const hay = Object.values(JSON.parse(await guardado.text()) ?? {}).some((r) => tocaEnviarReunion(r, ahora));
  if (!hay) return 0;
  let salen = [];
  await actualizarJson(bucket, CLAVE_REUNIONES, (todas) => {
    const partes = Object.entries(todas ?? {});
    salen = partes.filter(([, r]) => tocaEnviarReunion(r, ahora));
    return Object.fromEntries(partes.filter(([, r]) => !tocaEnviarReunion(r, ahora)));
  });
  const en = new Date(ahora).toISOString();
  return guardarNovedades(bucket, salen.flatMap(([id, r]) => novedadesDeReunion(datos, r, { id, en })), { ahora });
}
