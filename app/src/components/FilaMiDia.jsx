// Una tarea o un producto de la persona, igual en Mi día, Mis proyectos y Tu
// parte (dueño, 23 dic): mismo icono, mismo estado y un solo botón, el que
// sigue. Tocar la fila abre lo que hay que hacer.
import { useCallback, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Avatar } from './ui.jsx';
import { MarcaEstado } from './Estado.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import RespuestaDeTarea from './RespuestaDeTarea.jsx';
import { useStoreOpcional } from '../lib/store.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { fmtCorto } from '../lib/domain.js';
import { cuandoConHora, diaEnFrase } from '../lib/revision.js';
import { rutaActividad } from '../lib/que-te-toca.js';
import { IconActividades, IconActual, IconCerrar, IconChat, IconEntregable, IconReanudar, IconEstadoEspera, IconEstadoRevision, IconSubirArchivo } from '../lib/icons.js';
import './fila-mi-dia.css';

const MAX_TRAMOS = 8;
const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());
const OP = { en_ello: 'equipo.en_ello', avisar: 'equipo.avisar_terminada', deshacer: 'equipo.retirar_aviso' };

// La fecha anterior se lee hasta abrir la tarea (en este navegador) o hasta que
// pase el día del cambio.
const claveFecha = (item) => `arttracker.fecha-vista.${item.tarea}.${item.fechaActual}`;
const fechaVista = (item) => { try { return localStorage.getItem(claveFecha(item)) === '1'; } catch { return false; } };
const marcarFechaVista = (item) => { try { localStorage.setItem(claveFecha(item), '1'); } catch { /* sin almacenamiento */ } };

// Lo que se hace desde la fila. `error` es de la última que no se guardó.
export function useAccionesDeFila(personaId) {
  const accion = useStoreOpcional()?.accionDelEquipo ?? null;
  const [ocupada, setOcupada] = useState(null);
  const [error, setError] = useState(null);
  const correr = useCallback(async (item, que) => {
    const [tipo, id] = item.tarea.split(/:(.*)/s);
    setOcupada(item.clave);
    setError(null);
    const r = await accion([{ op: OP[que], args: { tipo, id } }], { personaId });
    setOcupada(null);
    if (!r?.ok) setError({ clave: item.clave, texto: r?.error || 'No se pudo guardar. Vuelve a intentarlo.' });
  }, [accion, personaId]);
  return accion && personaId ? { correr, ocupada, error } : null;
}

function Pasos({ pasos }) {
  const { hechos, total } = pasos;
  return (
    <span className="mi-dia-pasos tnum">
      {total <= MAX_TRAMOS && <span className="mi-dia-tramos" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} data-hecho={i < hechos || undefined} />)}</span>}
      {hechos} de {total} {total === 1 ? 'paso' : 'pasos'}
    </span>
  );
}

// Una fila lleva un solo mensaje: lo que falta, quién la espera, el pedido de
// plazo o el apoyo pedido, en ese orden.
function Mensaje({ data, item: tarea, hoy }) {
  // Un pedido ya atendido no tapa lo que la fila espera.
  const item = tarea.pedido?.estado === 'cumplido' && (tarea.esperaDe || tarea.esperaHasta || tarea.apoyo) ? { ...tarea, pedido: null } : tarea;
  const quien = item.quienEspera ? (data.responsables ?? []).find((r) => r.id === item.quienEspera.personaId) : null;
  if (!item.devuelta && quien) {
    return (
      <span className="respuesta-tarea">
        <Avatar resp={quien} />
        <span className="respuesta-tarea-texto">{quien.nombre.split(' ')[0]} empieza {diaEnFrase(item.quienEspera.inicio, hoy)} "{item.quienEspera.nombre}"</span>
      </span>
    );
  }
  // Lo entregado: desde cuándo y quién lo tiene.
  if (!item.devuelta && item.revision?.desde) {
    return <span className="respuesta-tarea"><IconEstadoRevision aria-hidden="true" /><span className="respuesta-tarea-texto">{item.tipo === 'producto' ? 'Enviado' : 'Avisado'} {diaEnFrase(item.revision.desde, hoy)}{item.revision.quien && `, lo revisa ${item.revision.quien}`}</span></span>;
  }
  if (!item.devuelta && !item.pedido && (item.esperaDe || item.esperaHasta)) {
    const plazo = item.esperaHasta ? `${item.esperaHasta < hoy ? 'debía llegar' : 'para'} ${diaEnFrase(item.esperaHasta, hoy)}` : '';
    const texto = [item.esperaDe && `Depende de ${item.esperaDe}`, plazo].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());
    return <span className="respuesta-tarea"><IconEstadoEspera aria-hidden="true" /><span className="respuesta-tarea-texto">{texto}</span></span>;
  }
  if (!item.devuelta && !item.pedido && item.apoyo) {
    return <span className="respuesta-tarea"><IconChat aria-hidden="true" /><span className="respuesta-tarea-texto">Apoyo pedido {cuandoConHora(item.apoyo.en, hoy)}</span></span>;
  }
  return <RespuestaDeTarea data={data} devuelta={item.devuelta} pedido={item.pedido} fecha={item.fechaActual} hoy={hoy} />;
}

