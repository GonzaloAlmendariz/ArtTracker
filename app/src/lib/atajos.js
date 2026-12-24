// Atajos de teclado reales de ArtTracker (U2). La hoja de ayuda («?») y la
// paleta leen esta lista; cada entrada corresponde a un manejador que existe.
// `mod` se muestra como ⌘ en macOS y Ctrl en Windows.
export const GRUPOS_ATAJOS = Object.freeze([
  {
    titulo: 'En toda la app',
    atajos: [
      { teclas: ['mod', 'K'], que: 'Buscar un proyecto, macro, micro, entregable o acción' },
      { teclas: ['?'], que: 'Ver esta ayuda de atajos' },
      { teclas: ['Esc'], que: 'Cerrar el diálogo, el detalle o el menú abierto' },
    ],
  },
  {
    titulo: 'Plan',
    atajos: [
      { teclas: ['↑', '↓'], que: 'Pasar de una fila a otra. Con el detalle abierto, también cambia el detalle' },
      { teclas: ['←', '→'], que: 'Contraer o expandir la fase o la macro' },
      { teclas: ['Enter'], que: 'Abrir el detalle' },
      { teclas: ['Espacio'], que: 'Marcar como hecha' },
      { teclas: ['N'], que: 'Agregar una micro en esa macro' },
      { teclas: ['F2'], que: 'Editar en la fila la macro o micro con foco (también doble clic)' },
      { teclas: ['Enter'], que: 'Guardar la edición en la fila' },
      { teclas: ['Esc'], que: 'Cancelar la edición en la fila' },
      { teclas: ['↑', '↓'], que: 'Con el foco en el ícono ⠿, mover la fila un lugar' },
      { teclas: ['mod', 'Z'], que: 'Deshacer el último movimiento del plan' },
      { teclas: ['Mayús', 'clic'], que: 'Marcar varias filas para cambiarlas en lote (un tramo, desde la última marcada)' },
      { teclas: ['Esc'], que: 'Terminar la selección en lote' },
    ],
  },
  {
    titulo: 'Cronograma',
    atajos: [
      { teclas: ['↑', '↓'], que: 'Pasar de una actividad a otra. Con el detalle abierto, también cambia el detalle' },
      { teclas: ['←', '→'], que: 'Contraer o expandir' },
      { teclas: ['H'], que: 'Ir a hoy' },
      { teclas: ['Enter'], que: 'Abrir el detalle de la barra con foco' },
      { teclas: ['Alt', '←', '→'], que: 'Mover la barra un día' },
      { teclas: ['Alt', 'Mayús', '←', '→'], que: 'Mover la barra una semana' },
    ],
  },
  {
    titulo: 'Calendario',
    atajos: [
      { teclas: ['M'], que: 'Vista por mes' },
      { teclas: ['S'], que: 'Vista por semana' },
      { teclas: ['D'], que: 'Vista por día' },
      { teclas: ['A'], que: 'Agenda' },
      { teclas: ['←', '→'], que: 'Periodo anterior o siguiente' },
      { teclas: ['H'], que: 'Ir a hoy' },
      { teclas: ['N'], que: 'Evento nuevo' },
    ],
  },
  {
    titulo: 'Notas y reuniones',
    atajos: [
      { teclas: ['@'], que: 'Nombrar a una persona' },
      { teclas: ['$'], que: 'Poner una fecha o un plazo' },
      { teclas: ['/'], que: 'Elegir el tipo de línea o una acción (por ejemplo, Decisión o Estado)' },
      { teclas: ['#'], que: 'Nombrar una macro, micro o entregable del plan' },
    ],
  },
  {
    titulo: 'Selector de proyecto',
    atajos: [
      { teclas: ['↑', '↓'], que: 'Recorrer los proyectos' },
      { teclas: ['Enter'], que: 'Abrir el proyecto elegido' },
    ],
  },
]);

export const esMac = () => (typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform ?? ''))
  || (typeof window !== 'undefined' && window.arttracker?.platform === 'darwin');

export const textoTecla = (tecla, mac = esMac()) => (tecla === 'mod' ? (mac ? '⌘' : 'Ctrl') : tecla);

// Un diálogo cuenta si está abierto o se ve: un selector cerrado (el de
// proyecto, con role="dialog" y sin cajas) no bloquea la ayuda.
function hayDialogoAbierto(documento) {
  const candidatos = documento?.querySelectorAll?.('dialog[open], [role="dialog"]');
  if (!candidatos) return Boolean(documento?.querySelector?.('dialog[open], [role="dialog"]'));
  return [...candidatos].some((el) => el.matches?.('dialog[open]') || (el.getClientRects?.().length ?? 1) > 0);
}

// «?» abre la ayuda salvo mientras se escribe o con otro diálogo abierto.
export function pideAyudaDeAtajos(event, documento = globalThis.document) {
  if (event.key !== '?' || event.metaKey || event.ctrlKey || event.altKey) return false;
  const destino = event.target;
  if (destino?.closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"]')) return false;
  if (hayDialogoAbierto(documento)) return false;
  return true;
}
