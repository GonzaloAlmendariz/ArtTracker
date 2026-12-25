// `subiendo`: [{ clave, nombre, bytes, avance }]. `fallidos`: lo que no se pudo
// subir, con su archivo para volver a intentarlo; no se guarda, porque el
// navegador no deja conservarlo al recargar. `vaAsi`: los Excel con un aviso que
// la persona decidió enviar igual.
//
// Lo que se prepara para enviar es de un solo producto: al mirar otro y volver
// sigue ahí, con lo que se esté subiendo, y nunca pasa al otro. Vive fuera de la
// pantalla porque una subida puede terminar mientras se mira otro producto. Lo
// escrito y lo ya subido queda además en el equipo, como borrador, hasta enviarlo
// o descartarlo; la clave empieza por la persona.
import { borrarBorrador, guardarBorrador, leerBorrador } from './borrador.js';

export const SIN_ENVIO = Object.freeze({
  abierto: false, archivo: null, adjuntos: Object.freeze([]), subiendo: Object.freeze([]), fallidos: Object.freeze([]), errores: Object.freeze([]), nota: '', marcados: Object.freeze([]), noVa: Object.freeze([]), vaAsi: Object.freeze([]),
});
const envios = new Map();
const oyentes = new Set();

const enElEquipo = (clave) => `arttracker:borrador-envio:${clave}`;
const CAMPOS = ['nota', 'adjuntos', 'archivo', 'marcados', 'vaAsi'];
const deEnvio = (envio) => Object.fromEntries(CAMPOS.map((campo) => [campo, envio[campo]]));

export const tieneBorrador = (envio) => Boolean(envio.nota.trim() || envio.adjuntos.length || envio.archivo);
export function leerEnvio(clave) {
  if (!envios.has(clave)) {
    const guardado = leerBorrador(enElEquipo(clave), { campos: CAMPOS });
    envios.set(clave, guardado ? { ...SIN_ENVIO, ...deEnvio({ ...SIN_ENVIO, ...guardado }) } : SIN_ENVIO);
  }
  return envios.get(clave);
}
export function suscribirEnvios(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}
// `cambio`: los campos nuevos o una función del envío actual a esos campos.
export function cambiarEnvio(clave, cambio) {
  const actual = leerEnvio(clave);
  const nuevo = { ...actual, ...(typeof cambio === 'function' ? cambio(actual) : cambio) };
  envios.set(clave, nuevo);
  if (CAMPOS.some((campo) => nuevo[campo] !== actual[campo])) guardarBorrador(enElEquipo(clave), deEnvio(nuevo), { campos: CAMPOS });
  for (const oyente of oyentes) oyente();
}
export function borrarEnvio(clave) {
  envios.delete(clave);
  borrarBorrador(enElEquipo(clave));
  for (const oyente of oyentes) oyente();
}