export default function FilaMiDia({ data, hoy, item, proyecto, navegar, onTarea = null, conProyecto = true, entregar = false, acciones = null, principal = false, ayuda = null, onCerrarAyuda = null }) {
  // El icono dice qué es; en qué va lo dice la marca de la derecha. El círculo
  // vacío parecía una casilla y no respondía al toque (22 dic).
  const Icono = item.tipo === 'producto' ? IconEntregable : IconActividades;
  const [vista, setVista] = useState(() => !item.fechaAntes || fechaVista(item));
  const abrir = () => {
    if (item.fechaAntes) { marcarFechaVista(item); setVista(true); }
    if (onTarea && item.tarea) onTarea(item.tarea);
    else navegar?.(item.ruta ?? rutaActividad(item.proyectoId, ...item.tarea.split(':')));
  };
  // Un solo botón. «Entregar» abre su envío con los archivos.
  const boton = entregar && item.entregar ? 'entregar' : acciones ? item.accion ?? null : null;
  const ocupado = acciones?.ocupada === item.clave;
  const comun = { size: 'sm', className: 'fila-mi-dia-boton', isLoading: ocupado, isDisabled: Boolean(acciones?.ocupada) };
  return (
    <li data-pieza={item.clave} data-boton={boton ?? undefined} style={{ '--p-color': colorPintado(proyecto?.color) }}>
      <button type="button" className="hoy-fila fila-tinte" onClick={abrir}>
        <Icono className="hoy-fila-icono" aria-hidden="true" />
        <span className="hoy-fila-texto">
          <strong>{item.nombre}</strong>
          <span className="hoy-fila-linea">
            {conProyecto && <ProyectoIdentidad proyecto={proyecto} mostrarCodigo={false} />}
            {item.detalle && <span>{item.detalle}</span>}
            {item.pasos?.total > 0 && <Pasos pasos={item.pasos} />}
          </span>
          <Mensaje data={data} item={item} hoy={hoy} />
        </span>
        <span className="hoy-fila-plazo fila-mi-dia-plazo">
          {!vista && item.fechaAntes !== item.fechaActual && (
            <span className="fila-mi-dia-cambio tnum"><s aria-label={`Antes, ${fmtCorto(item.fechaAntes)}`}>{fmtCorto(item.fechaAntes)}</s> {fmtCorto(item.fechaActual)}</span>
          )}
          {/* Lo que aún no empieza es solo una fecha: sin marca de estado. */}
          {item.tono === 'pendiente'
            ? <span className="hoy-fila-fecha tnum">{conMayuscula(item.texto)}</span>
            : <MarcaEstado tono={item.tono}>{conMayuscula(item.texto)}</MarcaEstado>}
        </span>
      </button>
      {boton === 'entregar' && (
        <Button {...comun} label="Entregar" variant={item.urgente ? 'primary' : 'secondary'} icon={<IconSubirArchivo aria-hidden="true" />}
          aria-label={`Entregar ${item.nombre}`}
          onClick={() => navegar?.(`${item.rutaEntregar}${item.rutaEntregar.includes('?') ? '&' : '?'}enviar=1`)} />
      )}
      {boton === 'en_ello' && (
        <Button {...comun} label="Ando en ello" variant="secondary" icon={<IconReanudar aria-hidden="true" />}
          aria-label={`Ando en ello: ${item.nombre}`} onClick={() => acciones.correr(item, 'en_ello')} />
      )}
      {boton === 'avisar' && (
        <Button {...comun} label="Avisar que terminé" variant={principal ? 'primary' : 'secondary'} icon={<IconActual aria-hidden="true" />}
          aria-label={`Avisar que terminé ${item.nombre}`} onClick={() => acciones.correr(item, 'avisar')} />
      )}
      {boton === 'deshacer' && (
        <Button {...comun} label="Deshacer" variant="ghost" aria-label={`Retirar el aviso de ${item.nombre}`} onClick={() => acciones.correr(item, 'deshacer')} />
      )}
      {acciones?.error?.clave === item.clave && <p className="acciones-equipo-aviso fila-mi-dia-abajo" role="alert">{acciones.error.texto}</p>}
      {ayuda && (
        <p className="fila-mi-dia-abajo fila-mi-dia-ayuda">
          <span>{ayuda}</span>
          <button type="button" className="btn-quiet" aria-label="Cerrar la ayuda" onClick={onCerrarAyuda}><IconCerrar aria-hidden="true" /></button>
        </p>
      )}
    </li>
  );
}
