// Por revisar — Panorama. La bandeja del dueño: lo que el equipo
// marcó listo espera su revisión; lo que tomó queda en sus manos; lo que
// devolvió con comentarios lo está corrigiendo el equipo (con los plazos
// vencidos aparte); y las revisiones de los próximos días se ven antes de
// que lleguen (lib/revision.js).
import { EntregaRecibida } from '../../components/SubirArchivos.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import EditorObservaciones from '../../components/EditorObservaciones.jsx';
import ObservacionesRonda from '../../components/ObservacionesRonda.jsx';
import { observacionesEscritas } from '../../lib/devolucion.js';
import PlazoDevolucion from '../../components/PlazoDevolucion.jsx';
import { useCorreoAlCerrar } from '../../components/useCorreoDeDevolucion.jsx';
import { hayBorradorDevolucion, useBorradorDevolucion } from '../../components/useBorradorDevolucion.js';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, EmptyState, IconButton, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { fechaDeEntrega, feriadosSet } from '../../lib/domain.js';
import { CLASE_ENTREGABLE_LABEL, bandejaRevision, cuandoConHora, diaEnFrase, indicadoresRevision, normalizarRondas, proximasPorDia } from '../../lib/revision.js';
import { IconDesplegar, IconEditar, IconEntregable, IconEstadoVencido, IconHecha, IconSecRevisiones } from '../../lib/icons.js';
import Indicadores from '../../components/Indicadores.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { carpetaDeEntregable } from '../../lib/drive-versiones.js';
import { textoPauta } from '../../lib/pautas-revision.js';
import { alAnotarFalta, alMarcarPunto } from '../../lib/verificar-observaciones.js';
import { estadoDelCiclo, lecturaDePlazo, nombreVersion, observacionesDeRonda } from '../../lib/ciclo-a-la-vista.js';
import { puntualidadDeRonda, textoPuntualidad } from '../../lib/recorrido-entregable.js';
import { resumenConversacion } from '../../lib/conversacion-entregable.js';
import PreguntasDeObservacion from '../../components/PreguntasDeObservacion.jsx';
import PuntosSinMarcar from '../../components/PuntosSinMarcar.jsx';
import VersionEnDrive from '../../components/VersionEnDrive.jsx';
import { useAyudasAlDevolver } from '../../components/useAyudasAlDevolver.js';
import { agregarObservaciones, plazoAlDevolver, puntosSinMarcar } from '../../lib/ayudas-al-devolver.js';
import { useMensajeDeEntregable } from '../../lib/use-mensaje-entregable.js';
import { useStoreOpcional } from '../../lib/store.jsx';
import EtapasRevision from './EtapasRevision.jsx';
import * as mut from '../../lib/mutators.js';
import { devolverYAlargar, textoDeDevolucion } from '../../lib/ronda-con-plazo.js';
import './revision-productos.css';
import { TEXTO_FUERA_DE_HORARIO, fueraDeHorario } from '../../lib/momento-dia.js';
import Reacomodo from '../../components/Reacomodo.jsx';
import { useSalida } from '../../lib/use-salida.js';
import { elegirAbierta, siguienteAbierta } from '../../lib/una-abierta.js';

