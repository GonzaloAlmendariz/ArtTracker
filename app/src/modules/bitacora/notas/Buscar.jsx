// El buscador de una lista de la Bitácora: lo escrito y cómo borrarlo.
import { IconButton } from '../../../components/ui.jsx';
import { IconBuscar, IconCerrar } from '../../../lib/icons.js';

export default function Buscar({ valor, alCambiar, dice }) {
  return (
    <label className="nt-buscar">
      <IconBuscar aria-hidden="true" />
      <input type="search" value={valor} onChange={(e) => alCambiar(e.target.value)} placeholder={dice} aria-label={dice} />
      {valor && <IconButton label="Borrar lo buscado" Icon={IconCerrar} onClick={() => alCambiar('')} />}
    </label>
  );
}
