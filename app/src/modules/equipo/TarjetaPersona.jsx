// Otra persona, vista por alguien del equipo: quién es, los proyectos que tienen
// en común y "Escribir". La ficha completa es de coordinación.
import { useIrA } from '../../app/ir-a.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { Avatar, PageHeader } from '../../components/ui.jsx';
import { canalDirectoEntre } from '../../lib/aviso-de-nota.js';
import { proyectoFinalizado } from '../../lib/domain.js';
import { IconChat } from '../../lib/icons.js';
import { participaEn } from '../../lib/operaciones/equipo.js';
import { cargoDe } from './piezas-equipo.jsx';
import './tarjeta-persona.css';

export default function TarjetaPersona({ data, persona, yoId, conChat }) {
  const irA = useIrA();
  const enComun = (data.proyectos ?? []).filter((p) => !proyectoFinalizado(p) && participaEn(data, p, persona.id) && participaEn(data, p, yoId));
  const canal = conChat ? canalDirectoEntre(yoId, persona.id) : null;
  return (
    <div className="page-frame">
      <PageHeader eyebrow="Equipo" title={persona.nombre} />
      <div className="page-frame-body">
        <section className="panel tarjeta-persona" aria-label={persona.nombre}>
          <div className="tarjeta-persona-quien">
            <Avatar resp={persona} title="" />
            <span><strong>{persona.nombre}</strong>{cargoDe(persona) && <small>{cargoDe(persona)}</small>}</span>
            {canal && (
              <button type="button" className="btn-cta" onClick={() => irA(`/equipo/chat?canal=${encodeURIComponent(canal)}`)}>
                <IconChat aria-hidden="true" /> Escribir
              </button>
            )}
          </div>
          {enComun.length > 0 && (
            <>
              <h2>Proyectos en común</h2>
              <ul>
                {enComun.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="fila-tinte" onClick={() => irA(`/proyectos/${encodeURIComponent(p.id)}`)}><ProyectoIdentidad proyecto={p} mostrarCodigo={false} /></button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
