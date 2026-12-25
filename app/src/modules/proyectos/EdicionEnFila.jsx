// Edición en el lugar de una macro o micro (U9, decisión del dueño): se abre
// con F2, doble clic o el lápiz de la fila; Enter guarda y Escape cancela. Un
// clic sigue mostrando el detalle. También la hora límite, de qué depende y a
// quién se espera (U10 del loop de ingreso). Lo que no cabe aquí (esfuerzo,
// varias personas, qué se espera y hasta cuándo) va en «Más opciones».
import { useEffect, useId, useRef, useState } from 'react';
import { MOMENTOS } from '../../lib/momento-dia.js';
import { borradorDeFila, cambiosDeFila, faltantesDeFila } from '../../lib/edicion-en-fila.js';
import { useSinGuardar } from '../../components/SinGuardar.jsx';
import { sinGuardar } from '../../lib/sin-guardar.js';
import AusenciaDe from '../../components/AusenciaDe.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { OPCIONES_DIAS_MICRO, esEvento, rangoMicro, responsablesDeActividad } from '../../lib/domain.js';

// `contexto`: la fase (macro) o la macro (micro) donde vive la actividad; su
// calendario la muestra y no deja salir de ella, como en el formulario.
export default function EdicionEnFila({ kind, actividad, responsables, onGuardar: alGuardar, onCancelar: alCancelar, onMasOpciones: alPedirMas, contexto = null, fechaFinal = null, predecesoras = [], sugerenciasEspera = [] }) {
  const listaEspera = useId();
  const [borrador, setBorrador] = useState(() => sinGuardar.borradorDe(`${kind}:${actividad.id}`) ?? { ...borradorDeFila(kind, actividad), alAbrir: actividad });
  const nombreRef = useRef(null);
  useEffect(() => { nombreRef.current?.focus(); nombreRef.current?.select(); }, []);
  const faltan = faltantesDeFila(kind, borrador);
  const cambio = Object.keys(cambiosDeFila(kind, actividad, borrador)).length > 0;
  // Abrir otra fila, contraer o cambiar de pestaña no pierde lo escrito.
  const resuelto = useSinGuardar(`${kind}:${actividad.id}`, cambio
    ? { nombre: actividad.nombre, borrador, falta: faltan.length > 0, guardar: alGuardar } : null);
  const onGuardar = (valor) => { resuelto(); alGuardar(valor); };
  const onCancelar = () => { resuelto(); alCancelar(); };
  const onMasOpciones = () => { resuelto(); alPedirMas(borrador); };
  const cambiar = (campo) => (event) => {
    const valor = campo === 'dias' ? Number(event.target.value) : event.target.value;
    setBorrador((previo) => ({ ...previo, [campo]: valor }));
  };
  const guardar = () => { if (!faltan.length) onGuardar(borrador); };
  const alTeclear = (event) => {
    // Lo que se teclea dentro de un globo (calendario, esfuerzo) es de él.
    if (event.target.closest?.('.sf-panel, .sh-panel, .se-globo')) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancelar(); }
    else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') { event.preventDefault(); guardar(); }
  };
  const tipo = kind === 'macro' ? 'la macro' : 'la micro';
  // De quién es el plazo: con varias personas, todas (aquí solo se cambia una).
  const plazoDe = borrador.varios ? responsablesDeActividad(actividad) : (borrador.responsableId || null);
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="acts-edicion" role="group" aria-label={`Editar ${tipo} ${actividad.nombre}`} onKeyDown={alTeclear}>
      <label className="acts-edicion-nombre">
        <span className="sr-only">Nombre</span>
        <input ref={nombreRef} className="input" value={borrador.nombre} onChange={cambiar('nombre')} />
      </label>
      {kind === 'macro' && esEvento(actividad) ? (
        // Un evento dura un día: se mueve entero. Su hora va en Más opciones.
        <SelectorFecha etiqueta="Día" valor={borrador.inicio || null} contexto={contexto} fechaFinal={fechaFinal} plazoDe={plazoDe} onCambio={(v) => v && setBorrador((previo) => ({ ...previo, inicio: v, fin: v }))} />
      ) : kind === 'macro' ? (
        <>
          <SelectorFecha etiqueta="Inicio" valor={borrador.inicio || null} contexto={contexto} fechaFinal={fechaFinal} onCambio={(v) => v && setBorrador((previo) => ({ ...previo, inicio: v }))} />
          <span className="acts-edicion-flecha" aria-hidden="true">→</span>
          <SelectorFecha etiqueta="Fin" valor={borrador.fin || null} min={borrador.inicio || undefined} contexto={contexto} fechaFinal={fechaFinal} plazoDe={plazoDe} onCambio={(v) => v && setBorrador((previo) => ({ ...previo, fin: v }))} />
        </>
      ) : (
        <>
          <SelectorFecha etiqueta="Fecha" valor={borrador.fecha || null} contexto={contexto} fechaFinal={fechaFinal} plazoDe={plazoDe} onCambio={(v) => v && setBorrador((previo) => ({ ...previo, fecha: v }))} />
          <label>
            <span className="sr-only">Duración</span>
            <select className="input" value={borrador.dias} onChange={cambiar('dias')}>
              {OPCIONES_DIAS_MICRO.map((opcion) => <option key={opcion.value} value={Number(opcion.value)}>{opcion.label}</option>)}
            </select>
          </label>
        </>
      )}
      {borrador.varios ? (
        <span className="acts-edicion-nota" title="Con varias personas, el responsable se cambia en Más opciones">Varias personas</span>
      ) : (
        <label>
          <span className="sr-only">Responsable</span>
          <select className="input" value={borrador.responsableId} onChange={cambiar('responsableId')}>
            {!borrador.responsableId && <option value="">Sin responsable</option>}
            {responsables.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
          </select>
        </label>
      )}
      <label>
        <span className="sr-only">Hora límite</span>
        <select className="input" value={borrador.momento} onChange={cambiar('momento')}>
          <option value="">Sin hora límite</option>
          {MOMENTOS.map((momento) => <option key={momento.id} value={momento.id}>{momento.etiqueta}</option>)}
        </select>
      </label>
      {(predecesoras.length > 0 || borrador.predecesoraClave) && (
        <label>
          <span className="sr-only">Depende de</span>
          <select className="input" value={borrador.predecesoraClave} onChange={cambiar('predecesoraClave')}>
            <option value="">Sin dependencia</option>
            {predecesoras.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.detalle}: {opcion.label}</option>)}
          </select>
        </label>
      )}
      {/* De quién se espera; qué y hasta cuándo, en Más opciones. */}
      <label className="input acts-edicion-espera">
        <span aria-hidden="true">Espera a</span>
        <input aria-label="En espera de" value={borrador.esperaDe} placeholder="nadie" list={listaEspera} onChange={cambiar('esperaDe')} />
        <datalist id={listaEspera}>{sugerenciasEspera.map((de) => <option key={de} value={de} />)}</datalist>
      </label>
      <AusenciaDe ids={[plazoDe].flat().filter(Boolean)} desde={kind === 'macro' ? borrador.inicio : borrador.fecha}
        hasta={kind === 'macro' ? borrador.fin : borrador.fecha && rangoMicro({ fecha: borrador.fecha, dias: borrador.dias ?? 1 }).fin} />
      <span className="acts-edicion-acciones">
        {faltan.length > 0 && <small className="acts-edicion-falta" role="status">Falta: {faltan.join(', ')}.</small>}
        <button type="button" className="btn-cta acts-mini" onClick={guardar} disabled={faltan.length > 0}>Guardar</button>
        <button type="button" className="btn-ghost acts-mini" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="btn-ghost acts-mini" onClick={onMasOpciones} title={kind === 'macro' && esEvento(actividad) ? 'Abrir el formulario completo: hora, esfuerzo, varias personas y lo que se espera' : 'Abrir el formulario completo: esfuerzo, varias personas y lo que se espera'}>Más opciones</button>
      </span>
    </div>
  );
}