// Lo que se devuelve, escrito junto a los archivos: ocupa el lugar de la lista
// que se verifica (dueño, 25 dic 2026). Al volver, lo escrito queda.
function Devolucion({ item, agregar, data, mutate, hoy, feriados, alargueDe, onDevolver, onClose }) {
  // Una observación por punto (dueño, 2 oct 2026): en la ronda siguiente se
  // verifican una a una en el panel de revisión del entregable.
  const conCorreo = Boolean(useStoreOpcional()?.correoDeDevolucion);
  const [salida] = useState(() => plazoAlDevolver(data, { conCorreo }));
  const rondas = normalizarRondas(item.entregable.rondas);
  const borrador = useBorradorDevolucion({
    entregableId: item.entregable.id, ronda: item.ciclo.ronda, hoy, agregar, plazoPropuesto: () => salida.plazo,
    observado: observacionesDeRonda(rondas.at(-2)),
  });
  const { devolucion, setDevolucion, plazo, setPlazo } = borrador;
  const ayudas = useAyudasAlDevolver({ data, proyecto: item.proyecto, entregable: item.entregable, ronda: rondas.at(-1), hoy, mutate });
  const escritas = observacionesEscritas(devolucion.observaciones);
  const listo = escritas.length > 0 && plazo;
  // Lo interno se alarga hasta la nueva fecha: se dice antes de devolver.
  const alarga = plazo ? alargueDe(plazo) : null;
  return (
    <form
      className="revision-observado revision-devolver" aria-label={`Devolver ${item.entregable.nombre} con observaciones`}
      onSubmit={(event) => { event.preventDefault(); if (listo) { borrador.entregar(); onDevolver({ mensaje: devolucion.mensaje, observaciones: escritas, plazo }, borrador.recuperar); } }}
    >
      <h5>Observaciones de la ronda {item.ciclo.ronda}</h5>
      <PuntosSinMarcar ronda={rondas.at(-1)} onAgregar={(textos) => setDevolucion((actual) => agregarObservaciones(actual, textos))} />
      <EditorObservaciones value={devolucion} onChange={setDevolucion} autoFocus {...ayudas} />
      <PlazoDevolucion value={plazo} onChange={setPlazo} hoy={hoy} feriados={feriados} alargue={alarga} cuandoSaleElCorreo={salida.cuando} />
      <div className="revision-acciones">
        {borrador.cambiada && <Button label="Descartar" variant="ghost" size="sm" onClick={() => { borrador.descartar(); onClose(); }} />}
        <Button label="Volver" variant="secondary" size="sm" onClick={onClose} />
        <Button label={escritas.length > 1 ? `Devolver con ${escritas.length} observaciones` : 'Devolver al equipo'} variant="primary" size="sm" type="submit" isDisabled={!listo} />
      </div>
    </form>
  );
}

// Una fecha como dato suelto: «Hoy», «Mañana», «Lunes 5 oct», «8 oct».
const fechaDato = (fecha, hoy) => diaEnFrase(fecha, hoy).replace(/^el /, '');

const Personas = ({ personas }) => (
  <span className="revision-personas">
    {personas.map((p) => <span key={p.id} className="revision-persona"><Avatar resp={p} title={p.nombre} />{p.nombre}</span>)}
  </span>
);

function Datos({ datos, className = '' }) {
  return (
    <dl className={`revision-datos ${className}`.trim()}>
      {datos.map(([etiqueta, valor, tono, resto]) => (
        <div key={etiqueta} data-tono={tono}>
          <dt>{etiqueta}</dt>
          <dd className="tnum">{valor}{resto && <small>{resto}</small>}</dd>
        </div>
      ))}
    </dl>
  );
}

// La fecha de entrega va junto al nombre, que es lo que ordena la lista; debajo,
// quién la lleva. La etapa la dicen las etapas: aparte, solo el atraso.
// Con `pliegue`, contraída es una línea que abre la entrega.
function Cabeza({ item, estado = null, entrega = null, datos = [], sinEnviar = false, onAbrir, pliegue = null }) {
  const contraida = pliegue && !pliegue.abierta;
  return (
    <>
      <div className="revision-fila-cabeza">
        <ProyectoIdentidad proyecto={item.proyecto} size="micro" mostrarCodigo={false} className="revision-fila-proyecto" />
        {(item.clase === 'cliente' || estado || sinEnviar) && (
          <span className="revision-fila-marcas">
            {item.clase === 'cliente' && <span className="revision-clase">{CLASE_ENTREGABLE_LABEL.cliente}</span>}
            {estado && <span className="revision-estado" data-tono={estado.tono}><IconEstadoVencido aria-hidden="true" />{estado.texto}</span>}
            {sinEnviar && <span className="revision-estado" data-tono="warn"><IconEditar aria-hidden="true" />Observaciones sin enviar</span>}
          </span>
        )}
      </div>
      <div className="revision-fila-nombre">
        <button type="button" className="revision-fila-titulo" onClick={contraida ? pliegue.cambiar : onAbrir} title={contraida ? undefined : 'Abrir en Entregables'} aria-expanded={contraida ? false : undefined}>
          <IconEntregable aria-hidden="true" />
          {item.entregable.nombre}
        </button>
        {entrega && <p className="revision-entrega tnum" data-tono={entrega.tono}><span>Entrega</span> <strong>{entrega.fecha}</strong></p>}
        {contraida && <IconDesplegar className="revision-fila-abre" aria-hidden="true" />}
        {pliegue?.abierta && <IconButton label={`Contraer ${item.entregable.nombre}`} tooltip="Contraer" Icon={IconDesplegar} className="revision-fila-contrae" onClick={pliegue.cambiar} />}
      </div>
      {datos.length > 0 && <Datos datos={datos} className="revision-datos-cabeza" />}
    </>
  );
}

