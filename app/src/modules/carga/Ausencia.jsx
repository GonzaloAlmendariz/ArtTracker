// Quien no está esa semana (25 dic 2026): lo que le toca en esos días. Por cada
// actividad que cae entera, quién la ve o pasarla a cuando vuelve. Nada cambia
// hasta tocar una opción.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../app/ir-a.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Capsula, Cambio } from '../../components/Piezas.jsx';
import { actividadesEnAusencia, pasarAlVolver } from '../../lib/carga-en-ausencia.js';
import { fmtCorto } from '../../lib/domain.js';
import { IconCalendario, IconHecha } from '../../lib/icons.js';
import { rutaActividad } from '../../lib/que-te-toca.js';
import { pasarA } from '../../lib/quien-la-toma.js';
import { iconoDeAusencia, QuienEs } from '../equipo/piezas-equipo.jsx';
import './ausencia.css';

const rango = ({ inicio, fin }) => (inicio === fin ? fmtCorto(inicio) : `${fmtCorto(inicio)} al ${fmtCorto(fin)}`);

function Fila({ x, children }) {
  const irA = useIrA();
  return (
    <li>
      <button type="button" className="aus-actividad" title="Ver en el Plan" onClick={() => irA(rutaActividad(x.proyecto.id, x.kind, x.id))}>
        <IconoProyecto proyecto={x.proyecto} size="micro" />
        <span><strong>{x.nombre}</strong><small className="tnum">{x.proyecto.nombre}, {rango(x)}</small></span>
      </button>
      {children}
    </li>
  );
}

export default function Ausencia({ data, persona, semana, mutate }) {
  const toast = useToast();
  const [resueltas, setResueltas] = useState([]);
  const lo = useMemo(() => actividadesEnAusencia(data, persona.id, semana), [data, persona.id, semana]);
  if (!lo) return null;
  const { enteras, cruzan } = lo;
  // Lo ya resuelto queda a la vista con su respuesta; al deshacer, vuelve la pregunta.
  const listas = resueltas.filter((r) => !enteras.some((x) => x.id === r.x.id));
  const filas = [...enteras.map((x) => ({ x })), ...listas].sort((a, b) => a.x.inicio.localeCompare(b.x.inicio) || a.x.nombre.localeCompare(b.x.nombre, 'es'));
  const motivo = `${lo.motivo || 'Ausencia'} de ${persona.nombre}, ${rango(lo)}`;
  const resolver = (x, cambio, mensaje, respuesta) => {
    aplicarConDeshacer({ toast, mutate, cambio, mensaje, uniqueID: 'carga-ausencia' });
    setResueltas((r) => [...r.filter((o) => o.x.id !== x.id), { x, ...respuesta }]);
  };
  return (
    <div className="aus">
      <header>
        <QuienEs persona={persona} detalle={rango(lo)} />
        <Cambio tono="warn" Icon={iconoDeAusencia(lo.motivo)}>{lo.motivo || 'No está'}</Cambio>
      </header>
      {filas.length > 0 && (
        <section>
          <h3>Actividades en esos días</h3>
          <ul>
            {filas.map(({ x, quien, fecha }) => (
              <Fila key={x.id} x={x}>
                {quien || fecha ? <span className="aus-lista"><Cambio tono="ok" Icon={IconHecha}>{quien ? quien.nombre : `Desde el ${fmtCorto(fecha)}`}</Cambio></span>
                  : mutate && (x.personas.length > 0 || x.alVolver) ? (
                    <div className="aus-pregunta" role="group" aria-label={`Quién ve "${x.nombre}"`}>
                      {x.personas.length > 0 && <p>¿Quién la ve?</p>}
                      {x.personas.map(({ persona: p, enProyecto }) => (
                        <Capsula key={p.id} tipo="persona" persona={p} detalle={enProyecto ? null : 'fuera del proyecto'} aria-label={`Pasar "${x.nombre}" a ${p.nombre}`}
                          onClick={() => resolver(x, pasarA(x, persona.id, p.id, motivo), `"${x.nombre}" pasó a ${p.nombre}`, { quien: p })} />
                      ))}
                      {x.alVolver && (
                        <Capsula tipo="fecha" Icon={IconCalendario}
                          onClick={() => resolver(x, pasarAlVolver(x, persona.id, motivo), `"${x.nombre}" pasó al ${fmtCorto(x.alVolver.inicio)}`, { fecha: x.alVolver.inicio })}>
                          Pasarla al {fmtCorto(x.alVolver.inicio)}
                        </Capsula>
                      )}
                    </div>
                  ) : null}
              </Fila>
            ))}
          </ul>
        </section>
      )}
      {cruzan.length > 0 && (
        <section>
          <h3>Actividades que siguen en otros días</h3>
          <ul>{cruzan.map((x) => <Fila key={x.id} x={x} />)}</ul>
        </section>
      )}
      {!filas.length && !cruzan.length && <p className="carga-detalle-vacio">Sin actividades en esos días</p>}
    </div>
  );
}
