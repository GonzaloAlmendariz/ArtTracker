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
import './ajustes-espacio.css';

// «Ver como equipo» recarga la página con ?como=equipo: solo en la app web
// (la ventana de escritorio no navega, por seguridad).
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';

const lineas = (texto) => String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

export default function AjustesEspacio({ data, mutate, onCerrar }) {
  const espacio = leerEspacio(data);
  const [organizacion, setOrganizacion] = useState(espacio.organizacion);
  const [metodologia, setMetodologia] = useState(espacio.metodologia);
  const [tipos, setTipos] = useState(espacio.tiposCliente.map((t) => t.nombre).join('\n'));
  const [cierre, setCierre] = useState(espacio.plantillaCierre.join('\n'));

  const guardar = (cambios) => mutate(actualizarEspacio(cambios));
  const guardarTipos = () => {
    const previos = new Map(espacio.tiposCliente.map((t) => [t.nombre, t.id]));
    guardar({ tiposCliente: lineas(tipos).map((nombre) => ({ id: previos.get(nombre), nombre })) });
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
            description="Uno por línea. Cada proyecto lleva uno, para filtrar la cartera."
            value={tipos}
            rows={3}
            onChange={setTipos}
            onBlur={guardarTipos}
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
