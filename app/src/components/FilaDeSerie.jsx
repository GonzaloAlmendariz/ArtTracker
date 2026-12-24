// Un producto que se entrega cada semana, en una fila de Mi día con todas
// sus fechas. La próxima resalta; tocar una abre esa entrega.
import { useState } from 'react';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { fmtCorto } from '../lib/domain.js';
import { parteDeSerie } from '../lib/filas-entregables.js';
import { IconEntregable } from '../lib/icons.js';
import './fila-mi-dia.css';
import './serie-puntos.css';

const A_LA_VISTA = 6;

export default function FilaDeSerie({ serie, proyecto, navegar }) {
  const [todas, setTodas] = useState(false);
  const { items, base, unidad } = serie;
  const [proxima] = items;
  return (
    <li data-pieza={serie.clave} data-serie style={{ '--p-color': colorPintado(proyecto?.color) }}>
      <button type="button" className="hoy-fila fila-tinte" onClick={() => navegar?.(proxima.ruta)}>
        <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
        <span className="hoy-fila-texto">
          <strong>{base}</strong>
          <span className="hoy-fila-linea"><ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} /></span>
        </span>
      </button>
      <span className="serie-puntos" role="group" aria-label={`Fechas de ${base}`}>
        {(todas ? items : items.slice(0, A_LA_VISTA)).map((x) => (
          <button key={x.clave} type="button" className="serie-punto tnum" data-proxima={x === proxima || undefined} aria-label={`${unidad} ${parteDeSerie(x.nombre).n}, ${fmtCorto(x.fechaActual)}`} onClick={() => navegar?.(x.ruta)}>
            <i aria-hidden="true" />{fmtCorto(x.fechaActual)}
          </button>
        ))}
        {items.length > A_LA_VISTA && (
          <button type="button" className="serie-punto serie-punto--mas" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver las ${items.length}`}</button>
        )}
      </span>
    </li>
  );
}
