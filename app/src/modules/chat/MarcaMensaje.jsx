// Marca del mensaje que se escribe: nota, consejo, importante, advertencia o
// urgente, cada una con su tono. Un botón junto al cuadro abre la lista.
import { useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import {
  IconCerrar, IconMarca, IconMarcaAdvertencia, IconMarcaConsejo, IconMarcaImportante, IconMarcaNota, IconMarcaUrgente,
} from '../../lib/icons.js';
import { MARCAS, marcaDe } from '../../lib/chat-marcas.js';

export const ICONO_MARCA = {
  nota: IconMarcaNota,
  consejo: IconMarcaConsejo,
  importante: IconMarcaImportante,
  advertencia: IconMarcaAdvertencia,
  urgente: IconMarcaUrgente,
};

// La etiqueta dentro del globo: icono y palabra con el tono de la marca.
export function EtiquetaMarca({ marca }) {
  const datos = marcaDe(marca);
  if (!datos) return null;
  const Icono = ICONO_MARCA[marca];
  return <span className="chat-marca-etiqueta" data-marca={marca}><Icono size={12} aria-hidden="true" />{datos.nombre}</span>;
}

export default function MarcaMensaje({ marca, onMarca }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  const actual = marcaDe(marca);
  const Icono = actual ? ICONO_MARCA[actual.id] : IconMarca;
  const elegir = (id) => { setAbierto(false); onMarca(id); };
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      placement="above"
      alignment="start"
      label="Marcar el mensaje"
      hasAutoFocus={!globalThis.matchMedia?.('(pointer: coarse)').matches}
      closeButtonLabel="Cerrar"
      className="chat-emojis-globo chat-marcas-globo"
      content={montado ? (
        <ul className="chat-marcas" role="listbox" aria-label="Marca del mensaje">
          {MARCAS.map((m) => {
            const I = ICONO_MARCA[m.id];
            return (
              <li key={m.id} role="option" aria-selected={marca === m.id}>
                <button type="button" data-marca={m.id} onClick={() => elegir(marca === m.id ? null : m.id)}>
                  <span className="chat-marcas-icono"><I size={16} aria-hidden="true" /></span>
                  <span><strong>{m.nombre}</strong><small>{m.detalle}</small></span>
                </button>
              </li>
            );
          })}
          {marca && (
            <li role="option" aria-selected={false}>
              <button type="button" onClick={() => elegir(null)}>
                <span className="chat-marcas-icono"><IconCerrar size={16} aria-hidden="true" /></span>
                <span><strong>Sin marca</strong></span>
              </button>
            </li>
          )}
        </ul>
      ) : null}
    >
      <button
        type="button"
        className="chat-accion chat-marcar"
        data-marca={actual?.id}
        aria-label={actual ? `Marca: ${actual.nombre}. Cambiar` : 'Marcar el mensaje'}
        title={actual ? `Marca: ${actual.nombre}` : 'Marcar como nota, consejo, importante, advertencia o urgente'}
      >
        <Icono size={16} aria-hidden="true" />
      </button>
    </Popover>
  );
}