// Lo que dura el avance de la línea de etapas, para verlo antes de pasar a la siguiente.
const ESPERA_AL_AVANZAR = 900;

// Una versión y lo que se observó de ella, una al lado de la otra.
function Version({ item, ronda, hoy, data, personaDe, vigente = false }) {
  const { entregable } = item;
  const envio = personaDe(ronda.enviadoPor) ?? null;
  const quien = envio?.nombre ?? null;
  const puntualidad = puntualidadDeRonda(entregable, ronda.n - 1);
  const demora = puntualidad?.dias > 0 ? textoPuntualidad(puntualidad) : null;
  const datos = [];
  if (ronda.archivo?.nombre) datos.push(['Archivo', ronda.archivo.nombre]);
  const carpeta = ronda.archivo?.carpeta ?? (vigente ? carpetaDeEntregable(data, entregable) : null);
  if (carpeta != null) datos.push(['Carpeta', `Carpeta ${carpeta}`]);
  // Si faltó algún punto, lo dice PuntosSinMarcar.
  const pauta = vigente && puntosSinMarcar(ronda).length ? null : textoPauta(ronda);
  if (pauta) datos.push(['Pauta', pauta]);
  const { total } = vigente ? resumenConversacion(entregable) : { total: 0 };
  if (total) datos.push(['Conversación', total === 1 ? '1 mensaje' : `${total} mensajes`]);
  return (
    <div className="revision-version">
      <h5>
        {nombreVersion(ronda.n)}
        {envio && <Personas personas={[envio]} />}
        <small className="tnum">{cuandoDeRonda(ronda, hoy)}</small>
        {demora && <small data-tono="warn">{demora}</small>}
        {fueraDeRonda(ronda) && <small>{fueraDeRonda(ronda)}</small>}
      </h5>
      {datos.length > 0 && <Datos datos={datos} />}
      <EntregaRecibida producto={entregable.nombre} ronda={ronda} anterior={normalizarRondas(entregable.rondas).find((r) => r.n === ronda.n - 1)} quien={quien} plana />
      {vigente && !ronda.adjuntos?.length && !ronda.cambios && !ronda.archivo && <p className="revision-vacio">Sin archivos ni descripción</p>}
    </div>
  );
}

const cuandoDeRonda = (ronda, hoy) => (ronda.llegoSinHora ? fechaDato(ronda.enviadoEn.slice(0, 10), hoy) : cuandoConHora(ronda.enviadoEn, hoy));
const fueraDeRonda = (ronda) => (!ronda.llegoSinHora && fueraDeHorario(ronda.enviadoEn) ? TEXTO_FUERA_DE_HORARIO : null);
const contarObservaciones = (n) => (n === 1 ? '1 observación' : `${n} observaciones`);

function Observaciones({ observaciones, titulo, hoy, personaDe, onMarcar = null, onFalta = null, preguntas = null }) {
  const { puntos, resueltas, marcable, devueltaEn } = observaciones;
  return (
    <div className="revision-observado">
      <h5>
        {titulo}
        <small className="tnum">{(onMarcar && marcable) || resueltas ? `${resueltas} de ${puntos.length} resueltas` : cuandoConHora(devueltaEn, hoy)}</small>
      </h5>
      <ObservacionesRonda observaciones={observaciones} nombreDe={(id) => personaDe(id)?.nombre ?? null} onMarcar={marcable ? onMarcar : null} onFalta={onFalta} preguntas={preguntas} />
    </div>
  );
}

// Una ronda ya cerrada, en una línea que se abre.
function RondaPrevia({ ronda, hoy, personaDe, ...resto }) {
  const [abierta, setAbierta] = useState(false);
  const obs = observacionesDeRonda(ronda);
  return (
    <details className="revision-ronda-previa" open={abierta} onToggle={(evento) => setAbierta(evento.currentTarget.open)}>
      <summary>
        <IconDesplegar aria-hidden="true" />
        <strong>Ronda {ronda.n}</strong>
        <span>{nombreVersion(ronda.n)}</span>
        <span>{obs ? contarObservaciones(obs.puntos.length) : ronda.resultado === 'visto_bueno' ? 'Visto bueno' : 'Sin observaciones'}</span>
      </summary>
      {abierta && (
        <div className="revision-ronda-cuerpo">
          <Version {...resto} hoy={hoy} personaDe={personaDe} ronda={ronda} />
          {obs && <Observaciones observaciones={obs} titulo={`Tus observaciones, ronda ${ronda.n}`} hoy={hoy} personaDe={personaDe} />}
        </div>
      )}
    </details>
  );
}

