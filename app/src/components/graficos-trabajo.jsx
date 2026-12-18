// Gráficos del trabajo (versión 2, tanda 11): el camino de un entregable, el
// ritmo semanal de una persona y la carga del equipo. Van aparte de
// graficos.jsx para no mezclarse con el catálogo de la cartera; siguen su
// misma receta: HTML y CSS con los tokens de datos, sin librerías, con una
// tabla para lectores de pantalla, la cifra en palabras y sin animación.
// Los datos salen de lib/graficos-trabajo.js.
import { diffDays, fmtCorto } from '../lib/domain.js';
import './graficos-trabajo.css';

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const dias = (n) => contar(n, 'día', 'días');
const decimal = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

function TablaOculta({ titulo, columnas, filas }) {
  return (
    <table className="sr-only">
      <caption>{titulo}</caption>
      <thead><tr>{columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>
        {filas.map((fila, i) => (
          <tr key={i}>{fila.map((celda, j) => (j === 0 ? <th key={j} scope="row">{celda}</th> : <td key={j}>{celda}</td>))}</tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Camino de un entregable ─────────────────────────────────────────────────
export const TRAMOS_CAMINO = Object.freeze({
  elaboracion: 'En elaboración',
  revision: 'En revisión',
  correccion: 'En corrección',
  visto_bueno: 'Con visto bueno',
});

// camino: caminoDeEntregable(data, entregable, hoy)
export function CaminoEntregable({ camino, nombre, className = '' }) {
  if (!camino || !camino.tramos.length) return null;
  const total = Math.max(1, diffDays(camino.desde, camino.hasta));
  const pct = (fecha) => Math.min(100, Math.max(0, (diffDays(camino.desde, fecha) / total) * 100));
  const pos = (fecha) => `${pct(fecha)}%`;
  // Una etiqueta junto a un borde se alinea hacia adentro para no salirse.
  const borde = (fecha) => (pct(fecha) < 5 ? 'inicio' : pct(fecha) > 95 ? 'fin' : undefined);
  const ancho = (t) => `${Math.max(0.8, (Math.max(diffDays(t.desde, t.hasta), 0.5) / total) * 100)}%`;
  const versiones = camino.marcas.filter((m) => m.tipo === 'version');
  const pactada = camino.marcas.find((m) => m.tipo === 'pactada');
  const usados = Object.keys(TRAMOS_CAMINO).filter((tipo) => camino.dias[tipo] > 0);
  const resumen = `${nombre ? `${nombre}: ` : ''}${usados.map((tipo) => `${TRAMOS_CAMINO[tipo].toLowerCase()} ${dias(camino.dias[tipo])}`).join(', ')}; ${contar(camino.versiones, 'versión', 'versiones')}.`;
  return (
    <figure className={`camino ${className}`.trim()}>
      <figcaption className="micro-label">Camino</figcaption>
      <div className="camino-pista" role="img" aria-label={resumen}>
        {camino.tramos.map((t, i) => (
          <span
            key={`${t.tipo}-${i}`}
            className="camino-tramo"
            data-tipo={t.tipo}
            data-abierto={t.abierto || undefined}
            style={{ left: pos(t.desde), width: ancho(t) }}
            title={`${TRAMOS_CAMINO[t.tipo]}: del ${fmtCorto(t.desde)} al ${fmtCorto(t.hasta)}${t.abierto ? ' (sigue)' : ''}, ${dias(t.dias)}`}
          />
        ))}
        {pactada && (
          <span className="camino-marca is-pactada" style={{ left: pos(pactada.fecha) }} title={`Fecha pactada: ${fmtCorto(pactada.fecha)}`} />
        )}
        {camino.hoy && <span className="camino-marca is-hoy" style={{ left: pos(camino.hoy) }} title="Hoy" />}
      </div>
      <div className="camino-versiones" aria-hidden="true">
        {versiones.map((v) => (
          <span key={v.n} className="camino-version" data-borde={borde(v.fecha)} style={{ left: pos(v.fecha) }} title={`Versión ${v.n}: ${fmtCorto(v.fecha)}`}>V{v.n}</span>
        ))}
        {camino.hoy && camino.hoy !== camino.hasta && versiones.every((v) => Math.abs(pct(v.fecha) - pct(camino.hoy)) > 8) && (
          <span className="camino-version is-hoy" data-borde={borde(camino.hoy)} style={{ left: pos(camino.hoy) }}>Hoy</span>
        )}
      </div>
      <div className="camino-ejes tnum" aria-hidden="true">
        <span>{fmtCorto(camino.desde)}</span>
        <span>{camino.hoy === camino.hasta ? 'Hoy' : fmtCorto(camino.hasta)}</span>
      </div>
      <ul className="camino-leyenda" aria-hidden="true">
        {usados.map((tipo) => (
          <li key={tipo}><i data-tipo={tipo} />{TRAMOS_CAMINO[tipo]} <span className="tnum">{dias(camino.dias[tipo])}</span></li>
        ))}
        {pactada && <li><i className="is-pactada" />Fecha pactada <span className="tnum">{fmtCorto(pactada.fecha)}</span></li>}
      </ul>
      <TablaOculta
        titulo={`Camino${nombre ? ` de ${nombre}` : ''}`}
        columnas={['Tramo', 'Desde', 'Hasta', 'Días']}
        filas={camino.tramos.map((t) => [TRAMOS_CAMINO[t.tipo], fmtCorto(t.desde), t.abierto ? 'Sigue' : fmtCorto(t.hasta), t.dias])}
      />
    </figure>
  );
}

// ── Ritmo semanal de una persona ────────────────────────────────────────────
const SERIES_RITMO = Object.freeze([
  { id: 'versiones', nombre: 'Versiones enviadas' },
  { id: 'actividades', nombre: 'Actividades hechas' },
]);

// ritmo: ritmoSemanal(data, personaId, hoy)
export function RitmoSemanal({ ritmo, titulo = 'Tu ritmo semanal', quien = null, className = '' }) {
  if (!ritmo) return null;
  const alto = Math.max(1, ritmo.mejor);
  const actual = ritmo.semanas.at(-1);
  const anteriores = ritmo.semanas.length - 1;
  const frase = ritmo.total === 0
    ? 'Aún no hay versiones enviadas ni actividades hechas en estas semanas.'
    : `${actual.total === 0 ? 'Nada terminado aún esta semana' : `${contar(actual.total, 'terminada', 'terminadas')} esta semana`}${
      // «0 por semana en promedio» era un cero de relleno (18 dic): sin
      // nada en las semanas anteriores, la frase termina en lo de esta.
      ritmo.promedio > 0 ? `; ${decimal(ritmo.promedio)} por semana en promedio en las ${anteriores} anteriores` : ', la primera en estas semanas'}.`;
  return (
    <section className={`ritmo ${className}`.trim()} aria-label={quien ? `Ritmo semanal de ${quien}` : titulo}>
      <h3 className="micro-label">{titulo}</h3>
      <p className="ritmo-frase">{frase}</p>
      {ritmo.total > 0 && (
        <>
          <div className="ritmo-columnas" aria-hidden="true">
            {ritmo.semanas.map((s, i) => (
              <div key={s.lunes} className="ritmo-col" data-actual={s.actual || undefined}
                title={`Semana del ${fmtCorto(s.lunes)}: ${contar(s.versiones, 'versión enviada', 'versiones enviadas')}, ${contar(s.actividades, 'actividad hecha', 'actividades hechas')}`}>
                <span className="ritmo-total tnum">{s.total || ''}</span>
                <div className="ritmo-pista">
                  <div className="ritmo-pila" style={{ height: `${(s.total / alto) * 100}%` }}>
                    {SERIES_RITMO.filter((serie) => s[serie.id] > 0).map((serie) => (
                      <span key={serie.id} data-serie={serie.id} style={{ flexGrow: s[serie.id] }} />
                    ))}
                  </div>
                </div>
                {/* Una fecha cada dos semanas, para que no se encimen. */}
                <span className="ritmo-etiqueta tnum">{s.actual ? 'Esta' : (anteriores - i) % 2 === 0 ? fmtCorto(s.lunes) : ''}</span>
              </div>
            ))}
          </div>
          <ul className="ritmo-leyenda" aria-hidden="true">
            {SERIES_RITMO.map((serie) => <li key={serie.id}><i data-serie={serie.id} />{serie.nombre}</li>)}
          </ul>
          <TablaOculta
            titulo={quien ? `Ritmo semanal de ${quien}` : titulo}
            columnas={['Semana', ...SERIES_RITMO.map((s) => s.nombre)]}
            filas={ritmo.semanas.map((s) => [`Semana del ${fmtCorto(s.lunes)}`, s.versiones, s.actividades])}
          />
        </>
      )}
    </section>
  );
}

// ── Carga del equipo (coordinación) ─────────────────────────────────────────
// Cada celda: los días de trabajo de esa persona en esa semana, con el tono
// del secuencial según cuánto de su capacidad ocupa; si la pasa, tono de
// aviso, icono y la palabra.
const nivelDeUso = (c) => (c.sobre ? 'sobre' : c.dias === 0 ? '0' : c.uso < 0.4 ? '1' : c.uso < 0.75 ? '2' : '3');

// carga: cargaDelEquipo(data, hoy)
export function CargaEquipo({ carga, onPersona = null, className = '' }) {
  if (!carga) return null;
  const conSobre = carga.personas.filter((p) => p.sobre > 0);
  const frase = !carga.personas.length
    ? 'No hay personas activas en el equipo.'
    : conSobre.length
      ? `${contar(conSobre.length, 'persona pasa', 'personas pasan')} su capacidad en alguna de las próximas ${carga.semanas.length} semanas: ${conSobre.map((p) => p.nombre).join(', ')}.`
      : `Nadie pasa su capacidad en las próximas ${carga.semanas.length} semanas.`;
  return (
    <section className={`carga-equipo ${className}`.trim()} aria-label="Carga del equipo">
      <h3 className="micro-label">Carga del equipo</h3>
      <p className="ritmo-frase">{frase}</p>
      {carga.personas.length > 0 && (
        <div className="carga-equipo-tabla" role="table" aria-label="Días de trabajo por persona y semana" style={{ "--carga-semanas": carga.semanas.length }}>
          <div className="carga-equipo-fila is-cabeza" role="row">
            <span role="columnheader" className="carga-equipo-persona">Persona</span>
            {carga.semanas.map((l, i) => (
              <span key={l} role="columnheader" className="carga-equipo-semana tnum">{i === 0 ? 'Esta semana' : fmtCorto(l)}</span>
            ))}
          </div>
          {carga.personas.map((p) => (
            <div key={p.id} className="carga-equipo-fila" role="row">
              <span role="rowheader" className="carga-equipo-persona">
                {onPersona ? <button type="button" className="btn-quiet" onClick={() => onPersona(p.id)}>{p.nombre}</button> : p.nombre}
              </span>
              {p.celdas.map((c) => (
                <span key={c.lunes} role="cell" className="carga-equipo-celda tnum" data-nivel={nivelDeUso(c)}
                  title={`${p.nombre}, semana del ${fmtCorto(c.lunes)}: ${decimal(c.dias)} de ${decimal(c.capacidad)} días`}>
                  {c.dias > 0 ? `${decimal(c.dias)} d` : '—'}
                  {c.sobre && <span className="carga-equipo-sobre">Sobre</span>}
                  <span className="sr-only">{`, de ${decimal(c.capacidad)} días que tiene${c.sobre ? ', pasa su capacidad' : ''}`}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
      <ul className="ritmo-leyenda" aria-hidden="true">
        <li><i data-nivel="1" />Poco</li>
        <li><i data-nivel="2" />A media capacidad</li>
        <li><i data-nivel="3" />Llena o casi</li>
        <li><i data-nivel="sobre" />Pasa su capacidad</li>
      </ul>
    </section>
  );
}
