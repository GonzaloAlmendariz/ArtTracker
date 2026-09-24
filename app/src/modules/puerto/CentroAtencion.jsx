import CentroAtencionExistente from '../../components/CentroAtencion.jsx';
import SaludCartera from '../../components/SaludCartera.jsx';
import { hoyISO } from '../../lib/domain.js';

const VISTA_CANONICA = {
  alertas: 'alertas',
  pendientes: 'alertas',
  salud: 'salud',
  comite: 'comite',
};

// Router de vista de Centro de atención: separa las intenciones (alertas /
// salud / comité) que antes competían en una sola pantalla. La ruta controla
// la vista; las funciones de dominio y sus componentes son los mismos. Patrón
// estable, no provisional.
export default function CentroAtencion({
  vista = 'alertas',
  data,
  abrirProyecto,
  abrirOportunidades,
  abrirCalendario,
  navegar,
  modos = null,
  proyectoFiltro = 'todos',
  onFiltrarProyecto = null,
}) {
  const vistaCanonica = VISTA_CANONICA[vista] ?? 'alertas';

  if (vistaCanonica === 'salud' || vistaCanonica === 'comite') {
    return (
      <div className={`puerto-atencion-controlada is-${vistaCanonica}`}>
        <SaludCartera
          data={data}
          hoy={hoyISO()}
          abrirProyecto={abrirProyecto}
          abrirCalendario={abrirCalendario}
          vista={vistaCanonica}
          ocultarTabs
        />
      </div>
    );
  }

  return (
    <div className="puerto-atencion-controlada is-alertas">
      <CentroAtencionExistente
        data={data}
        abrirProyecto={abrirProyecto}
        abrirCalendario={abrirCalendario}
        abrirOportunidades={abrirOportunidades}
        navegar={navegar}
        vista="pendientes"
        ocultarTabs
        modos={modos}
        proyectoFiltro={proyectoFiltro}
        onFiltrarProyecto={onFiltrarProyecto}
      />
    </div>
  );
}
