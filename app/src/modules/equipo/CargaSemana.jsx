// Carga › Esta semana: el tablero del equipo de lunes a viernes. A la
// izquierda, quién es y cuánto de su semana está ocupado; a la derecha, sus
// actividades sobre los días que toman. Lo que empieza después queda plegado.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Switch } from '@astryxdesign/core/Switch';
import { useIrA } from '../../app/ir-a.jsx';
import { senalar } from '../../app/llegada.js';
import CarrilSemana, { conAusencias, diasDe, DiasSemana } from '../../components/CarrilSemana.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { Cambio } from '../../components/Piezas.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { ViewRegion } from '../../components/ui.jsx';
import { diasSinVenir, textoDias } from '../../lib/availability.js';
import { partesDe, porCarga } from '../../lib/carga-semanas.js';
import { carrilesDeSemana, conEntregas } from '../../lib/carriles-semana.js';
import {
  addDays, desdeCuandoCuenta, feriadosSet, fmtCorto, hoyISO, lunesDe, matrizCarga, rangoMicro, responsablesDeActividad
} from '../../lib/domain.js';
import { actividadesAbiertasDe, esDeEstaSemana, sinAtrasosRepetidos, sinTerminarDe } from '../../lib/equipo-semanas.js';
import { IconAlerta, IconAusencia, IconDesplegar, IconOrdenar } from '../../lib/icons.js';
import { macrosLargasSinEsfuerzo } from '../../lib/macros-largas.js';
import * as mut from '../../lib/mutators.js';
import { proyectosEnMarcha, rutaActividad } from '../../lib/que-te-toca.js';
import { asignados, CabezaGrupo, enDias, fmtDias, QuienEs, regresa } from './piezas-equipo.jsx';
import { duracionCss } from '../../lib/duracion-css.js';
import './carga-semana.css';

const redondo = (n) => Math.round(n * 10) / 10;

function hechasDe(data, personaId) {
  const enMarcha = new Map(proyectosEnMarcha(data).map((p) => [p.id, p]));
  return [
    ...data.macros.map((a) => ({ kind: 'macro', a, inicio: a.inicio, fin: a.fin })),
    ...data.micros.map((a) => ({ kind: 'micro', a, ...rangoMicro(a) })),
  ].filter((x) => x.a.estado === 'hecha' && enMarcha.has(x.a.proyectoId) && responsablesDeActividad(x.a).includes(personaId))
    .map((x) => ({ ...x, proyecto: enMarcha.get(x.a.proyectoId) }));
}

// Cuánto de la semana está ocupado: la cifra, lo que sobra o queda, y el dibujo.
function Ocupado({ carga, partes, noViene }) {
  const libre = redondo(carga.capacidad - carga.dias);
  if (carga.ausencia) {
    return (
      <div className="cs-ocupado cs-ausente tnum">
        <strong>{carga.ausencia.motivo}</strong>
        {regresa(carga.ausencia) && <span>{regresa(carga.ausencia)}</span>}
        {carga.dias > 0 && <Cambio tono="danger">{asignados(redondo(carga.dias))}</Cambio>}
      </div>
    );
  }
  return (
    <div className="cs-ocupado tnum">
      <span>{carga.dias > 0 && <>{carga.queda && (carga.dias === 1 ? 'Queda ' : 'Quedan ')}<strong>{fmtDias(redondo(carga.dias))}</strong> {enDias(carga.capacidad, carga.queda)}</>}</span>
      {libre < 0 ? <Cambio tono="danger">{`${fmtDias(-libre)} de más`}</Cambio>
        : carga.sinTerminar > 0 ? <Cambio tono="warn" Icon={IconAlerta}>{`${carga.sinTerminar} sin terminar`}</Cambio>
        : libre > 0 ? <Cambio tono="ok">{`${fmtDias(libre)} ${carga.dias > 0 ? '' : libre === 1 ? 'día ' : 'días '}${libre === 1 ? 'libre' : 'libres'}`.replace('  ', ' ')}</Cambio> : <Cambio>{carga.capacidad > 0 ? 'Completa' : carga.queda ? 'Semana terminada' : 'No trabaja'}</Cambio>}
      {noViene.length > 0 && <span className="cs-noviene"><IconAusencia aria-hidden="true" />No trabaja {textoDias(noViene)}</span>}
      <MedidorCarga partes={partes} dias={carga.dias} capacidad={carga.capacidad} />
    </div>
  );
}

