// Proyectos › Cómo van: para preparar la reunión de estatus. Arriba, desde
// cuándo se cuenta y qué se movió; debajo, una fila por proyecto con etapa,
// avance y cierre, y al abrirla, qué pasó, qué viene y qué falta. Solo
// lectura: nada se edita aquí. Sin frases de relleno ni conteos en cero
// (Gonzalo, 18 dic: «lenguaje AI slop»).
import Indicadores from '../../components/Indicadores.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, diffDays, ETAPA_ESTUDIO_LABEL, fmtCorto } from '../../lib/domain.js';
import { fechaCercana, fechaDeReferencia, gruposDelResumen, ORDENES_RESUMEN, resumenOperativo } from '../../lib/resumen-operativo.js';
import { mitadDeFila, reordenar } from '../../lib/orden-arrastre.js';
import * as mut from '../../lib/mutators.js';
import { EmptyState } from '../../components/ui.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { IconAnterior, IconArrastrar, IconDesplegar, IconOrdenAsc, IconOrdenDesc, IconPasaA, IconProyectos, IconSiguiente } from '../../lib/icons.js';
import './resumen-operativo.css';
import { MarcaEstado } from '../../components/Estado.jsx';

// Mismo tono que Todos los proyectos: la salud se dice con tono, ícono y palabra.
const TONO_SALUD = { estable: 'hecho', vigilado: 'por-vencer', comprometido: 'vencido', critico: 'vencido', pausa: 'espera' };

function textoCierre(deadline, hoy) {
  if (!deadline) return { fecha: 'Sin fecha', resto: null };
  const dias = diffDays(hoy, deadline);
  const resto = dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : dias > 0 ? `en ${dias} días` : `venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}`;
  return { fecha: fmtCorto(deadline), resto, vencida: dias < 0 };
}
function Bloque({ titulo, vacio, mas = 0, children }) {
  return (
    <section className="resumen-bloque">
      <h3>{titulo}</h3>
      {children ?? <p className="resumen-bloque-vacio">{vacio}</p>}
      {mas > 0 && <p className="resumen-bloque-mas">Y {mas} más</p>}
    </section>
  );
}

