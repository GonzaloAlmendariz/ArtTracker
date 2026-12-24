// Lo que alguien del equipo puede hacer con un producto (tanda 7, «abrir la
// app al equipo»): enviar una versión, retirarla mientras nadie la tomó,
// marcar lo que corrigió de una versión devuelta y pedir más plazo. Todo va
// al servidor por accionDelEquipo (POST /api/equipo/operaciones), que vuelve
// a comprobar que el producto es suyo. Solo aparece en la vista del equipo y
// con servidor (o en la demo ?demo=equipo).
//
// Lectura y edición separadas: el detalle se lee arriba; cada acción es un
// botón explícito y lo que pide datos (plazo, envío) abre su formulario.
import TextoObservacion, { MensajeDevolucion } from './TextoObservacion.jsx';
import { leerDevolucion } from '../lib/devolucion.js';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import AppDateField from './AppDateField.jsx';
import PautaRevision from './PautaRevision.jsx';
import { ElegirArchivo } from './ArchivosDrive.jsx';
import SubirArchivos from './SubirArchivos.jsx';
import { useStoreOpcional } from '../lib/store.jsx';
import { entregableCerrado, fmtLargo } from '../lib/domain.js';
import { esVistaDelEquipo, pedirYo } from '../lib/como-equipo.js';
import { autorDeSesion } from '../lib/mutators.js';
import { avisoDeEntrega, productoEsDe } from '../lib/que-te-toca.js';
import { rondaAbierta } from '../lib/revision.js';
import { borrarEnvio, cambiarEnvio, leerEnvio, suscribirEnvios, tieneBorrador } from '../lib/envios-en-curso.js';
import { envioRetirable } from '../lib/revision-equipo.js';
import { participaEn } from '../lib/operaciones/equipo.js';
import { pautaDeEntregable, pautaMarcada } from '../lib/pautas-revision.js';
import { IconEstadoPorVencer as IconReloj, IconEditar, IconHecha, IconPendiente } from '../lib/icons.js';
import './acciones-del-equipo.css';

const lista = (v) => (Array.isArray(v) ? v : []);

// Quién es la persona de la sesión (GET /api/yo una vez). En la demo
// ?demo=equipo, sin sesión, se toma a la primera persona a cargo del
// producto para poder revisar la pantalla.
export function usePersonaDelEquipo(data, { entregable = null, proyecto = null } = {}) {
  const [sesion, setSesion] = useState(() => autorDeSesion());
  useEffect(() => {
    let vivo = true;
    pedirYo().then((yo) => { if (vivo && yo?.personaId) setSesion(yo.personaId); });
    return () => { vivo = false; };
  }, []);
  if (sesion) return sesion;
  const demo = Boolean(import.meta.env?.DEV) && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('demo') === 'equipo';
  if (!demo || (!entregable && !proyecto)) return null;
  const suya = (id) => (entregable ? productoEsDe(data, entregable, id) : participaEn(data, proyecto, id));
  return lista(data?.responsables).find((r) => r.estado !== 'retirado' && suya(r.id))?.id ?? null;
}

// La versión devuelta más reciente que todavía hay que corregir.
export function rondaPorCorregir(entregable) {
  const ultima = lista(entregable?.rondas).at(-1);
  return ultima?.resultado === 'comentarios' && lista(ultima.observaciones).length ? ultima : null;
}

const admiteEnvio = (entregable) => !rondaAbierta(entregable) && !entregableCerrado(entregable) && !['entregado', 'aprobado'].includes(entregable.estado);

