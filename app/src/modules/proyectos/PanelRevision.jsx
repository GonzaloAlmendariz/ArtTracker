// Panel de revisión bajo un entregable (dueño, 2 oct 2026: «si voy a revisión
// se abre algo profesional abajo para ello»). Aparece mientras el producto
// espera tu revisión, está en tus manos o el equipo lo corrige: en qué va, lo
// que llegó, lo observado en la última devolución (que verificas punto por
// punto cuando vuelve) y lo que toca hacer según de quién es el turno.
// Usa el mismo ciclo que Panorama › Por revisar (lib/revision.js).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import LlegadaRonda from '../../components/LlegadaRonda.jsx';
import EditorObservaciones from '../../components/EditorObservaciones.jsx';
import TextoObservacion, { MensajeDevolucion } from '../../components/TextoObservacion.jsx';
import { devolucionVacia, observacionesEscritas } from '../../lib/devolucion.js';
import PlazoDevolucion from '../../components/PlazoDevolucion.jsx';
import { useCorreoDeDevolucion, useCorreoDeVistoBueno } from '../../components/useCorreoDeDevolucion.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { feriadosSet, responsablesDeEntregable } from '../../lib/domain.js';
import { diaDe, puntualidadDeRonda, textoPuntualidad } from '../../lib/recorrido-entregable.js';
import { TEXTO_FUERA_DE_HORARIO, fueraDeHorario } from '../../lib/momento-dia.js';
import { cicloDe, cuandoConHora, diaEnFrase, normalizarRondas, observacionesAVerificar, plazoCorreccionPorDefecto } from '../../lib/revision.js';
import { devolverYAlargar, textoDeDevolucion } from '../../lib/ronda-con-plazo.js';
import { IconCita, IconEditar, IconHecha, IconPendiente } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import './panel-revision.css';

// Las fases en que el panel está abierto.
export const FASES_CON_PANEL = new Set(['listo', 'revision', 'comentarios']);

const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);

