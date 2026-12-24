// El reporte de una persona, como lo lee coordinación (dueño, 24 dic): primero
// lo que está en espera, y en cada tarea lo que se puede hacer con ella.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import Indicadores from './Indicadores.jsx';
import PedirPorChat, { textoDelPedido, useCanalDe } from './PedirPorChat.jsx';
import { MarcaEstado } from './Estado.jsx';
import { Avatar } from './ui.jsx';
import { FechaRapida, useCierreRapido } from './CierreRapido.jsx';
import { bloqueoFinalizacionActividad, fmtCorto, responsablesDeActividad } from '../lib/domain.js';
import { partesDelExtra, reporteRecibido, ultimosReportes } from '../lib/filas-del-reporte.js';
import { partesDeEspera } from '../lib/reporte-en-frase.js';
import { conDia, deIso } from '../lib/notas-plan/dias.js';
import { nombreCorto } from '../lib/team-management.js';
import { pasosDelProducto } from '../lib/pasos-del-producto.js';
import { actividadAvisada } from '../lib/que-te-toca.js';
import { rondaAbierta } from '../lib/revision.js';
import { IconActual, IconAgregar, IconSecReporte } from '../lib/icons.js';
import { ICONO_DEL_AVANCE } from './iconos-del-reporte.js';
import '../modules/equipo/reporte-en-frase.css';

const lista = (v) => (Array.isArray(v) ? v : []);

// La actividad del plan detrás de una tarea reportada, como fila de Hoy.
function comoFila(data, tarea) {
  const [tipo, id] = String(tarea.clave).split(/:(.*)/s);
  const a = tipo === 'macro' || tipo === 'micro' ? lista(data[`${tipo}s`]).find((x) => x.id === id) : null;
  if (!a) return null;
  return {
    clave: tarea.clave, tipo: 'actividad', titulo: a.nombre, proyectoId: a.proyectoId, grupo: 'hoy', fecha: a.fin ?? a.fecha ?? null,
    actividad: a, avisada: actividadAvisada(a), responsableIds: responsablesDeActividad(a),
    lote: { tipo, id, inicio: a.inicio ?? null, entregablesPendientes: bloqueoFinalizacionActividad(data, tipo, id).pendientes.length },
  };
}

// La versión que está por revisar en esa tarea, si la hay.
function porRevisar(data, fila) {
  const proyecto = fila && data.proyectos.find((p) => p.id === fila.proyectoId);
  const { tipo, id } = fila?.lote ?? {};
  const e = lista(proyecto?.entregables).find((x) => rondaAbierta(x)
    && (x[`${tipo}Id`] === id || (tipo === 'micro' && pasosDelProducto(data, proyecto.id, x).some((mi) => mi.id === id))));
  return e ? rondaAbierta(e).n : null;
}

function Tarea({ data, tarea, ctl, hoy, irA }) {
  const [pidiendo, setPidiendo] = useState(false);
  const [pedida, setPedida] = useState(false);
  const fila = comoFila(data, tarea);
  const proyecto = data.proyectos.find((p) => p.id === tarea.proyectoId) ?? null;
  const espera = tarea.avance === 'trabada' ? partesDeEspera(tarea.nota, data.responsables) : null;
  const persona = espera?.persona ?? null;
  const conversacion = useCanalDe(persona?.id);
  const cerrada = fila?.actividad.estado === 'hecha';
  const version = tarea.avance === 'terminada' && !cerrada ? porRevisar(data, fila) : null;
  const editable = fila && !cerrada && !ctl.soloLectura;
  const enFila = ctl.enFila?.clave === tarea.clave;
  const mover = editable && ['trabada', 'reprogramada'].includes(tarea.avance);
  const cerrar = editable && tarea.avance === 'terminada' && !version;
  return (
    <li className="reporte-fila">
      <div className="reporte-fila-texto">
        <strong>{tarea.titulo}</strong>
        {version && <span>Versión {version}, por revisar</span>}
        {tarea.nuevaFecha && <span className="reporte-nota">Pasa al {conDia(deIso(tarea.nuevaFecha))}</span>}
        {tarea.nota && <span className="reporte-nota">{tarea.nota}</span>}
        {proyecto && <span>{proyecto.nombre}</span>}
      </div>
      {cerrada && tarea.avance === 'terminada' && <MarcaEstado tono="hecho">Cerrada en el plan</MarcaEstado>}
      {!enFila && !pidiendo && (conversacion || mover || cerrar || version) && (
        <div className="reporte-acciones reporte-fila-ancha">
          {conversacion && (pedida
            ? <span className="reporte-pedida"><IconActual aria-hidden="true" />Pedido por el chat</span>
            : <Button label={`Pedírselo a ${nombreCorto(persona, data.responsables)}`} variant="secondary" size="sm" onClick={() => setPidiendo(true)} />)}
          {version && <Button label="Revisar" variant="secondary" size="sm" onClick={() => irA('/panorama/revisiones')} />}
          {cerrar && <Button label="Cerrar en el plan" variant="secondary" size="sm" onClick={() => ctl.cerrar(fila)} />}
          {cerrar && fila.avisada && <Button label="Todavía falta" variant="ghost" size="sm" onClick={() => ctl.setEnFila({ clave: fila.clave, modo: 'falta', falta: '' })} />}
          {mover && <Button label="Mover la fecha" variant={conversacion ? 'ghost' : 'secondary'} size="sm" onClick={() => ctl.abrirMover(fila)} />}
        </div>
      )}
      {fila && <div className="reporte-fila-ancha reporte-fecha"><FechaRapida item={fila} ctl={ctl} hoy={hoy} /></div>}
      {pidiendo && conversacion && (
        <PedirPorChat persona={persona} conversacion={conversacion}
          inicial={textoDelPedido({ falta: espera.que, tarea: tarea.titulo, proyecto: proyecto?.nombre })}
          onListo={() => { setPidiendo(false); setPedida(true); }} onCancelar={() => setPidiendo(false)} />
      )}
    </li>
  );
}

