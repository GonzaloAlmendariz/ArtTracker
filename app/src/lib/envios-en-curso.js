// Lo que se prepara para enviar es de un solo producto: al mirar otro y volver
// sigue ahí, con lo que se esté subiendo, y nunca pasa al otro. Vive fuera de la
// pantalla porque una subida puede terminar mientras se mira otro producto. Dura
// lo que la pestaña abierta.
export const SIN_ENVIO = Object.freeze({
  abierto: false, archivo: null, adjuntos: Object.freeze([]), subiendo: Object.freeze([]), errores: Object.freeze([]), nota: '', marcados: Object.freeze([]),
});
const envios = new Map();
const oyentes = new Set();

export const leerEnvio = (clave) => envios.get(clave) ?? SIN_ENVIO;
export function suscribirEnvios(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}
// `cambio`: los campos nuevos o una función del envío actual a esos campos.
export function cambiarEnvio(clave, cambio) {
  const actual = leerEnvio(clave);
  envios.set(clave, { ...actual, ...(typeof cambio === 'function' ? cambio(actual) : cambio) });
  for (const oyente of oyentes) oyente();
}
export function borrarEnvio(clave) {
  envios.delete(clave);
  for (const oyente of oyentes) oyente();
}
