// Encabezado de columna que ordena la tabla (U24): un botón dentro del th,
// con aria-sort para el lector de pantalla y una flecha que dice el sentido.
import { useMemo, useState } from 'react';
import { ordenarFilas, siguienteOrden } from '../lib/orden-tabla.js';
import { IconOrdenAsc, IconOrdenDesc, IconOrdenar } from '../lib/icons.js';
import './columna-ordenable.css';

export function useOrdenTabla(filas, accesores, inicial = null) {
  const [orden, setOrden] = useState(inicial);
  const ordenadas = useMemo(() => ordenarFilas(filas, orden, accesores), [filas, orden, accesores]);
  return { orden, ordenadas, alternar: (clave) => setOrden((actual) => siguienteOrden(actual, clave)) };
}

export default function ColumnaOrdenable({ clave, orden, onOrdenar, className = '', children }) {
  const activa = orden?.clave === clave;
  const sentido = activa ? orden.sentido : null;
  const Icono = sentido === 'asc' ? IconOrdenAsc : sentido === 'desc' ? IconOrdenDesc : IconOrdenar;
  return (
    <th scope="col" className={className} aria-sort={sentido === 'asc' ? 'ascending' : sentido === 'desc' ? 'descending' : 'none'}>
      <button type="button" className={`columna-ordenable ${activa ? 'is-activa' : ''}`.trim()} onClick={() => onOrdenar(clave)}
        title={`Ordenar por ${typeof children === 'string' ? children.toLocaleLowerCase('es') : 'esta columna'}`}>
        {children}
        <Icono aria-hidden="true" />
      </button>
    </th>
  );
}
