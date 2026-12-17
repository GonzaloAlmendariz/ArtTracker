// El foco no se pierde cuando lo enfocado desaparece (17 dic 2026, quinta
// ronda de accesibilidad). Al borrar una nota, quitar una micro o cerrar algo
// que desaparece de la lista, el navegador dejaba el foco en el <body>: con
// teclado o lector de pantalla había que volver a empezar desde arriba. Aquí
// se recuerda la fila del último control enfocado fuera de diálogos y menús;
// si ese control desaparece y el foco cae al <body>, pasa a la fila vecina
// (siguiente o anterior) o, si no hay, al contenido.

const FILA = 'li, tr, [role="row"], [data-destacable]';
const ENFOCABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
const CAPA = 'dialog, [popover], [role="dialog"], [role="menu"], [role="listbox"]';

// Lo que hay que guardar al enfocar un control: su fila y las vecinas.
export function recordar(control) {
  if (!control || control.closest?.(CAPA)) return null;
  const fila = control.closest?.(FILA) ?? null;
  return {
    control,
    // Para preferir el mismo control en la fila vecina (otro «⋯», otro «Hecho»).
    clase: typeof control.className === 'string' ? control.className : '',
    siguiente: fila?.nextElementSibling ?? null,
    anterior: fila?.previousElementSibling ?? null,
  };
}

function primerEnfocable(elemento, clase = '') {
  if (!elemento?.isConnected) return null;
  if (elemento.matches?.(ENFOCABLE)) return elemento;
  const parecido = clase
    ? [...(elemento.querySelectorAll?.(ENFOCABLE) ?? [])].find((el) => el.className === clase)
    : null;
  return parecido ?? elemento.querySelector?.(ENFOCABLE) ?? null;
}

// Adónde va el foco si el control recordado ya no está; null si no hace falta.
export function destinoDeRescate(recuerdo, activo, cuerpo, contenido) {
  if (!recuerdo || recuerdo.control.isConnected) return null;
  if (activo && activo !== cuerpo) return null; // el foco ya está en otro lado
  return primerEnfocable(recuerdo.siguiente, recuerdo.clase) ?? primerEnfocable(recuerdo.anterior, recuerdo.clase) ?? contenido ?? null;
}