export function ReporteRecibido({ data, hoy, reporte, persona, navegar, onClose }) {
  const ctl = useCierreRapido({ data, hoy });
  const grupos = useMemo(() => reporteRecibido(reporte), [reporte]);
  const nombreDe = (id) => data.proyectos.find((p) => p.id === id)?.nombre ?? null;
  const extras = lista(reporte.extras);
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onClose()} purpose="info" width="var(--dialog-width-form)" maxHeight="calc(100dvh - var(--space-8))">
      <AppDialogHeader title={`Reporte de ${nombreCorto(persona, data.responsables)}, ${fmtCorto(reporte.fecha)}`} onClose={onClose} />
      <div className="astryx-dialog-cuerpo reporte-frase">
        <Indicadores enLinea label="Tareas por estado" items={grupos.map((g) => ({ etiqueta: g.titulo, valor: g.tareas.length, tono: g.tono }))} />
        {grupos.map((g) => {
          const Icono = ICONO_DEL_AVANCE[g.avance];
          return (
            <section key={g.avance} className="reporte-grupo" aria-label={g.titulo}>
              <h3><span className="reporte-estado" data-valor={g.avance}><Icono aria-hidden="true" />{g.titulo}</span></h3>
              <ul>{g.tareas.map((t) => <Tarea key={t.clave} data={data} tarea={t} ctl={ctl} hoy={hoy} irA={(ruta) => { onClose(); navegar(ruta); }} />)}</ul>
            </section>
          );
        })}
        {extras.length > 0 && (
          <section className="reporte-grupo" aria-label="Otro trabajo">
            <h3><IconAgregar aria-hidden="true" />Otro trabajo</h3>
            <ul>
              {extras.map((x, i) => {
                const { titulo, detalle } = partesDelExtra(x.nota);
                return (
                  <li key={`${i}${x.nota}`} className="reporte-fila">
                    <div className="reporte-fila-texto"><strong>{titulo}</strong>{[detalle, nombreDe(x.proyectoId)].filter(Boolean).map((d) => <span key={d}>{d}</span>)}</div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {reporte.general && (
          <section className="reporte-grupo" aria-label="Nota general">
            <h3>Nota general</h3>
            <ul><li className="reporte-fila"><div className="reporte-fila-texto"><span className="reporte-nota">{reporte.general}</span></div></li></ul>
          </section>
        )}
      </div>
    </Dialog>
  );
}

// En Hoy: quién envió su reporte. Tocar a una persona lo abre.
export default function ReportesDelEquipo({ data, hoy, desde, navegar }) {
  const { fecha, reportes } = useMemo(() => ultimosReportes(data, hoy, desde), [data, hoy, desde]);
  const [abierto, setAbierto] = useState(null);
  const elegido = reportes.find((r) => r.persona.id === abierto) ?? null;
  if (!reportes.length) return null;
  const titulo = fecha === hoy ? 'Reportes de hoy' : `Reportes del ${fmtCorto(fecha)}`;
  return (
    <div className="reportes-equipo" role="group" aria-label={titulo}>
      <IconSecReporte aria-hidden="true" /><span>{titulo}</span>
      <div>
        {reportes.map(({ persona }) => (
          <button key={persona.id} type="button" className="reportes-persona" aria-label={`Reporte de ${persona.nombre}`} onClick={() => setAbierto(persona.id)}>
            <Avatar resp={persona} title={persona.nombre} /><span>{nombreCorto(persona, data.responsables)}</span>
          </button>
        ))}
      </div>
      {elegido && <ReporteRecibido data={data} hoy={hoy} reporte={elegido.reporte} persona={elegido.persona} navegar={navegar} onClose={() => setAbierto(null)} />}
    </div>
  );
}
