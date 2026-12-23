// Lo que el servidor todavía no recibió (store.porEnviar): el aviso de arriba y
// la marca en cada nota. Los cambios ya están en el equipo (lib/por-enviar.js) y
// salen solos.
import { useStoreOpcional } from '../lib/store.jsx';
import { IconSinConexion } from '../lib/icons.js';
import './por-enviar.css';

export function AvisoPorEnviar() {
  const { porEnviar } = useStoreOpcional() ?? {};
  if (!porEnviar) return null;
  return (
    <div className="por-enviar-aviso" role="status">
      <IconSinConexion aria-hidden="true" />
      <span>
        <strong>{porEnviar.sinConexion ? 'Sin conexión.' : 'Cambios por enviar.'}</strong>
        {porEnviar.sinConexion
          ? ' Lo que se guarda queda en este equipo y se envía solo al volver la conexión.'
          : ' Quedan en este equipo y se vuelve a intentar en unos segundos.'}
      </span>
    </div>
  );
}

export function MarcaPorEnviar({ notaId }) {
  const { porEnviar } = useStoreOpcional() ?? {};
  if (!porEnviar?.notas.has(notaId)) return null;
  return <span className="por-enviar-marca"><IconSinConexion aria-hidden="true" />Pendiente de envío</span>;
}
