// Diálogo de formulario que no pierde lo escrito por un Esc (decisión del
// dueño, 27 sep 2026): si el formulario tiene cambios, cerrar con Esc
// pregunta antes de descartar. «Cancelar» y ✕ son decisiones explícitas y
// cierran directo (llaman a su handler sin pasar por onOpenChange).
// Misma interfaz que el Dialog de Astryx: se importa como `Dialog`.
import { useEffect, useRef, useState } from 'react';
import { Dialog as DialogAstryx } from '@astryxdesign/core/Dialog';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import './dialogo-formulario.css';

export function Dialog({ isOpen, onOpenChange, purpose, children, ...props }) {
  const [confirmando, setConfirmando] = useState(false);
  const sucio = useRef(false);
  const contenidoRef = useRef(null);
  const esFormulario = purpose === 'form';

  useEffect(() => {
    if (!isOpen) {
      sucio.current = false;
      setConfirmando(false);
    }
  }, [isOpen]);

  const alCambiarApertura = (abierto) => {
    if (!abierto && esFormulario && sucio.current) {
      setConfirmando(true);
      return;
    }
    onOpenChange?.(abierto);
  };

  return (
    <>
      <DialogAstryx {...props} isOpen={isOpen} purpose={purpose} onOpenChange={alCambiarApertura}>
        {esFormulario ? (
          <div ref={contenidoRef} className="dialogo-formulario-contenido" onInputCapture={() => { sucio.current = true; }}>
            {children}
          </div>
        ) : children}
      </DialogAstryx>
      {confirmando && (
        <ConfirmActionDialog
          title="¿Descartar lo escrito?"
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
          Lo que escribiste en este formulario se perderá.
        </ConfirmActionDialog>
      )}
    </>
  );
}
