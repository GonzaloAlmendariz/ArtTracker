// Panel de revisión bajo un entregable (dueño, 2 oct 2026: «si voy a revisión
// se abre algo profesional abajo para ello»). Aparece mientras el producto
// espera tu revisión, está en tus manos o el equipo lo corrige. A la izquierda,
// las rondas; a la derecha, lo observado en la última devolución (que verificas
// punto por punto cuando vuelve) y lo que toca hacer según de quién es el turno.
// Usa el mismo ciclo que Panorama › Por revisar (lib/revision.js).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import LlegadaRonda from '../../components/LlegadaRonda.jsx';
import EditorObservaciones from '../../components/EditorObservaciones.jsx';
import PlazoDevolucion from '../../components/PlazoDevolucion.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { feriadosSet, responsablesDeEntregable } from '../../lib/domain.js';
import { diaDe, puntualidadDeRonda, textoPuntualidad } from '../../lib/recorrido-entregable.js';
import { cicloDe, cuandoConHora, diaEnFrase, normalizarRondas, observacionesAVerificar, plazoCorreccionPorDefecto } from '../../lib/revision.js';
import { alargaConLaRonda, devolverYAlargar, textoDeAlargue } from '../../lib/ronda-con-plazo.js';
import { IconCita, IconEditar, IconHecha, IconPendiente } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import './panel-revision.css';

// Las fases en que el panel está abierto.
export const FASES_CON_PANEL = new Set(['listo', 'revision', 'comentarios']);

const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);

function resultadoDeRonda(ronda, hoy) {
  if (ronda.resultado === 'visto_bueno') return { tono: 'ok', texto: `Visto bueno ${diaEnFrase(ronda.cerradaEn?.slice(0, 10), hoy)}` };
  if (ronda.resultado === 'comentarios') {
    const n = ronda.observaciones?.length;
    return { tono: 'devuelta', texto: n ? `Devuelta con ${n === 1 ? '1 observación' : `${n} observaciones`}` : 'Devuelta con comentarios' };
  }
  return { tono: 'actual', texto: ronda.revisionDesde ? 'En tu revisión' : 'Espera tu revisión' };
}

