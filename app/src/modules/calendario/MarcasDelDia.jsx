// Feriados y periodos del día elegido, al pie del panel. Se marcan en una sola
// línea ("Cierre del 5 al 9 de enero") que lee las fechas escritas. Antes de
// marcar un feriado se ve lo que hay ese día, y se puede mover. Quitar deja
// "Deshacer".
import { useEffect, useMemo, useState } from 'react';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { Capsula } from '../../components/Piezas.jsx';
import { addDays, esFinDeSemana, feriadoDe, fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { diasEntre, sePuedeMover } from '../../lib/calendario-mover.js';
import { leerDiasDeTexto } from '../../lib/evento-escrito.js';
import { IconAgregar, IconCalendario } from '../../lib/icons.js';
import { periodosDelDia, textoDePeriodo } from '../../lib/periodos.js';

const TIPOS = [{ id: 'periodo', nombre: 'Periodo' }, { id: 'feriado', nombre: 'Feriado' }];
const TOPE_DIAS = 31;

// Los días hábiles que un feriado de varios días deja sin trabajo.
export function diasDelFeriado(data, inicio, fin) {
  const dias = [];
  for (let f = inicio; f <= fin && dias.length < TOPE_DIAS; f = addDays(f, 1)) if (!esFinDeSemana(f) && !feriadoDe(data, f)) dias.push(f);
  return dias;
}

function Formulario({ data, inicial, eventos, onMarcarPeriodo, onMarcarFeriado, onMover, onCerrar }) {
  const [form, setForm] = useState(inicial);
  const leido = useMemo(() => {
    const l = form.id ? null : leerDiasDeTexto(form.nombre, { hoy: hoyISO() });
    return l && l.titulo ? l : null;
  }, [form.id, form.nombre]);
  const usar = () => setForm((f) => ({ ...f, nombre: leido.titulo, inicio: leido.inicio, fin: leido.fin }));
  const fin = form.fin && form.fin >= form.inicio ? form.fin : form.inicio;
  const esFeriado = form.tipo === 'feriado';
  const dias = esFeriado ? diasDelFeriado(data, form.inicio, fin) : [];
  const alli = esFeriado ? eventos.filter((e) => sePuedeMover(e) && dias.some((d) => e.fechaFin === d || (e.sourceKind === 'evento' && e.fechaInicio === d))) : [];
  const valido = Boolean(form.inicio) && (esFeriado ? dias.length > 0 : Boolean(form.nombre.trim()));
  const nombre = (e) => e.titulo;
  const guardar = () => {
    if (esFeriado) onMarcarFeriado(dias, form.nombre);
    else onMarcarPeriodo({ id: form.id, nombre: form.nombre, inicio: form.inicio, fin });
    onCerrar();
  };
  return (
    <form className="cal-periodo-form" aria-label={form.id ? 'Cambiar periodo' : 'Marcar un feriado o periodo'}
      onSubmit={(e) => { e.preventDefault(); if (leido) usar(); else if (valido) guardar(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCerrar(); } }}>
      {!form.id && <div className="cal-marca-tipo" role="group" aria-label="Tipo">
        {TIPOS.map((t) => <button key={t.id} type="button" className="filter-chip" aria-pressed={form.tipo === t.id} onClick={() => setForm({ ...form, tipo: t.id })}>{t.nombre}</button>)}
      </div>}
      <input className="input" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey && leido) { e.preventDefault(); usar(); } }}
        placeholder={esFeriado ? 'Nombre (opcional)' : 'Cierre del 5 al 9 de enero'} aria-label="Nombre" autoFocus maxLength={80} />
      {leido && <button type="button" className="cal-propuesta se-arma" onClick={usar}>
        <span className="sr-only">Usar las fechas escritas: </span>
        <Capsula tipo="fecha" Icon={IconCalendario}>{leido.inicio === leido.fin ? fmtLargo(leido.inicio) : `${fmtCorto(leido.inicio)} al ${fmtLargo(leido.fin)}`}</Capsula>
        <kbd aria-hidden="true"><span className="cal-pista-puntero">Tab</span><span className="cal-pista-tacto">Usar</span></kbd>
      </button>}
      <div className="cal-periodo-fechas">
        <SelectorFecha etiqueta="Desde" valor={form.inicio} onCambio={(v) => v && setForm({ ...form, inicio: v, fin: fin < v ? v : form.fin })} />
        <SelectorFecha etiqueta="Hasta" valor={fin} min={form.inicio} onCambio={(v) => setForm({ ...form, fin: v })} />
      </div>
      {alli.length > 0 && <div className="cal-marca-alli" role="group" aria-label="Lo que hay en esas fechas">
        <span className="micro-label">Lo que hay {dias.length === 1 ? 'ese día' : 'esos días'}</span>
        <ul>{alli.map((e) => <li key={e.id}>
          <span>{nombre(e)}</span>
          <SelectorFecha className="cal-mover" texto="Mover" etiqueta={`Nueva fecha de ${nombre(e)}`} valor={e.fechaFin}
            onCambio={(v) => v && onMover(e, { dias: diasEntre(e.fechaFin, v) })} />
        </li>)}</ul>
      </div>}
      {esFeriado && dias.length === 0 && <small className="cal-form-alert" role="status">Esos días ya no se trabajan</small>}
      <div className="cal-periodo-botones">
        <button type="button" className="cal-feriado-cancel" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="cal-feriado-confirm" disabled={!valido || Boolean(leido)}>{form.id ? 'Guardar' : 'Marcar'}</button>
      </div>
    </form>
  );
}

