// Dónde estoy, para el navegador y el lector de pantalla (17 dic 2026, cuarta
// ronda de accesibilidad): la pestaña del navegador dice la vista y el
// proyecto («Plan, Encuesta de satisfacción ciudadana | ArtTracker»), y al
// cambiar de vista se anuncia su nombre, como cuando se abre una página nueva.
// El nombre se lee del título visible de la vista (el h1 de PageHeader), así
// dice lo mismo que la pantalla, también en la vista del equipo.
import { useEffect, useRef, useState } from 'react';
import { tituloDeVista } from '../lib/titulo-de-ruta.js';

export default function TituloDeRuta({ proyecto = null }) {
  const [vista, setVista] = useState('');
  const [anuncio, setAnuncio] = useState('');
  const anterior = useRef(null);

  useEffect(() => {
    const main = document.querySelector('.app-main');
    if (!main) return undefined;
    let cuadro = 0;
    const leer = () => {
      cuadro = 0;
      setVista(main.querySelector('h1')?.textContent.trim() ?? '');
    };
    const observador = new MutationObserver(() => { if (!cuadro) cuadro = window.requestAnimationFrame(leer); });
    observador.observe(main, { childList: true, subtree: true, characterData: true });
    leer();
    return () => { observador.disconnect(); if (cuadro) window.cancelAnimationFrame(cuadro); };
  }, []);

  const titulo = tituloDeVista(vista, proyecto);
  useEffect(() => {
    document.title = titulo ? `${titulo} | ArtTracker` : 'ArtTracker';
    // La primera vista no se anuncia: el lector ya lee la página al abrirla.
    if (anterior.current !== null && titulo && titulo !== anterior.current) setAnuncio(titulo);
    if (titulo) anterior.current = titulo;
  }, [titulo]);

  return <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{anuncio}</p>;
}
