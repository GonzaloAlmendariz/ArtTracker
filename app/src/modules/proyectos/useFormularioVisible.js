import { useLayoutEffect, useRef } from 'react';

export default function useFormularioVisible(activo) {
  const formularioRef = useRef(null);

  useLayoutEffect(() => {
    if (!activo) return undefined;

    let frame;
    const mantenerVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        formularioRef.current?.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          behavior: 'auto',
        });
      });
    };
    const formulario = formularioRef.current;
    const contenedor = formulario?.closest('.proy-contenido');
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(mantenerVisible);

    mantenerVisible();
    window.addEventListener('resize', mantenerVisible);
    if (formulario) observer?.observe(formulario);
    if (contenedor) observer?.observe(contenedor);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', mantenerVisible);
      observer?.disconnect();
    };
  }, [activo]);

  return formularioRef;
}