// Un producto que ya entró a revisión: su etapa, sus datos y sus rondas, de la
// primera a la última. La ronda en curso va abierta; las anteriores se abren.
function CasoRevision({ item, grupo, hoy, data, mutate, personaDe, pliegue, escribiendo, onEmpezar, onVistoBueno, onDevolver, onRecibir, onEntregado, onInterno, onMarcar, onFalta, onAbrir }) {
  const { entregable, ciclo, proyecto } = item;
  const rondas = normalizarRondas(entregable.rondas);
  const ultima = rondas.at(-1);
  const anterior = rondas.at(-2);
  const enRevision = grupo === 'esperando' || grupo === 'revisando';
  const corrigen = grupo === 'corrigiendo' || grupo === 'vencidas';
  const personas = item.responsableIds.map((id) => personaDe(id)).filter(Boolean);
  // El de la bandeja trae solo su nombre y su color.
  const completo = data.proyectos.find((p) => p.id === proyecto.id);
  const mensaje = useMensajeDeEntregable({ proyectoId: proyecto.id, entregable, mutate, perfilId: data.ajustes?.miResponsableId || null });
  const preguntas = (punto, numero) => <PreguntasDeObservacion entregable={entregable} punto={punto} numero={numero} hoy={hoy} personaDe={personaDe} mensaje={mensaje} />;

  // Cada dato, una vez: la ronda y las fechas ya están en las etapas y en la
  // versión (23 dic).
  const datos = corrigen && personas.length ? [['A cargo de', <Personas key="p" personas={personas} />]] : [];
  const entrega = fechaDeEntrega(entregable) ? {
    fecha: fechaDato(entregable.fecha, hoy),
    tono: (grupo === 'por_enviar' && entregable.fecha <= hoy) || (corrigen && ciclo.plazo > entregable.fecha) ? 'warn' : undefined,
  } : { fecha: 'Por definir' };
  // Un avance de un entregable formal lo dice (dueño, 1 oct).
  const formal = entregable.avanceDe ? (completo?.entregables ?? []).find((e) => e.id === entregable.avanceDe) : null;
  if (formal) datos.push(['Avance de', formal.nombre]);

  // Al revisar una versión subsanada, al lado va lo que se pidió en la ronda
  // anterior para comprobarlo punto por punto.
  const porComprobar = enRevision ? observacionesDeRonda(anterior) : null;
  const sinVerificar = porComprobar?.marcable ? porComprobar.puntos.length - porComprobar.resueltas : 0;
  const observado = corrigen ? observacionesDeRonda(ultima) : null;
  const deRonda = { item, hoy, data, personaDe };
  const { mostrado, saliendo, terminar } = useSalida(pliegue.abierta);
  // La que ya estaba abierta al llegar no se despliega de nuevo.
  const [deEntrada, setDeEntrada] = useState(pliegue.abierta);
  if (deEntrada && !pliegue.abierta) setDeEntrada(false);
  return (
    <li className="revision-fila revision-caso" data-grupo={grupo} data-pieza={entregable.id}>
      <Cabeza item={item} estado={grupo === 'vencidas' ? estadoDelCiclo(entregable, hoy) : null} entrega={entrega} datos={pliegue.abierta ? datos : []}
        sinEnviar={!pliegue.abierta && enRevision && hayBorradorDevolucion(entregable.id, ciclo.ronda)} onAbrir={onAbrir} pliegue={pliegue} />
      {mostrado && (
      <div className="revision-pliegue" data-quieto={deEntrada || undefined} data-saliendo={saliendo || undefined} inert={saliendo || undefined} onAnimationEnd={(evento) => { if (evento.target === evento.currentTarget) terminar(); }}>
      <div className="revision-pliegue-cuerpo">
      <EtapasRevision entregable={entregable} hoy={hoy} />

      {ultima && (
        <div className="revision-rondas">
          {(grupo === 'por_enviar' ? rondas : rondas.slice(0, -1)).map((ronda) => <RondaPrevia key={ronda.n} ronda={ronda} {...deRonda} />)}
          {grupo !== 'por_enviar' && (
            <section className="revision-ronda-cuerpo" aria-label={`Ronda ${ultima.n}`}>
              <Version {...deRonda} ronda={ultima} vigente={enRevision} />
              {observado && <Observaciones observaciones={observado} titulo={`Tus observaciones, ronda ${ultima.n}`} hoy={hoy} personaDe={personaDe} preguntas={preguntas} />}
              {escribiendo}
              {porComprobar && !escribiendo && (
                <Observaciones observaciones={porComprobar} titulo={`Tus observaciones, ronda ${anterior.n}, por verificar`} hoy={hoy} personaDe={personaDe}
                  preguntas={preguntas} onMarcar={(punto) => onMarcar(anterior.n, punto)} onFalta={(punto, falta) => onFalta(anterior.n, punto, falta)} />
              )}
            </section>
          )}
          {/* Lo que falta llegar. Suele entrar por la app; si llegó por correo o
              en persona, se registra aquí. */}
          {corrigen && (
            <div className="revision-por-llegar">
              <p><strong>{nombreVersion(ciclo.ronda + 1)}</strong><span>Por recibir</span></p>
              <Button label="La recibí por otro medio" variant="ghost" size="sm" onClick={onRecibir}
                aria-label={`Recibí la versión ${ciclo.ronda + 1} de ${entregable.nombre} por otro medio`} />
            </div>
          )}
        </div>
      )}

      {enRevision && !escribiendo && <PuntosSinMarcar ronda={ultima} onAgregar={onDevolver} />}
      {grupo === 'por_enviar' && <VersionEnDrive data={data} proyecto={completo} entregable={entregable} soloLoQueFalta />}
      {enRevision && !escribiendo && (
        <div className="revision-acciones" role="group" aria-label={`Revisión de ${entregable.nombre}`}>
          {hayBorradorDevolucion(entregable.id, ciclo.ronda) && (
            <button type="button" className="revision-sin-enviar" onClick={() => onDevolver()}><IconEditar aria-hidden="true" />Observaciones sin enviar</button>
          )}
          {grupo === 'esperando' && <Button label="Empezar revisión" variant="secondary" size="sm" onClick={onEmpezar} />}
          {/* Con algo por verificar, lo principal es devolver (23 dic). */}
          <Button label={sinVerificar ? `Devolver con ${sinVerificar === 1 ? '1 pendiente' : `${sinVerificar} pendientes`}` : 'Devolver con observaciones'}
            variant={sinVerificar ? 'primary' : 'secondary'} size="sm" onClick={() => onDevolver([])} />
          <Button label={sinVerificar ? `Dar visto bueno (${sinVerificar} sin verificar)` : 'Dar visto bueno'}
            variant={sinVerificar ? 'secondary' : 'primary'} size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onVistoBueno} />
        </div>
      )}
      {grupo === 'por_enviar' && (
        <div className="revision-acciones" role="group" aria-label={`Entrega de ${entregable.nombre}`}>
          <Button label="Marcar entregado" variant="primary" size="sm" icon={<IconHecha aria-hidden="true" />} onClick={onEntregado} />
          {/* Nadie dijo para quién es: si es interno, ya terminó. */}
          {!entregable.clase && <Button label="Es interno, no se envía" variant="secondary" size="sm" onClick={onInterno} />}
        </div>
      )}
      </div>
      </div>
      )}
    </li>
  );
}

