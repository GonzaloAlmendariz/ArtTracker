// Verbos de acción de las notas (U0 del plan de notas, 29 sep). El dueño ajusta
// la lista a lo que hace: agrega, renombra, quita o cambia de grupo. El grupo es
// lo que le dice a la app qué es una línea con ese chip (compromiso, tema para
// otra reunión o algo que se espera de otros). Renombrar no cambia el valor
// guardado en las notas; quitar solo lo saca del menú «/».
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from './DialogoFormulario.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import { IconButton } from './ui.jsx';
import { ACCIONES_POR_DEFECTO, GRUPOS_DE_ACCION } from '../lib/bitacora-format.js';
import { IconAgregar, IconEliminar } from '../lib/icons.js';
import './verbos-de-accion.css';

let siguienteId = 0;
const conClave = (lista) => lista.map((accion) => ({ ...accion, clave: `v${siguienteId++}` }));

export default function VerbosDeAccion({ acciones, onGuardar, onCerrar }) {
  const [lista, setLista] = useState(() => conClave(acciones));
  const cambiar = (clave, campo, valor) => setLista((actual) => actual.map((item) => (item.clave === clave ? { ...item, [campo]: valor } : item)));
  const quitar = (clave) => setLista((actual) => actual.filter((item) => item.clave !== clave));
  const agregar = (grupo) => setLista((actual) => [...actual, { valor: '', etiqueta: '', grupo, detalle: '', clave: `v${siguienteId++}` }]);
  const validos = lista.filter((item) => item.etiqueta.trim());
  const guardar = () => {
    onGuardar(validos.map(({ clave, ...item }) => item));
    onCerrar();
  };

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-medium)">
      <AppDialogHeader
        title="Verbos de acción"
        subtitle="Los que aparecen con «/» al escribir una nota. El grupo decide qué hace la app con esa línea."
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo verbos-accion">
        {GRUPOS_DE_ACCION.map((grupo) => (
          <section key={grupo.id} className="verbos-accion-grupo" aria-labelledby={`verbos-${grupo.id}`}>
            <header>
              <strong id={`verbos-${grupo.id}`}>{grupo.etiqueta}</strong>
              <small>{grupo.detalle}</small>
            </header>
            <ul>
              {lista.filter((item) => item.grupo === grupo.id).map((item) => (
                <li key={item.clave}>
                  <input className="input" value={item.etiqueta} placeholder="Verbo, p. ej. Llamar"
                    aria-label={`Nombre del verbo${item.etiqueta ? ` ${item.etiqueta}` : ''}`}
                    onChange={(evento) => cambiar(item.clave, 'etiqueta', evento.target.value)} />
                  <select className="input" value={item.grupo} aria-label={`Grupo de ${item.etiqueta || 'este verbo'}`}
                    onChange={(evento) => cambiar(item.clave, 'grupo', evento.target.value)}>
                    {GRUPOS_DE_ACCION.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.etiqueta}</option>)}
                  </select>
                  <IconButton label={`Quitar ${item.etiqueta || 'este verbo'}`} Icon={IconEliminar} onClick={() => quitar(item.clave)} />
                </li>
              ))}
            </ul>
            <button type="button" className="verbos-accion-agregar" onClick={() => agregar(grupo.id)}>
              <IconAgregar aria-hidden="true" />Agregar verbo
            </button>
          </section>
        ))}
        <p className="verbos-accion-nota">Quitar un verbo no cambia las notas que ya lo usan.</p>
        <div className="dialog-actions">
          <Button label="Volver a la lista de partida" variant="ghost" onClick={() => setLista(conClave(ACCIONES_POR_DEFECTO))} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Guardar verbos" variant="primary" isDisabled={!validos.length} onClick={guardar} />
        </div>
      </div>
    </Dialog>
  );
}
