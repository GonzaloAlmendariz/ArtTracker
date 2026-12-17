// Astryx nombra en inglés el botón que cierra un aviso («Dismiss notification»)
// y su zona («Notifications») y no deja cambiarlos por prop. Un lector de pantalla lo leía en inglés en
// medio de la app: aquí se renombra apenas aparece el aviso.
import { useEffect } from 'react';

const SELECTOR = '[data-toast-id] button[aria-label="Dismiss notification"]';
// La zona que los agrupa también se anunciaba «Notifications».
const ZONA = '[role="region"][aria-label="Notifications"]';

export default function AvisosEnEspanol() {
  useEffect(() => {
    const renombrar = () => {
      for (const boton of document.querySelectorAll(SELECTOR)) boton.setAttribute('aria-label', 'Cerrar aviso');
      for (const zona of document.querySelectorAll(ZONA)) zona.setAttribute('aria-label', 'Avisos');
      // Lo mismo en los selectores con búsqueda (17 dic): sin searchPlaceholder
      // decían «Search...» y, sin coincidencias, «No results found».
      for (const campo of document.querySelectorAll('input[placeholder="Search..."]')) campo.setAttribute('placeholder', 'Buscar…');
      for (const vacio of document.querySelectorAll('[popover] div:not(:has(*))')) {
        if (vacio.textContent === 'No results found' || vacio.textContent === 'No results') vacio.textContent = 'Sin resultados';
      }
    };
    const observador = new MutationObserver(renombrar);
    observador.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observador.disconnect();
  }, []);
  return null;
}
