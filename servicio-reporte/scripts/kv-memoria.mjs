// KV en memoria con la misma forma que la de Cloudflare (get, put, delete,
// list con prefijo). Sirve para las pruebas y para el servidor local.
export function kvEnMemoria(inicial = {}, alCambiar = () => {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    async get(clave) { return datos.has(clave) ? datos.get(clave) : null; },
    async put(clave, valor) { datos.set(clave, String(valor)); alCambiar(datos); },
    async delete(clave) { datos.delete(clave); alCambiar(datos); },
    async list({ prefix = '' } = {}) {
      const keys = [...datos.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name }));
      return { keys, list_complete: true };
    },
  };
}
