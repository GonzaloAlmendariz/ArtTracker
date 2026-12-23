// Encima del plan, en la reunión: qué pasó en la semana y qué viene. Es lo que se
// cuenta antes de anotar los acuerdos (dueño, 23 dic).
import { GrupoDeLineas, LineaConFecha, LineaDeCambio, seDice } from '../../../components/LineasDeProyecto.jsx';

const A_LA_VISTA = 4;

export default function PasoYViene({ semana, porId }) {
  return (
    <div className="np-resumen">
      <section aria-label={semana.titulo}>
        <GrupoDeLineas titulo={semana.titulo} Titulo="h2" vacio="Sin cambios" aLaVista={A_LA_VISTA} items={semana.paso.filter(seDice)} dibujar={(c, i) => <LineaDeCambio key={i} c={c} porId={porId} />} />
      </section>
      <section aria-label="Lo que viene">
        <GrupoDeLineas titulo="Lo que viene" Titulo="h2" vacio="Nada con fecha" aLaVista={A_LA_VISTA} items={semana.viene} dibujar={(e) => <LineaConFecha key={e.id} e={e} porId={porId} />} />
      </section>
    </div>
  );
}
