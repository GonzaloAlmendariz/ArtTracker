// Los archivos de una versión, cada uno en su parte de la entrega (dueño, 23 dic
// 2026: "pregunta y deja enviar"). Una fila por parte: con su archivo o, vacía,
// con borde punteado para elegirlo. Lo que no se reconoce queda en "Otros" y se
// ubica desde su menú.
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { CifrasDeExcel, EtiquetaArchivo } from './SubirArchivos.jsx';
import { tamanoLegible } from '../lib/adjuntos.js';
import { IconHecha, IconMas, IconQuitarArchivo, IconSubirArchivo } from '../lib/icons.js';
import './piezas-de-entrega.css';

function Archivo({ archivo, piezas, pieza = null, onUbicar, onQuitar }) {
  return (
    <span className="pieza-archivo">
      <EtiquetaArchivo nombre={archivo.nombre} />
      <span className="subir-archivos-nombre">{archivo.nombre}<CifrasDeExcel excel={archivo.excel} /></span>
      {archivo.enDrive ? <span className="subir-archivos-peso">En Drive</span> : (
        <>
          {archivo.bytes ? <span className="subir-archivos-peso tnum">{tamanoLegible(archivo.bytes)}</span> : null}
          <DropdownMenu
            className="app-dropdown-menu" hasChevron={false} menuWidth="var(--popover-menu-width)"
            button={{ label: `Cambiar de lugar ${archivo.nombre}`, isIconOnly: true, tooltip: 'Cambiar de lugar', variant: 'ghost', size: 'sm', icon: <IconMas aria-hidden="true" /> }}
            items={[...piezas.filter((p) => p !== pieza).map((p) => ({ label: p, onClick: () => onUbicar(archivo.id, p) })),
              ...(pieza ? [{ label: 'Otros', onClick: () => onUbicar(archivo.id, '') }] : [])]}
          />
          <button type="button" className="subir-archivos-quitar" onClick={() => onQuitar(archivo.id)} aria-label={`Quitar ${archivo.nombre}`}>
            <IconQuitarArchivo aria-hidden="true" />
          </button>
        </>
      )}
    </span>
  );
}

export default function PiezasDeEntrega({ reparto, noVa, porResolver, onElegir, onUbicar, onQuitar }) {
  const piezas = reparto.filas.map((f) => f.pieza);
  const comunes = { piezas, onUbicar, onQuitar };
  return (
    <>
      <ul className="piezas" aria-label="Archivos que incluye">
        {reparto.filas.map(({ pieza, archivos }) => (
          <li key={pieza} className="pieza" data-lista={archivos.length > 0 || undefined}>
            {archivos.length ? (
              <>
                <strong>{pieza}{!archivos.some(porResolver) && <IconHecha aria-label="Listo" />}</strong>
                {archivos.map((a) => <Archivo key={a.id} archivo={a} pieza={pieza} {...comunes} />)}
              </>
            ) : (
              <label className="pieza-vacia">
                <input type="file" className="subir-archivos-entrada" aria-label={`Elegir archivo: ${pieza}`}
                  onChange={(e) => { onElegir(e.target.files ?? [], pieza); e.target.value = ''; }} />
                <strong>{pieza}</strong>
                <span>{noVa.includes(pieza) ? 'No va en esta versión' : 'Falta'}</span>
                <IconSubirArchivo aria-hidden="true" />
              </label>
            )}
          </li>
        ))}
      </ul>
      {reparto.otros.length > 0 && (
        <div className="piezas-otros">
          <span className="subir-archivos-titulo">Otros</span>
          {reparto.otros.map((a) => <Archivo key={a.id} archivo={a} {...comunes} />)}
        </div>
      )}
    </>
  );
}

// La pregunta sale una vez, al tocar "Enviar": nunca impide enviar.
export function PreguntaPorPiezas({ faltan, onElegir, onNoVa }) {
  return (
    <div className="piezas-pregunta" role="alert">
      {faltan.map((pieza) => (
        <div key={pieza}>
          <p>{pieza}: ¿va en esta versión?</p>
          <span>
            <label className="btn-ghost piezas-agregar">
              <input type="file" className="subir-archivos-entrada" aria-label={`Agregar ${pieza}`}
                onChange={(e) => { onElegir(e.target.files ?? [], pieza); e.target.value = ''; }} />
              Agregarlo
            </label>
            <button type="button" className="btn-ghost" aria-label={`${pieza}: no va en esta versión`} onClick={() => onNoVa(pieza)}>No va</button>
          </span>
        </div>
      ))}
    </div>
  );
}
