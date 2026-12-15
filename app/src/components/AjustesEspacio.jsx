// Ajustes del espacio (tanda 3 del plan del equipo): solo coordinación. Lo que
// hace que la app hable de esta organización sin escribir su nombre en el
// código: nombre de la organización y de su metodología, tipos de cliente,
// plantilla de cierre de un servicio y si el equipo ya puede abrir su vista.
// Cada tanda siguiente suma aquí sus ajustes. Los datos guardados no cambian.
import { useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import AppDialogHeader from './AppDialogHeader.jsx';
import { actualizarEspacio, leerEspacio } from '../lib/espacio.js';
import { verComoEquipo } from '../lib/como-equipo.js';
import { pasosTipoDe } from '../lib/pasos.js';
import { guardarPasoTipo, quitarPasoTipo } from '../lib/mutators.js';
import './ajustes-espacio.css';

// «Ver como equipo» recarga la página con ?como=equipo: solo en la app web
// (la ventana de escritorio no navega, por seguridad).
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';

const lineas = (texto) => String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

// Un paso tipo: nombre y pasos, uno por línea. Se guarda al salir del campo;
// quitarlo no toca las tareas que ya lo usaron (sus pasos se copiaron).
function PasoTipo({ tipo, mutate }) {
  const [nombre, setNombre] = useState(tipo.nombre);
  const [pasos, setPasos] = useState(tipo.pasos.join('\n'));
  const guardar = () => {
    const lista = lineas(pasos);
    if (!nombre.trim() || !lista.length) return;
    if (nombre.trim() === tipo.nombre && lista.join('\n') === tipo.pasos.join('\n')) return;
    mutate(guardarPasoTipo({ id: tipo.id, nombre, pasos: lista }));
  };
  return (
    <li className="ajustes-espacio-paso-tipo">
      <TextInput label="Nombre" value={nombre} onChange={setNombre} onBlur={guardar} />
      <TextArea label="Pasos" description="Uno por línea." value={pasos} rows={3} onChange={setPasos} onBlur={guardar} />
      <span className="ajustes-espacio-ver">
        <Button label={`Quitar «${tipo.nombre}»`} variant="ghost" size="sm" onClick={() => mutate(quitarPasoTipo(tipo.id))} />
      </span>
    </li>
  );
}

export default function AjustesEspacio({ data, mutate, onCerrar }) {
  const espacio = leerEspacio(data);
  const [organizacion, setOrganizacion] = useState(espacio.organizacion);
  const [metodologia, setMetodologia] = useState(espacio.metodologia);
  const [tipos, setTipos] = useState(espacio.tiposCliente.map((t) => t.nombre).join('\n'));
  const [tiposEntregable, setTiposEntregable] = useState(espacio.tiposEntregable.map((t) => t.nombre).join('\n'));
  const [cierre, setCierre] = useState(espacio.plantillaCierre.join('\n'));

  const pasosTipo = pasosTipoDe(data);
  const guardar = (cambios) => mutate(actualizarEspacio(cambios));
  const guardarTipos = () => {
    const previos = new Map(espacio.tiposCliente.map((t) => [t.nombre, t.id]));
    guardar({ tiposCliente: lineas(tipos).map((nombre) => ({ id: previos.get(nombre), nombre })) });
  };
  const guardarTiposEntregable = () => {
    const previos = new Map(espacio.tiposEntregable.map((t) => [t.nombre, t.id]));
    guardar({ tiposEntregable: lineas(tiposEntregable).map((nombre) => ({ id: previos.get(nombre), nombre })) });
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-compact)">
      <AppDialogHeader
        title="Ajustes del espacio"
        subtitle="Cómo se llama tu organización y cómo trabaja. Solo lo ve coordinación."
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack ajustes-espacio">
        <section className="ajustes-espacio-bloque" aria-label="Nombres">
          <TextInput
            label="Nombre de la organización"
            description="Aparece en «Realizado por» y en el equipo que confirma una actividad."
            value={organizacion}
            onChange={setOrganizacion}
            onBlur={() => organizacion.trim() !== espacio.organizacion && guardar({ organizacion })}
          />
          <TextInput
            label="Nombre de la metodología"
            description="Aparece en los controles por etapa y en los indicadores."
            value={metodologia}
            onChange={setMetodologia}
            onBlur={() => metodologia.trim() !== espacio.metodologia && guardar({ metodologia })}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Proyectos">
          <TextArea
            label="Tipos de cliente"
            description="Uno por línea. Cada proyecto lleva uno en Datos del proyecto."
            value={tipos}
            rows={3}
            onChange={setTipos}
            onBlur={guardarTipos}
          />
          <TextArea
            label="Tipos de entregable"
            description="Uno por línea. Cada entregable de «Lo que entregamos» lleva uno."
            value={tiposEntregable}
            rows={4}
            onChange={setTiposEntregable}
            onBlur={guardarTiposEntregable}
          />
          <TextArea
            label="Pasos para dar por cerrado un servicio"
            description="Uno por línea, en orden. Se marcan al cerrar cada proyecto."
            value={cierre}
            rows={4}
            onChange={setCierre}
            onBlur={() => guardar({ plantillaCierre: lineas(cierre) })}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Pasos tipo">
          <span className="ajustes-espacio-titulo">
            <strong>Pasos tipo</strong>
            <span className="ajustes-espacio-detalle">
              Listas de pasos para reusar en una tarea. Se crean desde los pasos de una tarea con «Guardar como pasos tipo».
            </span>
          </span>
          {pasosTipo.length ? (
            <ul className="ajustes-espacio-pasos-tipo">
              {pasosTipo.map((tipo) => <PasoTipo key={tipo.id} tipo={tipo} mutate={mutate} />)}
            </ul>
          ) : (
            <span className="ajustes-espacio-detalle">Todavía no hay pasos tipo.</span>
          )}
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Equipo">
          <Switch
            label="Abrir la app al equipo"
            value={espacio.equipoAbierto}
            onChange={(valor) => guardar({ equipoAbierto: valor })}
          />
          <span className="ajustes-espacio-detalle">
            Quien entra con rol de equipo ve el trabajo de todos: proyectos, cronograma y entregables con sus
            observaciones. No ve la carga, el presupuesto, los riesgos, las oportunidades ni tus notas.
            Apagado, ve la consulta del cronograma como hasta ahora.
          </span>
          {EN_LA_NUBE && (
            <span className="ajustes-espacio-ver">
              <Button label="Ver como equipo" variant="secondary" onClick={() => verComoEquipo(true)} />
              <span className="ajustes-espacio-detalle">Abre la app tal como la ve el equipo, en solo lectura.</span>
            </span>
          )}
        </section>
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