// También se abre en la fila de Todos los proyectos.
export function DetalleProyecto({ id, proyecto, referenciaTexto, hoy }) {
  // Los enlaces de esta vista llevan a lugares concretos: guardan el retorno.
  const irA = useIrA();
  const { salud, paso, viene, necesita } = proyecto;
  // La salud ya está en la fila: el bloque sale si agrega el corrimiento de la
  // fecha final o el siguiente paso.
  const conComoVa = necesita.items.length === 0 || (proyecto.fechaFinal.actual && proyecto.fechaFinal.dias !== 0);
  return (
    <div className="resumen-detalle" id={id}>
      {conComoVa && <Bloque titulo="Cómo va">
        <dl className="resumen-como-va">
          <div><dt>Salud</dt><dd><b>{salud.label}</b><span className="tnum">{salud.puntaje} de 100</span></dd></div>
          {/* La fecha final ya está en la fila: aquí solo si se movió frente al plan aprobado. */}
          {proyecto.fechaFinal.actual && proyecto.fechaFinal.dias !== 0 && (
            <div><dt>Fecha final</dt><dd>
              <span className="tnum" data-movida={proyecto.fechaFinal.dias > 0 ? 'postergada' : 'adelantada'}>
                {proyecto.fechaFinal.dias > 0 ? 'Se postergó' : 'Se adelantó'} {Math.abs(proyecto.fechaFinal.dias)} {Math.abs(proyecto.fechaFinal.dias) === 1 ? 'día' : 'días'}; el plan aprobado decía {fmtCorto(proyecto.fechaFinal.aprobada)}
              </span>
            </dd></div>
          )}
          {/* Con alertas, «Pendientes» ya dice qué hacer; sin ellas, esta es la guía. */}
          {necesita.items.length === 0 && (
            <div><dt>Siguiente paso</dt><dd><span>{salud.accionSiguiente}</span></dd></div>
          )}
        </dl>
      </Bloque>}
      <Bloque titulo={`Qué pasó ${referenciaTexto}`} vacio="Sin movimientos en este periodo" mas={paso.mas}>
        {(paso.items.length > 0 || paso.conversado) ? (
          <>
            {paso.conversado && (
              <blockquote className="resumen-conversado">
                <small>Lo conversado {['Hoy', 'Ayer'].includes(fechaCercana(paso.conversado.fecha, hoy))
                  ? fechaCercana(paso.conversado.fecha, hoy).toLocaleLowerCase('es')
                  : `el ${fmtCorto(paso.conversado.fecha)}`}</small>
                <span>{paso.conversado.texto}</span>
              </blockquote>
            )}
            {paso.items.length > 0 && (
              <ul className="resumen-lista">
                {paso.items.map((hecho, indice) => (
                  <li key={`${hecho.fecha}-${indice}`} data-tipo={hecho.tipo}>
                    <time className="tnum" dateTime={hecho.fecha}>{fechaCercana(hecho.fecha, hoy)}</time>
                    <span>{hecho.texto}{hecho.detalle && <small>{hecho.detalle}</small>}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </Bloque>
      <Bloque titulo="Próximas dos semanas" vacio="Nada programado" mas={viene.mas}>
        {viene.items.length > 0 ? (
          <ul className="resumen-lista">
            {viene.items.map((item, indice) => (
              <li key={`${item.fecha}-${indice}`}>
                <time className="tnum" dateTime={item.fecha}>{fechaCercana(item.fecha, hoy)}</time>
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Bloque>
      <Bloque titulo="Pendientes" vacio="Nada pendiente" mas={necesita.mas}>
        {necesita.items.length > 0 ? (
          <ul className="resumen-lista resumen-necesita">
            {necesita.items.map((item, indice) => (
              <li key={indice} data-prioridad={item.prioridad}>
                <i aria-hidden="true" />
                <span>
                  {item.texto}
                  {item.detalle && <small>{item.detalle}</small>}
                  {item.destino && irA && (
                    <button type="button" className="resumen-ir" onClick={() => irA(item.destino.ruta, { destacar: item.destino.destacar })}>
                      {item.destino.etiqueta}<IconPasaA aria-hidden="true" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Bloque>
    </div>
  );
}

// Los proyectos abiertos se recuerdan durante la sesión: ir a «Ver proyecto»
// o a «Ir a …» y volver no debe cerrar lo que se estaba leyendo.
const CLAVE_ABIERTOS = 'arttracker:resumen-abiertos';
// Hasta tres meses hacia atrás.
const MAX_SEMANAS_EXTRA = 12;
function leerAbiertos() {
  try {
    const guardados = JSON.parse(sessionStorage.getItem(CLAVE_ABIERTOS) ?? '[]');
    return new Set(Array.isArray(guardados) ? guardados.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export default function ResumenOperativo({ data, mutate, hoy, orden = 'atencion', onCambiarOrden, abrirProyecto, navegar }) {
  // Las reuniones son semanales: el periodo se amplía o se acorta de a una
  // semana a partir de la última reunión de estatus, solo para esta lectura.
  const [semanasExtra, setSemanasExtra] = useState(0);
  // Al llegar a un extremo el botón se deshabilita y el foco se perdía en la
  // página: pasa al otro botón del periodo.
  const ampliarRef = useRef(null);
  const acortarRef = useRef(null);
  const moverPeriodo = (paso) => {
    const siguiente = Math.min(MAX_SEMANAS_EXTRA, Math.max(0, semanasExtra + paso));
    setSemanasExtra(siguiente);
    const enFoco = document.activeElement;
    if (siguiente === 0 && enFoco === acortarRef.current) ampliarRef.current?.focus();
    if (siguiente === MAX_SEMANAS_EXTRA && enFoco === ampliarRef.current) acortarRef.current?.focus();
  };
  // Los enlaces de esta vista llevan a lugares concretos: guardan el retorno.
  const irA = useIrA();
  const referenciaBase = useMemo(() => fechaDeReferencia(data, hoy), [data, hoy]);
  const desdeElegido = semanasExtra > 0 ? addDays(referenciaBase.desde, -7 * semanasExtra) : null;
  const [abiertos, setAbiertos] = useState(leerAbiertos);
  const [arrastrado, setArrastrado] = useState(null);
  // El id arrastrado se lee al soltar: el estado puede no haberse pintado aún.
  const arrastradoRef = useRef(null);
  const resumen = useMemo(
    () => resumenOperativo(data, { hoy, desde: desdeElegido, orden }),
    [data, hoy, desdeElegido, orden],
  );
  const { proyectos, referencia } = resumen;
  useEffect(() => {
    const existentes = new Set(proyectos.map((p) => p.proyectoId));
    try {
      sessionStorage.setItem(CLAVE_ABIERTOS, JSON.stringify([...abiertos].filter((id) => existentes.has(id))));
    } catch {
      // Sin almacenamiento de sesión: solo se pierde el recuerdo.
    }
  }, [abiertos, proyectos]);
  const miOrden = orden === 'mio';
  const referenciaTexto = referencia.origen === 'reunion'
    ? `desde la reunión del ${fmtCorto(referencia.desde)}`
    : `desde el ${fmtCorto(referencia.desde)}`;
  const todosAbiertos = proyectos.length > 0 && proyectos.every((p) => abiertos.has(p.proyectoId));
  const alternar = (id) => setAbiertos((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    return siguiente;
  });
  const guardarOrden = (ids) => mutate(mut.guardarOrdenResumenOperativo(ids));
  const mover = (id, paso) => {
    const ids = proyectos.map((p) => p.proyectoId);
    const indice = ids.indexOf(id);
    const destino = indice + paso;
    if (indice < 0 || destino < 0 || destino >= ids.length) return;
    guardarOrden(reordenar(ids, id, ids[destino], paso > 0 ? 'despues' : 'antes'));
    // En un extremo la flecha usada queda deshabilitada y el foco caía en la
    // página: pasa a la otra flecha de la misma fila.
    const extremo = destino === 0 || destino === ids.length - 1;
    if (extremo && document.activeElement?.dataset.ordenId === id) {
      requestAnimationFrame(() => document
        .querySelector(`[data-orden-id="${CSS.escape(id)}"][data-orden-paso="${paso < 0 ? 'bajar' : 'subir'}"]`)?.focus());
    }
  };

  const grupos = gruposDelResumen(proyectos, orden, resumen.hoy);
  const filaDeProyecto = (proyecto, indice) => {
    const abierto = abiertos.has(proyecto.proyectoId);
    const { real, esperado } = proyecto.salud.avance;
    // En pausa no se espera avance: no se compara con lo esperado.
    const atrasado = !proyecto.enPausa && esperado !== null && esperado - real >= 5;
    const cierre = textoCierre(proyecto.deadline, resumen.hoy);
    const etapa = ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio] ?? 'Sin etapa';
    return (
      <li
        key={proyecto.proyectoId}
        className="resumen-proyecto"
        data-nivel={proyecto.salud.nivel}
        data-abierto={abierto || undefined}
        data-arrastrando={arrastrado === proyecto.proyectoId || undefined}
        draggable={miOrden}
        onDragStart={miOrden ? (event) => {
          arrastradoRef.current = proyecto.proyectoId;
          setArrastrado(proyecto.proyectoId);
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', proyecto.proyectoId);
        } : undefined}
        onDragEnd={miOrden ? () => { arrastradoRef.current = null; setArrastrado(null); } : undefined}
        onDragOver={miOrden ? (event) => event.preventDefault() : undefined}
        onDrop={miOrden ? (event) => {
          event.preventDefault();
          const origen = arrastradoRef.current ?? event.dataTransfer.getData('text/plain');
          arrastradoRef.current = null;
          setArrastrado(null);
          if (!origen || origen === proyecto.proyectoId) return;
          const posicion = mitadDeFila(event.clientY, event.currentTarget.getBoundingClientRect());
          guardarOrden(reordenar(proyectos.map((p) => p.proyectoId), origen, proyecto.proyectoId, posicion));
        } : undefined}
      >
        <div className="resumen-proyecto-fila">
          {miOrden && (
            <span className="resumen-orden" role="group" aria-label={`Orden de ${proyecto.nombre}`}>
              <IconArrastrar className="resumen-agarre" aria-hidden="true" />
              <button type="button" data-orden-id={proyecto.proyectoId} data-orden-paso="subir" aria-label={`Subir ${proyecto.nombre}`} disabled={indice === 0} onClick={() => mover(proyecto.proyectoId, -1)}><IconOrdenAsc aria-hidden="true" /></button>
              <button type="button" data-orden-id={proyecto.proyectoId} data-orden-paso="bajar" aria-label={`Bajar ${proyecto.nombre}`} disabled={indice === proyectos.length - 1} onClick={() => mover(proyecto.proyectoId, 1)}><IconOrdenDesc aria-hidden="true" /></button>
            </span>
          )}
          <h2 className="resumen-proyecto-titulo">
            <button
              type="button"
              className="resumen-proyecto-cabeza"
              aria-expanded={abierto}
              aria-controls={abierto ? `resumen-detalle-${proyecto.proyectoId}` : undefined}
              onClick={() => alternar(proyecto.proyectoId)}
            >
              <IconDesplegar className="resumen-chev" aria-hidden="true" />
              <span className="resumen-proyecto-principal">
                <span className="resumen-proyecto-nombre">
                  <IconoProyecto proyecto={{ icono: proyecto.icono, color: proyecto.color, nombre: proyecto.nombre }} size="estandar" />
                  <strong>{proyecto.nombre}</strong>
                  <span className="resumen-proyecto-etiquetas">
                    {proyecto.codigo && <small className="tnum">{proyecto.codigo}</small>}
                    <MarcaEstado tono={TONO_SALUD[proyecto.salud.nivel] ?? 'pendiente'}>{proyecto.salud.label}</MarcaEstado>
                  </span>
                </span>
                {proyecto.salud.principal && <span className="resumen-proyecto-motivo">{proyecto.salud.principal}</span>}
              </span>
              <span className="resumen-celda resumen-etapa"><span className="resumen-celda-rotulo">Etapa </span>{etapa}</span>
              <span className="resumen-celda resumen-avance" data-atrasado={atrasado || undefined}>
                <span className="resumen-progreso" aria-hidden="true">
                  <span className="resumen-progreso-real" style={{ width: `${Math.min(100, real)}%` }} />
                  {atrasado && <span className="resumen-progreso-esperado" style={{ left: `${Math.min(100, esperado)}%` }} />}
                </span>
                <span className="tnum"><span className="resumen-celda-rotulo">Avance </span>{real} %{atrasado && <small> de {esperado} % esperado</small>}</span>
              </span>
              <span className="resumen-celda resumen-cierre tnum" data-vencida={cierre.vencida || undefined}>
                <span className="resumen-celda-rotulo">Cierra </span>{cierre.fecha}{cierre.resto && <small>{cierre.resto}</small>}
              </span>
            </button>
          </h2>
          <button type="button" className="btn-ghost resumen-abrir" onClick={() => irA(`/proyectos/${encodeURIComponent(proyecto.proyectoId)}/ficha`)}
            aria-label={`Ver el proyecto ${proyecto.nombre}`} title="Ver proyecto">
            <IconPasaA aria-hidden="true" />
          </button>
        </div>
        {abierto && <DetalleProyecto id={`resumen-detalle-${proyecto.proyectoId}`} proyecto={proyecto} referenciaTexto={referenciaTexto} hoy={resumen.hoy} />}
      </li>
    );
  };

  return (
    <div className="resumen-operativo">
      {proyectos.length > 0 && (
        <div className="resumen-barra">
          <div className="resumen-periodo" role="group" aria-label='Periodo de "Qué pasó"'>
            <span className="resumen-barra-rotulo">Qué pasó</span>
            <div className="resumen-periodo-control">
              <button ref={ampliarRef} type="button" className="resumen-periodo-paso" aria-label="Ampliar una semana" title="Una semana más atrás"
                disabled={semanasExtra >= MAX_SEMANAS_EXTRA} onClick={() => moverPeriodo(1)}>
                <IconAnterior aria-hidden="true" />
              </button>
              <span className="resumen-periodo-texto tnum" aria-live="polite">
                {/* Desde la reunión, el periodo no es «la última semana» (puede
                    ser de 3 días o de 10): se nombra la reunión. */}
                {semanasExtra === 0 && referencia.origen === 'reunion'
                  ? `desde la reunión del ${fmtCorto(referencia.desde)}`
                  : `desde el ${fmtCorto(referencia.desde)}`}
              </span>
              <button ref={acortarRef} type="button" className="resumen-periodo-paso" aria-label="Acortar una semana" title="Una semana menos"
                disabled={semanasExtra === 0} onClick={() => moverPeriodo(-1)}>
                <IconSiguiente aria-hidden="true" />
              </button>
            </div>
            {resumen.indicadores.movimientos.length > 0
              ? <Indicadores label="Qué cambió" items={resumen.indicadores.movimientos} />
              : <p className="resumen-movimientos">Sin movimientos</p>}
          </div>
          <div className="resumen-lista-acciones">
            {onCambiarOrden && (
              <label className="resumen-orden-selector">
                <span>Ordenar por</span>
                <select className="select" value={orden} onChange={(event) => onCambiarOrden(event.target.value)}>
                  {ORDENES_RESUMEN.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.label}</option>)}
                </select>
              </label>
            )}
            <button type="button" className="btn-ghost" onClick={() => setAbiertos(todosAbiertos ? new Set() : new Set(proyectos.map((p) => p.proyectoId)))}>
              {todosAbiertos ? 'Cerrar todos' : 'Abrir todos'}
            </button>
          </div>
        </div>
      )}

      {proyectos.length > 0 && (
        <section className="resumen-tabla" aria-label="Proyectos a tu cargo" data-orden-propio={miOrden || undefined}>
          <div className="resumen-cabecera" aria-hidden="true">
            <span>Proyecto</span><span>Etapa</span><span>Avance</span><span>Cierra</span>
          </div>
          {miOrden && <p className="resumen-guia">Arrastra o usa las flechas para dejarlos en el orden en que los presentas.</p>}
          {grupos ? grupos.map((grupo) => (
            <div key={grupo.id} className="resumen-grupo" role="group" aria-labelledby={`resumen-grupo-${grupo.id}`}>
              <h3 className="resumen-grupo-titulo" id={`resumen-grupo-${grupo.id}`}>
                {grupo.titulo} <span className="tnum">{grupo.proyectos.length}</span>
              </h3>
              <ol className="resumen-proyectos">
                {grupo.proyectos.map((proyecto) => filaDeProyecto(proyecto, proyectos.indexOf(proyecto)))}
              </ol>
            </div>
          )) : (
            <ol className="resumen-proyectos">
              {proyectos.map(filaDeProyecto)}
            </ol>
          )}
        </section>
      )}
      {proyectos.length === 0 && (
        <EmptyState
          Icon={IconProyectos}
          title="Aún no hay proyectos a tu cargo"
          description="Los proyectos en ejecución aparecen aquí."
        />
      )}
    </div>
  );
}
