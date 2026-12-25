// Cronograma vacío: en lugar de mandar a otra pestaña, se elige cómo empezar
// (una plantilla con sus fechas ya calculadas, solo las fases o en blanco) y
// se ve el resultado antes de crearlo. Después se sigue en el modo Construir.
import { useMemo, useState } from 'react';
import { contar, diffDays, fmtCorto, fmtLargo } from '../../lib/domain.js';
import { DIAS_FASE_SUGERIDOS, PLANTILLAS_CRONOGRAMA, finHabil, planDePlantilla, siguienteHabil } from '../../lib/constructor-cronograma.js';
import { Switch } from '@astryxdesign/core/Switch';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { repartoPorFuncion } from '../../lib/funciones-a-cargo.js';
import { moduloActivo } from '../../lib/modulos.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { Avatar } from '../../components/ui.jsx';
import { IconCronograma, IconImportar } from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';

const EN_BLANCO = 'blanco';

export default function GanttInicio({ data, proyecto, hoy, feriados, onCrear, onImportar }) {
  const [opcion, setOpcion] = useState('encuesta');
  const [inicio, setInicio] = useState(() => siguienteHabil(hoy, feriados));
  const [nombreFase, setNombreFase] = useState('');
  const [encajar, setEncajar] = useState(true);
  const deadline = proyecto.deadline ?? null;

  const plan = useMemo(() => {
    if (opcion !== EN_BLANCO) return planDePlantilla(opcion, inicio, { hasta: encajar ? deadline : null, feriados });
    const desde = siguienteHabil(inicio, feriados);
    const fin = finHabil(desde, DIAS_FASE_SUGERIDOS, feriados);
    return { fases: [{ nombre: nombreFase.trim() || 'Primera fase', inicio: desde, fin, macros: [] }], inicio: desde, fin, macros: 0, entregables: 0 };
  }, [opcion, inicio, nombreFase, encajar, deadline, feriados]);
  // Quién haría cada una, según su función. Lo elegido a mano manda.
  const personas = responsablesActivos(data);
  const conEquipo = moduloActivo(data.ajustes, 'equipo') && personas.length > 0;
  const [elegidos, setElegidos] = useState({});
  const macros = plan?.fases.flatMap((fase) => fase.macros) ?? [];
  const reparto = conEquipo && opcion !== EN_BLANCO
    ? { ...repartoPorFuncion(data, proyecto.id, macros.map((m) => ({ clave: m.indice, nombre: m.nombre }))), ...elegidos } : null;
  // La opción de encajar solo aparece si la plantilla completa no cabe.
  const noCabe = opcion !== EN_BLANCO && deadline && (planDePlantilla(opcion, inicio, { feriados })?.fin ?? '') > deadline;
  const limite = plan && deadline && deadline > plan.fin ? deadline : plan?.fin;
  const total = plan ? Math.max(1, diffDays(plan.inicio, limite) + 1) : 1;
  const holgura = plan && deadline ? diffDays(plan.fin, deadline) : null;
  const puedeCrear = Boolean(plan) && (opcion !== EN_BLANCO || nombreFase.trim());

  const crear = (e) => {
    e.preventDefault();
    if (!puedeCrear) return;
    onCrear(opcion === EN_BLANCO ? { nombreFase: nombreFase.trim(), inicio: plan.inicio, fin: plan.fin }
      : { plantillaId: opcion, inicio, hasta: encajar ? deadline : null, reparto });
  };

  return (
    <form className="gantt-inicio" onSubmit={crear} aria-labelledby="gantt-inicio-titulo">
      <header className="gantt-inicio-cabecera">
        <IconCronograma aria-hidden="true" />
        <div>
          <h3 id="gantt-inicio-titulo">Arma el cronograma de {proyecto.codigo}</h3>
          <p>Elige cómo empezar. Después podrás escribir, dibujar y unir actividades sobre el calendario.</p>
        </div>
      </header>

      <div className="gantt-inicio-cuerpo">
        <fieldset className="gantt-inicio-opciones">
          <legend>Plantilla</legend>
          {[...PLANTILLAS_CRONOGRAMA, { id: EN_BLANCO, nombre: 'En blanco', detalle: 'Una sola fase con el nombre que elijas.' }].map((item) => (
            <label key={item.id} className={`gantt-inicio-opcion ${opcion === item.id ? 'is-elegida' : ''}`.trim()}>
              <input type="radio" name="gantt-inicio" value={item.id} checked={opcion === item.id} onChange={() => { setOpcion(item.id); setElegidos({}); }} />
              <span className="gantt-inicio-opcion-texto">
                <strong>{item.nombre}</strong>
                <small>{item.detalle}</small>
              </span>
            </label>
          ))}
          {opcion === EN_BLANCO && (
            <label className="gantt-inicio-campo">
              <span>Nombre de la primera fase</span>
              <input type="text" value={nombreFase} autoFocus placeholder="Por ejemplo, Planificación"
                onChange={(e) => setNombreFase(e.target.value)} />
            </label>
          )}
        </fieldset>

        <section className="gantt-inicio-vista" aria-label="Vista previa del cronograma">
          <div className="gantt-inicio-fecha">
            <span>Empieza el</span>
            <SelectorFecha etiqueta="Inicio del cronograma" valor={inicio} fechaFinal={deadline}
              onCambio={(valor) => valor && setInicio(valor)} />
          </div>
          {noCabe && (
            <Switch label={`Que termine hasta la fecha final (${fmtCorto(deadline)})`}
              description="Acorta cada duración en la misma proporción."
              value={encajar} onChange={setEncajar} />
          )}
          {plan && (
            <ol className="gantt-inicio-fases" style={{ '--p-color': colorPintado(proyecto.color) }}>
              {plan.fases.map((fase, n) => {
                const desde = diffDays(plan.inicio, fase.inicio);
                const largo = diffDays(fase.inicio, fase.fin) + 1;
                return (
                  <li key={`${n}-${fase.nombre}`}>
                    <span className="gantt-inicio-fase-nombre">
                      <strong>{fase.nombre}</strong>
                      <small className="tnum">{fmtCorto(fase.inicio)} al {fmtCorto(fase.fin)}{fase.macros.length ? `, ${fase.macros.length} ${fase.macros.length === 1 ? 'macro' : 'macros'}` : ''}</small>
                    </span>
                    <span className="gantt-inicio-fase-pista" aria-hidden="true">
                      <i style={{ '--desde': desde / total, '--largo': largo / total }} />
                      {deadline && deadline >= plan.inicio && <b style={{ '--desde': (diffDays(plan.inicio, deadline) + 0.5) / total }} />}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {plan && (
            <p className={`gantt-inicio-resumen ${holgura !== null && holgura < 0 ? 'is-tarde' : ''}`.trim()}>
              Termina el <strong>{fmtLargo(plan.fin)}</strong>
              {holgura !== null && (holgura === 0 ? ', el mismo día de la fecha final.'
                : holgura > 0 ? `, ${holgura} ${holgura === 1 ? 'día' : 'días'} antes de la fecha final.`
                  : `, ${-holgura} ${holgura === -1 ? 'día' : 'días'} después de la fecha final (${fmtCorto(deadline)}).`)}
              {plan.macros > 0 && <span className="tnum"> {contar(plan.macros, 'macro', 'macros')}{plan.entregables ? ` y ${contar(plan.entregables, 'entregable', 'entregables')}` : ''}{plan.macros > 1 ? ', ya unidas en orden' : ''}.</span>}
            </p>
          )}
          {reparto && macros.length > 0 && (
            <section className="gantt-inicio-reparto" aria-label="Responsables">
              <h4>Responsables</h4>
              <ul>
                {macros.map((m) => {
                  const persona = personas.find((p) => p.id === reparto[m.indice]);
                  return (
                    <li key={m.indice}>
                      <span>{m.nombre}</span>
                      {persona && <Avatar resp={persona} title="" />}
                      <select aria-label={`Responsable de ${m.nombre}`} value={persona?.id ?? ''} data-vacio={persona ? undefined : ''}
                        onChange={(e) => { const { value } = e.target; setElegidos((x) => ({ ...x, [m.indice]: value || null })); }}>
                        <option value="">Sin asignar</option>
                        {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </section>
      </div>

      <footer className="gantt-inicio-acciones">
        <button type="button" className="btn-ghost" onClick={onImportar}>
          <IconImportar aria-hidden="true" /> Importar Excel
        </button>
        <button type="submit" className="btn-cta" disabled={!puedeCrear}>Crear y seguir construyendo</button>
      </footer>
    </form>
  );
}
