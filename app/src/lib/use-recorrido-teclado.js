import { useEffect, useLayoutEffect, useRef } from 'react';
import { dejarUnaParada, filaSiguiente, filasDe, pideAlternar, seEstaEscribiendo, teclaSuelta } from './recorrido-teclado.js';

// Recorre con las flechas las filas de `ref`.
//   filas        selector de cada fila
//   principales  selectores de dónde va el foco, del preferido al de reserva
//   alternar     selector del botón que contrae y expande la fila
//   conFlechas   lo que las flechas ya hacen: deja de ser parada de Tab
//   alPasar      al llegar a una fila, con su elemento
//   teclas       { ' ': (fila) => …, n: (fila) => … } sobre la fila con foco
export function useRecorridoTeclado(ref, opciones, activo = true) {
  const opcionesRef = useRef(opciones);
  opcionesRef.current = opciones;
  const actualRef = useRef(null);

  // Cada dibujo puede traer filas nuevas: la parada se vuelve a poner.
  useLayoutEffect(() => {
    if (activo) actualRef.current = dejarUnaParada(ref.current, opcionesRef.current, actualRef.current);
  });

  useEffect(() => {
    const raiz = ref.current;
    if (!activo || !raiz) return undefined;
    const alEnfocar = (event) => {
      const fila = event.target.closest?.(opcionesRef.current.filas);
      if (fila && fila !== actualRef.current) actualRef.current = dejarUnaParada(raiz, opcionesRef.current, fila);
    };
    const alTeclear = (event) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || seEstaEscribiendo(event.target)) return;
      const op = opcionesRef.current;
      const lista = filasDe(raiz, op);
      const actual = lista.findIndex(({ fila }) => fila.contains(event.target));
      // En otro botón de la fila mandan sus propias teclas.
      if (actual >= 0 && !op.principales.some((selector) => event.target.matches(selector))) return;
      const destino = filaSiguiente(event.key, actual, lista.length);
      if (destino >= 0) {
        event.preventDefault();
        if (destino === actual) return;
        const { fila, principal } = lista[destino];
        principal.focus({ preventScroll: true });
        principal.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        op.alPasar?.(fila, principal);
        return;
      }
      if (actual < 0) return;
      const { fila } = lista[actual];
      const boton = op.alternar ? fila.querySelector(op.alternar) : null;
      if (boton && pideAlternar(event.key, boton.getAttribute('aria-expanded') === 'true')) {
        event.preventDefault();
        boton.click();
        return;
      }
      const propia = op.teclas?.[event.key.toLowerCase()];
      if (propia) { event.preventDefault(); propia(fila); }
    };
    raiz.addEventListener('focusin', alEnfocar);
    raiz.addEventListener('keydown', alTeclear);
    return () => {
      raiz.removeEventListener('focusin', alEnfocar);
      raiz.removeEventListener('keydown', alTeclear);
    };
  }, [ref, activo]);
}

// Teclas de una pantalla entera: { h: irAHoy, ArrowLeft: anterior }.
export function useTeclasDePantalla(teclas) {
  const teclasRef = useRef(teclas);
  teclasRef.current = teclas;
  useEffect(() => {
    const alTeclear = (event) => {
      const accion = teclasRef.current[teclaSuelta(event)];
      if (!accion || event.shiftKey) return;
      event.preventDefault();
      accion(event);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []);
}
