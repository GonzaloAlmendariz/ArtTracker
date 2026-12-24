// Baja al equipo un archivo armado en la app. Safari lee el contenido después
// del clic, y en iPhone y iPad cuando la persona acepta la descarga: si el
// enlace se suelta antes, el archivo no llega. Por eso se suelta al minuto.
const SUELTA_MS = 60_000;

export function descargarArchivo(contenido, nombre, tipo) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), SUELTA_MS);
}