export default function PanelRevision({ data, proyecto, entregable, hoy, mutate, personaDe, devolviendo, onDevolviendo }) {
  const toast = useToast();
  const avisarPorCorreo = useCorreoDeDevolucion();
  const correoDeVistoBueno = useCorreoDeVistoBueno();
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const ciclo = cicloDe(entregable);
  const rondas = normalizarRondas(entregable.rondas);
  const verificar = observacionesAVerificar(entregable);
  const [devolucion, setDevolucion] = useState(devolucionVacia);
  const [plazo, setPlazo] = useState(() => plazoCorreccionPorDefecto(hoy, feriados));
  // La llegada que estás corrigiendo (solo de rondas que registraste tú).
  const [llegada, setLlegada] = useState(null);
  const ids = { proyectoId: proyecto.id, entregableId: entregable.id };
  const nombre = entregable.nombre;
  const escritas = observacionesEscritas(devolucion.observaciones);
  const alargue = devolviendo && plazo ? textoDeDevolucion(data, proyecto.id, entregable.id, plazo, hoy) : null;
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

  const accion = (cambio, mensaje, uniqueID, colecciones = ['proyectos'], alDeshacer = null) => aplicarConDeshacer({ toast, mutate, cambio, colecciones, mensaje, uniqueID, alDeshacer });
  const empezar = () => mutate(mut.empezarRevision(ids));
  const vistoBueno = () => {
    let cancelarCorreo = null;
    accion(mut.darVistoBueno(ids), `Visto bueno a "${nombre}"`, 'revision-visto-bueno', ['proyectos', 'micros'], () => cancelarCorreo?.());
    cancelarCorreo = correoDeVistoBueno({ ...ids, ronda: ciclo.ronda });
  };
  const reenviado = () => accion(mut.recibirParaRevision(ids), `"${nombre}" vuelve a tu revisión`, 'revision-recibir', ['proyectos', 'micros']);
  const marcar = (observacion) => mutate(mut.marcarObservacion({
    ...ids, ronda: verificar.ronda, observacionId: observacion.id, estado: observacion.estado === 'resuelta' ? 'pendiente' : 'resuelta',
  }));
  const cancelarDevolucion = () => { onDevolviendo(false); setDevolucion(devolucionVacia()); };
  const devolver = () => {
    if (!escritas.length || !plazo) return;
    accion(devolverYAlargar({ ...ids, mensaje: devolucion.mensaje, observaciones: escritas, plazo }),
      `"${nombre}" vuelve al equipo con ${escritas.length === 1 ? '1 observación' : `${escritas.length} observaciones`}`, 'revision-devolver', ['proyectos', 'macros', 'micros']);
    avisarPorCorreo({ ...ids, ronda: ciclo.ronda });
    cancelarDevolucion();
  };

  // Qué está pasando, en una frase.
  const estado = {
    listo: ultima && (quien(ultima) ? `${quien(ultima)} lo envió ${cuandoConHora(ultima.enviadoEn, hoy)}` : `Lo registraste ${cuandoConHora(ultima.enviadoEn, hoy)}`),
    revision: ultima?.revisionDesde && `En tu revisión desde ${cuandoConHora(ultima.revisionDesde, hoy)}`,
    comentarios: verificar && `Lo devolviste ${cuandoConHora(verificar.devueltaEn, hoy)}`,
  }[ciclo.fase];
  // Debajo: hasta cuándo corrige el equipo o, en tus manos, qué versión es si
  // no es la primera y si llegó tarde.
  const puntualidad = ultima ? puntualidadDeRonda(entregable, rondas.length - 1) : { dias: null };
  const llegoTarde = ciclo.fase !== 'comentarios' && puntualidad.dias > 0;
  const plazoEquipo = ciclo.fase === 'comentarios' && verificar?.plazo ? `El equipo lo corrige hasta ${diaEnFrase(verificar.plazo, hoy)}` : null;
  const detalleEstado = ciclo.fase === 'comentarios' ? plazoEquipo
    : [rondas.length > 1 && `Versión ${rondas.length}`, llegoTarde && textoPuntualidad(puntualidad),
      ciclo.fase === 'listo' && ultima && !ultima.llegoSinHora && fueraDeHorario(ultima.enviadoEn) && TEXTO_FUERA_DE_HORARIO].filter(Boolean).join(', ') || null;

  return (
    <section className="revision-panel" aria-label={`Revisión de ${nombre}`} data-fase={ciclo.fase}>
      <div className="revision-panel-cuerpo">
        {llegada && (
          <form className="revision-panel-corregir-llegada" aria-label={`Corregir cuándo llegó la versión ${llegada.ronda}`}
            onSubmit={(evento) => { evento.preventDefault(); guardarLlegada(); }}>
            <LlegadaRonda value={llegada} onChange={(valor) => setLlegada({ ...llegada, ...valor })} hoy={hoy}
              min={llegada.min} max={llegada.max} titulo={`¿Cuándo te entregaron la versión ${llegada.ronda}?`} />
            <div className="revision-panel-acciones">
              <Button label="Cancelar" variant="ghost" size="sm" onClick={() => setLlegada(null)} />
              <Button label="Guardar la llegada" variant="secondary" size="sm" type="submit" isDisabled={!llegada.dia} />
            </div>
          </form>
        )}
        {estado && (
          <p className="revision-panel-estado">
            <span className="revision-panel-llego">
              {conMayuscula(estado)}
              {/* Lo que registraste tú pudo llegar antes: su llegada se corrige. */}
              {ciclo.fase !== 'comentarios' && ultima && !ultima.enviadoPor && (
                <button type="button" className="revision-panel-corregir" onClick={() => abrirLlegada(ultima, rondas.length - 1)}
                  aria-label={`Corregir cuándo llegó la versión ${ultima.n}`} title="Si te lo entregaron antes de registrarlo">
                  <IconEditar aria-hidden="true" />
                </button>
              )}
            </span>
            {detalleEstado && <small data-tarde={llegoTarde || undefined}>{detalleEstado}</small>}
          </p>
        )}

        {/* Lo que llegó con la versión: se revisa aquí mismo, sin bajar al historial. */}
        {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && ultima && (
          <EntregaRecibida producto={entregable.nombre} ronda={ultima} quien={quien(ultima)} plana />
        )}

        {verificar && verificar.observaciones.length > 0 && (
          <div className="revision-panel-observaciones">
            <h4 className="micro-label">
              {ciclo.fase === 'comentarios' ? 'Lo que debe corregir' : `Verifica lo observado en la versión ${verificar.ronda}`}
            </h4>
            {ciclo.fase === 'comentarios' && <MensajeDevolucion texto={verificar.mensaje} />}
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
                        <TextoObservacion observacion={observacion} />
                        <small>{resuelta ? 'Resuelta' : atendida ? `Por verificar, ${atendida}` : 'Por verificar'}</small>
                      </button>
                    ) : (
                      <span className="revision-panel-observacion">
                        <Icono aria-hidden="true" />
                        <TextoObservacion observacion={observacion} />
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
                <small>Versión {ciclo.ronda}</small>
              </span>
            </header>
            <div className="devolucion-cuerpo">
              <div className="devolucion-observaciones">
                <EditorObservaciones value={devolucion} onChange={setDevolucion} autoFocus />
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
          <div className="revision-panel-acciones" data-principales>
            {ciclo.fase === 'listo' && <Button label="Empezar revisión" variant="secondary" size="sm" onClick={empezar} />}
            {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && (
              <>
                <Button label="Devolver" variant="secondary" size="sm" onClick={() => onDevolviendo(true)} />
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