export default function MarcasDelDia({ data, fecha, soloLectura = false, eventos = [], onMarcarPeriodo, onQuitarPeriodo, onMarcarFeriado, onQuitarFeriado, onMover }) {
  const [form, setForm] = useState(null);
  useEffect(() => { setForm(null); }, [fecha]);
  if (form) return <Formulario data={data} inicial={form} eventos={eventos} onMarcarPeriodo={onMarcarPeriodo} onMarcarFeriado={onMarcarFeriado} onMover={onMover} onCerrar={() => setForm(null)} />;
  const feriado = feriadoDe(data, fecha);
  return (
    <div className="cal-periodo-control">
      {feriado && <div className="cal-feriado-tag" role="group" aria-label={`Feriado del ${fmtLargo(fecha)}`}>
        <span className="cal-feriado-tag-copy">
          <span><strong>Feriado</strong>{feriado.nombre && <em>{feriado.nombre}</em>}</span>
          <small className="tnum">{fmtCorto(fecha)}</small>
        </span>
        {!soloLectura && !feriado.nacional && <button type="button" className="cal-feriado-quitar" onClick={() => onQuitarFeriado(fecha)}>Quitar</button>}
      </div>}
      {periodosDelDia(data, fecha).map((periodo) => (
        <div key={periodo.id} className="cal-periodo-tag" role="group" aria-label={`${periodo.nombre}, ${textoDePeriodo(periodo, fmtLargo)}`}>
          <span className="cal-periodo-tag-copy">
            <span><strong>{periodo.nombre}</strong><small className="tnum">{textoDePeriodo(periodo, fmtCorto)}</small></span>
          </span>
          {!soloLectura && <button type="button" className="cal-feriado-quitar" onClick={() => setForm({ tipo: 'periodo', id: periodo.id, nombre: periodo.nombre, inicio: periodo.inicio, fin: periodo.fin })}>Cambiar</button>}
          {!soloLectura && <button type="button" className="cal-feriado-quitar" onClick={() => onQuitarPeriodo(periodo)}>Quitar</button>}
        </div>
      ))}
      {!soloLectura && <button type="button" className="cal-feriado-trigger" onClick={() => setForm({ tipo: 'periodo', id: null, nombre: '', inicio: fecha, fin: fecha })}>
        <IconAgregar aria-hidden="true" />Marcar un feriado o periodo
      </button>}
    </div>
  );
}
