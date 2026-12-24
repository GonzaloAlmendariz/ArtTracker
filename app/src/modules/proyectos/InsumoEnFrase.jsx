// Un insumo se escribe en una frase y se separa solo en qué llega, de quién y
// para cuándo. Lo que falta queda punteado; tocar un dato lo corrige y desde
// ahí ya no cambia con la frase.
import { useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from '../../components/AppDateField.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { leerInsumo } from '../../lib/insumo-en-frase.js';

const PARTES = [['que', 'Qué', 'Falta el nombre'], ['de', 'De', 'Falta de quién'], ['para', 'Para', 'Falta la fecha']];

export default function InsumoEnFrase({ frase, onFrase, personas, hoy, formRef, onGuardar, onCerrar }) {
  const [corregido, setCorregido] = useState({});
  const [editando, setEditando] = useState(null);
  const leido = useMemo(() => leerInsumo(frase, { hoy, personas }), [frase, hoy, personas]);
  const dato = { ...leido, ...corregido };
  const fraseRef = useRef(null);
  // Al terminar un dato el foco vuelve a la frase: otro Enter agrega el insumo.
  const cerrarDato = () => { setEditando(null); fraseRef.current?.focus(); };
  const corregir = (clave, valor) => setCorregido((c) => ({ ...c, [clave]: valor }));
  const guardar = () => {
    const nombre = dato.que.trim();
    if (!nombre) return;
    onGuardar({ nombre, de: dato.de.trim(), esperadoPara: dato.para || null });
    onFrase('');
    setCorregido({});
    cerrarDato();
  };
  return (
    <form ref={formRef} id="form-nuevo-insumo" className="insumo-en-frase" aria-label="Nuevo insumo"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        if (editando) cerrarDato(); else onCerrar();
      }}
      onSubmit={(e) => { e.preventDefault(); if (editando) cerrarDato(); else guardar(); }}>
      <TextInput ref={fraseRef} label="Insumo, quién lo envía y para cuándo" placeholder="Padrón de docentes, lo manda la DAA, para el 8 de enero"
        value={frase} onChange={onFrase} hasAutoFocus />
      {frase.trim() && (
        <div className="insumo-en-frase-partes" aria-live="polite">
          {PARTES.map(([clave, rotulo, falta]) => (dato[clave] ? (
            <button key={clave} type="button" className="capsula" aria-expanded={editando === clave} onClick={() => setEditando(editando === clave ? null : clave)}>
              <small>{rotulo}</small>{clave === 'para' ? fmtCorto(dato.para) : dato[clave]}
            </button>
          ) : (
            <button key={clave} type="button" className="hueco" aria-expanded={editando === clave} onClick={() => setEditando(editando === clave ? null : clave)}>{falta}</button>
          )))}
        </div>
      )}
      {editando && editando !== 'para' && (
        <TextInput key={editando} label={editando === 'que' ? 'Qué llega' : 'De quién'} value={dato[editando]} hasAutoFocus size="sm" onChange={(v) => corregir(editando, v)} />
      )}
      {editando === 'para' && (
        <AppDateField label="Para cuándo" value={dato.para ?? ''} onChange={(v) => { corregir('para', v || null); if (v) cerrarDato(); }} />
      )}
      <div className="insumos-create-actions">
        <Button label="Cancelar" variant="ghost" size="sm" onClick={onCerrar} />
        <Button label="Agregar insumo" type="submit" variant="secondary" size="sm" isDisabled={!dato.que.trim()} />
      </div>
    </form>
  );
}
