// El cronograma en PDF, una hoja por proyecto: se elige para quién es y se ve
// antes de descargarlo. La vista previa y el archivo son el mismo dibujo.
import { useMemo, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { ViewSwitch } from '../../components/ui.jsx';
import { hojasDeCronograma, nombreDeArchivo } from '../../lib/cronograma-hoja.js';
import { crearPdf } from '../../lib/pdf-simple.js';
import { IconExportar } from '../../lib/icons.js';
import './descargar-cronograma.css';

const PARA = [{ id: 'equipo', label: 'Para el equipo' }, { id: 'cliente', label: 'Para el cliente' }];

function Hoja({ hoja, etiqueta }) {
  return (
    <svg className="hoja-previa" viewBox={`0 0 ${hoja.ancho} ${hoja.alto}`} role="img" aria-label={etiqueta}>
      {hoja.elementos.map((e, i) => {
        if (e.tipo === 'texto') return <text key={i} x={e.x} y={e.y} fontSize={e.tamano} fontWeight={e.negrita ? 700 : 400} fill={e.color} textAnchor={e.alinea === 'fin' ? 'end' : 'start'}>{e.texto}</text>;
        if (e.tipo === 'linea') return <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={e.color} strokeWidth="0.6" />;
        if (e.tipo === 'rombo') {
          const m = e.lado / 2;
          return <path key={i} d={`M${e.x} ${e.y - m}L${e.x + m} ${e.y}L${e.x} ${e.y + m}L${e.x - m} ${e.y}Z`} fill={e.relleno} />;
        }
        return <rect key={i} x={e.x} y={e.y} width={e.ancho} height={e.alto} fill={e.relleno ?? 'none'} stroke={e.borde} strokeWidth="0.6" />;
      })}
    </svg>
  );
}

export default function DescargarCronograma({ data, proyectos, filtros, hoy, onClose }) {
  const [para, setPara] = useState('equipo');
  const hojas = useMemo(
    () => proyectos.flatMap((proyecto) => hojasDeCronograma(data, proyecto, { ...filtros, para, hoy }).map((hoja) => ({ hoja, proyecto }))),
    [data, proyectos, filtros.responsableId, filtros.soloFueraDeFecha, filtros.incluirHechas, para, hoy], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const conHoja = proyectos.filter((p) => hojas.some((h) => h.proyecto.id === p.id));
  const descargar = () => {
    const nombre = nombreDeArchivo(conHoja, para, hoy);
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([crearPdf(hojas.map((h) => h.hoja), { titulo: nombre.replace(/\.pdf$/, '') })], { type: 'application/pdf' }));
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
    onClose();
  };
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onClose()} purpose="form" width="var(--dialog-width-wide)">
      <AppDialogHeader title="Descargar cronograma" onClose={onClose} />
      <div className="descargar-cronograma">
        <ViewSwitch label="Para quién es" value={para} onChange={setPara} options={PARA} />
        <div className="descargar-hojas" tabIndex={0} role="region" aria-label="Vista previa">
          {hojas.map(({ hoja, proyecto }, i) => <Hoja key={`${para}-${proyecto.id}-${i}`} hoja={hoja} etiqueta={`Cronograma de ${proyecto.nombre}, hoja ${i + 1} de ${hojas.length}`} />)}
          {!hojas.length && <p>Sin actividades con fecha</p>}
        </div>
      </div>
      <footer className="descargar-pie">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn-cta" data-autofocus onClick={descargar} disabled={!hojas.length}>
          <IconExportar aria-hidden="true" /> Descargar PDF
        </button>
      </footer>
    </Dialog>
  );
}
