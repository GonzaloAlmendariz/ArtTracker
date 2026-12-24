// Recorrido por semanas (20 dic, Gonzalo: «pensemos cómo mostrarlo de forma
// cronológica para que no sea tan complejo»). El cronograma como agenda: una
// sección por semana con la fase que corre y, día por día, qué empieza, qué se
// revisa y qué se entrega. Es la lectura por defecto en el teléfono; tocar un
// renglón abre el mismo detalle que la barra del Gantt.
import { useMemo, useState } from 'react';
import { fmtCorto, lunesDe } from '../../lib/domain.js';
import { hitoVencido, semanaDeInicio } from '../../lib/recorrido.js';
import { IconBandera } from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { personasJuntas } from '../../lib/team-management.js';
import PersonaGantt from './PersonaGantt.jsx';
import IconoPaso from './IconoPaso.jsx';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import './recorrido.css';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaCorto = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return `${DIAS[d.getDay()]} ${d.getDate()}`;
};
// Lo de varios días dice también el último: "mar 22" y debajo "y mié 23".
const ultimoDia = ({ fecha, fin }) => {
  if (!fin || fin <= fecha) return '';
  const seguidos = new Date(`${fin}T12:00:00Z`) - new Date(`${fecha}T12:00:00Z`) === 86400000;
  return `${seguidos ? 'y' : 'al'} ${diaCorto(fin)}`;
};
const TERMINADO = new Set(['hecha', 'entregado', 'aprobado']);

function textoDe(hito) {
  if (hito.tipo === 'empieza') return { verbo: 'Empieza', nombre: hito.nombre, extra: hito.hasta ? `hasta el ${fmtCorto(hito.hasta)}` : '' };
  if (hito.tipo === 'termina') return { verbo: 'Termina', nombre: hito.nombre, extra: '' };
  if (hito.tipo === 'entrega') return { verbo: 'Entrega', nombre: hito.nombre, extra: hito.de && !hito.nombre.startsWith(hito.de) ? hito.de : '' };
  if (hito.tipo === 'evento') return { verbo: '', nombre: hito.nombre, extra: '' };
  return { verbo: '', nombre: hito.nombre, extra: hito.de ?? '' };
}

export default function RecorridoSemanas({ semanas, hoy, persona, onAbrir, variosProyectos = false, seleccion = null }) {
  const inicio = useMemo(() => semanaDeInicio(semanas, hoy), [semanas, hoy]);
  const [verAnteriores, setVerAnteriores] = useState(false);
  const anteriores = semanas.filter((s) => s.lunes < inicio);
  // Con todo ya pasado no hay nada más que mostrar: se ve de una vez.
  const todoPasado = anteriores.length === semanas.length;
  const visibles = verAnteriores || todoPasado ? semanas : semanas.filter((s) => s.lunes >= inicio);
  const estaSemana = lunesDe(hoy);

  if (!semanas.length) {
    return <p className="recorrido-semanas-vacio">No hay fechas en el plan con estos filtros.</p>;
  }
  return (
    <div className="recorrido-semanas" role="list" aria-label="Recorrido del plan por semanas">
      {anteriores.length > 0 && !todoPasado && (
        <button type="button" className="recorrido-anteriores" onClick={() => setVerAnteriores((v) => !v)} aria-expanded={verAnteriores}>
          {verAnteriores ? 'Ocultar las semanas anteriores' : `Ver ${anteriores.length} ${anteriores.length === 1 ? 'semana anterior' : 'semanas anteriores'}`}
        </button>
      )}
      {visibles.map((semana) => (
        <section key={semana.lunes} role="listitem"
          className={`recorrido-semana ${semana.lunes === estaSemana ? 'es-actual' : ''} ${semana.domingo < hoy ? 'es-pasada' : ''}`.trim()}
          aria-label={`Semana del ${fmtCorto(semana.lunes)}`}>
          <header className="recorrido-cabeza">
            <h3>{semana.lunes === estaSemana ? 'Esta semana' : `Semana del ${fmtCorto(semana.lunes)}`}</h3>
            {semana.fases.length > 0 && (
              <ul className="recorrido-fases" aria-label="Fases de esta semana">
                {semana.fases.map((fase) => {
                  const proyecto = semana.hitos.find((h) => h.proyectoId === fase.proyectoId)?.proyecto;
                  return (
                    <li key={`${fase.proyectoId}-${fase.id}`} className="recorrido-fase"
                      style={{ '--p-color': colorPintado(proyecto?.color), '--fase-tono': fase.indice % 2 ? 'var(--fase-tono-b)' : 'var(--fase-tono-a)' }}>
                      {variosProyectos && proyecto?.codigo && <span className="recorrido-fase-codigo">{proyecto.codigo}</span>}{fase.indice + 1}. {fase.nombre}
                    </li>
                  );
                })}
              </ul>
            )}
          </header>
          <ol className="recorrido-hitos">
            {semana.hitos.map((hito) => {
              const { verbo, nombre, extra } = textoDe(hito);
              const vencido = hitoVencido(hito, hoy);
              const hasta = ultimoDia(hito);
              const quien = personasJuntas(hito.quienes.map(persona));
              const elegido = seleccion?.kind === hito.kind && seleccion?.id === hito.id;
              return (
                <li key={`${hito.tipo}-${hito.kind}-${hito.id}`}>
                  <button type="button"
                    className={`recorrido-hito es-${hito.tipo} ${TERMINADO.has(hito.estado) ? 'es-terminado' : ''} ${vencido ? 'es-atrasado' : ''} ${elegido ? 'is-selected' : ''}`.trim()}
                    style={{ '--p-color': colorPintado(hito.proyecto?.color) }}
                    data-gantt-inspector-trigger={`${hito.kind}:${hito.proyectoId}:${hito.id}:recorrido`}
                    onClick={(event) => onAbrir(hito, event.currentTarget)}>
                    <span className="recorrido-dia tnum">{diaCorto(hito.fecha)}{hasta && <span>{hasta}</span>}</span>
                    <i className="recorrido-marca" aria-hidden="true" />
                    <span className="recorrido-texto">
                      {hito.tipo === 'micro' && <IconoPaso tipo={tipoDeMicro(hito.nombre)} className="recorrido-semanas-paso" />}
                      {verbo && <b>{verbo} </b>}
                      <span className="recorrido-nombre">{nombre}</span>
                      {extra && <span className="recorrido-extra">{extra}</span>}
                      {variosProyectos && <span className="recorrido-proyecto">{hito.proyecto?.codigo || hito.proyecto?.nombre}</span>}
                      {vencido && <span className="recorrido-vencida"><IconBandera aria-hidden="true" />{hito.kind === 'entregable' ? 'Vencido' : 'Vencida'}</span>}
                    </span>
                    {quien && <span className="recorrido-quien"><PersonaGantt persona={quien} /></span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
