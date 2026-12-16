// Iniciativas de un frente interno (16 dic 2026): en la ficha del frente,
// en lugar de la etapa del estudio, se leen sus iniciativas (las macros) con
// cuántos pasos llevan y, al terminar, qué dejaron. Se editan en el Plan.
import { ViewRegion, QuietAction } from '../../components/ui.jsx';
import { iniciativasDeFrente, resumenDeFrente, textoResumenFrente } from '../../lib/frentes.js';

const ESTADO = {
  hecha: { texto: 'Terminada', tono: 'success' },
  en_curso: { texto: 'En curso', tono: 'info' },
};

export default function IniciativasFrente({ data, proyecto, onNavegar }) {
  const iniciativas = iniciativasDeFrente(data, proyecto.id)
    // Lo vivo primero; lo terminado al final, que ya dejó algo.
    .sort((a, b) => Number(a.estado === 'hecha') - Number(b.estado === 'hecha'));
  const resumen = resumenDeFrente(data, proyecto.id);
  return (
    <ViewRegion
      eyebrow="Frente interno"
      title="Iniciativas"
      meta={textoResumenFrente(resumen)}
      className="frente-iniciativas"
      actions={<QuietAction onClick={() => onNavegar('plan-trabajo')}>{iniciativas.length ? 'Abrir el plan' : 'Crear la primera en el plan'}</QuietAction>}
    >
      {iniciativas.length === 0 ? (
        <p className="frente-iniciativas-vacio">
          Una iniciativa es una macro del plan, como una serie de capacitaciones; sus micros son las sesiones o pasos.
        </p>
      ) : (
        <ul className="frente-iniciativas-lista">
          {iniciativas.map((iniciativa) => {
            const estado = ESTADO[iniciativa.estado] ?? { texto: 'Por empezar', tono: null };
            return (
              <li key={iniciativa.id} className="frente-iniciativa">
                <div className="frente-iniciativa-fila">
                  <strong>{iniciativa.nombre}</strong>
                  {iniciativa.pasos > 0 && (
                    <span className="frente-iniciativa-pasos tnum">{iniciativa.hechos} de {iniciativa.pasos} pasos</span>
                  )}
                  <span className={`chip ${estado.tono ? `chip--${estado.tono}` : ''}`.trim()}>{estado.texto}</span>
                </div>
                {iniciativa.queDejo && <p className="frente-iniciativa-dejo"><span>Qué dejó:</span> {iniciativa.queDejo}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </ViewRegion>
  );
}