// Lo que aún no llega por primera vez: qué es y cuándo toca.
function ProximaRevision({ item, dia = null, hoy, personaDe, onRecibir, onAbrir }) {
  const { entregable } = item;
  const personas = item.responsableIds.map((id) => personaDe(id)).filter(Boolean);
  // Bajo su día, la fecha de revisión solo se dice si es otra.
  const plazo = dia ? null : lecturaDePlazo(entregable.fecha, hoy);
  const datos = [
    ...(dia && item.fechaRevision !== dia ? [['Revisión desde', fechaDato(item.fechaRevision, hoy)]] : []),
    ['Entrega', fechaDato(entregable.fecha, hoy), plazo ? 'danger' : undefined, plazo?.resto],
  ];
  if (personas.length) datos.push(['A cargo de', <Personas key="p" personas={personas} />]);
  return (
    <li className="revision-fila" data-grupo="proximas" data-pieza={entregable.id}>
      <Cabeza item={item} onAbrir={onAbrir} />
      <Datos datos={datos} />
      <div className="revision-acciones">
        <Button label="La recibí por otro medio" variant="ghost" size="sm" onClick={onRecibir}
          aria-label={`Recibí la versión 1 de ${entregable.nombre} por otro medio`} />
      </div>
    </li>
  );
}

