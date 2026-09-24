import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import { textoPlano } from '../lib/bitacora-format.js';
import * as mut from '../lib/mutators.js';
import {
  IconAbrir, IconBandera, IconCalendario, IconParticipantes,
} from '../lib/icons.js';
import { ChipTipo } from './ui.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './seguimiento-bitacora.css';

const ESTADOS = {
  requiere_accion: 'Requiere acción',
  en_seguimiento: 'En seguimiento',
  resuelto: 'Resuelto',
  registrado: 'Registrado',
};
const estadoDe = (entrada) => entrada.seguimientoEstado ??
  (entrada.tipo === 'dificultad' ? 'requiere_accion' : 'registrado');

export default function SeguimientoBitacora({ data, entradas, mutate, abrirProyecto, entradaSeleccionadaId = null }) {
  const [verResueltos, setVerResueltos] = useState(false);
  const listaRef = useRef(null);
  const hoy = hoyISO();
  const resumen = useMemo(() => {
    const enriquecidas = entradas.map((e) => ({ ...e, estadoReal: estadoDe(e) }));
    return {
      abiertas: enriquecidas.filter((e) => ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal)).length,
      vencidas: enriquecidas.filter((e) => ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal) && e.seguimientoFecha && e.seguimientoFecha < hoy).length,
      resueltas: enriquecidas.filter((e) => e.estadoReal === 'resuelto').length,
    };
  }, [entradas, hoy]);

  const asuntos = useMemo(() => entradas
    .map((e) => ({ ...e, estadoReal: estadoDe(e) }))
    .filter((e) => verResueltos ? e.estadoReal === 'resuelto' : ['requiere_accion', 'en_seguimiento'].includes(e.estadoReal))
    .sort((a, b) => {
      const fechaA = a.seguimientoFecha ?? '9999-12-31';
      const fechaB = b.seguimientoFecha ?? '9999-12-31';
      return fechaA.localeCompare(fechaB) || b.fecha.localeCompare(a.fecha);
    }), [entradas, verResueltos]);

  const actualizar = (id, patch) => mutate(mut.updEntrada(id, patch));

  useEffect(() => {
    if (!entradaSeleccionadaId) return;
    const entrada = entradas.find((item) => item.id === entradaSeleccionadaId);
    if (!entrada) return;
    setVerResueltos(estadoDe(entrada) === 'resuelto');
  }, [entradaSeleccionadaId, entradas]);

  useEffect(() => {
    if (!entradaSeleccionadaId) return;
    const frame = requestAnimationFrame(() => {
      const objetivo = [...(listaRef.current?.querySelectorAll('[data-entrada-id]') ?? [])]
        .find((elemento) => elemento.dataset.entradaId === entradaSeleccionadaId);
      objetivo?.scrollIntoView({ block: 'nearest' });
      objetivo?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [asuntos, entradaSeleccionadaId]);

  return (
    <aside className="seguimiento-panel panel" aria-label="Seguimiento de la bitácora">
      <header className="seguimiento-head">
        <div>
          <span className="micro-label">Control de asuntos</span>
          <h2 className="section-title">Seguimiento abierto</h2>
        </div>
        <span className={`seguimiento-total tnum ${resumen.vencidas ? 'is-alerta' : ''}`}>{resumen.abiertas}</span>
      </header>
      <div className="seguimiento-metricas">
        <span><strong className="tnum">{resumen.abiertas}</strong> abiertos</span>
        <span className={resumen.vencidas ? 'is-alerta' : ''}><strong className="tnum">{resumen.vencidas}</strong> vencidos</span>
        <button onClick={() => setVerResueltos((v) => !v)} aria-pressed={verResueltos}>
          <strong className="tnum">{resumen.resueltas}</strong> {verResueltos ? 'ver abiertos' : 'resueltos'}
        </button>
      </div>

      <div className="seguimiento-lista" ref={listaRef}>
        {asuntos.map((entrada) => {
          const proyecto = data.proyectos.find((p) => p.id === entrada.proyectoId);
          const vencida = entrada.seguimientoFecha && entrada.seguimientoFecha < hoy && entrada.estadoReal !== 'resuelto';
          const textoResumen = textoPlano(entrada.texto, { unaLinea: true });
          return (
            <article
              key={entrada.id}
              data-entrada-id={entrada.id}
              tabIndex={entrada.id === entradaSeleccionadaId ? -1 : undefined}
              aria-current={entrada.id === entradaSeleccionadaId ? 'true' : undefined}
              className={`seguimiento-fila ${vencida ? 'is-vencida' : ''} ${entrada.id === entradaSeleccionadaId ? 'is-causal' : ''}`}
            >
              <div className="seguimiento-fila-asunto">
                <header>
                  <ChipTipo tipo={entrada.tipo} />
                  {proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} />}
                  {vencida && (
                    <span className="seguimiento-vencida-chip" title={`Revisión comprometida para el ${fmtCorto(entrada.seguimientoFecha)}`}>
                      Vencido
                    </span>
                  )}
                  <time dateTime={entrada.fecha} title={`Registrado el ${fmtCorto(entrada.fecha)}`}>{fmtCorto(entrada.fecha)}</time>
                </header>
                {/* Fila compacta: el texto se recorta a dos líneas, pero nunca
                    aparece `**` ni `- [ ]` en pantalla. */}
                <p title={textoResumen}>{textoResumen}</p>
              </div>
              <label className="seguimiento-campo" title="Estado del seguimiento">
                <IconBandera aria-hidden="true" />
                <select value={entrada.estadoReal} onChange={(e) => actualizar(entrada.id, { seguimientoEstado: e.target.value })}
                  aria-label={`Estado de seguimiento: ${textoResumen}`}>
                  {Object.entries(ESTADOS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <label className="seguimiento-campo" title="Responsable del seguimiento">
                <IconParticipantes aria-hidden="true" />
                <select value={entrada.seguimientoResponsableId ?? ''}
                  onChange={(e) => actualizar(entrada.id, { seguimientoResponsableId: e.target.value || null })}
                  aria-label={`Responsable de seguimiento: ${textoResumen}`}>
                  <option value="">Sin responsable</option>
                  {data.responsables.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select>
              </label>
              <label className={`seguimiento-campo ${vencida ? 'is-vencida' : ''}`} title="Próxima revisión">
                <IconCalendario aria-hidden="true" />
                <input type="date" value={entrada.seguimientoFecha ?? ''}
                  onChange={(e) => actualizar(entrada.id, { seguimientoFecha: e.target.value || null })}
                  aria-label={`Fecha de seguimiento: ${textoResumen}`} />
              </label>
              <span className="seguimiento-fila-accion">
                {proyecto && <button className="seguimiento-abrir" onClick={() => abrirProyecto(proyecto.id)}>
                  Abrir proyecto <IconAbrir aria-hidden="true" />
                </button>}
              </span>
            </article>
          );
        })}
        {asuntos.length === 0 && <div className="seguimiento-vacio">
          <IconBandera aria-hidden="true" />
          <strong>{verResueltos ? 'Aún no hay asuntos resueltos' : 'No hay asuntos abiertos'}</strong>
          <p>{verResueltos ? 'Los asuntos cerrados quedarán disponibles aquí.' : 'Las dificultades nuevas aparecerán automáticamente para su seguimiento.'}</p>
        </div>}
      </div>
    </aside>
  );
}
