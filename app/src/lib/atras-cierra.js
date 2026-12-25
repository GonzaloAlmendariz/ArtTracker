// En el teléfono, Atrás cierra primero lo que está encima (un detalle o una
// ventana) y deja la pantalla donde estaba; el siguiente Atrás ya sale de ella.
// Antes hacía las dos cosas a la vez (falla 41, 25 dic 2026).
// El navegador ya retrocedió cuando avisa: se vuelve al mismo lugar sin que las
// rutas de la app se enteren. No agrega pasos al historial.
export function crearAtrasCierra(ventana) {
  const encima = [];
  let lugar = null;
  let regresando = false;
  ventana.addEventListener('popstate', (evento) => {
    const llega = ventana.history.state?.idx ?? null;
    if (regresando && llega === lugar) {
      regresando = false;
      evento.stopImmediatePropagation();
      return;
    }
    if (!encima.length || lugar === null || llega === null || llega >= lugar) return;
    evento.stopImmediatePropagation();
    regresando = true;
    ventana.history.go(lugar - llega);
    encima.at(-1)();
  }, { capture: true });
  return {
    // La posición en el historial de lo que se está viendo.
    anotarLugar() { lugar = ventana.history.state?.idx ?? null; },
    poner(cerrar) {
      encima.push(cerrar);
      return () => { const i = encima.lastIndexOf(cerrar); if (i >= 0) encima.splice(i, 1); };
    },
  };
}