// Las próximas, por día y con cuántas son; lo que no llegó, primero.
function RegionProximas({ items, acciones }) {
  if (!items.length) return null;
  return (
    <ViewRegion title="Próximas revisiones" label="Próximas revisiones, en los próximos 7 días" flush className="revision-mesa-proximas" bodyClassName="revision-region-cuerpo" meta={<span className="tnum">{items.length}</span>}>
      {proximasPorDia(items, acciones.hoy).map((grupo) => (
        <section key={grupo.id} className="revision-dia" data-tarde={grupo.fecha ? undefined : ''}>
          <h4>
            {!grupo.fecha && <IconEstadoVencido aria-hidden="true" />}
            <span>{grupo.fecha ? fechaDato(grupo.fecha, acciones.hoy) : grupo.items.length === 1 ? 'No llegó a tiempo' : 'No llegaron a tiempo'}</span>
            <small className="tnum">{grupo.items.length === 1 ? '1 revisión' : `${grupo.items.length} revisiones`}</small>
          </h4>
          <ul className="revision-lista">
            {grupo.items.map((item) => (
              <ProximaRevision key={item.id} item={item} dia={grupo.fecha} hoy={acciones.hoy} personaDe={acciones.personaDe}
                onRecibir={() => acciones.onRecibir(item)} onAbrir={() => acciones.onAbrir(item)} />
            ))}
          </ul>
        </section>
      ))}
    </ViewRegion>
  );
}

function RegionRevision({ title, label, grupos, acciones, className }) {
  const items = grupos.flatMap(([grupo, lista]) => lista.map((item) => ({ item, grupo })));
  if (!items.length) return null;
  return (
    <ViewRegion title={title} label={label} flush className={className} bodyClassName="revision-region-cuerpo" meta={<span className="tnum">{items.length}</span>}>
      <ul className="revision-lista">
        {items.map(({ item, grupo }) => {
          return (
            <CasoRevision key={item.id} item={item} grupo={grupo} hoy={acciones.hoy} data={acciones.data} mutate={acciones.mutate} personaDe={acciones.personaDe}
              onEmpezar={() => acciones.onEmpezar(item)}
              pliegue={{ abierta: acciones.abierta === item.entregable.id, cambiar: () => acciones.onDesplegar(item.entregable.id) }}
              escribiendo={acciones.escribiendo(item)}
              onVistoBueno={() => acciones.onVistoBueno(item)}
              onDevolver={(agregar) => acciones.onDevolver({ item, agregar })}
              onRecibir={() => acciones.onRecibir(item)}
              onEntregado={() => acciones.onEntregado(item)}
              onInterno={() => acciones.onInterno(item)}
              onMarcar={(ronda, punto) => acciones.onMarcar(item, ronda, punto)}
              onFalta={(ronda, punto, falta) => acciones.onFalta(item, ronda, punto, falta)}
              onAbrir={() => acciones.onAbrir(item)} />
          );
        })}
      </ul>
    </ViewRegion>
  );
}

