// Tareas diarias fijas de una persona: lo que hace todos los días (o algunos
// días de la semana) sin ser una actividad del cronograma, como «pasar las
// fichas del día anterior». Entran al reporte de la persona los días que tocan.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import { IconButton } from '../../components/ui.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { DIAS_LABORABLES, tareasFijasDe, textoDiasFija } from '../../lib/cierre-dia.js';
import { fmtCorto } from '../../lib/domain.js';
import { proyectosEnMarcha } from '../../lib/coordination.js';
import { IconEditar, IconEliminar } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import './reporte-equipo.css';

const VACIO = { id: null, titulo: '', dias: [1, 2, 3, 4, 5], proyectoId: '', macroId: '' };

export default function TareasFijasDialog({ data, mutate, hoy, personas, responsableInicial, onClose }) {
  const toast = useToast();
  const [responsableId, setResponsableId] = useState(responsableInicial ?? personas[0]?.id ?? '');
  const [form, setForm] = useState(VACIO);
  const persona = personas.find((item) => item.id === responsableId);
  const fijas = tareasFijasDe(data, responsableId);
  const proyectos = [...proyectosEnMarcha(data).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const nombreProyecto = (id) => data.proyectos.find((proyecto) => proyecto.id === id)?.nombre;
  // «Mientras dure»: las macros en curso o por venir del proyecto elegido.
  // Una tarea diaria colgada de una macro solo se pide en sus fechas.
  const macrosDisponibles = (data.macros ?? [])
    .filter((macro) => macro.estado !== 'hecha' && macro.fin && macro.fin >= hoy)
    .filter((macro) => (form.proyectoId ? macro.proyectoId === form.proyectoId : proyectos.some((p) => p.id === macro.proyectoId)))
    .sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''));
  const nombreMacro = (id) => data.macros.find((macro) => macro.id === id)?.nombre;

  const alternarDia = (dia) => setForm((actual) => {
    const dias = actual.dias.includes(dia) ? actual.dias.filter((d) => d !== dia) : [...actual.dias, dia];
    return { ...actual, dias };
  });
  const faltantes = [!form.titulo.trim() && 'la tarea', form.dias.length === 0 && 'al menos un día'];
  const eliminada = Boolean(form.id) && !fijas.some((fija) => fija.id === form.id);
  const listo = !eliminada && !faltantes.some(Boolean);
  const editar = (fija) => {
    const antes = { id: fija.id, titulo: fija.titulo, dias: [...fija.dias], proyectoId: fija.proyectoId ?? '', macroId: fija.macroId ?? '' };
    setForm({ ...antes, antes });
  };
  const guardar = () => {
    if (!listo) return;
    if (form.id) mutate(mut.updTareaFija(form.id, cambiosDelFormulario(form)));
    else mutate(mut.addTareaFija({ ...form, responsableId, desde: hoy }));
    setForm(VACIO);
  };
  const quitar = (fija) => {
    if (form.id === fija.id) setForm(VACIO);
    aplicarConDeshacer({
      toast, mutate,
      cambio: mut.retirarTareaFija(fija.id, hoy),
      colecciones: ['tareasFijas', 'cierresDia'],
      mensaje: `"${fija.titulo}" ya no se pregunta a ${persona?.nombre ?? 'esta persona'}`,
      uniqueID: 'tarea-fija',
    });
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Tareas diarias" onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack tareas-fijas" onSubmit={(event) => { event.preventDefault(); guardar(); }}>
        <Selector
          label="Persona"
          placeholder="Elige a una persona"
          options={personas.map((item) => ({ value: item.id, label: item.nombre }))}
          value={responsableId}
          onChange={(valor) => { setResponsableId(valor); setForm(VACIO); }}
        />

        {fijas.length > 0 ? (
          <ul className="tareas-fijas-lista" aria-label={`Tareas diarias de ${persona?.nombre ?? ''}`}>
            {fijas.map((fija) => (
              <li key={fija.id} data-editando={form.id === fija.id || undefined}>
                <span className="tareas-fijas-copia">
                  <strong>{fija.titulo}</strong>
                  <small>{[textoDiasFija(fija.dias), nombreProyecto(fija.proyectoId), fija.macroId ? `mientras dure "${nombreMacro(fija.macroId) ?? 'su macro'}"` : null].filter(Boolean).join(', ')}</small>
                </span>
                <IconButton
                  label={`Editar "${fija.titulo}"`}
                  Icon={IconEditar}
                  onClick={() => editar(fija)}
                />
                <IconButton label={`Quitar "${fija.titulo}"`} Icon={IconEliminar} danger onClick={() => quitar(fija)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="tareas-fijas-vacia">{persona?.nombre ?? 'Esta persona'} todavía no tiene tareas diarias</p>
        )}

        <fieldset className="tareas-fijas-form">
          <legend>{form.id ? 'Editar la tarea diaria' : 'Nueva tarea diaria'}</legend>
          <TextInput
            label="Tarea"
            value={form.titulo}
            placeholder="Por ejemplo: pasar las fichas del día anterior"
            onChange={(valor) => setForm({ ...form, titulo: valor.slice(0, 160) })}
          />
          <div className="tareas-fijas-dias" role="group" aria-label="Días en que se pregunta">
            <span className="micro-label">Días</span>
            <div>
              {DIAS_LABORABLES.map(({ dia, corto, largo }) => (
                <button
                  key={dia}
                  type="button"
                  className="tareas-fijas-dia"
                  aria-pressed={form.dias.includes(dia)}
                  title={largo}
                  onClick={() => alternarDia(dia)}
                >
                  {corto}
                </button>
              ))}
            </div>
          </div>
          <Selector
            label="Proyecto"
            options={[{ value: '', label: 'Sin proyecto' }, ...proyectos.map((proyecto) => ({ value: proyecto.id, label: proyecto.nombre }))]}
            value={form.proyectoId}
            onChange={(valor) => setForm({ ...form, proyectoId: valor ?? '', macroId: '' })}
          />
          <Selector
            label="Mientras dure"
            placeholder="Siempre, hasta quitarla"
            hasClear
            options={macrosDisponibles.map((macro) => ({
              value: macro.id,
              label: `${macro.nombre}${form.proyectoId ? '' : ` (${nombreProyecto(macro.proyectoId)})`}, ${fmtCorto(macro.inicio)} a ${fmtCorto(macro.fin)}`,
            }))}
            value={form.macroId || null}
            onChange={(valor) => {
              const macro = valor ? data.macros.find((item) => item.id === valor) : null;
              setForm({ ...form, macroId: valor ?? '', proyectoId: macro?.proyectoId ?? form.proyectoId });
            }}
          />
        </fieldset>

        <div className="dialog-actions">
          <AvisoFaltante id="faltante-tarea-fija" accion={form.id ? 'guardarla' : 'agregarla'} faltantes={faltantes} yaNoEsta={eliminada && 'esta tarea'} />
          {form.id && <Button label="Cancelar edición" variant="ghost" onClick={() => setForm(VACIO)} />}
          <span style={{ flex: 1 }} />
          <Button label="Cerrar" variant="ghost" onClick={onClose} />
          <Button
            label={form.id ? 'Guardar cambios' : 'Agregar tarea'}
            variant="primary"
            isDisabled={!listo}
            {...motivoFaltante('faltante-tarea-fija', faltantes)}
            onClick={guardar}
          />
        </div>
      </form>
    </Dialog>
  );
}
