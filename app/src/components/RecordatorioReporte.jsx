import { useEffect, useRef } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { reportePorEscribir } from '../lib/recordatorio-reporte.js';

const CLAVE = 'arttracker:reporte-recordado';
const CADA = 30_000;
const DURACION = 20_000;
const yaSeDijo = (fecha) => { try { return localStorage.getItem(CLAVE) === fecha; } catch { return false; } };
// Con una ventana abierta o escribiendo, el aviso taparía eso: espera.
const ocupado = () => Boolean(document.querySelector('dialog[open], [role="dialog"]:popover-open, .exp-cambio, .acts-lote') || document.activeElement?.matches('input:not([type="checkbox"]), textarea, [contenteditable="true"]'));
const anotar = (fecha) => { try { localStorage.setItem(CLAVE, fecha); } catch { /* sin almacenamiento, se repite al recargar */ } };

// Un aviso dentro de la app, una vez al día en cada equipo. No dibuja nada.
export default function RecordatorioReporte({ data, navegar }) {
  const toast = useToast();
  const vivo = useRef({ data, navegar });
  useEffect(() => { vivo.current = { data, navegar }; });
  useEffect(() => {
    const mirar = () => {
      if (document.visibilityState === 'hidden' || window.location.hash.includes('/gestion-area/reporte')) return;
      if (ocupado()) return;
      const fecha = reportePorEscribir(vivo.current.data);
      if (!fecha || yaSeDijo(fecha)) return;
      anotar(fecha);
      const cerrar = toast({
        body: 'Falta el reporte del día',
        uniqueID: 'recordatorio-reporte',
        autoHideDuration: DURACION,
        endContent: <Button label="Escribir" variant="ghost" size="sm" onClick={() => { cerrar?.(); vivo.current.navegar('/gestion-area/reporte'); }} />,
      });
    };
    const primero = window.setTimeout(mirar, 2500);
    const cada = window.setInterval(mirar, CADA);
    document.addEventListener('visibilitychange', mirar);
    return () => { window.clearTimeout(primero); window.clearInterval(cada); document.removeEventListener('visibilitychange', mirar); };
  }, [toast]);
  return null;
}