// Cuánto falta de lo vencido, una actividad a la vez. Solo lo que se responde
// suma días; pasado ese plazo se vuelve a preguntar.
const FALTA = [[0.5, 'Medio día'], [1, '1 día'], [2, '2 días'], [5, '5 días']];
function CuantoFalta({ x, onResponder }) {
  const titulo = `Cuánto falta de ${x.a.nombre}`;
  return (
    <div className="cs-falta se-arma" role="group" aria-label={titulo}>
      <span>¿Cuánto falta de <strong>{x.a.nombre}</strong>?</span>
      <span className="cs-falta-opciones">
        {FALTA.map(([dias, rotulo]) => <button key={dias} type="button" className="btn-ghost" onClick={() => onResponder(x, dias)}>{rotulo}</button>)}
      </span>
    </div>
  );
}

// Lo que cuenta como día completo sin que nadie lo dijera se pregunta aquí
// mismo. Se guarda en la escala de 1 a 10, solo para esta persona.
const AL_DIA = [[5, 'Todo el día'], [3, 'Medio día'], [1, 'Un rato']];
function CuantoAlDia({ macro, persona, mutate }) {
  const poner = (nivel) => mutate((d) => {
    const actual = d.macros.find((m) => m.id === macro.id);
    return actual ? mut.updMacro(macro.id, { esfuerzoPorResponsable: { ...actual.esfuerzoPorResponsable, [persona.id]: nivel } })(d) : d;
  });
  return (
    <div className="cs-falta se-arma" role="group" aria-label={`Cuánto toma al día ${macro.nombre}`}>
      <span>¿Cuánto toma al día <strong>{macro.nombre}</strong>?</span>
      <span className="cs-falta-opciones cs-al-dia">
        {AL_DIA.map(([nivel, rotulo]) => <button key={nivel} type="button" className="btn-ghost" onClick={() => poner(nivel)}>{rotulo}</button>)}
      </span>
    </div>
  );
}

