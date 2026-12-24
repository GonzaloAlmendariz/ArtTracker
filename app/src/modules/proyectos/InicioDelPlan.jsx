// Un plan vacío ofrece por dónde empezar: el Excel, otro proyecto o la primera
// macro escrita. Partir de otro proyecto muestra el plan ya repartido entre el
// inicio y la fecha final antes de crearlo (dueño, 23 dic 2026).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { IconButton, PeopleGroup } from '../../components/ui.jsx';
import { contar, feriadosSet, hoyISO } from '../../lib/domain.js';
import { IconAgregar, IconCerrar, IconDuplicar, IconImportar, IconPlantilla } from '../../lib/icons.js';
import { ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { fechasDeTramo } from '../../lib/lista-del-plan.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { pedidosDelPlan, planDesdeProyecto, proyectosConPlan } from '../../lib/plan-desde-proyecto.js';
import { primerHabil } from '../../lib/rondas.js';
import './inicio-del-plan.css';

function DesdeOtroProyecto({ data, proyecto, candidatos, onCrear, onCancelar }) {
  const hoy = hoyISO();
  const [origenId, setOrigenId] = useState(candidatos[0].id);
  const [inicio, setInicio] = useState(() => primerHabil(hoy, feriadosSet(data)));
  const [fin, setFin] = useState(proyecto.deadline && proyecto.deadline > hoy ? proyecto.deadline : null);
  const [sin, setSin] = useState(() => new Set());
  const plan = useMemo(() => planDesdeProyecto(data, { origenId, destinoId: proyecto.id, inicio, fin, sin }), [data, origenId, proyecto.id, inicio, fin, sin]);
  const ventana = plan && ventanaDeLineas([{ inicio, fin: plan.fin > fin ? plan.fin : fin }], inicio, { entera: true });
  const crear = () => {
    const pedidos = pedidosDelPlan(plan, proyecto.id);
    const micros = plan.macros.reduce((n, m) => n + m.micros.length, 0);
    onCrear((d) => { const r = aplicarLote(d, pedidos, { canal: 'interfaz' }); return r.ok ? r.datos : d; },
      `Se creó el plan: ${contar(plan.macros.length, 'macro', 'macros')}${micros ? ` y ${contar(micros, 'micro', 'micros')}` : ''}`);
  };
  return (
    <div className="plan-otro">
      <div className="plan-otro-datos">
        <Selector label="Proyecto" placeholder="Elige un proyecto" options={candidatos.map((p) => ({ value: p.id, label: p.nombre }))} value={origenId}
          onChange={(v) => { setOrigenId(v); setSin(new Set()); }} />
        <span className="plan-otro-fecha"><small>Inicio</small><SelectorFecha etiqueta="Inicio" valor={inicio} max={fin ?? undefined} onCambio={(v) => v && setInicio(v)} /></span>
        <span className="plan-otro-fecha"><small>Fecha final</small><SelectorFecha etiqueta="Fecha final" valor={fin} min={inicio} onCambio={(v) => v && setFin(v)} /></span>
        <span className="plan-otro-acciones">
          {plan?.sePasa > 0 && <b className="plan-otro-pasa">Se pasa {contar(plan.sePasa, 'día hábil', 'días hábiles')}</b>}
          <Button label="Cancelar" variant="ghost" onClick={onCancelar} />
          <Button label="Crear plan" variant="primary" isDisabled={!plan} onClick={crear} />
        </span>
      </div>
      {!plan ? <p className="plan-otro-vacio">{fin ? 'Sin macros elegidas' : 'Falta la fecha final'}</p> : (
        <ul className="plan-otro-lista" aria-label="Macros del plan nuevo">
          <li className="plan-otro-eje" aria-hidden="true"><EjeLinea ventana={ventana} hoy="9999-12-31" /></li>
          {plan.macros.map((m) => (
            <li key={m.id} data-pasa={m.sePasa || undefined}>
              <span className="plan-otro-nombre"><strong>{m.nombre}</strong>
                {m.micros.length > 0 && <small>{m.micros.map((mi) => mi.nombre).join(', ')}</small>}</span>
              <span className="plan-otro-linea" aria-hidden="true">
                <LineaProyecto ventana={ventana} hoy="9999-12-31" color={proyecto.color} linea={{
                  inicio: null, fin: null, final: fin, entregas: [],
                  tramos: [{ id: m.id, nombre: m.nombre, inicio: m.inicio, fin: m.fin, estado: 'por-venir' }],
                }} />
              </span>
              <span className="plan-otro-fechas tnum">{fechasDeTramo(m.inicio, m.fin)}{m.sePasa && <small>Pasa la fecha final</small>}</span>
              <PeopleGroup people={[...new Set([...m.quienes, ...m.micros.flatMap((mi) => mi.quienes)])].map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean)} limit={3} />
              <IconButton Icon={IconCerrar} label={`Quitar ${m.nombre}`} onClick={() => setSin((s) => new Set([...s, m.id]))} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function InicioDelPlan({ data, proyecto, onPlantilla = null, onExcel, onEscribir, onCrear }) {
  const [desdeOtro, setDesdeOtro] = useState(false);
  const candidatos = proyectosConPlan(data, proyecto.id);
  if (desdeOtro) return <DesdeOtroProyecto data={data} proyecto={proyecto} candidatos={candidatos} onCrear={onCrear} onCancelar={() => setDesdeOtro(false)} />;
  const opciones = [
    onPlantilla && { Icon: IconPlantilla, titulo: 'Usar una plantilla', detalle: 'Fases y macros con fechas sugeridas', alTocar: onPlantilla },
    onExcel && { Icon: IconImportar, titulo: 'Subir un Excel', detalle: 'Macros, micros, fechas y responsables', alTocar: onExcel },
    candidatos.length > 0 && { Icon: IconDuplicar, titulo: 'Partir de otro proyecto', detalle: 'Las mismas macros, con fechas nuevas', alTocar: () => setDesdeOtro(true) },
    { Icon: IconAgregar, titulo: 'Escribir la primera macro', detalle: 'Con sus micros debajo', alTocar: onEscribir },
  ].filter(Boolean);
  return (
    <section className="plan-inicio" aria-labelledby="plan-inicio-titulo">
      <h2 id="plan-inicio-titulo" className="section-title">Inicio del plan</h2>
      <div>
        {opciones.map(({ Icon, titulo, detalle, alTocar }) => (
          <button key={titulo} type="button" onClick={alTocar}>
            <Icon aria-hidden="true" /><strong>{titulo}</strong><small>{detalle}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
