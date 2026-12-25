// Menú propio para los <select> nativos. Puro: recibe estructuras simples
// (no nodos del DOM) para validarse con Node. El componente las arma desde el
// select real y le devuelve el valor elegido.

// ¿Este select debe abrir el menú de la app? Los múltiples y las listas
// visibles (size > 1) ya se ven en la página; `data-menu-nativo` es la salida
// explícita para un caso que necesite el menú del sistema.
export function usaMenuPropio({ multiple = false, size = 0, disabled = false, nativo = false } = {}) {
  return !multiple && !(size > 1) && !disabled && !nativo;
}

// Aplana opciones y grupos en filas: `grupo` es un encabezado no elegible;
// las opciones guardan su índice en el select para devolverlo al elegir.
export function filasDeOpciones(nodos) {
  const filas = [];
  for (const nodo of nodos) {
    if (nodo.tipo === 'grupo') {
      filas.push({ tipo: 'grupo', etiqueta: nodo.etiqueta });
      for (const opcion of nodo.opciones) {
        filas.push({ ...opcion, tipo: 'opcion', disabled: Boolean(opcion.disabled || nodo.disabled) });
      }
    } else {
      filas.push({ ...nodo, tipo: 'opcion', disabled: Boolean(nodo.disabled) });
    }
  }
  return filas;
}

// Siguiente fila elegible en la dirección pedida; se queda en el borde.
export function siguienteElegible(filas, desde, paso) {
  let i = desde;
  for (let n = 0; n < filas.length; n += 1) {
    i += paso;
    if (i < 0 || i >= filas.length) return desde;
    if (filas[i].tipo === 'opcion' && !filas[i].disabled) return i;
  }
  return desde;
}

export function primeraElegible(filas, desdeElFinal = false) {
  return siguienteElegible(filas, desdeElFinal ? filas.length : -1, desdeElFinal ? -1 : 1);
}

// Escribir con el menú abierto salta a la primera opción que empieza con lo
// tecleado (sin distinguir tildes ni mayúsculas), buscando después de la
// actual y dando la vuelta. Sin ninguna, `siNoHay`: la que ya estaba marcada.
export function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function buscarPorTipeo(filas, consulta, desde, siNoHay = desde) {
  const q = normalizar(consulta);
  if (!q) return siNoHay;
  const total = filas.length;
  for (let n = 1; n <= total; n += 1) {
    const i = (desde + n + total) % total;
    const fila = filas[i];
    if (fila.tipo === 'opcion' && !fila.disabled && normalizar(fila.etiqueta).startsWith(q)) return i;
  }
  return siNoHay;
}

// Ubicación del menú: debajo del control si cabe; si no, arriba cuando allí
// hay más espacio. Nunca sale de la ventana y mide al menos lo que el control.
export function ubicarMenu({ control, alto, ancho, ventana, margen, separacion }) {
  const abajo = ventana.alto - control.abajo - separacion - margen;
  const arriba = control.arriba - separacion - margen;
  const haciaArriba = alto > abajo && arriba > abajo;
  const disponible = Math.max(0, haciaArriba ? arriba : abajo);
  const altura = Math.min(alto, disponible);
  const anchoFinal = Math.max(ancho, control.ancho);
  const izquierda = Math.min(Math.max(control.izquierda, margen), Math.max(margen, ventana.ancho - margen - anchoFinal));
  return {
    izquierda,
    arriba: haciaArriba ? control.arriba - separacion - altura : control.abajo + separacion,
    ancho: anchoFinal,
    altoMaximo: disponible,
    haciaArriba,
  };
}
