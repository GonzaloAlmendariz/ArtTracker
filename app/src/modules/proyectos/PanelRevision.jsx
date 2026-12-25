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
import LoQueToca from '../../components/LoQueToca.jsx';
import ObservacionesRonda from '../../components/ObservacionesRonda.jsx';
import { alAnotarFalta, alMarcarPunto } from '../../lib/verificar-observaciones.js';
import { observacionesDeRonda } from '../../lib/ciclo-a-la-vista.js';
import { alAnotarLoQueFalta, alMarcarEnLaDevolucion, observacionesEscritas } from '../../lib/devolucion.js';
import PlazoDevolucion from '../../components/PlazoDevolucion.jsx';
import { useCorreoAlCerrar } from '../../components/useCorreoDeDevolucion.jsx';
import { hayBorradorDevolucion, useBorradorDevolucion } from '../../components/useBorradorDevolucion.js';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import PreguntasDeObservacion from '../../components/PreguntasDeObservacion.jsx';
import PuntosSinMarcar from '../../components/PuntosSinMarcar.jsx';
import { useAyudasAlDevolver } from '../../components/useAyudasAlDevolver.js';
import { agregarObservaciones, plazoAlDevolver } from '../../lib/ayudas-al-devolver.js';
import { useMensajeDeEntregable } from '../../lib/use-mensaje-entregable.js';
import { useStoreOpcional } from '../../lib/store.jsx';
import { feriadosSet, responsablesDeEntregable } from '../../lib/domain.js';
import { diaDe, diaDeLlegada, puntualidadDeRonda, textoPuntualidad } from '../../lib/recorrido-entregable.js';
import { TEXTO_FUERA_DE_HORARIO, fueraDeHorario } from '../../lib/momento-dia.js';
import { rotuloDeAvance } from '../../lib/avance-por-nombre.js';
import { avancesDe, cicloDe, cuandoConHora, diaEnFrase, normalizarRondas, observacionesAVerificar } from '../../lib/revision.js';
import { devolverYAlargar, textoDeDevolucion } from '../../lib/ronda-con-plazo.js';
import { IconCita, IconEditar, IconHecha } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import './panel-revision.css';

// Las fases en que el panel está abierto.
export const FASES_CON_PANEL = new Set(['listo', 'revision', 'comentarios']);

const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);

const contarPendientes = (n) => (n === 1 ? '1 pendiente' : `${n} pendientes`);

