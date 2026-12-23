// Carga › Esta semana: cada persona con sus actividades sobre los cinco días.
// Arriba, cuántas tiene cada día; debajo, una barra por actividad. Solo lo de
// esta semana y lo vencido; lo que empieza después queda plegado.
import { useEffect, useRef, useState } from 'react';
import { Switch } from '@astryxdesign/core/Switch';
import { useIrA } from '../../app/ir-a.jsx';
import { senalar } from '../../app/llegada.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Avatar, EsfuerzoNivel, ViewRegion } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import {
  addDays, contar, diffDays, ESTADO_LABEL, esfuerzoDeActividadPersona, fmtCorto, fmtDiaSemana, fmtLargo, hoyISO, lunesDe,
  rangoMicro, responsablesDeActividad, ROL_LABEL,
} from '../../lib/domain.js';
import { actividadesAbiertasDe, diasDeLaSemana, esDeEstaSemana } from '../../lib/equipo-semanas.js';
import { IconDesplegar, IconEnCurso, IconHecha, IconPendiente } from '../../lib/icons.js';
import { macrosLargasSinEsfuerzo } from '../../lib/macros-largas.js';
import * as mut from '../../lib/mutators.js';
import { proyectosEnMarcha, rutaActividad } from '../../lib/que-te-toca.js';
import './carga-semana.css';

const ESTADO_ICON = { pendiente: IconPendiente, en_curso: IconEnCurso, hecha: IconHecha };
const fmtDias = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

function hechasDe(data, personaId) {
  const enMarcha = new Map(proyectosEnMarcha(data).map((p) => [p.id, p]));
  return [
    ...data.macros.map((a) => ({ kind: 'macro', a, inicio: a.inicio, fin: a.fin })),
    ...data.micros.map((a) => ({ kind: 'micro', a, ...rangoMicro(a) })),
  ].filter((x) => x.a.estado === 'hecha' && enMarcha.has(x.a.proyectoId) && responsablesDeActividad(x.a).includes(personaId))
    .map((x) => ({ ...x, proyecto: enMarcha.get(x.a.proyectoId) }));
}

// Cuándo es, dicho junto a la barra: lo que no se ve en los cinco días.
function cuando(x, hoy, lunes) {
  if (x.a.estado !== 'hecha' && x.fin < hoy) return { texto: `Debía terminar el ${fmtCorto(x.fin)}`, vencida: true };
  if (x.inicio > addDays(lunes, 4)) return { texto: `Empieza el ${fmtCorto(x.inicio)}` };
  if (x.fin < lunes) return { texto: `Terminó el ${fmtCorto(x.fin)}` };
  return null;
}

function Actividad({ x, persona, hoy, lunes, saliendo, onEstado }) {
  const irA = useIrA();
  const { a, kind, proyecto } = x;
  const Icono = ESTADO_ICON[a.estado] ?? IconPendiente;
  const siguiente = mut.SIGUIENTE_ESTADO[a.estado];
  const nota = cuando(x, hoy, lunes);
  const esfuerzo = esfuerzoDeActividadPersona(a, persona.id);
  const desde = Math.max(0, diffDays(lunes, x.inicio));
  const hasta = Math.min(4, diffDays(lunes, x.fin));
  return (
    <li className={`cs-act ${saliendo ? 'is-saliendo' : ''}`} data-estado={a.estado} style={{ '--p-color': colorPintado(proyecto.color) }}>
      <button
        type="button"
        className={`estado-btn estado-btn--${a.estado}`}
        title={`${ESTADO_LABEL[a.estado]}. Clic para pasar a ${ESTADO_LABEL[siguiente]}`}
        aria-label={`${a.nombre}: ${ESTADO_LABEL[a.estado]}. Cambiar a ${ESTADO_LABEL[siguiente]}`}
        onClick={(e) => { e.currentTarget.dataset.cambio = ''; onEstado(x, siguiente); }}
      >
        <Icono aria-hidden="true" />
      </button>
      <button type="button" className="cs-nombre" onClick={() => irA(rutaActividad(proyecto.id, kind, a.id))} title={`Abrir en el plan de ${proyecto.nombre}`}>
        <span>{a.nombre}</span>
        <small><IconoProyecto proyecto={proyecto} size="micro" /> {proyecto.nombre}</small>
      </button>
      <span className="cs-dias">
        {nota ? <span className="cs-nota tnum" data-vencida={nota.vencida ? '' : undefined}>{nota.texto}</span> : (
          <span
            className="cs-barra"
            role="img"
            aria-label={`Del ${fmtLargo(x.inicio)} al ${fmtLargo(x.fin)}`}
            title={`Del ${fmtCorto(x.inicio)} al ${fmtCorto(x.fin)}`}
            data-viene={x.inicio < lunes ? '' : undefined}
            data-sigue={x.fin > addDays(lunes, 6) ? '' : undefined}
            style={{ gridColumn: `${Math.min(desde, 4) + 1} / ${hasta + 2}` }}
          />
        )}
      </span>
      {/* 5 de 10 es lo normal: solo se dice cuando es otro. */}
      {esfuerzo !== 5 && <EsfuerzoNivel esfuerzo={esfuerzo} />}
    </li>
  );
}

