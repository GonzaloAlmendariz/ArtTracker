import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from './AppDateField.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import AvisoFaltante, { motivoFaltante } from './AvisoFaltante.jsx';
import { Dialog } from './DialogoFormulario.jsx';
import SelectorIconoColor from './SelectorIconoColor.jsx';
import { NATURALEZA_FRENTE } from '../lib/frentes.js';
import { iconoDeProyecto } from '../lib/icono-sugerido.js';
import * as mut from '../lib/mutators.js';
import { validarIdentidadProyecto } from '../lib/project-identity.js';
import './nuevo-proyecto.css';

// Nuevo proyecto. Lo abre la app sobre la pantalla en que se está, así al
// cancelar no se movió nada.
export default function DialogoNuevoProyecto({ data, onCrear, onCerrar }) {
  const [form, setForm] = useState(() => ({ nombre: '', codigo: '', cliente: '', deadline: '', icono: 'FolderKanban', color: mut.colorSugeridoProyecto(data), naturaleza: null }));
  // Un campo recién abierto no está «mal»: su error se muestra después de
  // escribir en él. Lo que falta para crear ya lo dice el aviso del pie.
  const [tocados, setTocados] = useState({});
  // Frente interno (16 dic 2026): trabajo del área sin cliente ni fecha
  // final (capacitaciones, herramientas, procesos). No pide esos datos.
  const frente = form.naturaleza === NATURALEZA_FRENTE;
  const validacion = validarIdentidadProyecto(data, form, { exceptoId: null });
  const errorDe = (campo) => (tocados[campo] ? validacion.errores[campo] : null);
  const valido = validacion.valido && (frente || form.deadline);
  const faltantes = [
    !validacion.valor.nombre && 'nombre',
    !validacion.valor.codigo && 'código',
    !frente && !form.deadline && 'fecha final',
  ].filter(Boolean);
  const tipos = [
    { id: null, titulo: 'Proyecto con cliente', detalle: 'Fases, entregables y fecha final' },
    { id: NATURALEZA_FRENTE, titulo: 'Frente interno', detalle: 'Capacitaciones, herramientas, procesos' },
  ];
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={frente ? 'Nuevo frente interno' : 'Nuevo proyecto'} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack">
        <div className="nuevo-tipo" role="radiogroup" aria-label="Tipo de elemento">
          {tipos.map((tipo) => (
            <button key={tipo.titulo} type="button" role="radio" aria-checked={form.naturaleza === tipo.id}
              className={`nuevo-tipo-opcion ${form.naturaleza === tipo.id ? 'is-activo' : ''}`.trim()}
              onClick={() => setForm((actual) => ({ ...actual, naturaleza: tipo.id }))}>
              <strong>{tipo.titulo}</strong>
              <small>{tipo.detalle}</small>
            </button>
          ))}
        </div>
        <TextInput
          label="Nombre"
          value={form.nombre}
          placeholder={frente ? 'Por ejemplo: Herramientas del equipo' : 'Por ejemplo: Encuesta de satisfacción de usuarios'}
          status={errorDe('nombre') ? { type: 'error', message: errorDe('nombre') } : undefined}
          onChange={(v) => { setForm({ ...form, nombre: v }); setTocados((t) => ({ ...t, nombre: true })); }}
        />
        <div className="form-inline">
          <TextInput label="Código" value={form.codigo} placeholder={frente ? 'Ej.: HERR' : 'Ej.: ESU-2026'}
            status={errorDe('codigo') ? { type: 'error', message: errorDe('codigo') } : undefined}
            onChange={(v) => { setForm({ ...form, codigo: v }); setTocados((t) => ({ ...t, codigo: true })); }} />
          {!frente && (
            <>
              <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
                <TextInput label="Cliente" value={form.cliente} placeholder="Nombre del cliente"
                  onChange={(v) => setForm({ ...form, cliente: v })} />
              </div>
              <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
                <AppDateField label="Fecha final" value={form.deadline}
                  plazoDe={null}
                  onChange={(v) => setForm({ ...form, deadline: v ?? '' })} />
              </div>
            </>
          )}
        </div>
        {frente && (
          <p className="panel-hint nuevo-tipo-ayuda">
            Sin cliente ni fecha final, abierto todo el año
          </p>
        )}
        {/* Mientras no se elija uno, el icono sigue al nombre que se escribe. */}
        <SelectorIconoColor
          icono={iconoDeProyecto(form)}
          color={form.color}
          onCambiar={(cambio) => setForm((prev) => ({ ...prev, ...cambio }))}
        />
        <div className="dialog-actions">
          {/* Un botón apagado sin motivo confunde: se dice qué falta. */}
          <AvisoFaltante id="faltante-proyecto" accion={frente ? 'crear el frente' : 'crear el proyecto'} faltantes={faltantes} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={frente ? 'Crear frente' : 'Crear proyecto'} variant="primary" {...motivoFaltante('faltante-proyecto', faltantes)} isDisabled={!valido}
            onClick={() => onCrear({ ...form, icono: iconoDeProyecto(form), ...(frente ? { cliente: '', deadline: null } : {}), ...validacion.valor })} />
        </div>
      </div>
    </Dialog>
  );
}
