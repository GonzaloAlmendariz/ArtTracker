// Astryx nombra en inglés el botón que cierra un aviso («Dismiss notification»)
// y su zona («Notifications») y no deja cambiarlos por prop. Un lector de pantalla lo leía en inglés en
// medio de la app: aquí se renombra apenas aparece el aviso.
// Además, la zona de Astryx no es una región viva: «"Informe" entregado»,
// «Guardado» o un error aparecían en pantalla y el lector no decía nada.
// Cada aviso nuevo se lee una vez, sin el texto de sus botones.
import { useEffect } from 'react';
import { anunciar } from '../lib/anunciar.js';
import { avisosEnVentana } from '../lib/avisos-encima.js';

const SELECTOR = '[data-toast-id] button[aria-label="Dismiss notification"]';
// La zona que los agrupa también se anunciaba «Notifications».
const ZONA = '[role="region"][aria-label="Notifications"]';

export default function AvisosEnEspanol() {
  useEffect(() => avisosEnVentana(), []);
  useEffect(() => {
    const leidos = new Set();
    const renombrar = () => {
      for (const boton of document.querySelectorAll(SELECTOR)) boton.setAttribute('aria-label', 'Cerrar aviso');
      for (const zona of document.querySelectorAll(ZONA)) zona.setAttribute('aria-label', 'Avisos');
      // Lo mismo en los selectores con búsqueda (17 dic): sin searchPlaceholder
      // decían «Search...» y, sin coincidencias, «No results found».
      for (const campo of document.querySelectorAll('input[placeholder="Search..."]')) campo.setAttribute('placeholder', 'Buscar');
      for (const vacio of document.querySelectorAll('[popover] div:not(:has(*))')) {
        if (vacio.textContent === 'No results found' || vacio.textContent === 'No results') vacio.textContent = 'Sin resultados';
      }
      const presentes = new Set();
      for (const aviso of document.querySelectorAll('[data-toast-id]')) {
        const id = aviso.getAttribute('data-toast-id');
        presentes.add(id);
        if (leidos.has(id)) continue;
        leidos.add(id);
        const copia = aviso.cloneNode(true);
        for (const control of copia.querySelectorAll('button, [role="button"]')) control.remove();
        anunciar(copia.textContent.replace(/\s+/g, ' ').trim());
      }
      // Un aviso que se fue y vuelve con el mismo id se lee otra vez.
      for (const id of leidos) if (!presentes.has(id)) leidos.delete(id);
    };
    const observador = new MutationObserver(renombrar);
    observador.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observador.disconnect();
  }, []);
  return null;
}
