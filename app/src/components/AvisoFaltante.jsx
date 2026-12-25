import './aviso-faltante.css';

// Botón deshabilitado que dice por qué (U30): el aviso «Para crear la macro
// falta: nombre.» va junto al botón y el botón lo enlaza con aria-describedby
// (y lo repite en su ayuda al pasar el mouse).
export const faltantesDe = (faltantes) => faltantes.filter(Boolean);

export function motivoFaltante(id, faltantes) {
  const lista = faltantesDe(faltantes);
  return lista.length ? { 'aria-describedby': id, title: `Falta: ${lista.join(', ')}` } : {};
}

// `yaNoEsta`: lo que otra persona eliminó con la ventana abierta ("esta macro").
// Sin decirlo, "Guardar cambios" cerraba como si hubiera guardado.
export default function AvisoFaltante({ id, accion, faltantes, yaNoEsta = null }) {
  if (yaNoEsta) return <small id={id} className="dialog-faltante" role="alert">Otra persona eliminó {yaNoEsta}. No se puede guardar.</small>;
  const lista = faltantesDe(faltantes);
  if (lista.length === 0) return <span style={{ flex: 1 }} />;
  return <small id={id} className="dialog-faltante" role="status">Para {accion} falta: {lista.join(', ')}.</small>;
}
