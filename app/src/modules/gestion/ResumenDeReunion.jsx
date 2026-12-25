// Al terminar una reunión, una tarjeta por persona con lo que se lleva
// (lib/resumen-de-reunion.js). Cada tarjeta se copia para mandarla aparte.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import Plegable from '../../components/Plegable.jsx';
import RespuestasDeAcuerdo, { useResponderAcuerdo } from '../../components/RespuestasDeAcuerdo.jsx';
import { Avatar, IconButton } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconCerrar, IconCopiar, IconDesplegar } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { resumenEnTexto, resumenPorPersona } from '../../lib/resumen-de-reunion.js';
import './resumen-de-reunion.css';

const dia = (iso) => conDia(deIso(iso));
const DeProyecto = ({ proyecto }) => (
  <span className="lin-quienes" role="img" aria-label={proyecto.nombre} title={proyecto.nombre} style={{ '--p-color': colorPintado(proyecto.color ?? 'var(--primary)') }}><IconoProyecto proyecto={proyecto} size="compacto" /></span>
);

function Persona({ suyo, alCopiar, alResponder }) {
  const { persona, encargos, fechas } = suyo;
  const [abiertas, setAbiertas] = useState(false);
  return (
    <li className="res-persona">
      <header>
        {persona && <Avatar resp={persona} title={persona.nombre} />}
        <h3>{persona?.nombre ?? 'Sin responsable'}</h3>
        {persona && <button type="button" className="btn-ghost" aria-label={`Copiar lo de ${persona.nombre}`} onClick={() => alCopiar(suyo)}><IconCopiar aria-hidden="true" />Copiar</button>}
      </header>
      {encargos.length > 0 && (
        <ul>
          {encargos.map((x) => (
            <li key={x.id} className="lin lin--fecha">
              <span className="lin-cuando tnum">{x.fecha ? dia(x.fecha) : <span className="lin-estado" data-tono="aviso">Sin fecha</span>}</span>
              <span className="lin-que">{x.texto}{x.en && <small><span>En {x.en}</span></small>}</span>
              <DeProyecto proyecto={x.proyecto} />
              {x.punto && <RespuestasDeAcuerdo punto={x.punto} alResponder={alResponder} />}
            </li>
          ))}
        </ul>
      )}
      {fechas.length > 0 && (
        <div>
          <button type="button" className="lin-accion" aria-expanded={abiertas} onClick={() => setAbiertas(!abiertas)}>Fechas cambiadas <b className="tnum">{fechas.length}</b><IconDesplegar className="lin-flecha" aria-hidden="true" /></button>
          <Plegable abierto={abiertas}>
            <ul>
              {fechas.map((x) => (
                <li key={x.id} className="lin lin--fecha">
                  <span className="lin-cuando tnum">{dia(x.a)}<s>{dia(x.de)}</s></span>
                  <span className="lin-que">{x.nombre}{x.que === 'inicio' && <small><span>Inicio</span></small>}</span>
                  <DeProyecto proyecto={x.proyecto} />
                </li>
              ))}
            </ul>
          </Plegable>
        </div>
      )}
    </li>
  );
}

export default function ResumenDeReunion({ data, mutate, sesion, alCerrar }) {
  const toast = useToast();
  const responder = useResponderAcuerdo({ data, mutate });
  const personas = useMemo(() => resumenPorPersona(data, sesion), [data, sesion]);
  if (!personas.length) return null;
  const copiar = async (suyo) => {
    try {
      await navigator.clipboard.writeText(resumenEnTexto(suyo, sesion));
      toast({ body: `Copiado lo de ${suyo.persona.nombre}`, uniqueID: 'resumen-copiado' });
    } catch {
      toast({ body: 'No se pudo copiar', uniqueID: 'resumen-copiado' });
    }
  };
  return (
    <section className="panel reu-panel res" aria-labelledby="res-titulo">
      <header className="reu-panel-cabeza">
        <h2 id="res-titulo">Reunión terminada</h2>
        <IconButton label="Cerrar el resumen" tooltip="Cerrar" Icon={IconCerrar} onClick={alCerrar} />
      </header>
      <ul className="res-personas">
        {personas.map((p) => <Persona key={p.persona?.id ?? 'nadie'} suyo={p} alCopiar={copiar} alResponder={responder} />)}
      </ul>
    </section>
  );
}
