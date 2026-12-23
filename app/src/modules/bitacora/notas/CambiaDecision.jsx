// "Cambia": las piezas del plan que nombra una decisión. Cada una lleva a su
// lugar; con `editando` se agregan o se quitan, y queda como una referencia `#`
// en la propia línea de la nota (L8).
import { useMemo } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../../app/ir-a.jsx';
import { ligarPiezaADecision } from '../../../lib/decisiones.js';
import { IconActividades, IconCerrar, IconEntregable } from '../../../lib/icons.js';
import { MAX_TEXTO_ENTRADA, entradaBitacoraEditable, updEntrada } from '../../../lib/mutators.js';

// Con su nombre de hoy: el que quedó escrito en la nota puede ser viejo.
function piezasDelProyecto(data, proyectoId) {
  const proyecto = (data.proyectos ?? []).find((p) => p.id === proyectoId);
  const de = (clase, items) => (items ?? []).map(({ id, nombre }) => ({ clase, id, nombre }));
  return {
    macro: de('macro', (data.macros ?? []).filter((m) => m.proyectoId === proyectoId)),
    micro: de('micro', (data.micros ?? []).filter((m) => m.proyectoId === proyectoId)),
    entregable: de('entregable', proyecto?.entregables),
  };
}
const GRUPOS_PIEZA = [['macro', 'Macros'], ['micro', 'Micros'], ['entregable', 'Entregables']];

export const sePuedeLigar = (item, nota) => Boolean(item.proyectoId && nota && entradaBitacoraEditable(nota) && item.origen !== 'acta');

export default function CambiaDecision({ data, mutate, item, nota, editando = false, alListo }) {
  const toast = useToast();
  const irA = useIrA();
  const ligadas = item.cambia ?? [];
  const piezas = useMemo(() => (editando || ligadas.length ? piezasDelProyecto(data, item.proyectoId) : null), [data, item.proyectoId, editando, ligadas.length]);
  if (!editando && !ligadas.length) return null;
  const nombreDe = (pieza) => piezas?.[pieza.clase]?.find((p) => p.id === pieza.id)?.nombre ?? pieza.nombre;
  const ir = (pieza) => {
    const base = `/proyectos/${encodeURIComponent(item.proyectoId)}`;
    irA(pieza.clase === 'entregable'
      ? `${base}/insumos-entregables?entregable=${encodeURIComponent(pieza.id)}`
      : `${base}/plan-trabajo?actividad=${encodeURIComponent(`${pieza.clase}:${pieza.id}`)}`, { nombre: nombreDe(pieza) });
  };
  const cambiar = (pieza, quitar = false) => {
    const texto = ligarPiezaADecision(nota.texto, item, pieza, { quitar });
    if (texto === nota.texto) return;
    // Guardar recortaría la nota: mejor no agregar y decir por qué.
    if (texto.trim().length > MAX_TEXTO_ENTRADA) {
      toast({ body: 'La nota está al límite de largo: acórtala para agregar otra actividad', uniqueID: `ligar-${nota.id}` });
      return;
    }
    mutate(updEntrada(nota.id, { texto }));
  };
  const yaEsta = new Set(ligadas.map((p) => `${p.clase}:${p.id}`));
  const libres = GRUPOS_PIEZA
    .map(([clase, etiqueta]) => [clase, etiqueta, (piezas?.[clase] ?? []).filter((p) => !yaEsta.has(`${clase}:${p.id}`))])
    .filter(([, , lista]) => lista.length);
  return (
    <span className="nt-cambia">
      <span className="nt-cambia-rotulo">Cambia</span>
      {ligadas.map((pieza) => {
        const Icono = pieza.clase === 'entregable' ? IconEntregable : IconActividades;
        const nombre = nombreDe(pieza);
        return (
          <span key={`${pieza.clase}:${pieza.id}`} className="nt-pieza">
            <button type="button" onClick={() => ir(pieza)} title={`Ir a ${nombre}`}><Icono aria-hidden="true" /><span>{nombre}</span></button>
            {editando && <button type="button" className="nt-pieza-quitar" onClick={() => cambiar(pieza, true)} aria-label={`Quitar ${nombre} de esta decisión`} title="Quitar"><IconCerrar aria-hidden="true" /></button>}
          </span>
        );
      })}
      {editando && libres.length > 0 && (
        <label className="nt-ligar">
          <span className="sr-only">Agregar la actividad o el entregable que cambia con esta decisión</span>
          <select value="" onChange={(e) => {
            const [clase, ...resto] = e.target.value.split(':');
            const pieza = piezas?.[clase]?.find((p) => p.id === resto.join(':'));
            if (pieza) cambiar(pieza);
          }}>
            <option value="">{ligadas.length ? 'Agregar otra' : 'Elegir del plan'}</option>
            {libres.map(([clase, etiqueta, lista]) => (
              <optgroup key={clase} label={etiqueta}>{lista.map((p) => <option key={p.id} value={`${clase}:${p.id}`}>{p.nombre}</option>)}</optgroup>
            ))}
          </select>
        </label>
      )}
      {editando && <button type="button" className="lin-accion" onClick={alListo}>Listo</button>}
    </span>
  );
}
