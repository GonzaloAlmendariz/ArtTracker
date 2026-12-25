// Historial de versiones de un entregable (versión 2, tanda 11): cada envío
// con lo que cambió, de la más reciente a la primera. Lo que cambió junta la
// nota de quien la envió, las observaciones que atiende, el archivo y si
// llegó a tiempo. Quien puede editar anota o corrige la nota de cada versión.
// Los datos salen de lib/historial-versiones.js.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { anotarCambiosDeVersion, frasesDeCambio, historialDeVersiones } from '../lib/historial-versiones.js';
import { cuandoConHora, MAX_TEXTO_CAMBIOS, normalizarRondas } from '../lib/revision.js';
import { fmtCorto } from '../lib/domain.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { TEXTO_FUERA_DE_HORARIO, fueraDeHorario } from '../lib/momento-dia.js';
import { claseDeArchivo, urlVistaPrevia } from '../lib/visor-drive.js';
import VisorVersion from './VisorVersion.jsx';
import { AdjuntosVersion, FaltaEnVersion, nombreDeEntrega } from './SubirArchivos.jsx';
import './historial-versiones.css';

const VISIBLES = 3;

export default function HistorialVersiones({
  proyectoId, entregable, hoy, mutate = null, perfilId = null, nombreDe = () => null, soloLectura = false, className = '', soloAnteriores = false,
}) {
  const [viendo, setViendo] = useState(null);
  const store = useStoreOpcional();
  const puedeEditar = Boolean(mutate) && !soloLectura && !store?.soloLectura;
  const [editando, setEditando] = useState(null);
  const [borrador, setBorrador] = useState('');
  const [verTodas, setVerTodas] = useState(false);
  const todas = historialDeVersiones(entregable, { nombreDe });
  // La más reciente va primero; se omite si ya se ve en la revisión.
  const versiones = soloAnteriores ? todas.slice(1) : todas;
  if (!versiones.length) return null;
  const visibles = verTodas ? versiones : versiones.slice(0, VISIBLES);
  const largo = borrador.trim().length;
  const demasiadoLargo = largo > MAX_TEXTO_CAMBIOS;

  const abrir = (n) => {
    const ronda = normalizarRondas(entregable.rondas).find((r) => r.n === n);
    setBorrador(ronda?.cambios ?? '');
    setEditando(n);
  };
  const guardar = () => {
    if (demasiadoLargo || editando == null) return;
    mutate(anotarCambiosDeVersion({ proyectoId, entregableId: entregable.id, n: editando, cambios: borrador }));
    setEditando(null);
  };

  return (
    <section className={`versiones ${className}`.trim()} aria-label={`Versiones de ${entregable.nombre}`}>
      <h4 className="micro-label">{soloAnteriores ? (versiones.length > 1 ? 'Versiones anteriores' : 'Versión anterior') : 'Versiones'}</h4>
      <ol className="versiones-lista">
        {visibles.map((v) => {
          const frases = frasesDeCambio(v);
          const fuera = !v.sinHora && fueraDeHorario(v.enviadoEn);
          return (
            <li key={v.n} className="version" data-version={v.n} data-vigente={v.vigente || undefined}>
              <p className="version-cabeza">
                <strong>Versión {v.n}</strong>
                {v.vigente && versiones.length > 1 && <span className="version-chip">Más reciente</span>}
                <span className="version-chip" data-tono={v.resultado.tono}>{v.resultado.texto}</span>
                <time className="tnum" dateTime={v.enviadoEn}>
                  {v.quien ? `${v.quien}, ` : ''}
                  {v.sinHora ? fmtCorto(v.enviadoEn.slice(0, 10)) : cuandoConHora(v.enviadoEn, hoy)}
                </time>
              </p>
              {editando === v.n ? (
                <div className="version-editar">
                  <TextArea
                    label={v.n === 1 ? 'Descripción de la versión 1' : `Cambios de la versión ${v.n}`}
                    placeholder="Una idea por línea"
                    value={borrador}
                    rows={3}
                    onChange={setBorrador}
                    status={demasiadoLargo ? { type: 'error', message: `Máximo ${MAX_TEXTO_CAMBIOS} caracteres. Este texto tiene ${largo}.` } : undefined}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter' && (evento.metaKey || evento.ctrlKey)) { evento.preventDefault(); guardar(); }
                      if (evento.key === 'Escape') { evento.stopPropagation(); setEditando(null); }
                    }}
                  />
                  <div className="version-acciones">
                    <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setEditando(null)} />
                    <Button label="Guardar" variant="primary" size="sm" onClick={guardar} isDisabled={demasiadoLargo} />
                  </div>
                </div>
              ) : (
                <>
                  {frases.length > 0
                    ? <ul className="version-cambios">{frases.map((f, i) => <li key={i}>{f}</li>)}</ul>
                    : v.n > 1 && !v.adjuntos.length && <p className="version-sin">Sin nota de lo que cambió.</p>}
                  <AdjuntosVersion adjuntos={v.adjuntos} anteriores={versiones.find((x) => x.n === v.n - 1)?.adjuntos} zip={nombreDeEntrega(entregable.nombre, v.n)} compacta />
                  <FaltaEnVersion noVa={v.noVa} />
                  {(v.puntualidad || fuera || v.enRevision || v.plazoCorreccion) && (
                    <p className="version-pie">
                      {[
                        v.puntualidad,
                        fuera && TEXTO_FUERA_DE_HORARIO,
                        v.enRevision && `En revisión ${v.enRevision}`,
                        v.plazoCorreccion && `Nueva fecha: ${fmtCorto(v.plazoCorreccion)}`,
                      ].filter(Boolean).map((parte, i) => (i ? parte.charAt(0).toLocaleLowerCase('es') + parte.slice(1) : parte)).join(', ')}
                    </p>
                  )}
                  {(urlVistaPrevia(v.archivo) || puedeEditar) && (
                    <div className="version-botones">
                      {urlVistaPrevia(v.archivo) && (
                        <Button
                          label={claseDeArchivo(v.archivo.nombre) ? `Ver el ${claseDeArchivo(v.archivo.nombre)}` : 'Ver el archivo'}
                          variant="secondary" size="sm" onClick={() => setViendo(v.n)}
                        />
                      )}
                      {puedeEditar && (
                        <Button
                          label={v.n === 1 ? `${v.cambios.length ? 'Editar' : 'Agregar'} descripción` : `${v.cambios.length ? 'Editar' : 'Anotar'} qué cambió`}
                          variant="ghost" size="sm" onClick={() => abrir(v.n)}
                        />
                      )}
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {viendo != null && versiones.some((v) => v.n === viendo) && (
        <VisorVersion
          proyectoId={proyectoId}
          entregable={entregable}
          version={versiones.find((v) => v.n === viendo)}
          hoy={hoy}
          mutate={mutate}
          perfilId={perfilId}
          nombreDe={nombreDe}
          soloLectura={soloLectura}
          onCerrar={() => setViendo(null)}
        />
      )}
      {versiones.length > VISIBLES && (
        <Button
          label={verTodas ? 'Ver solo las últimas' : `Ver las ${versiones.length} versiones`}
          variant="ghost" size="sm" className="versiones-mas" onClick={() => setVerTodas((x) => !x)}
        />
      )}
    </section>
  );
}