// Se monta una vez por producto (`key` en EntregablesLane).
export default function AccionesDelEquipo({ data, proyecto, entregable, hoy }) {
  const store = useStoreOpcional();
  const personaId = usePersonaDelEquipo(data, { entregable });
  const accion = store?.accionDelEquipo ?? null;
  const claveEnvio = `${personaId ?? ''}:${proyecto.id}:${entregable.id}`;
  const envio = useSyncExternalStore(suscribirEnvios, () => leerEnvio(claveEnvio));
  const { archivo, adjuntos, nota, marcados } = envio;
  const subiendo = envio.subiendo.length > 0;
  const conBorrador = tieneBorrador(envio);
  const cambiar = (cambio) => cambiarEnvio(claveEnvio, cambio);
  const [abierto, setAbiertoAqui] = useState(envio.abierto && admiteEnvio(entregable) ? 'enviar' : null); // 'enviar' | 'plazo' | null
  const setAbierto = useCallback((cual) => { setAbiertoAqui(cual); cambiarEnvio(claveEnvio, { abierto: cual === 'enviar' }); }, [claveEnvio]);
  const [ocupado, setOcupado] = useState(null);
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState('');
  const [fecha, setFecha] = useState(null);
  const [motivo, setMotivo] = useState('');
  // «Entregar» en Mi día llega con ?enviar=1: el formulario ya abierto y a la vista.
  const [parametros, setParametros] = useSearchParams();
  const caja = useRef(null);
  const pideEnviar = parametros.get('enviar') === '1' && parametros.get('entregable') === entregable?.id;
  const desplazar = useRef(false);
  useEffect(() => {
    if (!pideEnviar) return;
    // El enlace también llega por correo y se puede abrir tarde: con la versión
    // ya enviada o el producto cerrado, solo se muestra el producto.
    if (admiteEnvio(entregable)) { desplazar.current = true; setAbierto('enviar'); }
    setParametros((p) => { const sig = new URLSearchParams(p); sig.delete('enviar'); return sig; }, { replace: true });
  }, [pideEnviar, setParametros, setAbierto, entregable]);
  useEffect(() => {
    if (abierto !== 'enviar' || !desplazar.current) return undefined;
    desplazar.current = false;
    // Tras la entrada de la sección (sus animaciones mueven el scroll).
    const t = setTimeout(() => caja.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 450);
    return () => clearTimeout(t);
  }, [abierto]);

  if (!accion || !esVistaDelEquipo(data) || !personaId) return null;
  const suyo = productoEsDe(data, entregable, personaId);
  if (!suyo) return null;
  const cerrado = entregableCerrado(entregable) || entregable.estado === 'entregado' || entregable.estado === 'aprobado';
  const enEspera = Boolean(rondaAbierta(entregable));
  const retirable = envioRetirable(entregable, personaId);
  const porCorregir = rondaPorCorregir(entregable);
  // El saludo y la despedida se leen aparte; los puntos, uno por uno.
  const lectura = porCorregir ? leerDevolucion(porCorregir) : null;
  const aviso = avisoDeEntrega(entregable, hoy);
  const pauta = pautaDeEntregable(data, entregable);
  const args = { proyectoId: proyecto.id, entregableId: entregable.id };

  const correr = async (clave, operaciones, mensaje) => {
    setOcupado(clave);
    setError('');
    setHecho('');
    const r = await accion(operaciones, { personaId });
    setOcupado(null);
    if (!r?.ok) { setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.'); return false; }
    setHecho(mensaje);
    setAbierto(null);
    return true;
  };

  const enviar = () => correr('enviar', [{
    op: 'equipo.enviar_version',
    args: {
      ...args,
      ...(archivo ? { archivo } : {}),
      ...(adjuntos.length ? { adjuntos } : {}),
      ...(nota.trim() ? { cambios: nota.trim() } : {}),
      ...(pauta.length ? { pauta: pautaMarcada(pauta, marcados) } : {}),
    },
  }], adjuntos.length
    ? `Versión enviada con ${adjuntos.length === 1 ? '1 archivo' : `${adjuntos.length} archivos`}. Coordinación la verá en su bandeja.`
    : 'Versión enviada. Coordinación la verá en su bandeja.')
    .then((ok) => { if (ok) { borrarEnvio(claveEnvio); } });
  // Lo enviado vuelve al formulario tal como estaba, para corregir y enviar otra vez.
  const retirar = async () => {
    const enviada = lista(entregable.rondas).at(-1);
    if (!await correr('retirar', [{ op: 'equipo.retirar_envio', args }], 'Envío retirado')) return;
    if (enviada && !tieneBorrador(leerEnvio(claveEnvio))) {
      cambiar({
        nota: enviada.cambios ?? '', adjuntos: lista(enviada.adjuntos), archivo: enviada.archivo ?? null, marcados: lista(enviada.pauta).filter((p) => p.ok).map((p) => p.texto),
      });
    }
    setAbierto('enviar');
  };
  const pedirPlazo = () => {
    if (!fecha) { setError('Elige la fecha que necesitas.'); return; }
    if (!motivo.trim()) { setError('Escribe en una línea por qué hace falta más plazo.'); return; }
    correr('plazo', [{ op: 'equipo.pedir_plazo', args: { ...args, fecha, motivo: motivo.trim() } }],
      `Pedido enviado: coordinación decide si pasa al ${fmtLargo(fecha)}.`).then((ok) => { if (ok) { setFecha(null); setMotivo(''); } });
  };
  // Un punto puede reunir varias observaciones guardadas: se marcan juntas,
  // solo las que cambian.
  const marcar = (punto) => {
    const atendida = !punto.atendida;
    const ids = porCorregir.observaciones
      .filter((o) => punto.ids.includes(o.id) && o.estado !== 'resuelta' && Boolean(o.atendidaEn) !== atendida).map((o) => o.id);
    return correr(`obs:${punto.ids[0]}`, ids.map((observacionId) => ({
      op: 'equipo.marcar_atendida', args: { ...args, observacionId, ronda: porCorregir.n, atendida },
    })), atendida ? 'Marcada como corregida. Coordinación la confirma al revisar.' : 'Observación desmarcada.');
  };

  // Con visto bueno o entregado no queda nada por hacer aquí.
  if (cerrado && !enEspera && !hecho && !error) return null;
  return (
    <section ref={caja} className="acciones-equipo" aria-labelledby={`acciones-equipo-${entregable.id}`}>
      <h4 className="sr-only" id={`acciones-equipo-${entregable.id}`}>Acciones</h4>
      {aviso && (
        <p className="acciones-equipo-plazo" data-vencido={aviso.dias < 0 || undefined}>
          <IconReloj aria-hidden="true" />{aviso.texto}
        </p>
      )}

      {porCorregir && !enEspera && (
        <div className="acciones-equipo-observaciones">
          <MensajeDevolucion parrafos={lectura.apertura} />
          <p className="acciones-equipo-ayuda acciones-equipo-cuenta">
            <span>Marca lo que ya corregiste de la versión {porCorregir.n}.</span>
            <strong className="tnum">{lectura.puntos.filter((p) => p.resuelta || p.atendida).length} de {lectura.puntos.length}</strong>
          </p>
          <ul>
            {lectura.puntos.map((punto) => {
              const confirmada = punto.resuelta;
              const atendida = punto.atendida || confirmada;
              const clave = punto.ids[0];
              const Icono = atendida ? IconHecha : IconPendiente;
              return (
                <li key={clave}>
                  <button
                    type="button"
                    className="acciones-equipo-observacion"
                    aria-pressed={atendida}
                    disabled={confirmada || ocupado !== null}
                    aria-busy={ocupado === `obs:${clave}` || undefined}
                    onClick={() => marcar(punto)}
                  >
                    <Icono aria-hidden="true" />
                    <TextoObservacion observacion={punto}>
                      <small>{confirmada ? 'Confirmada por coordinación' : atendida ? 'Corregida' : 'Por corregir'}</small>
                    </TextoObservacion>
                  </button>
                </li>
              );
            })}
          </ul>
          <MensajeDevolucion parrafos={lectura.cierre} />
        </div>
      )}

      {!abierto && (
        <div className="acciones-equipo-botones">
          {!cerrado && !enEspera && (
            <Button label={porCorregir ? 'Enviar versión corregida' : 'Enviar versión'} variant="primary" size="sm"
              isDisabled={ocupado !== null} onClick={() => { setAbierto('enviar'); setError(''); setHecho(''); }} />
          )}
          {!cerrado && !enEspera && conBorrador && (
            <span className="acciones-equipo-borrador"><IconEditar aria-hidden="true" />Borrador guardado</span>
          )}
          {retirable && (
            <Button label="Retirar envío" variant="secondary" size="sm" isLoading={ocupado === 'retirar'}
              isDisabled={ocupado !== null} onClick={retirar} />
          )}
          {!cerrado && !enEspera && (
            <Button label="Pedir más plazo" variant="ghost" size="sm" className="con-cuerpo" isDisabled={ocupado !== null}
              onClick={() => { setAbierto('plazo'); setError(''); setHecho(''); }} />
          )}
        </div>
      )}
      {enEspera && !retirable && !abierto && (
        <p className="acciones-equipo-ayuda">Tu versión ya está en revisión.</p>
      )}

      {abierto === 'enviar' && (
        <div className="acciones-equipo-formulario" role="group" aria-label="Enviar versión para revisión">
          {/* Qué entrega, en sus palabras, antes que los archivos (dueño, 21 dic). */}
          <TextArea label="Descripción de la entrega" placeholder="Contenido de cada archivo y cambios respecto a la versión anterior" value={nota} rows={3} onChange={(v) => cambiar({ nota: v })} />
          <SubirArchivos proyecto={proyecto} entregable={entregable} envio={envio} cambiar={cambiar} />
          <ElegirArchivo proyecto={proyecto} entregable={entregable} data={data} value={archivo} onChange={(v) => cambiar({ archivo: v })} label="O un archivo que ya está en Drive" />
          <PautaRevision puntos={pauta} marcados={marcados} onChange={(v) => cambiar((e) => ({ marcados: typeof v === 'function' ? v(e.marcados) : v }))} />
          <p className="acciones-equipo-ayuda">Mientras coordinación no empiece a revisarla, puedes retirarla.</p>
          <div className="acciones-equipo-botones">
            <Button label={subiendo ? 'Subiendo archivos…' : 'Enviar versión'} variant="primary" size="sm" isLoading={ocupado === 'enviar'} isDisabled={ocupado !== null || subiendo} onClick={enviar} />
            <Button label={conBorrador ? 'Cerrar' : 'Cancelar'} variant="ghost" size="sm" isDisabled={ocupado !== null} onClick={() => setAbierto(null)} />
            {conBorrador && (
              <>
                <Button label="Descartar" variant="ghost" size="sm" isDisabled={ocupado !== null || subiendo} onClick={() => { borrarEnvio(claveEnvio); setAbierto(null); }} />
                <span className="acciones-equipo-ayuda">Borrador guardado</span>
              </>
            )}
          </div>
        </div>
      )}

      {abierto === 'plazo' && (
        <div className="acciones-equipo-formulario" role="group" aria-label="Pedir más plazo">
          <AppDateField label="Nueva fecha" value={fecha ?? ''} onChange={setFecha} min={hoy} permiteVaciar={false}
            ayuda={entregable.fecha ? `La fecha actual es el ${fmtLargo(entregable.fecha)}.` : null} />
          <TextArea label="Motivo" placeholder="Por ejemplo: el cliente cambió el cuestionario" value={motivo} rows={2} onChange={setMotivo} />
          <p className="acciones-equipo-ayuda">Llega a coordinación, que lo acepta o no. La fecha no cambia hasta entonces.</p>
          <div className="acciones-equipo-botones">
            <Button label="Enviar pedido" variant="primary" size="sm" isLoading={ocupado === 'plazo'} isDisabled={ocupado !== null} onClick={pedirPlazo} />
            <Button label="Cancelar" variant="ghost" size="sm" isDisabled={ocupado !== null} onClick={() => setAbierto(null)} />
          </div>
        </div>
      )}

      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
      {hecho && !error && <p className="acciones-equipo-hecho" role="status">{hecho}</p>}
    </section>
  );
}
