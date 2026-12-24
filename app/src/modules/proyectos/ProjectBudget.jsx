import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIAS_PARTIDA, MONEDAS_PRESUPUESTO, normalizarPresupuestoProyecto, resumirPresupuestoProyecto } from '../../lib/project-budget.js';
import { macrosDe, microsDe, uid } from '../../lib/domain.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import { propuestaEconomicaDeProyecto } from '../../lib/propuesta-economica.js';
import * as mut from '../../lib/mutators.js';
import { AppDataTable, IconButton, Kpi, ViewRegion } from '../../components/ui.jsx';
import { BulletChart } from '../../components/graficos.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { IconAgregar, IconEliminar } from '../../lib/icons.js';
import { responsablesActivos } from '../../lib/team-management.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';

const CATEGORIA_LABEL = { campo: 'Campo', procesamiento: 'Procesamiento', personal: 'Personal', otro: 'Otro' };
const dinero = (valor, moneda) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: moneda, maximumFractionDigits: 0 }).format(valor || 0);

// Se guarda al salir del campo, no en cada tecla: así se puede borrar para
// escribir de nuevo, y lo guardado no corrige a medio escribir.
function Campo({ value, onGuardar, ...props }) {
  const [escrito, setEscrito] = useState(null);
  const pendiente = useRef(null);
  pendiente.current = escrito != null && escrito !== String(value ?? '') ? () => onGuardar(escrito) : null;
  const guardar = () => { pendiente.current?.(); pendiente.current = null; setEscrito(null); };
  // Volver atrás desmonta el campo sin que llegue a perder el foco.
  useEffect(() => () => pendiente.current?.(), []);
  return (
    <input {...props} value={escrito ?? value ?? ''} onChange={(e) => setEscrito(e.target.value)} onBlur={guardar}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  );
}