export default function RevisionProductos({ data, mutate, hoy, navegar }) {
  const toast = useToast();
  const bandeja = useMemo(() => bandejaRevision(data, hoy), [data, hoy]);
  const feriados = useMemo(() => feriadosSet(data), [data]);
  const indicadores = useMemo(() => indicadoresRevision(data), [data]);
  const [devolviendo, setDevolviendo] = useState(null);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const ids = (item) => ({ proyectoId: item.proyecto.id, entregableId: item.entregable.id });

  // Una entrega abierta a la vez; las demás, en una línea (dueño, 25 dic 2026).
  const enLista = ['esperando', 'revisando', 'por_enviar', 'vencidas', 'corrigiendo'].flatMap((grupo) => bandeja[grupo].map((i) => ({ id: i.entregable.id, grupo })));
  const [elegida, setElegida] = useState(null);
  const abierta = elegirAbierta(enLista, elegida);
  // La que se abrió sola queda fija: si llega otra entrega, no la reemplaza
  // mientras se revisa.
  if (abierta && abierta !== elegida) setElegida(abierta);
  const reloj = useRef(null);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const desplegar = (id) => { clearTimeout(reloj.current); setElegida(id === abierta ? '' : id); };
  // Tras responder, la entrega queda a la vista mientras avanza su línea de
  // etapas; después se abre la siguiente por revisar, y el foco pasa a ella.
  const pasarALaSiguiente = (id) => {
    const siguiente = siguienteAbierta(enLista, id);
    setElegida(id);
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => {
      setElegida(siguiente);
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) document.querySelector(`.revision-page [data-pieza="${CSS.escape(siguiente)}"] .revision-fila-titulo`)?.focus({ preventScroll: true });
      });
    }, ESPERA_AL_AVANZAR);
  };
  const volverA = (id) => { clearTimeout(reloj.current); setElegida(id); };

  const empezar = (item) => mutate(mut.empezarRevision(ids(item)));
  const correoDeDevolucion = useCorreoAlCerrar('devolucion');
  const correoDeVistoBueno = useCorreoAlCerrar('visto_bueno');
  const vistoBueno = (item) => {
    const correo = correoDeVistoBueno({ ...ids(item), ronda: item.ciclo.ronda });
    aplicarConDeshacer({
      toast, mutate, cambio: mut.darVistoBueno(ids(item)), colecciones: ['proyectos', 'macros', 'micros'],
      mensaje: `Visto bueno a "${item.entregable.nombre}"`, uniqueID: 'revision-visto-bueno', alDeshacer: () => { correo.cancelar(); volverA(item.entregable.id); }, alCerrar: correo.salir,
    });
    pasarALaSiguiente(item.entregable.id);
  };
  const entregado = (item) => aplicarConDeshacer({
    toast, mutate, cambio: mut.updSub(item.proyecto.id, 'entregables', item.entregable.id, { estado: 'entregado' }), colecciones: ['proyectos', 'micros'],
    mensaje: `"${item.entregable.nombre}" quedó entregado`, uniqueID: 'revision-entregado',
  });
  const interno = (item) => aplicarConDeshacer({
    toast, mutate, cambio: mut.updSub(item.proyecto.id, 'entregables', item.entregable.id, { clase: 'interno' }), colecciones: ['proyectos', 'macros', 'micros'],
    mensaje: `"${item.entregable.nombre}" es interno y quedó terminado`, uniqueID: 'revision-interno',
  });
  const recibir = (item) => aplicarConDeshacer({
    toast, mutate, cambio: mut.recibirParaRevision(ids(item)), colecciones: ['proyectos', 'micros'],
    mensaje: `Versión ${item.ciclo.ronda + 1} de "${item.entregable.nombre}" en tu revisión`, uniqueID: 'revision-recibir',
  });
  const devolver = (item, { mensaje, observaciones, plazo }, recuperar) => {
    const correo = correoDeDevolucion({ ...ids(item), ronda: item.ciclo.ronda });
    setDevolviendo(null);
    aplicarConDeshacer({
      toast, mutate, cambio: devolverYAlargar({ ...ids(item), mensaje, observaciones, plazo }), colecciones: ['proyectos', 'macros', 'micros'],
      mensaje: `"${item.entregable.nombre}" vuelve al equipo con ${observaciones.length === 1 ? '1 observación' : `${observaciones.length} observaciones`}`, uniqueID: 'revision-devolver',
      // Al deshacer, la lista vuelve a abrirse como estaba y el correo no sale.
      alDeshacer: () => { correo.cancelar(); recuperar(); volverA(item.entregable.id); setDevolviendo({ item }); }, alCerrar: correo.salir,
    });
    pasarALaSiguiente(item.entregable.id);
  };
  const marcar = (item, ronda, punto) => mutate(alMarcarPunto(ids(item), ronda, punto));
  const anotarFalta = (item, ronda, punto, falta) => mutate(alAnotarFalta(ids(item), ronda, punto, falta));
  const abrir = (item) => navegar?.(`/proyectos/${encodeURIComponent(item.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(item.entregable.id)}`);
  const acciones = { hoy, data, mutate, personaDe, onEmpezar: empezar, onVistoBueno: vistoBueno, onDevolver: setDevolviendo, onRecibir: recibir, onEntregado: entregado, onInterno: interno, onMarcar: marcar, onFalta: anotarFalta, onAbrir: abrir, abierta, onDesplegar: desplegar,
    escribiendo: (item) => devolviendo?.item.entregable.id === item.entregable.id && (
      <Devolucion item={item} agregar={devolviendo.agregar} data={data} mutate={mutate} hoy={hoy} feriados={feriados}
        alargueDe={(plazo) => textoDeDevolucion(data, item.proyecto.id, item.entregable.id, plazo, hoy)}
        onDevolver={(datos, recuperar) => devolver(item, datos, recuperar)} onClose={() => setDevolviendo(null)} />
    ),
  };

  const tuResponsabilidad = bandeja.esperando.length + bandeja.revisando.length + bandeja.por_enviar.length;
  const delEquipo = bandeja.vencidas.length + bandeja.corrigiendo.length;
  const vacio = !tuResponsabilidad && !delEquipo && !bandeja.proximas.length;
  // Un producto que pasa a otro grupo viaja hasta él; los demás se acomodan.
  const claveBandeja = ['esperando', 'revisando', 'por_enviar', 'vencidas', 'corrigiendo', 'proximas']
    .map((id) => bandeja[id].map((i) => i.entregable.id).join()).join('|');
  // Las cifras del ciclo salen cuando dicen algo: más de una versión en
  // promedio o productos que llegaron tarde a revisión (21 dic).
  const hayMetricas = indicadores.rondasPorProducto > 1 || indicadores.sobreLaHora > 0;
  const enCurso = tuResponsabilidad + delEquipo;

  return (
    <ViewGrid className="revision-page">
      <Reacomodo clave={claveBandeja} raiz=".revision-page" piezas=".revision-fila" />
      {vacio ? (
        <ViewRegion center flat label="Sin productos por revisar">
          <EmptyState
            Icon={IconSecRevisiones}
            title="Nada por revisar"
            description="Cuando alguien del equipo marque un producto como listo, aparecerá aquí para que lo revises."
          />
        </ViewRegion>
      ) : (
        <ViewGrid className="revision-mesa">
          {enCurso > 0 && (
            <div className="revision-mesa-principal">
              {/* De quién es el turno, dicho por lo que falta hacer (dueño, 22 dic). */}
              <RegionRevision title="Pendiente de tu revisión" label="Productos pendientes de tu revisión" acciones={acciones}
                grupos={[['esperando', bandeja.esperando], ['revisando', bandeja.revisando]]} />
              <RegionRevision title="Pendiente de tu envío" label="Productos con visto bueno, pendientes de tu envío" acciones={acciones}
                grupos={[['por_enviar', bandeja.por_enviar]]} />
              <RegionRevision title="En manos del equipo" label="Productos que el equipo está corrigiendo" acciones={acciones}
                grupos={[['vencidas', bandeja.vencidas], ['corrigiendo', bandeja.corrigiendo]]} />
            </div>
          )}
          <RegionProximas items={bandeja.proximas} acciones={acciones} />
          {hayMetricas && (
          <div className="view-toolbar revision-banda revision-mesa-banda">
            {/* Cómo viene el ciclo, al final (22 dic): arriba, una cifra sola
                empujaba lo que hay que revisar. */}
            <Indicadores enLinea label="Resumen de la revisión de productos" items={[
              indicadores.rondasPorProducto > 1 && {
                valor: indicadores.rondasPorProducto.toLocaleString('es-PE', { maximumFractionDigits: 1 }),
                etiqueta: 'Versiones por producto',
                ayuda: `Promedio de versiones de ${indicadores.conRondas} ${indicadores.conRondas === 1 ? 'producto revisado' : 'productos revisados'}${indicadores.masDeDos ? `. ${indicadores.masDeDos} ${indicadores.masDeDos === 1 ? 'necesitó' : 'necesitaron'} más de dos` : ''}`,
              },
              indicadores.sobreLaHora > 0 && {
                valor: indicadores.sobreLaHora,
                etiqueta: indicadores.sobreLaHora === 1 ? 'Llegó sobre la hora' : 'Llegaron sobre la hora',
                tono: 'warn',
                ayuda: 'Productos cuya primera versión llegó después del día en que debía empezar su revisión',
              },
            ]} />
          </div>
          )}
        </ViewGrid>
      )}
    </ViewGrid>
  );
}