function Persona({ data, persona, carga, hoy, verHechas, mutate }) {
  const lunes = lunesDe(hoy);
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
      const espera = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-slow')) || 0) * 3;
      setTimeout(() => setRecien((s) => { const n = new Set(s); n.delete(x.a.id); return n; }), espera);
    }
    mutate(x.kind === 'macro' ? mut.updMacro(x.a.id, { estado }) : mut.updMicro(x.a.id, { estado }));
  };
  const orden = (a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin);
  const hechas = hechasDe(data, persona.id);
  const abiertas = [
    ...actividadesAbiertasDe(data, persona.id),
    ...hechas.filter((x) => recien.has(x.a.id) || (verHechas && x.fin >= lunes && x.inicio <= addDays(lunes, 6))),
  ].sort(orden);
  const deAhora = abiertas.filter((x) => esDeEstaSemana(x, hoy));
  const despues = abiertas.filter((x) => !esDeEstaSemana(x, hoy));
  const visibles = masAdelante ? [...deAhora, ...despues] : deAhora;
  const sobre = carga && carga.dias > carga.capacidad;
  const largas = sobre ? macrosLargasSinEsfuerzo(data, persona.id, lunes) : [];
  const libre = carga ? carga.capacidad - carga.dias : 0;
  return (
    <article className="cs-persona" ref={ref} tabIndex={-1} data-destacable={`persona:${persona.id}`} aria-label={persona.nombre}>
      <header>
        <span className="cs-quien">
          <Avatar resp={persona} title="" />
          <span><strong>{persona.nombre}</strong>{persona.rol !== 'sin_definir' && <small>{ROL_LABEL[persona.rol]}</small>}</span>
        </span>
        <span className="cs-dias cs-resumen">
          {diasDeLaSemana(data, persona.id, hoy).map((d) => (
            <span key={d.dia} data-hoy={d.esHoy ? '' : undefined} data-feriado={d.feriado ? '' : undefined}
              data-carga={d.feriado ? undefined : d.carga > 1 ? 'sobre' : d.carga > 0 ? 'bien' : 'libre'}
              title={d.feriado ? 'Feriado' : d.actividades.map((a) => a.nombre).join('\n') || 'Sin actividades'}
              aria-label={`${fmtLargo(d.dia)}: ${d.feriado ? 'feriado' : contar(d.actividades.length, 'actividad', 'actividades')}`}>
              <small aria-hidden="true">{fmtDiaSemana(d.dia)} {Number(d.dia.slice(8))}</small>
              <b className="tnum" aria-hidden="true">{d.feriado ? 'Feriado' : d.actividades.length || ''}</b>
            </span>
          ))}
        </span>
        <span className="cs-carga tnum" data-sobre={sobre ? '' : undefined}>
          {carga && <>
            <span><strong>{fmtDias(carga.dias)}</strong> de {fmtDias(carga.capacidad)} días</span>
            <small>{sobre ? `${fmtDias(-libre)} de más` : libre > 0 ? `${fmtDias(libre)} ${libre === 1 ? 'libre' : 'libres'}` : 'Completo'}</small>
          </>}
        </span>
      </header>
      {largas.length > 0 && (
        <p className="cs-pista">
          {largas.map((m) => `"${m.nombre}"`).join(', ')} {largas.length === 1 ? 'cuenta' : 'cuentan'} como jornada completa. Si solo se {largas.length === 1 ? 'sigue' : 'siguen'}, baja su esfuerzo en el Plan.
        </p>
      )}
      {visibles.length > 0 && (
        <ul>
          {visibles.map((x) => (
            <Actividad key={`${x.kind}-${x.a.id}`} x={x} persona={persona} hoy={hoy} lunes={lunes} onEstado={onEstado}
              saliendo={!verHechas && x.a.estado === 'hecha' && recien.has(x.a.id)} />
          ))}
        </ul>
      )}
      {visibles.length === 0 && despues.length === 0 && <p className="cs-vacio">Sin actividades esta semana</p>}
      {despues.length > 0 && (
        <button type="button" className="btn-quiet cs-mas" aria-expanded={masAdelante} onClick={() => setMasAdelante((v) => !v)}>
          <IconDesplegar aria-hidden="true" /> Más adelante <span className="tnum">{despues.length}</span>
        </button>
      )}
    </article>
  );
}

export default function CargaSemana({ data, secciones, cargas, mutate }) {
  const hoy = hoyISO();
  const [verHechas, setVerHechas] = useState(false);
  const [verComo, setVerComo] = useState(false);
  return (
    <ViewRegion className="cs-region" flush label="Carga de esta semana">
      <div className="cs-barra-alta">
        <span>Del {fmtCorto(lunesDe(hoy))} al {fmtCorto(addDays(lunesDe(hoy), 4))}</span>
        <Switch label="Mostrar hechas" value={verHechas} onChange={setVerHechas} />
      </div>
      {secciones.map((s) => (
        <section key={s.id} aria-label={s.nombre}>
          {secciones.length > 1 && <h2 className="cs-grupo">{s.nombre}</h2>}
          {s.personas.map((p) => (
            <Persona key={p.id} data={data} persona={p} carga={cargas.get(p.id)} hoy={hoy} verHechas={verHechas} mutate={mutate} />
          ))}
        </section>
      ))}
      <details className="cs-como" onToggle={(e) => setVerComo(e.currentTarget.open)}>
        <summary>Cómo se calcula</summary>
        {verComo && <p>Cada actividad suma sus días de trabajo de la semana según su esfuerzo: 5 de 10 cuenta como un día por día. Si se cruzan varias, los días se suman. Solo se mide el Equipo cuantitativo.</p>}
      </details>
    </ViewRegion>
  );
}
