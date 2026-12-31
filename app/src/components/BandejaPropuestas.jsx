import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { aplicarLote, previsualizar } from '../lib/operaciones/index.js';
import { propuestasPendientes } from '../lib/operaciones/propuestas.js';
import { fmtCorto } from '../lib/domain.js';
import { textoDeMoverCorreccion } from '../lib/ronda-con-plazo.js';
import { deFechaAFecha, lecturaDelPedido } from '../lib/pedidos-de-plazo.js';
import { IconMoverFecha } from '../lib/icons.js';
import { Avatar } from './ui.jsx';
import './bandeja-propuestas.css';

// «Propuestas por revisar» (dic 2026): lo que propone un agente que el dueño
// conecta, o lo que él mismo deja para después, espera aquí con su evidencia.
// La app no lee correos: el dueño decide qué pegar o pasar (12 dic).
// Nada se aplica solo: cada propuesta
// muestra qué cambiaría, se eligen las operaciones y se acepta o se descarta.
// Aceptar se puede deshacer desde el aviso.
const fechas = (t) => String(t ?? '').replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, f) => fmtCorto(f));

export function BandejaPropuestas({ data, navegar }) {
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
      toast, mutate, mensaje, uniqueID: `bandeja-${p.id}`, colecciones: COLECCIONES_OPERACION,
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
    if (resolver(p, { op: 'propuestas.aceptar', args: { id: p.id } }, `Anotado: ${fechas(p.resumen)}`)) navegar?.('?nuevo=1');
  };

  return (
    <section className="hoy-grupo bandeja-propuestas" data-grupo="propuestas" aria-label="Propuestas por revisar">
      <div className="hoy-grupo-cabeza">
        <h2 className="hoy-grupo-titulo">Propuestas por revisar <span className="tnum">{propuestas.length}</span></h2>
      </div>
      <ul className="bandeja-lista">
        {propuestas.map((p) => {
          const elegidas = elegidasDe(p);
          const ev = p.evidencia ?? {};
          const pedido = lecturaDelPedido(data, p);
          const prueba = pedido && p.operaciones[0] ? previsualizar(data, p.operaciones[0], { canal: 'interfaz' }) : null;
          const ademas = pedido?.correccion && prueba?.ok ? textoDeMoverCorreccion(data, p.operaciones[0].args) : null;
          return (
            <li key={p.id} className="bandeja-propuesta">
              {pedido ? (
                <div className="bandeja-pedido">
                  {pedido.persona && <Avatar resp={pedido.persona} />}
                  <div className="bandeja-cabeza">
                    <strong>{pedido.persona?.nombre ?? p.autor ?? 'Alguien del equipo'} {pedido.que}</strong>
                    <span className="bandeja-pedido-pieza">{pedido.correccion ? 'Corrección de ' : ''}"{pedido.nombre}"</span>
                    {p.proyecto && <small>{p.proyecto}</small>}
                    <span className="bandeja-pedido-fecha tnum"><IconMoverFecha aria-hidden="true" />{deFechaAFecha(pedido.antes, pedido.fecha).replace(/^./, (c) => c.toUpperCase())}</span>
                    {ademas && <span className="bandeja-pedido-ademas tnum">{ademas}</span>}
                    {pedido.motivo && <span className="bandeja-pedido-motivo">Motivo: {pedido.motivo}</span>}
                    {prueba && !prueba.ok && <small role="alert">No se puede aplicar: {prueba.mensaje ?? prueba.errores?.join('; ')}</small>}
                  </div>
                </div>
              ) : (
              <div className="bandeja-cabeza">
                <strong>{fechas(p.resumen)}</strong>
                <small>
                  {[p.proyecto, ev.asunto && `"${ev.asunto}"`, ev.de, ev.fecha && fmtCorto(ev.fecha)].filter(Boolean).join(', ')}
                </small>
                {ev.extracto && <q className="bandeja-extracto">{ev.extracto}</q>}
              </div>
              )}
              {p.operaciones.length > 0 && !p.ausencia && !pedido && (
                <ul className="bandeja-operaciones" aria-label="Cambios propuestos">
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
                  {ev.enlace && <a className="btn-quiet" href={ev.enlace} target="_blank" rel="noreferrer">Ver el origen</a>}
                  <button type="button" className="btn-ghost" onClick={() => descartar(p)}>Descartar</button>
                  {p.tipo === 'nuevo_proyecto' ? (
                    <button type="button" className="btn-cta" onClick={() => crearProyecto(p)}>Crear el proyecto</button>
                  ) : (
                    <button type="button" className="btn-cta" disabled={!elegidas.length}
                      title={elegidas.length ? undefined : 'Marca al menos un cambio'} onClick={() => aceptar(p)}>
                      {elegidas.length === p.operaciones.length ? (p.ausencia ? 'Confirmar' : 'Aceptar') : `Aceptar ${elegidas.length} de ${p.operaciones.length}`}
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
