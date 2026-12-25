// Una nota de la bitácora en su diálogo: corregir una guardada o escribir una
// suelta desde Reuniones. Escribir con el plan al lado es de escribir/.
import { useEffect, useRef, useState } from 'react';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';

import { TIPO_LABEL, hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import BotonSoyYo from '../../components/BotonSoyYo.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { useStoreOpcional } from '../../lib/store.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import { iniciarMedicionOperativa, registrarMedicionOperativa } from '../../lib/operational-metrics.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { PLANTILLA_REUNION } from '../../lib/bitacora-format.js';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { unirTexto } from '../../lib/unir-texto.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import BitacoraEditor from './BitacoraEditor.jsx';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import { marcaElegida, opcionPersona, opcionProyecto, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';

const CLAVE_BORRADOR = 'arttracker:borrador-entrada';
const OPCIONES_TIPO = Object.entries(TIPO_LABEL).map(([value, label]) => ({ value, label }));

export function FormularioEntrada({ data, mutate, proyectoInicial, entrada = null, onCerrar, restoreFocusRef = null, tipoInicial = null, textoInicial = '' }) {
  const toast = useToast();
  const { sinEnvio } = useStoreOpcional() ?? {};
  const autoresActivos = responsablesActivos(data);
  // Con «Soy yo» elegido no se pregunta el autor: una entrada nueva es tuya y
  // una editada conserva a quien la escribió.
  const autorFijo = autorDeRegistro(data);
  const autorHistorico = entrada?.autorId
    ? data.responsables.find((persona) => persona.id === entrada.autorId && persona.estado === 'retirado')
    : null;
  const proyectosVivos = proyectosOperativos(data.proyectos);
  const medicionRef = useRef(iniciarMedicionOperativa('bitacora.registrar'));
  // Borrador de una entrada nueva (29 sep): vuelve si el diálogo se cerró o la
  // app se trabó antes de registrar. Una entrada que se edita ya está guardada.
  // Si llega un texto inicial (p. ej. «Anotar la decisión»), manda ese.
  const [recuperado, setRecuperado] = useState(() => (!entrada && !textoInicial ? leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] }) : null));
  const [form, setForm] = useState(recuperado ? {
    proyectoId: recuperado.proyectoId ?? proyectoInicial ?? proyectosVivos[0]?.id,
    tipo: recuperado.tipo ?? 'avance',
    autorId: entrada?.autorId ?? autorFijo ?? autoresActivos.find((r) => r.rol === 'analista')?.id ?? autoresActivos[0]?.id,
    fecha: recuperado.fecha ?? hoyISO(),
    texto: recuperado.texto ?? '',
  } : {
    proyectoId: entrada?.proyectoId ?? proyectoInicial ?? proyectosVivos[0]?.id,
    tipo: entrada?.tipo ?? tipoInicial ?? 'avance',
    autorId: entrada?.autorId ?? autorFijo ?? autoresActivos.find((r) => r.rol === 'analista')?.id ?? autoresActivos[0]?.id,
    fecha: entrada?.fecha ?? hoyISO(),
    texto: entrada?.texto ?? textoInicial,
  });
  const [antes] = useState(form);
  useEffect(() => {
    if (entrada) return;
    guardarBorrador(CLAVE_BORRADOR, { proyectoId: form.proyectoId, tipo: form.tipo, fecha: form.fecha, texto: form.texto }, { campos: ['texto'] });
  }, [entrada, form.proyectoId, form.tipo, form.fecha, form.texto]);
  const descartarBorrador = () => {
    const copia = form.texto;
    borrarBorrador(CLAVE_BORRADOR);
    setForm((actual) => ({ ...actual, texto: '' }));
    setRecuperado(null);
    let cerrar = null;
    cerrar = toast({
      body: 'Se descartó el borrador.', uniqueID: 'entrada-borrador',
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { setForm((actual) => ({ ...actual, texto: copia })); cerrar?.(); }} />,
    });
  };
  // Opciones como tarjeta: chip del proyecto con su color; avatar con el
  // color del cargo (sin «nombre — detalle» en una sola línea).
  const opcionesProyecto = proyectosVivos.map(opcionProyecto);
  const opcionesAutor = [
    ...autoresActivos.map((r) => opcionPersona(r)),
    ...(autorHistorico ? [opcionPersona(autorHistorico, 'Ya no está en el equipo')] : []),
  ];
  const registrar = () => {
    const campos = { ...form, texto: form.texto.trim() };
    if (entrada) {
      const cambios = cambiosDelFormulario({ ...campos, antes: { ...antes, texto: antes.texto.trim() } });
      const hoyDice = data.bitacora.find((e) => e.id === entrada.id)?.texto ?? antes.texto;
      if (cambios.texto) cambios.texto = unirTexto(antes.texto.trim(), cambios.texto, hoyDice.trim());
      if (Object.keys(cambios).length) mutate(mut.updEntrada(entrada.id, cambios));
    } else mutate(mut.addEntrada(campos));
    if (!entrada) borrarBorrador(CLAVE_BORRADOR);
    if (!entrada) registrarMedicionOperativa(window.localStorage, medicionRef.current);
    toast({ body: entrada ? 'Nota actualizada' : `Nota guardada${sinEnvio?.() ? ' en este equipo, pendiente de envío' : ''}`, uniqueID: entrada ? 'entrada-editada' : 'entrada' });
    onCerrar();
  };
  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={entrada ? 'Editar nota' : 'Escribir nota'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo bitacora-form">
        <AvisoBorrador borrador={recuperado} onDescartar={descartarBorrador} />
        {!entrada && (
          <>
            <div className="registro-tipos" role="radiogroup" aria-label="Tipo de nota">
              {Object.entries(TIPO_LABEL).map(([k, v]) => (
                <button key={k} role="radio" aria-checked={form.tipo === k}
                  className={`registro-tipo ${form.tipo === k ? 'is-activo' : ''}`} data-tipo={k}
                  onClick={() => setForm((actual) => ({
                    ...actual,
                    tipo: k,
                    texto: k === 'reunion' && !actual.texto.trim() ? PLANTILLA_REUNION : actual.texto,
                  }))}>
                  {v}
                </button>
              ))}
            </div>
            {form.tipo === 'reunion' && (
              <div className="bitacora-plantilla-nota" role="note">
                <span>
                  {form.texto === PLANTILLA_REUNION
                    ? 'Se aplicó la plantilla de reunión: objetivo, temas, acuerdos y próximos pasos.'
                    : 'Puedes partir de la plantilla de reunión: objetivo, temas, acuerdos y próximos pasos.'}
                </span>
                <button
                  type="button"
                  className="bitacora-template-btn"
                  disabled={form.texto === PLANTILLA_REUNION}
                  onClick={() => setForm((actual) => ({ ...actual, texto: PLANTILLA_REUNION }))}
                >
                  {form.texto.trim() && form.texto !== PLANTILLA_REUNION ? 'Reemplazar con plantilla' : 'Aplicar plantilla'}
                </button>
              </div>
            )}
          </>
        )}
        <BitacoraEditor
          value={form.texto}
          tipo={form.tipo}
          personas={responsablesActivos(data)}
          entregables={data.proyectos.find((p) => p.id === form.proyectoId)?.entregables ?? []}
          actividades={actividadesDeProyecto(data, form.proyectoId)}
          onChange={(texto) => setForm((actual) => ({ ...actual, texto }))}
        />
        <div className="form-inline bitacora-form-meta">
          <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
            <Selector label="Proyecto" placeholder="Elige un proyecto"
              options={opcionesProyecto}
              renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(opcionesProyecto, form.proyectoId)}
              value={form.proyectoId}
              onChange={(v) => setForm({ ...form, proyectoId: v })} />
          </div>
          {entrada && (
            <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
              <Selector label="Tipo" options={OPCIONES_TIPO} value={form.tipo} onChange={(tipo) => setForm({ ...form, tipo })} />
            </div>
          )}
          {!autorFijo && (
            <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
              <Selector label="Autor"
                placeholder="Elige quién escribe"
                options={opcionesAutor}
                renderOption={renderOpcionTarjeta}
                startIcon={marcaElegida(opcionesAutor, form.autorId)}
                value={form.autorId}
                onChange={(v) => setForm({ ...form, autorId: v })} />
              <BotonSoyYo autorId={form.autorId} mutate={mutate} />
            </div>
          )}
          <AppDateField label="Fecha" value={form.fecha}
            onChange={(value) => setForm({ ...form, fecha: value ?? hoyISO() })} />
        </div>
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-entrada" accion={entrada ? 'guardar' : 'guardarla'} faltantes={[!form.texto.trim() && 'el contenido', !form.proyectoId && 'el proyecto']} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={entrada ? 'Guardar cambios' : 'Guardar nota'} variant="primary"
            {...motivoFaltante('faltante-entrada', [!form.texto.trim() && 'el contenido', !form.proyectoId && 'el proyecto'])}
            isDisabled={!form.texto.trim() || !form.proyectoId} onClick={registrar} />
        </div>
      </div>
    </Dialog>
  );
}
