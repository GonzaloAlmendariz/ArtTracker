import { useEffect, useRef } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { hayAlgoAMedias, reportePorEscribir } from '../lib/recordatorio-reporte.js';

const CLAVE = 'arttracker:reporte-recordado';
const CADA = 30_000;
const DURACION = 20_000;
const yaSeDijo = (fecha) => { try { return localStorage.getItem(CLAVE) === fecha; } catch { return false; } };
// Con una ventana abierta o escribiendo, el aviso taparía eso: espera.
const ocupado = () => Boolean(document.querySelector('dialog[open], [role="dialog"]:popover-open, .exp-cambio, .acts-lote') || document.activeElement?.matches('input:not([type="checkbox"]), textarea, [contenteditable="true"]'));
const anotar = (fecha) => { try { localStorage.setItem(CLAVE, fecha); } catch { /* sin almacenamiento, se repite al recargar */ } };
const olvidar = () => { try { localStorage.removeItem(CLAVE); } catch { /* nada que olvidar */ } };

// Un aviso dentro de la app, una vez al día en cada equipo. No dibuja nada.
// En el teléfono tapaba el formulario que estuviera abierto: espera a que se
// cierre, y si se abre uno con el aviso a la vista, se quita y vuelve después.
export default function RecordatorioReporte({ data, navegar }) {
  const toast = useToast();
  const vivo = useRef({ data, navegar });
  useEffect(() => { vivo.current = { data, navegar }; });
  useEffect(() => {
    let quitar = null;
    const mirar = () => {
      if (document.visibilityState === 'hidden' || window.location.hash.includes('/gestion-area/reporte')) return;
      if (ocupado()) return;
      const fecha = reportePorEscribir(vivo.current.data);
      if (!fecha || yaSeDijo(fecha) || hayAlgoAMedias(document)) return;
      anotar(fecha);
      quitar = toast({
        body: 'Falta el reporte del día',
        uniqueID: 'recordatorio-reporte',
        autoHideDuration: DURACION,
        onHide: () => { quitar = null; },
        endContent: <Button label="Escribir" variant="ghost" size="sm" onClick={() => { quitar?.(); vivo.current.navegar('/gestion-area/reporte'); }} />,
      });
    };
    const ceder = () => {
      if (!quitar || !hayAlgoAMedias(document)) return;
      const cerrar = quitar;
      quitar = null;
      cerrar();
      olvidar();
    };
    const primero = window.setTimeout(mirar, 2500);
    const cada = window.setInterval(mirar, CADA);
    document.addEventListener('visibilitychange', mirar);
    document.addEventListener('focusin', ceder);
    return () => {
      window.clearTimeout(primero);
      window.clearInterval(cada);
      document.removeEventListener('visibilitychange', mirar);
      document.removeEventListener('focusin', ceder);
    };
  }, [toast]);
  return null;
}