function Persona({ data, persona, carga, partes, dias, hoy, verHechas, feriados, mutate }) {
  const irA = useIrA();
  const lunes = dias[0].dia;
  // Llegada desde la paleta (?persona=…): se centra y se señala.
  const ref = useRef(null);
  useEffect(() => {
    const consulta = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    if (consulta.get('persona') === persona.id && ref.current) senalar(ref.current, { nombre: persona.nombre });
  }, [persona.id]);
  const [masAdelante, setMasAdelante] = useState(false);
  // Lo recién hecho se queda un momento con su marca y sale con un fundido.
  const [recien, setRecien] = useState(() => new Set());
  const onEstado = (x, estado) => {
    if (estado === 'hecha') {
      setRecien((s) => new Set(s).add(x.a.id));
      const espera = duracionCss('--dur-slow') * 3;
      setTimeout(() => setRecien((s) => { const n = new Set(s); n.delete(x.a.id); return n; }), espera);
    }
    mutate(x.kind === 'macro' ? mut.updMacro(x.a.id, { estado }) : mut.updMicro(x.a.id, { estado }));
  };
  const abiertas = sinAtrasosRepetidos(actividadesAbiertasDe(data, persona.id), hoy);
  const hechas = hechasDe(data, persona.id)
    .filter((x) => recien.has(x.a.id) || (verHechas && x.fin >= lunes && x.inicio <= addDays(lunes, 6)));
  const grupos = conEntregas(carrilesDeSemana([...abiertas.filter((x) => esDeEstaSemana(x, hoy)), ...hechas], { lunes, hoy }), data, persona.id, lunes);
  const despues = abiertas.filter((x) => !esDeEstaSemana(x, hoy))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
  const [porPreguntar] = carga && !carga.ausencia ? sinTerminarDe(abiertas, hoy, feriados).porPreguntar : [];
  // Una pregunta a la vez.
  const [larga] = !porPreguntar && carga && carga.dias > carga.capacidad ? macrosLargasSinEsfuerzo(data, persona.id, lunes) : [];
  return (
    <article className="cs-persona" data-pieza={persona.id} ref={ref} tabIndex={-1} data-destacable={`persona:${persona.id}`} aria-label={persona.nombre}>
      <header>
        <QuienEs persona={persona} />
        {carga && <Ocupado carga={carga} partes={partes} noViene={dias.filter((d) => d.ausente && !d.feriado).map((d) => d.dia)} />}
        {porPreguntar && <CuantoFalta key={porPreguntar.a.id} x={porPreguntar} onResponder={(x, cuantos) => mutate(mut.decirCuantoFalta({ kind: x.kind, id: x.a.id, dias: cuantos, hoy }))} />}
        {larga && <CuantoAlDia key={larga.id} macro={larga} persona={persona} mutate={mutate} />}
      </header>
      <div className="cs-semana">
        <DiasSemana dias={dias} className="cs-dias-propios" />
        {grupos.length > 0
          ? <CarrilSemana grupos={grupos} persona={persona} dias={dias} onEstado={onEstado}
              saliendo={(c) => !verHechas && c.a.estado === 'hecha' && recien.has(c.a.id)} />
          : <CarrilVacio dias={dias} />}
        {despues.length > 0 && (
          <button type="button" className="btn-quiet cs-mas" aria-expanded={masAdelante} onClick={() => setMasAdelante((v) => !v)}>
            <IconDesplegar aria-hidden="true" /> Más adelante <span className="tnum">{despues.length}</span>
          </button>
        )}
        {masAdelante && (
          <ul className="cs-despues se-arma">
            {despues.map((x) => (
              <li key={`${x.kind}-${x.a.id}`}>
                <button type="button" onClick={() => irA(rutaActividad(x.proyecto.id, x.kind, x.a.id))} title={`Abrir en el plan de ${x.proyecto.nombre}`}>
                  <IconoProyecto proyecto={x.proyecto} size="micro" />
                  <span>{x.a.nombre}</span>
                  <small className="tnum">{x.inicio === x.fin ? fmtCorto(x.inicio) : `${fmtCorto(x.inicio)} al ${fmtCorto(x.fin)}`}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

const CarrilVacio = ({ dias }) => (
  <div className="cs-libre"><CarrilSemana grupos={[]} dias={dias} /><p>Sin actividades esta semana</p></div>
);

export default function CargaSemana({ data, secciones, cargas, mutate }) {
  const hoy = hoyISO();
  const lunes = lunesDe(hoy);
  const [verHechas, setVerHechas] = useState(false);
  const [verComo, setVerComo] = useState(false);
  const [ordenado, setOrdenado] = useState(false);
  const raiz = useRef(null);
  const enOrden = (personas) => (ordenado ? porCarga(personas, (p) => (cargas.get(p.id) ? cargas.get(p.id).dias - cargas.get(p.id).capacidad : -99)) : personas);
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const dias = useMemo(() => diasDe(lunes, hoy, feriados), [feriados, lunes, hoy]);
  const matriz = useMemo(() => matrizCarga(data, [lunes], { desde: desdeCuandoCuenta(hoy) }).get(lunes), [data, hoy, lunes]);
  return (
    <ViewRegion className="cs-region" flush label="Carga de esta semana">
      <div className="cs-cabeza">
        <div className="cs-opciones">
          <Switch label="Hechas" value={verHechas} onChange={setVerHechas} />
          <button type="button" className="btn-quiet cs-ordenar" aria-pressed={ordenado} aria-label="Ordenar por carga" title="Ordenar por carga" onClick={() => setOrdenado((v) => !v)}><IconOrdenar aria-hidden="true" /><span>Por carga</span></button>
        </div>
        <DiasSemana dias={dias} />
      </div>
      <div ref={raiz}>
      <Reacomodo clave={String(ordenado)} raiz={raiz} piezas=".cs-persona" />
      {secciones.map((s) => (
        <section key={s.id} aria-label={s.nombre}>
          {secciones.length > 1 && <div className="cs-grupo"><CabezaGrupo nombre={s.nombre} /></div>}
          {enOrden(s.personas).map((p) => (
            <Persona key={p.id} data={data} persona={p} carga={cargas.get(p.id)} partes={partesDe(matriz?.get(p.id)?.porProyecto, data.proyectos)}
              dias={conAusencias(dias, diasSinVenir(data, p.id, lunes))} hoy={hoy} verHechas={verHechas} feriados={feriados} mutate={mutate} />
          ))}
        </section>
      ))}
      </div>
      <details className="cs-como" onToggle={(e) => setVerComo(e.currentTarget.open)}>
        <summary>Método de cálculo</summary>
        {verComo && <p>Cada actividad suma sus días de trabajo de la semana según su esfuerzo: 5 de 10 cuenta como un día por día. Desde el martes se cuentan solo los días que quedan. Si se cruzan varias, los días se suman. Lo que espera a otra persona no suma. De lo vencido suma lo que se indicó que falta. Solo se mide el Equipo cuantitativo.</p>}
      </details>
    </ViewRegion>
  );
}