export default function ProjectBudget({ data, proyecto, mutate }) {
  const presupuesto = normalizarPresupuestoProyecto(proyecto.presupuesto, proyecto.desempeno);
  const resumen = resumirPresupuestoProyecto({ ...proyecto, presupuesto });
  const lectura = proyectoFinalizado(proyecto);
  // Lo propio del proyecto en el campo; lo heredado de la oportunidad como
  // sugerencia gris: borrar el campo vuelve a leer la oportunidad.
  const propuestaPropia = proyecto.propuestaEconomica ?? {};
  const propuesta = propuestaEconomicaDeProyecto(data, proyecto);
  const guardarPropuesta = (patch) => mutate(mut.actualizarPropuestaEconomica({ proyectoId: proyecto.id, patch }));
  const actividades = useMemo(() => [
    ...macrosDe(data, proyecto.id).map((item) => ({ value: `macro:${item.id}`, label: item.nombre })),
    ...microsDe(data, proyecto.id).map((item) => ({ value: `micro:${item.id}`, label: item.nombre })),
  ], [data, proyecto.id]);
  const categorias = useMemo(() => CATEGORIAS_PARTIDA.map((categoria) => {
    const partidas = presupuesto.partidas.filter((partida) => partida.categoria === categoria);
    return {
      id: categoria,
      label: CATEGORIA_LABEL[categoria],
      planificado: partidas.reduce((suma, partida) => suma + Number(partida.planificado || 0), 0),
      ejecutado: partidas.reduce((suma, partida) => suma + Number(partida.ejecutado || 0), 0),
    };
  }).filter((categoria) => categoria.planificado || categoria.ejecutado), [presupuesto.partidas]);
  const formatoDinero = (valor) => dinero(valor, resumen.moneda);
  // Una partida recién agregada, sin montos, tampoco tiene nada que comparar.
  const sinDatos = presupuesto.horas.length === 0 && !(Number(resumen.asignado) > 0) && !(Number(resumen.ejecutado) > 0);
  const formatoHoras = (valor) => `${valor} h`;

  const guardar = (siguiente) => mutate(mut.actualizarPresupuestoProyecto({ proyectoId: proyecto.id, presupuesto: siguiente }));
  const toast = useToast();
  // Borrar una partida no pide confirmación, pero se puede deshacer (U22).
  const eliminarPartida = (partida) => aplicarConDeshacer({
    toast, mutate,
    cambio: mut.actualizarPresupuestoProyecto({ proyectoId: proyecto.id, presupuesto: { ...presupuesto, partidas: presupuesto.partidas.filter((item) => item.id !== partida.id) } }),
    colecciones: ['proyectos'],
    mensaje: `Se eliminó la partida "${partida.concepto || 'sin concepto'}"`,
    uniqueID: 'presupuesto-partida',
  });
  const eliminarHoras = (registro) => aplicarConDeshacer({
    toast, mutate,
    cambio: mut.actualizarPresupuestoProyecto({ proyectoId: proyecto.id, presupuesto: { ...presupuesto, horas: presupuesto.horas.filter((item) => item.id !== registro.id) } }),
    colecciones: ['proyectos'],
    mensaje: 'Se eliminó el registro de horas',
    uniqueID: 'presupuesto-horas',
  });
  const actualizarPartida = (id, patch) => guardar({ ...presupuesto, partidas: presupuesto.partidas.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const actualizarHoras = (id, patch) => guardar({ ...presupuesto, horas: presupuesto.horas.map((item) => item.id === id ? { ...item, ...patch } : item) });

  return (
    <section className={`project-budget ${sinDatos ? 'is-vacio' : ''}`.trim()} aria-label="Presupuesto del proyecto">
      <header className="panel project-budget-summary">
        <span><p>{lectura ? 'Proyecto finalizado: presupuesto en solo lectura' : 'El detalle se edita aquí. "Todos los proyectos" muestra solo los totales'}</p></span>
        <div className="project-budget-propuesta" role="group" aria-label="Propuesta económica">
          <label>Monto ofertado<Campo type="number" min="0" step="0.01" inputMode="decimal" disabled={lectura}
            value={propuestaPropia.montoOfertado ?? ''}
            placeholder={propuesta.desdeOportunidad && propuesta.montoOfertado != null ? String(propuesta.montoOfertado) : 'Sin registrar'}
            onGuardar={(montoOfertado) => guardarPropuesta({ montoOfertado })} /></label>
          <label>Presentada el<SelectorFecha etiqueta="Presentada el" isDisabled={lectura} permiteVaciar
            valor={propuestaPropia.fechaPresentacion || (propuesta.desdeOportunidad ? propuesta.fechaPresentacion : '') || null}
            onCambio={(v) => guardarPropuesta({ fechaPresentacion: v ?? '' })} /></label>
          <label>Moneda<select disabled={lectura} value={presupuesto.moneda} onChange={(event) => guardar({ ...presupuesto, moneda: event.target.value })}>{MONEDAS_PRESUPUESTO.map((moneda) => <option key={moneda}>{moneda}</option>)}</select></label>
        </div>
      </header>

      {/* Sin partidas ni horas, cuatro cifras en cero («S/ 0», «0 / 0») no
          dicen nada (18 dic): la banda sale cuando hay algo que medir. */}
      {!sinDatos && <div className="mod-kpi-band project-budget-kpis" aria-label="Indicadores del presupuesto">
        <Kpi label="Asignado" value={dinero(resumen.asignado, resumen.moneda)} />
        <Kpi label="Ejecutado" value={`${dinero(resumen.ejecutado, resumen.moneda)} (${resumen.porcentajeEjecutado}%)`} />
        <Kpi label="Disponible" value={dinero(resumen.disponible, resumen.moneda)} tone={resumen.disponible < 0 ? 'mod-kpi--danger' : ''} />
        {presupuesto.horas.length > 0 && <Kpi label="Horas plan / real" value={`${resumen.horasPlanificadas} / ${resumen.horasReales}`} tone={resumen.desviacionHoras > 0 ? 'mod-kpi--warn' : ''} />}
      </div>}

      <div className="project-budget-cuerpo">
        {/* Sin partidas ni horas (18 dic), la región decía «Todavía no hay
            partidas ni horas» encima de dos tablas que repetían lo mismo, cada
            una con su vacío: quedan las tablas, que es donde se empieza. */}
        {!sinDatos && <ViewRegion
          eyebrow="Ejecución"
          title="Plan frente a ejecución"
          meta={<span className="project-budget-legend"><b aria-hidden="true" />Ejecutado<i aria-hidden="true" />Plan</span>}
          className="project-budget-visuales"
          label="Comparaciones visuales del presupuesto"
        >
          <>
            {(resumen.asignado > 0 || resumen.ejecutado > 0) && <div className="project-budget-bullet is-total">
              <span><strong>Total del proyecto</strong><small className="tnum">{dinero(resumen.ejecutado, resumen.moneda)} de {dinero(resumen.asignado, resumen.moneda)}</small></span>
              <BulletChart etiqueta="Ejecutado frente a asignado" valor={resumen.ejecutado} objetivo={resumen.asignado} formato={formatoDinero} />
            </div>}
            {categorias.length > 0 && <div className="project-budget-bullet-grupo" role="group" aria-label="Ejecución por categoría">
              {categorias.map((categoria) => (
                <div className="project-budget-bullet" key={categoria.id}>
                  <span><strong>{categoria.label}</strong><small className="tnum">{dinero(categoria.ejecutado, resumen.moneda)} de {dinero(categoria.planificado, resumen.moneda)} previstos</small></span>
                  <BulletChart etiqueta={`${categoria.label}: ejecutado frente a plan`} valor={categoria.ejecutado} objetivo={categoria.planificado} formato={formatoDinero} />
                </div>
              ))}
            </div>}
            {presupuesto.horas.length > 0 && <div className="project-budget-bullet is-horas">
              <span><strong>Horas del equipo</strong><small className="tnum" data-tone={resumen.desviacionHoras > 0 ? 'danger' : undefined}>{resumen.desviacionHoras > 0 ? '+' : ''}{resumen.desviacionHoras} h frente al plan</small></span>
              <BulletChart etiqueta="Horas reales frente a planificadas" valor={resumen.horasReales} objetivo={resumen.horasPlanificadas} formato={formatoHoras} />
            </div>}
            <p className="project-budget-nota">{presupuesto.horas.length ? `${presupuesto.horas.length} ${presupuesto.horas.length === 1 ? 'registro vinculado' : 'registros vinculados'} a personas y actividades` : 'Registra horas para comparar lo real con lo planificado'}</p>
          </>
        </ViewRegion>}

        <div className="project-budget-tablas">
          <ViewRegion
            eyebrow="Partidas"
            title="Plan y ejecución"
            actions={!lectura && <button className="btn-ghost" type="button" onClick={() => guardar({ ...presupuesto, partidas: [...presupuesto.partidas, { id: uid('partida'), categoria: 'otro', concepto: 'Nueva partida', planificado: 0, ejecutado: 0 }] })}><IconAgregar aria-hidden="true" />Agregar partida</button>}
            className="project-budget-tabla"
            flush
            label="Partidas del presupuesto"
          >
            <AppDataTable caption="Partidas del presupuesto">
              <thead><tr><th scope="col">Categoría</th><th scope="col">Concepto</th><th scope="col" className="col-num">Planificado</th><th scope="col" className="col-num">Ejecutado</th><th scope="col" className="col-accion"><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {presupuesto.partidas.map((partida) => <tr key={partida.id}>
                  <td data-label="Categoría"><select aria-label={`Categoría de ${partida.concepto}`} disabled={lectura} value={partida.categoria} onChange={(event) => actualizarPartida(partida.id, { categoria: event.target.value })}>{CATEGORIAS_PARTIDA.map((categoria) => <option value={categoria} key={categoria}>{CATEGORIA_LABEL[categoria]}</option>)}</select></td>
                  <td data-label="Concepto"><Campo aria-label="Concepto" disabled={lectura} value={partida.concepto} onGuardar={(concepto) => actualizarPartida(partida.id, { concepto })} /></td>
                  <td className="col-num" data-label="Planificado"><Campo className="tnum" aria-label={`Monto planificado de ${partida.concepto}`} type="number" min="0" disabled={lectura} value={partida.planificado} onGuardar={(planificado) => actualizarPartida(partida.id, { planificado })} /></td>
                  <td className="col-num" data-label="Ejecutado"><Campo className="tnum" aria-label={`Monto ejecutado de ${partida.concepto}`} type="number" min="0" disabled={lectura} value={partida.ejecutado} onGuardar={(ejecutado) => actualizarPartida(partida.id, { ejecutado })} /></td>
                  <td className="col-accion">{!lectura && <IconButton danger label={`Eliminar ${partida.concepto}`} Icon={IconEliminar} onClick={() => eliminarPartida(partida)} />}</td>
                </tr>)}
                {presupuesto.partidas.length === 0 && <tr><td colSpan={5} className="celda-vacia">Aún no hay partidas. Agrega la primera para comparar lo planificado con lo gastado.</td></tr>}
              </tbody>
            </AppDataTable>
          </ViewRegion>

          <ViewRegion
            eyebrow="Horas"
            title="Planificadas y reales"
            actions={!lectura && <button className="btn-ghost" type="button" onClick={() => guardar({ ...presupuesto, horas: [...presupuesto.horas, { id: uid('horas'), personaId: responsablesActivos(data)[0]?.id ?? null, actividadClave: actividades[0]?.value ?? null, planificadas: 0, reales: 0 }] })}><IconAgregar aria-hidden="true" />Agregar horas</button>}
            className="project-budget-tabla"
            flush
            label="Horas por persona y actividad"
          >
            <AppDataTable caption="Horas por persona y actividad">
              <thead><tr><th scope="col">Integrante</th><th scope="col">Actividad</th><th scope="col" className="col-num">Plan</th><th scope="col" className="col-num">Real</th><th scope="col" className="col-accion"><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {presupuesto.horas.map((registro) => <tr key={registro.id}>
                  <td data-label="Integrante"><select aria-label="Integrante" disabled={lectura} value={registro.personaId ?? ''} onChange={(event) => actualizarHoras(registro.id, { personaId: event.target.value || null })}><option value="">Sin integrante</option>{data.responsables.filter((persona) => persona.estado !== 'retirado' || persona.id === registro.personaId).map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}</select></td>
                  <td data-label="Actividad"><select aria-label="Actividad vinculada" disabled={lectura} value={registro.actividadClave ?? ''} onChange={(event) => actualizarHoras(registro.id, { actividadClave: event.target.value || null })}><option value="">Sin actividad</option>{actividades.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></td>
                  <td className="col-num" data-label="Plan"><Campo className="tnum" aria-label="Horas planificadas" type="number" min="0" disabled={lectura} value={registro.planificadas} onGuardar={(planificadas) => actualizarHoras(registro.id, { planificadas })} /></td>
                  <td className="col-num" data-label="Real"><Campo className="tnum" aria-label="Horas reales" type="number" min="0" disabled={lectura} value={registro.reales} onGuardar={(reales) => actualizarHoras(registro.id, { reales })} /></td>
                  <td className="col-accion">{!lectura && <IconButton danger label="Eliminar registro de horas" Icon={IconEliminar} onClick={() => eliminarHoras(registro)} />}</td>
                </tr>)}
                {presupuesto.horas.length === 0 && <tr><td colSpan={5} className="celda-vacia">Aún no hay horas registradas. Agrega las de cada persona para comparar lo planificado con lo trabajado.</td></tr>}
              </tbody>
            </AppDataTable>
          </ViewRegion>
        </div>
      </div>
    </section>
  );
}
