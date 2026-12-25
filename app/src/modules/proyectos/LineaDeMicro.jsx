// Agregar micros escribiéndolas al final de su macro: nombre, quién y cuándo en
// una línea (dueño, 23 dic 2026). Debajo se ve cómo quedó leída, y la persona y
// el día se corrigen ahí. Con la línea vacía propone el paso que suele seguir.
import { useEffect, useMemo, useRef, useState } from 'react';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { Avatar } from '../../components/ui.jsx';
import { useBorrador } from '../../components/useBorrador.js';
import { feriadosSet, fmtCorto, MAX_DIAS_MICRO } from '../../lib/domain.js';
import { completarMicro, crearLectorDeMicro } from '../../lib/linea-de-micro.js';
import { pasoSiguiente } from '../../lib/paso-siguiente.js';
import { IconCerrar, IconEstadoEspera, IconSugerencia } from '../../lib/icons.js';
import './linea-de-micro.css';

// Dos veces seguidas sin usar la propuesta: en ese proyecto deja de salir.
const ignoradas = new Map();
const VACIA = Object.freeze({ texto: '', corregido: {} });

export default function LineaDeMicro({ data, macro, micros, responsableIds, hoy, onAgregar, onMasOpciones, onCerrar }) {
  // Lo corregido a mano manda sobre lo leído hasta agregar la micro.
  const { valor: { texto, corregido }, setValor, borrador, olvidar, descartar: vaciar } = useBorrador(`arttracker:borrador-micro:${macro.id}`, VACIA, { campos: ['texto'] });
  const setCorregido = (cambio) => setValor((v) => ({ ...v, corregido: cambio(v.corregido) }));
  const [sinPropuesta, setSinPropuesta] = useState(false);
  const entrada = useRef(null);
  const caja = useRef(null);
  useEffect(() => { entrada.current?.focus({ preventScroll: true }); }, []);
  // En el teléfono va al centro: abajo la tapan el teclado y el aviso.
  useEffect(() => {
    const telefono = globalThis.matchMedia?.('(max-width: 767px)').matches;
    caja.current?.scrollIntoView({ block: telefono ? 'center' : 'nearest', behavior: 'smooth' });
  }, [micros.length]);
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const leer = useMemo(() => crearLectorDeMicro(data, macro.proyectoId, hoy), [data, macro.proyectoId, hoy]);
  const propuesta = useMemo(
    () => (!sinPropuesta && (ignoradas.get(macro.proyectoId) ?? 0) < 2 ? pasoSiguiente(data, macro, { feriados }) : null),
    [data, macro, feriados, sinPropuesta],
  );
  const escrita = texto.trim() !== '';
  const base = escrita ? completarMicro({ macro, micros, responsableIds, leida: leer(texto), feriados }) : propuesta;
  const leida = base && { ...base, ...corregido };
  // El plazo del cliente sigue a la fecha; al quitarlo, vuelve al nombre.
  const micro = leida?.espera && corregido.sinEspera ? { ...leida, nombre: leida.espera.textoEntero, espera: null }
    : leida?.espera && corregido.fecha ? { ...leida, espera: { ...leida.espera, hasta: corregido.fecha } } : leida;
  const muyLarga = micro?.dias > MAX_DIAS_MICRO;
  const lista = Boolean(micro?.nombre) && !muyLarga;
  const personas = (data.responsables ?? []).filter((r) => r.estado !== 'retirado' || micro?.responsableIds.includes(r.id));
  const quienes = micro ? micro.responsableIds.map((id) => personas.find((p) => p.id === id)).filter(Boolean) : [];
  const ultima = [...micros].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).at(-1);

  const quienEjemplo = (data.responsables ?? []).find((r) => responsableIds.includes(r.id)) ?? personas[0];
  const ejemplo = ['Borrador', quienEjemplo?.nombre.split(' ')[0], fmtCorto(macro.fin)].filter(Boolean).join(', ');
  const descartar = () => { ignoradas.set(macro.proyectoId, 2); setSinPropuesta(true); entrada.current?.focus({ preventScroll: true }); };

  // Sale con el mismo movimiento con que entró; con movimiento reducido, de una vez.
  const [cerrando, setCerrando] = useState(false);
  const cerrar = () => {
    olvidar();
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) onCerrar();
    else setCerrando(true);
  };

  const agregar = () => {
    if (!lista) return;
    if (!escrita) ignoradas.delete(macro.proyectoId);
    else if (propuesta) ignoradas.set(macro.proyectoId, (ignoradas.get(macro.proyectoId) ?? 0) + 1);
    if (onAgregar(micro) === false) return;
    vaciar();
    entrada.current?.focus({ preventScroll: true });
  };
  const alTeclear = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') { event.preventDefault(); if (escrita) agregar(); }
    else if (event.key === 'Tab' && !event.shiftKey && !escrita && propuesta) { event.preventDefault(); agregar(); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cerrar(); }
  };

  return (
    <div className="micro-linea" data-cerrando={cerrando || undefined} ref={caja}
      onAnimationEnd={(e) => { if (cerrando && e.target === caja.current) onCerrar(); }} role="group" aria-label={`Agregar micros a ${macro.nombre}`}>
      <div className="micro-linea-entrada">
        <input ref={entrada} className="input" value={texto} placeholder={`Ejemplo: ${ejemplo}`} aria-label="Micro nueva: nombre, quién y cuándo"
          autoComplete="off" enterKeyHint="done" onChange={(e) => { const { value } = e.target; setValor((v) => ({ texto: value, corregido: value.trim() ? v.corregido : {} })); }} onKeyDown={alTeclear} />
        <button type="button" className="icon-btn" aria-label="Cerrar" title="Cerrar" onClick={cerrar}><IconCerrar aria-hidden="true" /></button>
      </div>
      <AvisoBorrador borrador={borrador} />
      {micro && (
        <div className="micro-linea-lectura" data-propuesta={escrita ? undefined : ''}>
          {!escrita && (
            <p className="micro-linea-rotulo"><IconSugerencia aria-hidden="true" /><b>Paso siguiente sugerido</b>
              {ultima && <span>Suele ir después de "{ultima.nombre}"</span>}</p>
          )}
          <strong>{micro.nombre || 'Falta el nombre'}</strong>
          <label className="micro-linea-quien">
            <span className="sr-only">Responsable</span>
            {quienes[0] && <Avatar resp={quienes[0]} />}
            <select className="input" value={quienes.length > 1 ? 'varias' : quienes[0]?.id ?? ''}
              onChange={(e) => setCorregido((c) => ({ ...c, responsableIds: e.target.value ? [e.target.value] : [] }))}>
              {quienes.length > 1 && <option value="varias" disabled>{quienes.map((p) => p.nombre).join(' y ')}</option>}
              <option value="">Sin responsable</option>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <SelectorFecha etiqueta="Fecha" valor={micro.fecha} plazoDe={micro.responsableIds}
            contexto={{ tipo: 'macro', nombre: macro.nombre, inicio: macro.inicio, fin: macro.fin }}
            onCambio={(v) => v && setCorregido((c) => ({ ...c, fecha: v }))} />
          {micro.espera && (
            <button type="button" className="micro-linea-espera" title="Quitar la espera y devolver el plazo al nombre" onClick={() => setCorregido((c) => ({ ...c, sinEspera: true }))}>
              <IconEstadoEspera aria-hidden="true" />Espera al cliente<IconCerrar aria-hidden="true" />
            </button>
          )}
          {micro.dias > 1 && <span className="tnum">{micro.dias} días</span>}
          <span className="micro-linea-acciones">
            {!escrita && <button type="button" className="btn-quiet" onClick={descartar}>Descartar</button>}
            {escrita && <button type="button" className="btn-quiet" onClick={() => { olvidar(); onMasOpciones({ ...micro, dias: Math.min(micro.dias, MAX_DIAS_MICRO) }); }}>Más opciones</button>}
            <button type="button" className={escrita ? 'btn-cta' : 'btn-ghost'} disabled={!lista} onClick={agregar}>{escrita ? 'Agregar' : 'Agregar sugerencia'}<kbd>{escrita ? 'Enter' : 'Tab'}</kbd></button>
          </span>
          {muyLarga && <p role="status">Una micro dura hasta {MAX_DIAS_MICRO} días y esta tendría {micro.dias}. Conviene crear una macro.</p>}
        </div>
      )}
    </div>
  );
}
