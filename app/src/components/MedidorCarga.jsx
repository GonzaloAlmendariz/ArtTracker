// Cuánto cabe y cuánto hay: la caja clara es lo que la persona puede hacer en
// la semana y se llena con el color de cada proyecto. Lo que pasa de la línea,
// sobra. La usan Esta semana, Próximas semanas y su detalle. Quien la usa pone
// las cifras al lado: aquí solo va el dibujo.
import { colorPintado } from '../lib/colorProyecto.js';
import './medidor-carga.css';

export default function MedidorCarga({ partes = [], dias = 0, capacidad = 0 }) {
  const total = Math.max(0.1, dias, capacidad);
  const ancho = (n) => `${(n / total) * 100}%`;
  return (
    <span className="medidor-carga" aria-hidden="true">
      <span className="medidor-carga-cabe" style={{ width: ancho(capacidad) }} />
      <span className="medidor-carga-lleno" style={{ width: ancho(dias) }}>
        {partes.map((p) => <i key={p.proyecto.id} style={{ '--p-color': colorPintado(p.proyecto.color), flexGrow: p.dias }} />)}
      </span>
      {dias > capacidad && <span className="medidor-carga-borde" style={{ left: ancho(capacidad) }} />}
    </span>
  );
}
