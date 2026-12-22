// Exportar las observaciones de una ronda con la plantilla del equipo (tanda
// 6): «Copiar como tabla» para pegarla en un documento o una hoja, y
// «Descargar para Excel». La plantilla (encabezado y columnas) se define en
// Ajustes del espacio. Sin observaciones en ninguna ronda, no se muestra.
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import { useStoreOpcional } from '../lib/store.jsx';
import {
  comoCsv, comoHtml, comoTabulado, rondasConObservaciones, tablaDeObservaciones,
} from '../lib/exportar-observaciones.js';
import { IconCopiar, IconExportar, IconHojaCalculo } from '../lib/icons.js';

async function copiar(tabla) {
  const plano = comoTabulado(tabla);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({
      'text/plain': new Blob([plano], { type: 'text/plain' }),
      'text/html': new Blob([comoHtml(tabla)], { type: 'text/html' }),
    })]);
  } else {
    await navigator.clipboard.writeText(plano);
  }
}

function descargar(tabla) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([comoCsv(tabla)], { type: 'text/csv;charset=utf-8' }));
  enlace.download = `${tabla.nombreArchivo}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

export default function ExportarObservaciones({ proyecto, entregable, nombrePunto, className = '' }) {
  const toast = useToast();
  const data = useStoreOpcional()?.data ?? {};
  const rondas = rondasConObservaciones(entregable);
  if (!rondas.length) return null;
  const tablaDe = (ronda) => tablaDeObservaciones(data, { proyecto, entregable, ronda, nombrePunto });
  const accion = async (tipo, ronda) => {
    const tabla = tablaDe(ronda);
    try {
      if (tipo === 'copiar') {
        await copiar(tabla);
        toast({ body: `Observaciones a la versión ${tabla.ronda} copiadas como tabla`, uniqueID: 'exportar-observaciones' });
      } else {
        descargar(tabla);
        toast({ body: `Se descargó "${tabla.nombreArchivo}.csv"`, uniqueID: 'exportar-observaciones' });
      }
    } catch {
      toast({ body: 'No se pudo copiar. Prueba con "Descargar para Excel".', uniqueID: 'exportar-observaciones' });
    }
  };
  // Con varias rondas, primero la última; las anteriores van debajo.
  const items = rondas.flatMap((r, i) => [
    ...(rondas.length > 1 ? [{ label: i === 0 ? `Versión ${r.n} (más reciente)` : `Versión ${r.n}`, isDisabled: true }] : []),
    { label: 'Copiar como tabla', icon: <IconCopiar aria-hidden="true" />, onClick: () => accion('copiar', r.n) },
    { label: 'Descargar para Excel', icon: <IconHojaCalculo aria-hidden="true" />, onClick: () => accion('descargar', r.n) },
  ]);
  return (
    <DropdownMenu
      placement="below"
      className={`app-dropdown-menu is-below ${className}`.trim()}
      button={{ label: 'Exportar observaciones', icon: <IconExportar aria-hidden="true" />, variant: 'secondary', size: 'sm' }}
      menuWidth="var(--popover-menu-width)"
      items={items}
    />
  );
}