export default function PanelRevision({ data, proyecto, entregable, hoy, mutate, personaDe, devolviendo, onDevolviendo }) {
  const toast = useToast();
  const correoDeDevolucion = useCorreoAlCerrar('devolucion');
  const correoDeVistoBueno = useCorreoAlCerrar('visto_bueno');
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const ciclo = cicloDe(entregable);
  const rondas = normalizarRondas(entregable.rondas);
  const verificar = observacionesAVerificar(entregable);
  const conCorreo = Boolean(useStoreOpcional()?.correoDeDevolucion);
  // La llegada que estás corrigiendo (solo de rondas que registraste tú).
  const [llegada, setLlegada] = useState(null);
  const ids = { proyectoId: proyecto.id, entregableId: entregable.id };
  const nombre = entregable.nombre;
  const observado = verificar ? observacionesDeRonda(rondas[verificar.ronda - 1]) : null;
  // Lo que quedó sin resolver en sus avances se verifica aquí, hasta que este
  // producto se devuelva: entonces pasa a sus propias observaciones.
  const avances = verificar || !['listo', 'revision'].includes(ciclo.fase) ? [] : avancesDe(proyecto, entregable.id);
  const [vistasDeAvances] = useState(() => new Set());
  const deAvances = avances.flatMap((avance) => {
    const suyo = observacionesAVerificar(avance);
    const puntos = suyo ? observacionesDeRonda(normalizarRondas(avance.rondas)[suyo.ronda - 1]) : null;
    // Al marcar la última, la lista sigue a la vista por si fue un error.
    if (puntos?.marcable && puntos.resueltas < puntos.puntos.length) vistasDeAvances.add(avance.id);
    return puntos?.marcable && vistasDeAvances.has(avance.id) ? [{ id: avance.id, ronda: suyo.ronda, rotulo: rotuloDeAvance(avances, avance.id), observaciones: puntos }] : [];
  });
  const pendientesDeAvances = deAvances.flatMap((a) => a.observaciones.puntos.filter((p) => !p.resuelta).map((p) => p.texto));
  // Al abrir la devolución, la lista empieza con lo que quedó sin resolver o con
  // lo que ya se escribió. El plazo depende de la hora: se mira al abrir.
  const [porAgregar, setPorAgregar] = useState([]);
  const abrirDevolucion = (textos = []) => { setPorAgregar(textos); onDevolviendo(true); };
  const salida = devolviendo ? plazoAlDevolver(data, { conCorreo }) : null;
  const borrador = useBorradorDevolucion({
    entregableId: entregable.id, ronda: ciclo.ronda, observado, hoy, abierta: Boolean(devolviendo), deAvances: pendientesDeAvances, agregar: porAgregar,
    plazoPropuesto: () => plazoAlDevolver(data, { conCorreo }).plazo,
  });
  const { devolucion, setDevolucion, plazo, setPlazo } = borrador;
  const escritas = devolucion ? observacionesEscritas(devolucion.observaciones) : [];
  const alargue = devolviendo && plazo ? textoDeDevolucion(data, proyecto.id, entregable.id, plazo, hoy) : null;
  const pendientes = (observado?.marcable ? observado.puntos.length - observado.resueltas : 0) + pendientesDeAvances.length;
  const ultima = rondas.at(-1);
  const ayudas = useAyudasAlDevolver({ data, proyecto, entregable, ronda: ultima, hoy, mutate });
  const mensaje = useMensajeDeEntregable({ proyectoId: proyecto.id, entregable, mutate, perfilId: data.ajustes?.miResponsableId || null });
  const agregar = (textos) => {
    if (devolviendo) setDevolucion((actual) => agregarObservaciones(actual, textos));
    else abrirDevolucion(textos);
  };
  const quien = (ronda) => (ronda.enviadoPor ? personaDe(ronda.enviadoPor)?.nombre ?? 'Alguien que ya no está en el equipo' : null);
  const aCargo = responsablesDeEntregable(entregable).map((id) => personaDe(id)?.nombre).filter(Boolean);
  const destinatario = aCargo.length ? aCargo.join(' y ') : 'el equipo';
  const abrirLlegada = (ronda, indice) => setLlegada({
    ronda: ronda.n,
    dia: diaDeLlegada(ronda),
    hora: null,
    min: diaDe(rondas[indice - 1]?.cerradaEn) ?? undefined,
    max: diaDe(ronda.revisionDesde ?? ronda.cerradaEn) ?? hoy,
  });
  const guardarLlegada = () => {
    if (llegada?.dia) mutate(mut.fijarLlegadaRonda({ ...ids, ronda: llegada.ronda, dia: llegada.dia, hora: llegada.hora }));
    setLlegada(null);
  };

  const accion = (cambio, mensaje, uniqueID, colecciones = ['proyectos'], alCerrar = {}) => aplicarConDeshacer({ toast, mutate, cambio, colecciones, mensaje, uniqueID, ...alCerrar });
  const empezar = () => mutate(mut.empezarRevision(ids));
  const vistoBueno = () => {
    const correo = correoDeVistoBueno({ ...ids, ronda: ciclo.ronda });
    accion(mut.darVistoBueno(ids), `Visto bueno a "${nombre}"`, 'revision-visto-bueno', ['proyectos', 'macros', 'micros'], { alDeshacer: correo.cancelar, alCerrar: correo.salir });
  };
  const reenviado = () => accion(mut.recibirParaRevision(ids), `"${nombre}" vuelve a tu revisión`, 'revision-recibir', ['proyectos', 'micros']);
  const marcar = (punto) => {
    mutate(alMarcarPunto(ids, verificar.ronda, punto));
    if (devolviendo) setDevolucion((actual) => alMarcarEnLaDevolucion(actual, punto, verificar.ronda));
  };
  const anotarFalta = (punto, falta) => {
    mutate(alAnotarFalta(ids, verificar.ronda, punto, falta));
    if (devolviendo) setDevolucion((actual) => alAnotarLoQueFalta(actual, punto, falta));
  };
  const deAvance = (avance) => ({ proyectoId: proyecto.id, entregableId: avance.id });
  const devolver = () => {
    if (!escritas.length || !plazo) return;
    const correo = correoDeDevolucion({ ...ids, ronda: ciclo.ronda });
    accion(devolverYAlargar({ ...ids, mensaje: devolucion.mensaje, observaciones: escritas, plazo }),
      `"${nombre}" vuelve al equipo con ${escritas.length === 1 ? '1 observación' : `${escritas.length} observaciones`}`, 'revision-devolver', ['proyectos', 'macros', 'micros'],
      { alDeshacer: () => { correo.cancelar(); borrador.recuperar(); abrirDevolucion(); }, alCerrar: correo.salir });
    borrador.entregar();
    onDevolviendo(false);
  };

  // Lo que toca, con lo que hace falta para decidirlo: quién la envió y cuándo,
  // si llegó tarde y cuánto queda por verificar. El plazo se dice una vez, aquí.
  const corrigiendo = ciclo.fase === 'comentarios';
  const puntualidad = ultima ? puntualidadDeRonda(entregable, rondas.length - 1) : { dias: null };
  const llegoTarde = !corrigiendo && puntualidad.dias > 0;
  const plazoVencido = corrigiendo && Boolean(verificar?.plazo) && verificar.plazo < hoy;
  const recibida = ultima && (quien(ultima) ? `${quien(ultima)} la envió ${cuandoConHora(ultima.enviadoEn, hoy)}` : `La registraste ${cuandoConHora(ultima.enviadoEn, hoy)}`);
  const detalle = corrigiendo
    ? [verificar?.plazo && `${conMayuscula(destinatario)} ${plazoVencido ? 'debía corregirla' : aCargo.length > 1 ? 'la corrigen hasta' : 'la corrige hasta'} ${diaEnFrase(verificar.plazo, hoy)}`]
    : [recibida,
      [llegoTarde && textoPuntualidad(puntualidad), ultima && !ultima.llegoSinHora && fueraDeHorario(ultima.enviadoEn) && TEXTO_FUERA_DE_HORARIO].filter(Boolean).join(', '),
      pendientes > 0 && (pendientes === 1 ? 'Falta 1 observación por verificar' : `Faltan ${pendientes} observaciones por verificar`)];

  return (
    <section className="revision-panel" aria-label={`Revisión de ${nombre}`} data-fase={ciclo.fase}>
      <LoQueToca clave={corrigiendo ? 'corregir' : 'revisar'} tarde={plazoVencido} detalle={detalle}
        titulo={corrigiendo ? `Esperar la versión ${ciclo.ronda + 1}` : `Revisar la versión ${ciclo.ronda}`}>
        {!devolviendo && (
          <div className="lo-que-toca-acciones">
            {!corrigiendo && hayBorradorDevolucion(entregable.id, ciclo.ronda) && (
              <button type="button" className="revision-sin-enviar" onClick={() => abrirDevolucion()}><IconEditar aria-hidden="true" />Observaciones sin enviar</button>
            )}
            {corrigiendo && <Button label={`Recibí la versión ${ciclo.ronda + 1} por otro medio`} variant="secondary" size="sm" onClick={reenviado} />}
            {ciclo.fase === 'listo' && (
              <>
                <Button label="Empezar revisión" variant="primary" size="sm" onClick={empezar} />
                <Button label="Dar visto bueno" variant="secondary" size="sm" onClick={vistoBueno} />
              </>
            )}
            {/* Con algo sin verificar, lo que sigue es devolverla. */}
            {ciclo.fase === 'revision' && (pendientes ? (
              <>
                <Button label={`Devolver con ${contarPendientes(pendientes)}`} variant="primary" size="sm" onClick={() => abrirDevolucion()} />
                <Button label="Dar visto bueno" variant="secondary" size="sm" onClick={vistoBueno} />
              </>
            ) : (
              <>
                <Button label="Dar visto bueno" variant="primary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={vistoBueno} />
                <Button label="Devolver" variant="ghost" size="sm" onClick={() => abrirDevolucion()} />
              </>
            ))}
          </div>
        )}
      </LoQueToca>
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
        {/* Lo que llegó con la versión: se revisa aquí mismo, sin bajar al historial. */}
        {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && ultima && (
          <EntregaRecibida producto={entregable.nombre} ronda={ultima} anterior={rondas.at(-2)} quien={quien(ultima)} plana />
        )}
        {(ciclo.fase === 'listo' || ciclo.fase === 'revision') && <PuntosSinMarcar ronda={ultima} onAgregar={agregar} />}
        {/* Lo que registraste tú pudo llegar antes: su llegada se corrige. */}
        {!corrigiendo && ultima && !ultima.enviadoPor && !llegada && (
          <Button className="lo-que-toca-corregir" label={`Corregir cuándo llegó la versión ${ultima.n}`} variant="ghost" size="sm"
            icon={<IconEditar aria-hidden="true" />} onClick={() => abrirLlegada(ultima, rondas.length - 1)} />
        )}

        {observado && observado.puntos.length > 0 && (
          <div className="revision-panel-observaciones">
            <h4 className="micro-label">
              {corrigiendo ? 'Observaciones por corregir' : `Verifica lo observado en la versión ${verificar.ronda}`}
            </h4>
            <ObservacionesRonda observaciones={observado} nombreDe={(id) => personaDe?.(id)?.nombre ?? null}
              onMarcar={observado.marcable && !corrigiendo ? marcar : null} onFalta={anotarFalta}
              preguntas={(punto, numero) => <PreguntasDeObservacion entregable={entregable} punto={punto} numero={numero} hoy={hoy} personaDe={personaDe} mensaje={mensaje} />} />
          </div>
        )}

        {deAvances.map((avance) => (
          <div key={avance.id} className="revision-panel-observaciones">
            <h4 className="micro-label">{avance.rotulo}</h4>
            <ObservacionesRonda observaciones={avance.observaciones} nombreDe={(id) => personaDe?.(id)?.nombre ?? null} 
              onMarcar={(punto) => mutate(alMarcarPunto(deAvance(avance), avance.ronda, punto))} onFalta={(punto, falta) => mutate(alAnotarFalta(deAvance(avance), avance.ronda, punto, falta))} />
          </div>
        ))}

        {devolviendo && devolucion && (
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
                <EditorObservaciones value={devolucion} onChange={setDevolucion} autoFocus {...ayudas} />
              </div>
              <PlazoDevolucion value={plazo} onChange={setPlazo} hoy={hoy} feriados={feriados} alargue={alargue} cuandoSaleElCorreo={salida.cuando} />
            </div>
            <footer className="devolucion-pie">
              <p aria-live="polite">
                {escritas.length > 0 && plazo && (
                  <>Vuelve a {destinatario} con <strong>{escritas.length === 1 ? '1 observación' : `${escritas.length} observaciones`}</strong> para <strong>{diaEnFrase(plazo, hoy)}</strong></>
                )}
              </p>
              {borrador.cambiada && <Button label="Descartar" variant="ghost" size="sm" onClick={() => { borrador.descartar(); onDevolviendo(false); }} />}
              <Button label={borrador.cambiada ? 'Cerrar' : 'Cancelar'} variant="ghost" size="sm" onClick={() => onDevolviendo(false)} />
              <Button label={escritas.length > 1 ? `Devolver con ${escritas.length} observaciones` : 'Devolver con la observación'}
                variant="primary" size="sm" type="submit" isDisabled={!escritas.length || !plazo} />
            </footer>
          </form>
        )}
      </div>
    </section>
  );
}
