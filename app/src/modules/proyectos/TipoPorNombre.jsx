// El nombre propone el tipo: una sola pregunta para todos los que se parecen, o
// uno por uno, con la propuesta punteada en cada fila.
import { Button } from '@astryxdesign/core/Button';

const PARECEN = {
  instrumento: ['un instrumento', 'instrumentos'],
  'base-de-datos': ['una base de datos', 'bases de datos'],
  informe: ['un informe', 'informes'],
  'reporte-de-avance': ['un reporte de avance', 'reportes de avance'],
  presentacion: ['una presentación', 'presentaciones'],
};

export default function TipoPorNombre({ propuesta, unoPorUno, onAsignar, onUnoPorUno, onAhoraNo }) {
  const n = propuesta.ids.length;
  const [uno, varios] = PARECEN[propuesta.tipo] ?? [propuesta.nombre, propuesta.nombre];
  return (
    <div className="tipo-por-nombre" role="group" aria-label="Tipo de los entregables">
      <p>{unoPorUno
        ? 'Toca un tipo punteado para asignarlo'
        : `${n === 1 ? `1 entregable parece ${uno}` : `${n} entregables parecen ${varios}`}. ¿Asignar ese tipo?`}</p>
      <span>
        {!unoPorUno && <Button label="Asignar" variant="secondary" size="sm" onClick={() => onAsignar(propuesta.ids, propuesta.tipo)} />}
        {!unoPorUno && n > 1 && <Button label="Elegir uno por uno" variant="ghost" size="sm" onClick={() => onUnoPorUno(true)} />}
        <Button label={unoPorUno ? 'Listo' : 'Ahora no'} variant="ghost" size="sm" onClick={onAhoraNo} />
      </span>
    </div>
  );
}
