// Quien no está en esas fechas, dicho donde se decide: junto al nombre al elegir
// responsable y debajo cuando ya está puesto (25 dic 2026). Solo informa.
import { textoDeAusencias } from '../lib/ausencias.js';
import { IconAusencia } from '../lib/icons.js';
import { useStoreOpcional } from '../lib/store.jsx';
import './ausencia-de.css';

export const MarcaAusencia = ({ children }) => <span className="ausencia-marca"><IconAusencia aria-hidden="true" />{children}</span>;

// Las opciones de una lista de personas, con su ausencia en esas fechas.
export const conAusencias = (data, opciones, desde, hasta) => opciones.map((o) => {
  const ausencia = o.value ? textoDeAusencias(data, o.value, desde, hasta || desde) : '';
  return ausencia ? { ...o, ausencia } : o;
});

export default function AusenciaDe({ ids, desde, hasta }) {
  const data = useStoreOpcional()?.data;
  const lineas = !data || !desde ? [] : [...new Set(ids ?? [])].flatMap((id) => {
    const texto = textoDeAusencias(data, id, desde, hasta || desde);
    return texto ? [{ id, nombre: data.responsables.find((r) => r.id === id)?.nombre, texto }] : [];
  });
  if (!lineas.length) return null;
  return (
    <div className="ausencia-de" role="status">
      {lineas.map((l) => <MarcaAusencia key={l.id}><span>{l.nombre}: {l.texto.replace(/^./, (c) => c.toLowerCase())}</span></MarcaAusencia>)}
    </div>
  );
}
