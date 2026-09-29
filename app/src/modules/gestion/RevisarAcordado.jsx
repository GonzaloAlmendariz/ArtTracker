// «Revisar lo acordado»: el paso final de la reunión. Cada compromiso de la
// nota es una tarjeta: arriba, la frase tal como se escribió; abajo, cómo
// quedaría en el plan (nombre, dónde va, quién, esfuerzo y fecha). Ninguna
// viene marcada, y solo se crea lo que el dueño marque al registrar.
//
// La fecha se elige en su contexto: una franja del cronograma muestra la fase
// y la macro donde cae, y ni el calendario ni el arrastre dejan salir de ahí.
import { useMemo, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { Selector } from '@astryxdesign/core/Selector';
import { addDays, ESFUERZO_NORMAL, fmtCorto, hoyISO } from '../../lib/domain.js';
import { diasEntre } from '../../lib/schedule-baseline.js';
import { contextoDePropuesta } from '../../lib/acordado.js';
import { DESTINOS_DE_LINEA } from '../../lib/marcas-de-nota.js';
import { acotar, acotarRango, diasHabiles, relativo } from '../../lib/selector-fecha.js';
import { fechaParaNuevaMicro } from '../../lib/sugerencias-plan.js';
import { ContenidoInline } from '../../components/BitacoraFormattedContent.jsx';
import { opcionPersona, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import SelectorEsfuerzo from '../../components/SelectorEsfuerzo.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import FranjaFecha, { fueraDelContexto } from '../../components/FranjaFecha.jsx';
import { Cifras } from '../../components/ui.jsx';
import { IconDesplegar } from '../../lib/icons.js';

const SIN_RESPONSABLE = 'sin-responsable';

// La línea de la nota sin su viñeta ni su casilla.
const sinViñeta = (linea = '') => String(linea).replace(/^\s*[-*]\s+(?:\[[ xX]\]\s+)?/, '');

function MenuDestino({ data, propuesta, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const proyecto = (data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId);
  const macros = (data.macros ?? []).filter((item) => item.proyectoId === propuesta.proyectoId);
  const etapas = proyecto?.etapas ?? [];
  const esMicro = propuesta.tipo === 'micro';
  const macro = macros.find((item) => item.id === propuesta.macroId);
  const etapa = etapas.find((item) => item.id === propuesta.etapaId);
  const titulo = esMicro ? `Micro en ${macro?.nombre ?? 'una macro'}` : `Macro nueva en ${etapa?.nombre ?? 'una fase'}`;
  const elegir = (valor) => { onCambiar(valor); setAbierto(false); };
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      placement="below"
      alignment="start"
      label={`Dónde va ${propuesta.nombre}`}
      closeButtonLabel="Cerrar"
      className="acordado-destino-popover"
      content={abierto ? (
        <div className="acordado-destino-menu">
          <p className="acordado-destino-cab">¿Dónde va «{propuesta.nombre}»?</p>
          {macros.length > 0 && (
            <>
              <p className="acordado-destino-grupo">Selecciona la macro donde irá la micro</p>
              {macros.map((item) => (
                <button key={item.id} type="button" className="acordado-opcion" aria-pressed={esMicro && item.id === propuesta.macroId} onClick={() => elegir(`macro:${item.id}`)}>
                  <i className="acordado-marca" data-tipo="macro" aria-hidden="true" />
                  <b>{item.nombre}</b>
                  {item.inicio && <span className="tnum">{fmtCorto(item.inicio)} al {fmtCorto(item.fin)}</span>}
                </button>
              ))}
            </>
          )}
          {etapas.length > 0 && (
            <>
              <p className="acordado-destino-grupo">{macros.length > 0 ? 'O selecciona la fase donde irá como macro' : 'Selecciona la fase donde irá como macro'}</p>
              {etapas.map((item) => (
                <button key={item.id} type="button" className="acordado-opcion" aria-pressed={!esMicro && item.id === propuesta.etapaId} onClick={() => elegir(`fase:${item.id}`)}>
                  <i className="acordado-marca" data-tipo="fase" aria-hidden="true" />
                  <b>{item.nombre}</b>
                  {item.inicio && <span className="tnum">{fmtCorto(item.inicio)} al {fmtCorto(item.fin)}</span>}
                </button>
              ))}
            </>
          )}
        </div>
      ) : <span />}
    >
      {(trigger) => (
        <button {...trigger} type="button" className="acordado-disparador" aria-label={`Dónde va: ${titulo}`}>
          <i className="acordado-marca" data-tipo={esMicro ? 'micro' : 'nueva'} aria-hidden="true" />
          <span className="acordado-disparador-texto"><b>{titulo}</b><span>{esMicro ? 'Un día' : 'Con su propio rango'}</span></span>
          <IconDesplegar className="acordado-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}

// Nueva fecha para una macro o micro que ya está en el plan: antes y ahora,
// y la fecha se puede corregir. En una macro se mueve su fin; si queda antes
// del inicio, la macro entera se corre con la misma duración.
function TarjetaMover({ data, propuesta, marcada, hoy, onAlternar, onAjustar }) {
  const esMicro = propuesta.kind === 'micro';
  const proyecto = (data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId);
  const antes = propuesta.antes ?? {};
  const cambiarFecha = (valor) => {
    if (!valor || Array.isArray(valor)) return;
    if (esMicro) return onAjustar(propuesta.id, { inicio: valor, fin: valor });
    const duracion = antes.inicio && antes.fin ? diasEntre(antes.inicio, antes.fin) : 0;
    const inicio = antes.inicio && antes.inicio <= valor ? antes.inicio : addDays(valor, -duracion);
    return onAjustar(propuesta.id, { inicio, fin: valor });
  };
  const textoAntes = esMicro ? fmtCorto(antes.inicio) : `${fmtCorto(antes.inicio)} al ${fmtCorto(antes.fin)}`;
  const textoAhora = esMicro ? fmtCorto(propuesta.inicio) : `${fmtCorto(propuesta.inicio)} al ${fmtCorto(propuesta.fin)}`;
  return (
    <li
      className="acordado-tarjeta"
      data-marcada={marcada || undefined}
      style={proyecto?.color ? { '--p-color': proyecto.color } : undefined}
      onClick={(event) => { if (!event.target.closest('button, input, [role="slider"], .acordado-crea')) onAlternar(propuesta.id); }}
    >
      <button
        type="button"
        className="acordado-check"
        aria-pressed={marcada}
        onClick={() => onAlternar(propuesta.id)}
        aria-label={`Mover la fecha de ${propuesta.nombre}`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
      </button>
      <div className="acordado-cuerpo">
        <p className="acordado-frase">
          <span className="acordado-origen">Dicho en la nota de {propuesta.proyectoNombre}</span>
          <ContenidoInline texto={sinViñeta(propuesta.textoLinea)} />
        </p>
        <div className="acordado-crea acordado-mover">
          <p className="acordado-mover-titulo">
            <b>Mover {esMicro ? 'la micro' : 'la macro'} «{propuesta.nombre}»</b>
            <span className="tnum">Antes: {textoAntes}. Ahora: {textoAhora}.</span>
          </p>
          <div className="acordado-fecha">
            <SelectorFecha
              variante="doble"
              etiqueta={esMicro ? `Nuevo día de ${propuesta.nombre}` : `Nuevo fin de ${propuesta.nombre}`}
              valor={esMicro ? propuesta.inicio : propuesta.fin}
              fechaFinal={proyecto?.deadline ?? null}
              detalle={relativo(esMicro ? propuesta.inicio : propuesta.fin, hoy)}
              onCambio={cambiarFecha}
            />
          </div>
        </div>
      </div>
    </li>
  );
}

function Tarjeta({ data, propuesta, propuestas, marcada, hoy, feriados, personas, onAlternar, onAjustar }) {
  if (propuesta.tipo === 'mover') {
    return <TarjetaMover data={data} propuesta={propuesta} marcada={marcada} hoy={hoy} onAlternar={onAlternar} onAjustar={onAjustar} />;
  }
  return <TarjetaNueva data={data} propuesta={propuesta} propuestas={propuestas} marcada={marcada} hoy={hoy} feriados={feriados} personas={personas} onAlternar={onAlternar} onAjustar={onAjustar} />;
}

function TarjetaNueva({ data, propuesta, propuestas, marcada, hoy, feriados, personas, onAlternar, onAjustar }) {
  const esMicro = propuesta.tipo === 'micro';
  const { contexto, fechaFinal } = useMemo(() => contextoDePropuesta(data, propuesta, propuestas), [data, propuesta, propuestas]);
  const sinNombre = !propuesta.nombre.trim();
  const fuera = fueraDelContexto(contexto, propuesta.inicio, propuesta.fin);

  // Cambiar el destino re-ancla la fecha dentro de la macro o la fase nueva.
  const cambiarDestino = (valor) => {
    const [clase, id] = valor.split(':');
    if (clase === 'macro') {
      const destino = (data.macros ?? []).find((item) => item.id === id);
      const limite = destino?.inicio ? { inicio: destino.inicio, fin: destino.fin } : null;
      const dia = propuesta.sinFecha
        ? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === id), hoy) ?? acotar(propuesta.fin, limite)
        : acotar(propuesta.fin, limite);
      return onAjustar(propuesta.id, { tipo: 'micro', macroId: id, etapaId: destino?.etapaId ?? null, dias: 1, inicio: dia, fin: dia });
    }
    const etapa = ((data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)?.etapas ?? []).find((item) => item.id === id);
    // Una micro que pasa a macro arranca con una semana de trabajo.
    const [a, b] = propuesta.inicio === propuesta.fin ? [propuesta.inicio, addDays(propuesta.inicio, 4)] : [propuesta.inicio, propuesta.fin];
    const [inicio, fin] = etapa?.inicio ? acotarRango(a, b, etapa) : [a, b];
    return onAjustar(propuesta.id, { tipo: 'macro', macroId: null, etapaId: id || null, dias: null, inicio, fin });
  };
  const cambiarFecha = (valor) => {
    if (!valor) return;
    if (Array.isArray(valor)) onAjustar(propuesta.id, { inicio: valor[0], fin: valor[1], sinFecha: false });
    else onAjustar(propuesta.id, { inicio: valor, fin: valor, sinFecha: false });
  };
  // Una micro después del fin de su macro la alarga al registrarse: se dice así.
  const alarga = esMicro && fuera && contexto && propuesta.fin > contexto.fin;
  const aviso = alarga ? `Alarga la macro, que terminaba el ${fmtCorto(contexto.fin)}`
    : fuera ? (esMicro ? 'Fuera de la macro' : 'Sale de la fase')
    : propuesta.sinFecha ? 'Sugerida, no se dijo' : null;
  const detalle = esMicro ? relativo(propuesta.fin, hoy) : `${diasHabiles(propuesta.inicio, propuesta.fin, feriados)} días hábiles`;
  const color = (data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)?.color;
  const opcionesPersona = [
    { value: SIN_RESPONSABLE, label: propuesta.responsableColectivo === 'equipo' ? 'Equipo' : 'Sin responsable', detalle: propuesta.responsableColectivo === 'equipo' ? 'Lo asume el equipo del proyecto' : 'Falta decidir quién' },
    ...personas.map((persona) => opcionPersona(persona)),
  ];

  return (
    <li
      className="acordado-tarjeta"
      data-marcada={marcada || undefined}
      style={color ? { '--p-color': color } : undefined}
      onClick={(event) => { if (!sinNombre && !event.target.closest('button, input, [role="slider"], .acordado-crea')) onAlternar(propuesta.id); }}
    >
      <button
        type="button"
        className="acordado-check"
        aria-pressed={marcada && !sinNombre}
        disabled={sinNombre}
        onClick={() => onAlternar(propuesta.id)}
        aria-label={`Agregar al plan: ${propuesta.nombre || 'sin nombre'}`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
      </button>
      <div className="acordado-cuerpo">
        <p className="acordado-frase">
          <span className="acordado-origen">Dicho en la nota de {propuesta.proyectoNombre}</span>
          <ContenidoInline texto={sinViñeta(propuesta.textoLinea)} />
        </p>
        <div className="acordado-crea">
          <input
            className="acordado-nombre"
            value={propuesta.nombre}
            onChange={(event) => onAjustar(propuesta.id, { nombre: event.target.value })}
            aria-label="Nombre en el plan"
            maxLength={120}
          />
          <div className="acordado-controles">
            <MenuDestino data={data} propuesta={propuesta} onCambiar={cambiarDestino} />
            <div className="acordado-persona">
              <Selector
                label={`Responsable de ${propuesta.nombre}`}
                isLabelHidden
                options={opcionesPersona}
                renderOption={renderOpcionTarjeta}
                value={propuesta.responsableId ?? SIN_RESPONSABLE}
                onChange={(valor) => onAjustar(propuesta.id, { responsableId: valor && valor !== SIN_RESPONSABLE ? valor : null })}
              />
            </div>
            <SelectorEsfuerzo
              etiqueta={`Esfuerzo de ${propuesta.nombre}`}
              valor={propuesta.esfuerzo ?? ESFUERZO_NORMAL}
              onCambio={(valor) => onAjustar(propuesta.id, { esfuerzo: valor })}
            />
          </div>
          <div className="acordado-fecha" data-aviso={fuera || propuesta.sinFecha || undefined}>
            <SelectorFecha
              variante="doble"
              etiqueta={esMicro ? `Día de ${propuesta.nombre}` : `Rango de ${propuesta.nombre}`}
              valor={esMicro ? propuesta.fin : null}
              rango={esMicro ? null : [propuesta.inicio, propuesta.fin]}
              contexto={contexto}
              fechaFinal={fechaFinal}
              aviso={aviso}
              detalle={detalle}
              onCambio={cambiarFecha}
            />
            <FranjaFecha
              contexto={contexto}
              valor={esMicro ? propuesta.fin : null}
              rango={esMicro ? null : [propuesta.inicio, propuesta.fin]}
              hoy={hoy}
              feriados={feriados}
              fechaFinal={fechaFinal}
              onCambio={cambiarFecha}
            />
            <div className="acordado-leyenda" aria-hidden="true">
              {esMicro
                ? <span><i className="acordado-ley-marca" />Esta micro, arrástrala</span>
                : <span><i className="acordado-ley-nueva" />Macro nueva, arrástrala</span>}
              {(contexto?.micros ?? []).length > 0 && <span><i className="acordado-ley-punto" />Micros de la macro</span>}
              {(contexto?.otras ?? []).length > 0 && <span><i className="acordado-ley-punto" data-otra />Otras propuestas</span>}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

// «Para seguir» (plan de notas, 29 sep): cada línea en prosa con su destino.
// El texto no cambia; al registrar se le agrega la marca del destino.
export function ParaSeguir({ data, lineas, onDestino, sinPlan = false, onEfecto = null }) {
  const nombre = (id) => (data.proyectos ?? []).find((proyecto) => proyecto.id === id)?.nombre ?? '';
  const proyectos = [...new Set(lineas.map((linea) => linea.proyectoId))];
  return (
    <section className="acordado-seguir" aria-label="Para seguir">
      <header>
        <strong>Para seguir</strong>
        <small>Elige qué es cada línea. Los compromisos y lo que esperas de otros van a Seguimiento, al calendario y a la próxima reunión.</small>
      </header>
      {proyectos.map((proyectoId) => (
        <div key={proyectoId} className="acordado-seguir-proyecto">
          <span className="micro-label">{nombre(proyectoId)}</span>
          <ul>
            {lineas.filter((linea) => linea.proyectoId === proyectoId).map((linea) => (
              <li key={linea.id} data-destino={linea.destino}>
                <select className="input" value={linea.destino} aria-label={`Qué es: ${linea.texto.slice(0, 60)}`}
                  onChange={(evento) => onDestino(linea.id, evento.target.value)}>
                  {DESTINOS_DE_LINEA.filter((destino) => !sinPlan || destino.id !== 'plan').map((destino) => <option key={destino.id} value={destino.id}>{destino.etiqueta}</option>)}
                </select>
                <span className="acordado-seguir-texto">
                  <span className="acordado-seguir-linea"><ContenidoInline texto={sinViñeta(linea.linea)} /></span>
                  {onEfecto && linea.efectos?.map((efecto) => (
                    <label key={efecto.id} className="acordado-seguir-efecto">
                      <input type="checkbox" checked={efecto.marcado} onChange={() => onEfecto(efecto.id)} />
                      {efecto.texto}
                    </label>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default function RevisarAcordado({ data, propuestas, marcadas, onAlternar, onAjustar, lineas = [], onDestino = () => {}, onEfecto = null }) {
  const hoy = hoyISO();
  const personas = (data.responsables ?? []).filter((persona) => persona.estado !== 'inactivo' && persona.estado !== 'retirado');
  const feriados = useMemo(() => new Set((data.feriados ?? []).map((f) => f.fecha)), [data.feriados]);
  const aPlan = propuestas.filter((p) => marcadas.has(p.id) && p.nombre.trim());
  const micros = aPlan.filter((p) => p.tipo === 'micro').length;
  const movidas = aPlan.filter((p) => p.tipo === 'mover').length;
  const macrosNuevas = aPlan.length - micros - movidas;
  return (
    <section className="acordado" aria-label="Revisar lo acordado">
      <header className="acordado-head">
        <span className="micro-label">Revisar lo acordado</span>
        <p>Confirma qué es cada línea y, si algo va al plan, márcalo y ajústalo; lo demás queda solo en la nota.</p>
        <Cifras items={[
          lineas.length > 0 && { valor: lineas.filter((l) => ['compromiso', 'esperando'].includes(l.destino)).length, etiqueta: 'para seguir' },
          { valor: propuestas.length, etiqueta: propuestas.length === 1 ? 'propuesta al plan' : 'propuestas al plan' },
          { valor: aPlan.length, etiqueta: aPlan.length === 1 ? 'irá al plan' : 'irán al plan' },
          micros > 0 && { valor: micros, etiqueta: micros === 1 ? 'micro' : 'micros' },
          macrosNuevas > 0 && { valor: macrosNuevas, etiqueta: macrosNuevas === 1 ? 'macro nueva' : 'macros nuevas' },
          movidas > 0 && { valor: movidas, etiqueta: movidas === 1 ? 'fecha movida' : 'fechas movidas' },
        ]} />
      </header>
      {lineas.length > 0 && <ParaSeguir data={data} lineas={lineas} onDestino={onDestino} onEfecto={onEfecto} />}
      {propuestas.length > 0 && lineas.length > 0 && <p className="acordado-seguir-plan micro-label">Al plan</p>}
      <ul className="acordado-lista">
        {propuestas.map((propuesta) => (
          <Tarjeta
            key={propuesta.id}
            data={data}
            propuesta={propuesta}
            propuestas={propuestas}
            marcada={marcadas.has(propuesta.id)}
            hoy={hoy}
            feriados={feriados}
            personas={personas}
            onAlternar={onAlternar}
            onAjustar={onAjustar}
          />
        ))}
      </ul>
    </section>
  );
}
