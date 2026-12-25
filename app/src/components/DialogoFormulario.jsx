// Diálogo de formulario que no pierde lo escrito por un Esc (decisión del
// dueño, 27 sep 2026): si el formulario tiene cambios, cerrar con Esc
// pregunta antes de descartar. «Cancelar» y ✕ son decisiones explícitas y
// cierran directo (llaman a su handler sin pasar por onOpenChange).
// Misma interfaz que el Dialog de Astryx: se importa como `Dialog`.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog as DialogAstryx } from '@astryxdesign/core/Dialog';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { aplicarAtajoGuardar, botonPrincipal, esAtajoGuardar, textoAtajo } from '../lib/formulario-atajo.js';
import { ignorarToqueRepetido } from '../lib/toque.js';
import { useAtrasCierra } from './useAtrasCierra.js';
import './dialogo-formulario.css';

// Astryx corta a tres cuartos de la ventana: varios formularios quedaban con una
// barra para deslizar 5 u 11 px. Con este alto entran completos.
const ALTO_MAXIMO = 'calc(100dvh - var(--space-8))';

// `conserva`: lo escrito queda como borrador, así que Esc cierra sin preguntar.
export function Dialog({ isOpen, onOpenChange, purpose, conserva = false, children, ...props }) {
  const [confirmando, setConfirmando] = useState(false);
  const sucio = useRef(false);
  const contenidoRef = useRef(null);
  const esFormulario = purpose === 'form';
  // ⌘↵ / Ctrl+↵ guarda con el botón principal; si falta un dato, lo dice.
  const [falta, setFalta] = useState('');
  useLayoutEffect(() => { if (isOpen) ignorarToqueRepetido(); }, [isOpen]);
  const alTeclear = (evento) => {
    if (!esAtajoGuardar(evento)) return;
    const r = aplicarAtajoGuardar(contenidoRef.current);
    if (!r) return;
    evento.preventDefault();
    setFalta(r.resultado === 'falta' ? r.texto : '');
  };
  // El botón principal anuncia su atajo (lector de pantalla) y lo muestra con
  // puntero fino (dialogo-formulario.css). Se revisa en cada render porque el
  // pie puede cambiar de botón.
  useEffect(() => {
    if (!isOpen || !esFormulario) return;
    const boton = botonPrincipal(contenidoRef.current);
    // React reutiliza los botones del pie al pasar de un paso a otro («Ver qué
    // haría» → «Cancelar» en Pegar correo): el que dejó de ser el principal
    // pierde la marca para no mostrar el atajo dos veces.
    for (const viejo of contenidoRef.current?.querySelectorAll('[data-atajo]') ?? []) {
      if (viejo === boton) continue;
      viejo.removeAttribute('aria-keyshortcuts');
      delete viejo.dataset.atajo;
    }
    if (!boton || boton.hasAttribute('aria-keyshortcuts')) return;
    boton.setAttribute('aria-keyshortcuts', 'Meta+Enter Control+Enter');
    boton.dataset.atajo = textoAtajo();
  });

  useEffect(() => {
    if (!isOpen) {
      sucio.current = false;
      setConfirmando(false);
      setFalta('');
    }
  }, [isOpen]);

  const alCambiarApertura = (abierto) => {
    if (!abierto && esFormulario && !conserva && sucio.current) {
      setConfirmando(true);
      return;
    }
    onOpenChange?.(abierto);
  };
  useAtrasCierra(Boolean(isOpen), () => alCambiarApertura(false));

  return (
    <>
      <DialogAstryx maxHeight={ALTO_MAXIMO} {...props} isOpen={isOpen} purpose={purpose} onOpenChange={alCambiarApertura}>
        {esFormulario ? (
          <div ref={contenidoRef} className="dialogo-formulario-contenido" onInputCapture={() => { sucio.current = true; if (falta) setFalta(''); }} onKeyDown={alTeclear}>
            {children}
            <p className="sr-only" role="status" aria-live="polite">{falta}</p>
          </div>
        ) : children}
      </DialogAstryx>
      {confirmando && (
        <ConfirmActionDialog
          title="¿Descartar los cambios?"
          eyebrow="Tienes cambios sin guardar"
          tone="destructive"
          confirmLabel="Descartar"
          cancelLabel="Seguir editando"
          onConfirm={() => {
            setConfirmando(false);
            sucio.current = false;
            onOpenChange?.(false);
          }}
          onClose={() => {
            setConfirmando(false);
            // Chrome cierra el <dialog> igual si llegan dos Esc seguidos sin un
            // clic en medio; «Seguir editando» lo vuelve a mostrar con lo escrito.
            const dialogo = contenidoRef.current?.closest('dialog');
            if (dialogo && !dialogo.open) dialogo.showModal();
          }}
        >
          No se podrán recuperar.
        </ConfirmActionDialog>
      )}
    </>
  );
}
