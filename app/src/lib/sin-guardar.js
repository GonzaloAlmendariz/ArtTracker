// Lo que se estaba editando cuando la pantalla cambió: queda aquí hasta que se
// guarda o se descarta (components/SinGuardar.jsx lo pregunta). Vive fuera de las
// vistas porque la que lo editaba puede haberse cerrado.
let pendientes = [];
const oyentes = new Set();
const avisar = () => oyentes.forEach((f) => f());

export const sinGuardar = {
  leer: () => pendientes,
  escuchar: (f) => { oyentes.add(f); return () => oyentes.delete(f); },
  // { clave, nombre, borrador, guardar(borrador, { pedirMotivo }) }
  dejar: (pendiente) => { pendientes = [...pendientes.filter((p) => p.clave !== pendiente.clave), pendiente]; avisar(); },
  quitar: (clave) => {
    if (!pendientes.some((p) => p.clave === clave)) return;
    pendientes = pendientes.filter((p) => p.clave !== clave);
    avisar();
  },
  // Al volver a abrirlo sigue con lo escrito, y deja de preguntarse.
  borradorDe: (clave) => pendientes.find((p) => p.clave === clave)?.borrador ?? null,
};