export default function PanelRevision({ data, proyecto, entregable, hoy, mutate, personaDe, devolviendo, onDevolviendo }) {
  const toast = useToast();
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const ciclo = cicloDe(entregable);
  const rondas = normalizarRondas(entregable.rondas);
  const verificar = observacionesAVerificar(entregable);
  const [observaciones, setObservaciones] = useState(['']);
  const [plazo, setPlazo] = useState(() => plazoCorreccionPorDefecto(hoy, feriados));
  // La llegada que estás corrigiendo (solo de rondas que registraste tú).
  const [llegada, setLlegada] = useState(null);
  const ids = { proyectoId: proyecto.id, entregableId: entregable.id };
  const nombre = entregable.nombre;
  const escritas = observaciones.map((texto) => texto.trim()).filter(Boolean);
  const alargue = devolviendo && plazo ? textoDeAlargue(alargaConLaRonda(data, proyecto.id, entregable.id, plazo)) : null;
  const pendientes = verificar && !verificar.soloLectura ? verificar.observaciones.filter((o) => o.estado === 'pendiente').length : 0;
  const ultima = rondas.at(-1);
  const quien = (ronda) => (ronda.enviadoPor ? personaDe(ronda.enviadoPor)?.nombre ?? 'Alguien que ya no está en el equipo' : null);
  const aCargo = responsablesDeEntregable(entregable).map((id) => personaDe(id)?.nombre).filter(Boolean);
  const destinatario = aCargo.length ? aCargo.join(' y ') : 'el equipo';
  const abrirLlegada = (ronda, indice) => setLlegada({
    ronda: ronda.n,
    dia: diaDe(ronda.enviadoEn),
    hora: null,
    min: diaDe(rondas[indice - 1]?.cerradaEn) ?? undefined,
    max: diaDe(ronda.revisionDesde ?? ronda.cerradaEn) ?? hoy,
  });
  const guardarLlegada = () => {
    if (llegada?.dia) mutate(mut.fijarLlegadaRonda({ ...ids, ronda: llegada.ronda, dia: llegada.dia, hora: llegada.hora }));
    setLlegada(null);
  };

  const accion = (cambio, mensaje, uniqueID, colecciones = ['proyectos']) => aplicarConDeshacer({ toast, mutate, cambio, colecciones, mensaje, uniqueID });
  const empezar = () => mutate(mut.empezarRevision(ids));
  const vistoBueno = () => accion(mut.darVistoBueno(ids), `Visto bueno a «${nombre}»`, 'revision-visto-bueno', ['proyectos', 'micros']);
  const reenviado = () => accion(mut.recibirParaRevision(ids), `«${nombre}» vuelve a tu revisión`, 'revision-recibir', ['proyectos', 'micros']);
  const marcar = (observacion) => mutate(mut.marcarObservacion({
    ...ids, ronda: verificar.ronda, observacionId: observacion.id, estado: observacion.estado === 'resuelta' ? 'pendiente' : 'resuelta',
  }));
  const cancelarDevolucion = () => { onDevolviendo(false); setObservaciones(['']); };
  const devolver = () => {
    if (!escritas.length || !plazo) return;
    accion(devolverYAlargar({ ...ids, observaciones: escritas, plazo }),
      `«${nombre}» vuelve al equipo con ${escritas.length === 1 ? '1 observación' : `${escritas.length} observaciones`}`, 'revision-devolver', ['proyectos', 'macros', 'micros']);
    cancelarDevolucion();
  };

  // Qué está pasando, en una frase.
  const estado = {
    listo: ultima && (quien(ultima) ? `${quien(ultima)} lo envió ${cuandoConHora(ultima.enviadoEn, hoy)}` : `Lo registraste ${cuandoConHora(ultima.enviadoEn, hoy)}`),
    revision: ultima?.revisionDesde && `En tu revisión desde ${cuandoConHora(ultima.revisionDesde, hoy)}`,
    comentarios: verificar && `Lo devolviste ${cuandoConHora(verificar.devueltaEn, hoy)}`,
  }[ciclo.fase];
  const plazoEquipo = ciclo.fase === 'comentarios' && verificar?.plazo ? `El equipo lo corrige hasta ${diaEnFrase(verificar.plazo, hoy)}` : null;

  return (
    <section className="revision-panel" aria-label={`Revisión de ${nombre}`} data-fase={ciclo.fase}>
      <ol className="revision-panel-rondas" aria-label="Rondas de revisión">
        {rondas.map((ronda, indice) => {
          const resultado = resultadoDeRonda(ronda, hoy);
          const llego = diaDe(ronda.enviadoEn);
          const puntualidad = puntualidadDeRonda(entregable, indice);
          // Una ronda que registraste tú pudo llegar antes: su llegada se corrige.
          const corregible = !ronda.enviadoPor;
          return (
            <li key={ronda.n} data-tono={resultado.tono} data-corrigiendo={llegada?.ronda === ronda.n || undefined}>
              <strong>Ronda {ronda.n}</strong>
              <span className="revision-panel-llego">
                {quien(ronda) ? `${quien(ronda)} la envió` : 'Llegó'} {ronda.llegoSinHora ? diaEnFrase(llego, hoy) : cuandoConHora(ronda.enviadoEn, hoy)}
                {corregible && (
                  <button type="button" className="revision-panel-corregir" onClick={() => abrirLlegada(ronda, indice)}
                    aria-label={`Corregir cuándo llegó la ronda ${ronda.n}`} title="Si te lo entregaron antes de registrarlo">
                    <IconEditar aria-hidden="true" />
                  </button>
                )}
              </span>
              {/* En un renglón: en qué quedó la ronda y si llegó a tiempo. */}
              <span className="revision-panel-estado-ronda">
                <span className="revision-panel-resultado">{resultado.texto}</span>
                {puntualidad.dias != null && (
                  <span className="revision-panel-puntualidad" data-tarde={puntualidad.dias > 0 || undefined}>{textoPuntualidad(puntualidad)}</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="revision-panel-cuerpo">
        {llegada && (
          <form className="revision-panel-corregir-llegada" aria-label={`Corregir cuándo llegó la ronda ${llegada.ronda}`}
            onSubmit={(evento) => { evento.preventDefault(); guardarLlegada(); }}>
            <LlegadaRonda value={llegada} onChange={(valor) => setLlegada({ ...llegada, ...valor })} hoy={hoy}
              min={llegada.min} max={llegada.max} titulo={`¿Cuándo te entregaron la ronda ${llegada.ronda}?`} />
            <div className="revision-panel-acciones">
              <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setLlegada(null)} />
              <Button label="Guardar la llegada" variant="secondary" size="sm" type="submit" isDisabled={!llegada.dia} />
            </div>
          </form>
        )}
        {estado && (
          <p className="revision-panel-estado">
            {conMayuscula(estado)}
            {plazoEquipo && <small>{plazoEquipo}</small>}
          </p>
        )}

        {/* Lo que llegó con la versión: se revisa aquí mismo, sin bajar al historial. */}
        {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && ultima && (
          <EntregaRecibida ronda={ultima} quien={quien(ultima)} />
        )}

        {verificar && verificar.observaciones.length > 0 && (
          <div className="revision-panel-observaciones">
            <h4 className="micro-label">
              {ciclo.fase === 'comentarios' ? 'Lo que debe corregir' : `Verifica lo observado en la ronda ${verificar.ronda}`}
            </h4>
            <ul>
              {verificar.observaciones.map((observacion) => {
                const resuelta = observacion.estado === 'resuelta';
                const Icono = resuelta ? IconHecha : IconPendiente;
                // Se marca cuando vuelve a tus manos; mientras el equipo corrige, se lee.
                const marcable = !verificar.soloLectura && ciclo.fase !== 'comentarios';
                // Tanda 7: el equipo marca lo que corrigió; tú lo confirmas aquí.
                const atendida = !resuelta && observacion.atendidaEn
                  ? `Corregida por ${personaDe?.(observacion.atendidaPor)?.nombre ?? 'el equipo'}`
                  : null;
                return (
                  <li key={observacion.id} data-estado={observacion.estado}>
                    {marcable ? (
                      <button type="button" aria-pressed={resuelta} onClick={() => marcar(observacion)}
                        aria-label={`${observacion.texto}: ${resuelta ? 'resuelta' : 'por verificar'}`}>
                        <Icono aria-hidden="true" />
                        <span>{observacion.texto}</span>
                        <small>{resuelta ? 'Resuelta' : atendida ? `Por verificar · ${atendida}` : 'Por verificar'}</small>
                      </button>
                    ) : (
                      <span className="revision-panel-observacion">
                        <Icono aria-hidden="true" />
                        <span>{observacion.texto}</span>
                        {!verificar.soloLectura && <small>{resuelta ? 'Resuelta' : atendida ?? 'Pendiente'}</small>}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {devolviendo ? (
          <form className="devolucion" aria-label={`Devolver ${nombre} con observaciones`} onSubmit={(evento) => { evento.preventDefault(); devolver(); }}>
            <header className="devolucion-cabeza">
              <span className="devolucion-icono" aria-hidden="true"><IconCita /></span>
              <span>
                <strong>Devolver a {destinatario} con observaciones</strong>
                <small>Ronda {ciclo.ronda}</small>
              </span>
            </header>
            <div className="devolucion-cuerpo">
              <div className="devolucion-observaciones">
                <span className="micro-label">Observaciones</span>
                <EditorObservaciones value={observaciones} onChange={setObservaciones} autoFocus />
              </div>
              <PlazoDevolucion value={plazo} onChange={setPlazo} hoy={hoy} feriados={feriados} alargue={alargue} />
            </div>
            <footer className="devolucion-pie">
              <p aria-live="polite">
                {escritas.length > 0 && plazo && (
                  <>Vuelve a {destinatario} con <strong>{escritas.length === 1 ? '1 observación' : `${escritas.length} observaciones`}</strong> para <strong>{diaEnFrase(plazo, hoy)}</strong></>
                )}
              </p>
              <Button label="Cancelar" variant="ghost" size="sm" onClick={cancelarDevolucion} />
              <Button label={escritas.length > 1 ? `Devolver con ${escritas.length} observaciones` : 'Devolver con la observación'}
                variant="primary" size="sm" type="submit" isDisabled={!escritas.length || !plazo} />
            </footer>
          </form>
        ) : (
          <div className="revision-panel-acciones">
            {ciclo.fase === 'listo' && <Button label="Empezar revisión" variant="secondary" size="sm" onClick={empezar} />}
            {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && (
              <>
                <Button label="Devolver con observaciones" variant="secondary" size="sm" onClick={() => onDevolviendo(true)} />
                <Button label={pendientes ? `Dar visto bueno (${pendientes} sin verificar)` : 'Dar visto bueno'} variant="primary" size="sm"
                  icon={<IconHecha aria-hidden="true" />} onClick={vistoBueno} />
              </>
            )}
            {ciclo.fase === 'comentarios' && (
              <Button label="Ya lo reenviaron" variant="secondary" size="sm" onClick={reenviado} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
