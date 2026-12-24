// Fechas del equipo en el teléfono (dueño, 23 dic): abre como lista de días, y
// el cronograma queda a un toque. La elección se recuerda en el teléfono.
import { useMemo, useState } from 'react';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import TareaDelEquipo from '../../components/TareaDelEquipo.jsx';
import { fmtCorto, hoyISO, nombresDeFeriados, parseISO } from '../../lib/domain.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { fechasPorDia } from '../../lib/mis-fechas.js';
import './mis-fechas.css';

const CLAVE = 'arttracker.fechas-telefono.v1';
export const VISTAS_FECHAS = [{ id: 'dias', label: 'Por días' }, { id: 'cronograma', label: 'Cronograma' }];
const QUE = { empieza: 'Empieza', termina: 'Termina', dia: 'Empieza y termina', entrega: 'Entrega' };
const DIA = new Intl.DateTimeFormat('es-PE', { weekday: 'short' });
const MES = new Intl.DateTimeFormat('es-PE', { month: 'short' });
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1).replace('.', '');

export function useVistaDeFechas() {
  const [vista, setVista] = useState(() => { try { return localStorage.getItem(CLAVE) === 'cronograma' ? 'cronograma' : 'dias'; } catch { return 'dias'; } });
  const cambiar = (v) => { try { localStorage.setItem(CLAVE, v); } catch { /* sin almacenamiento */ } setVista(v); };
  return [vista, cambiar];
}

export default function MisFechas({ data, personaId, navegar }) {
  const hoy = hoyISO();
  const { atrasado, dias } = useMemo(() => fechasPorDia(data, personaId, hoy), [data, personaId, hoy]);
  const feriados = useMemo(() => nombresDeFeriados(data), [data]);
  const [tarea, setTarea] = useState(null);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const fila = (x, conFecha = false) => {
    const proyecto = proyectoDe(x.proyectoId);
    return (
      <li key={x.clave} style={{ '--p-color': colorPintado(proyecto?.color) }}>
        <button type="button" onClick={() => (x.tarea ? setTarea(x.tarea) : navegar?.(x.ruta))}>
          <strong>{x.nombre}</strong>
          <span className="tnum">{conFecha ? `${x.que === 'entrega' ? 'Debía entregarse' : 'Debía terminar'} el ${fmtCorto(x.fecha)}` : QUE[x.que]}</span>
          {x.detalle && <span className="mis-fechas-detalle">{x.detalle}</span>}
          <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />
        </button>
      </li>
    );
  };
  return (
    <section className="panel mis-fechas" aria-label="Fechas propias por día">
      {tarea && <TareaDelEquipo clave={tarea} personaId={personaId} navegar={navegar} onCerrar={() => setTarea(null)} />}
      {atrasado.length > 0 && (
        <div className="mis-fechas-dia" data-atrasado="">
          <h2>Atrasado</h2>
          <ul>{atrasado.map((x) => fila(x, true))}</ul>
        </div>
      )}
      {dias.map((d) => {
        if (d.desde) {
          return <p key={d.desde} className="mis-fechas-sin tnum">{d.desde === d.hasta ? `${mayuscula(fmtCorto(d.desde))}, sin cambios` : `Del ${fmtCorto(d.desde)} al ${fmtCorto(d.hasta)}, sin cambios`}</p>;
        }
        const fecha = parseISO(d.fecha);
        const feriado = feriados.get(d.fecha);
        return (
          <div key={d.fecha} className="mis-fechas-dia" data-hoy={d.fecha === hoy ? '' : undefined}>
            <h2><time dateTime={d.fecha}><span>{d.fecha === hoy ? 'Hoy' : mayuscula(DIA.format(fecha))}</span><b className="tnum">{fecha.getDate()}</b><span>{MES.format(fecha).replace('.', '')}</span></time></h2>
            <ul>
              {feriado && <li className="mis-fechas-nada">Feriado: {feriado}</li>}
              {d.filas.map((x) => fila(x))}
              {!d.filas.length && !feriado && <li className="mis-fechas-nada">Nada empieza ni termina</li>}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
