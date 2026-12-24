// Lo marcado sin conexión: se dice que espera y, al volver, lo que no se pudo
// guardar porque la actividad cambió mientras tanto (dueño, 23 dic).
import { useStoreOpcional } from '../lib/store.jsx';
import { IconEstadoPorVencer, IconSinConexion } from '../lib/icons.js';
import './aviso-por-guardar.css';

const QUE = {
  'equipo.marcar_paso': 'un paso marcado', 'equipo.en_ello': '"Ando en ello"',
  'equipo.avisar_terminada': 'el aviso de que terminó', 'equipo.retirar_aviso': 'el aviso retirado',
};

export default function AvisoPorGuardar() {
  const store = useStoreOpcional();
  const { cuantos = 0, rechazados = [] } = store?.porGuardar ?? {};
  if (!cuantos && !rechazados.length) return null;
  const nombre = ({ args }) => (store.data?.[`${args.tipo}s`] ?? []).find((a) => a.id === args.id)?.nombre ?? null;
  return (
    <div className="aviso-por-guardar" role="status">
      {cuantos > 0 && <p><IconSinConexion aria-hidden="true" /><span>Sin conexión. {cuantos === 1 ? 'Un cambio se guardará' : `${cuantos} cambios se guardarán`} al volver.</span></p>}
      {rechazados.length > 0 && (
        <div>
          <IconEstadoPorVencer aria-hidden="true" />
          <span>
            {rechazados.map((x, i) => <span key={i}>No se guardó {QUE[x.op]}{nombre(x) ? ` en "${nombre(x)}"` : ''}. {x.error}</span>)}
          </span>
          <button type="button" className="btn-quiet" onClick={store.olvidarRechazados}>Entendido</button>
        </div>
      )}
    </div>
  );
}
