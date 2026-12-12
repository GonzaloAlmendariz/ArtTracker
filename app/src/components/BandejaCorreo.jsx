import { useMemo, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { aplicarLote, previsualizar } from '../lib/operaciones/index.js';
import { propuestasPendientes } from '../lib/operaciones/propuestas.js';
import { pedidosParaBandeja, propuestasDeCorreo } from '../lib/operaciones/correo.js';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import { IconCorreo } from '../lib/icons.js';
import './bandeja-correo.css';

// «Desde tu correo» (dic 2026): lo que se leyó en correos (o propuso un
// agente) espera aquí, con su evidencia. Nada se aplica solo: cada propuesta
// muestra qué cambiaría, se eligen las operaciones y se acepta o se descarta.
// Aceptar se puede deshacer desde el aviso.
const fechas = (t) => String(t ?? '').replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, f) => fmtCorto(f));

export function BandejaCorreo({ data, navegar }) {
  const { mutate, soloLectura } = useStore();
  const toast = useToast();
  const propuestas = useMemo(() => propuestasPendientes(data), [data]);
  const [quitadas, setQuitadas] = useState({}); // id → Set de índices desmarcados
  const [error, setError] = useState(null);
  if (!propuestas.length) return null;

  const resumenDe = (op) => {
    const r = previsualizar(data, op, { canal: 'interfaz' });
    return r.ok ? fechas(r.resumen) : `${op.op} (no se puede aplicar: ${r.mensaje ?? r.errores?.join('; ') ?? 'revisa'})`;
  };
  const elegidasDe = (p) => p.operaciones.map((_, i) => i).filter((i) => !quitadas[p.id]?.has(i));
  const alternar = (p, i) => setQuitadas((prev) => {
    const set = new Set(prev[p.id] ?? []);
    if (set.has(i)) set.delete(i); else set.add(i);
    return { ...prev, [p.id]: set };
  });
  const resolver = (p, pedido, mensaje) => {
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, [pedido], ctx);
    if (!prueba.ok) {
      setError({ id: p.id, texto: `No se pudo: ${[].concat(prueba.errores ?? prueba.mensaje ?? 'revisa la propuesta').join('; ')}.` });
      return false;
    }
    setError(null);
    aplicarConDeshacer({
      toast, mutate, mensaje, uniqueID: `bandeja-${p.id}`,
      cambio: (d) => { const r = aplicarLote(d, [pedido], ctx); return r.ok ? r.datos : d; },
    });
    return true;
  };
  const aceptar = (p) => {
    const elegidas = elegidasDe(p);
    const todas = elegidas.length === p.operaciones.length;
    resolver(p, { op: 'propuestas.aceptar', args: { id: p.id, ...(todas ? {} : { elegidas }) } }, `Aplicado: ${fechas(p.resumen)}`);
  };
  const descartar = (p) => resolver(p, { op: 'propuestas.descartar', args: { id: p.id } }, `Descartado: ${fechas(p.resumen)}`);
  const crearProyecto = (p) => {
    if (resolver(p, { op: 'propuestas.aceptar', args: { id: p.id } }, `Anotado: ${fechas(p.resumen)}`)) navegar?.('/proyectos?nuevo=1');
  };

  return (
    <section className="hoy-grupo bandeja-correo" data-grupo="correo" aria-label="Desde tu correo">
      <div className="hoy-grupo-cabeza">
        <h2 className="hoy-grupo-titulo">Desde tu correo <span className="tnum">{propuestas.length}</span></h2>
      </div>
      <ul className="bandeja-lista">
        {propuestas.map((p) => {
          const elegidas = elegidasDe(p);
          const ev = p.evidencia ?? {};
          return (
            <li key={p.id} className="bandeja-propuesta">
              <div className="bandeja-cabeza">
                <strong>{fechas(p.resumen)}</strong>
                <small>
                  {[p.proyecto, ev.asunto && `«${ev.asunto}»`, ev.de, ev.fecha && fmtCorto(ev.fecha)].filter(Boolean).join(' · ')}
                </small>
                {ev.extracto && <q className="bandeja-extracto">{ev.extracto}</q>}
              </div>
              {p.operaciones.length > 0 && (
                <ul className="bandeja-operaciones" aria-label="Lo que cambiaría">
                  {p.operaciones.map((op, i) => (
                    <li key={i}>
                      <label>
                        {p.operaciones.length > 1 && (
                          <input type="checkbox" checked={!quitadas[p.id]?.has(i)} onChange={() => alternar(p, i)} disabled={soloLectura} />
                        )}
                        <span>{resumenDe(op)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {!soloLectura && (
                <div className="bandeja-acciones">
                  {ev.enlace && <a className="btn-quiet" href={ev.enlace} target="_blank" rel="noreferrer">Ver el correo</a>}
                  <button type="button" className="btn-ghost" onClick={() => descartar(p)}>Descartar</button>
                  {p.tipo === 'nuevo_proyecto' ? (
                    <button type="button" className="btn-cta" onClick={() => crearProyecto(p)}>Crear el proyecto</button>
                  ) : (
                    <button type="button" className="btn-cta" disabled={!elegidas.length}
                      title={elegidas.length ? undefined : 'Marca al menos un cambio'} onClick={() => aceptar(p)}>
                      {elegidas.length === p.operaciones.length ? 'Aceptar' : `Aceptar ${elegidas.length} de ${p.operaciones.length}`}
                    </button>
                  )}
                </div>
              )}
              {error?.id === p.id && <p className="hoy-lote-error" role="alert">{error.texto}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// «Pegar un correo» (dic 2026): se lee por reglas y lo que encuentra va a la
// bandeja «Desde tu correo» para revisarlo; no cambia nada todavía.
export function PegarCorreo({ data, onCerrar, restoreFocusRef }) {
  const { mutate } = useStore();
  const toast = useToast();
  const [texto, setTexto] = useState('');
  const [asunto, setAsunto] = useState('');
  const [aviso, setAviso] = useState('');
  const leer = () => {
    if (!texto.trim()) { setAviso('Pega el correo antes de leerlo.'); return; }
    const halladas = propuestasDeCorreo(data, { texto, asunto: asunto.trim() || undefined, fecha: hoyISO() });
    if (!halladas.length) {
      setAviso('No encontré entregas ni conformidades de un proyecto que conozca. Si trae algo, escríbelo como nota.');
      return;
    }
    const pedidos = pedidosParaBandeja(halladas);
    const r = aplicarLote(data, pedidos, { canal: 'interfaz' });
    if (!r.ok) { setAviso(`No se pudo dejar en la bandeja: ${[].concat(r.errores ?? r.mensaje).join('; ')}.`); return; }
    aplicarConDeshacer({
      toast, mutate, uniqueID: 'pegar-correo',
      mensaje: halladas.length === 1 ? '1 propuesta en «Desde tu correo»' : `${halladas.length} propuestas en «Desde tu correo»`,
      cambio: (d) => { const x = aplicarLote(d, pedidos, { canal: 'interfaz' }); return x.ok ? x.datos : d; },
    });
    onCerrar();
  };
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title="Pegar un correo"
        subtitle="Lo leo y dejo lo que encuentre en «Desde tu correo» para que lo revises. No cambia nada todavía."
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo pegar-correo">
        <label className="field">
          <span>Correo</span>
          <textarea rows={10} value={texto} autoFocus onChange={(e) => { setTexto(e.target.value); setAviso(''); }}
            placeholder="Pega el correo completo: asunto, cuerpo y lo citado." />
        </label>
        <label className="field">
          <span>Asunto, si no viene en el texto</span>
          <input value={asunto} onChange={(e) => setAsunto(e.target.value)} />
        </label>
        {aviso && <p className="pegar-anotar-error" role="alert">{aviso}</p>}
        <div className="dialog-actions">
          <span className="dialog-actions-espacio" />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Leer el correo" variant="primary" icon={<IconCorreo aria-hidden="true" />} onClick={leer} />
        </div>
      </div>
    </Dialog>
  );
}
