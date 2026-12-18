// Panorama › Cómo van: qué decir cuando preguntan «¿cómo van
// tus proyectos?». Arriba, la frase de apertura de la cartera y desde cuándo
// se cuenta; luego un proyecto por fila con su frase, y al abrirla, cómo va,
// qué pasó, qué viene y qué necesita. Solo lectura: nada se edita aquí.
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, diffDays, fmtCorto } from '../../lib/domain.js';
import { fechaCercana, fechaDeReferencia, gruposDelResumen, ORDENES_RESUMEN, resumenOperativo } from '../../lib/resumen-operativo.js';
import { mitadDeFila, reordenar } from '../../lib/orden-arrastre.js';
import * as mut from '../../lib/mutators.js';
import { EmptyState } from '../../components/ui.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { IconAnterior, IconArrastrar, IconDesplegar, IconOrdenAsc, IconOrdenDesc, IconPasaA, IconProyectos, IconSiguiente } from '../../lib/icons.js';
import './resumen-operativo.css';
import { colorPintado } from '../../lib/colorProyecto.js';

const NIVELES = [
  { id: 'estable', label: 'Van bien' },
  { id: 'vigilado', label: 'Con observaciones' },
  { id: 'comprometido', label: 'En riesgo' },
  { id: 'critico', label: 'En situación crítica' },
  { id: 'pausa', label: 'En pausa', soloSiHay: true },
];

function Bloque({ titulo, vacio, mas = 0, children }) {
  return (
    <section className="resumen-bloque">
      <h3>{titulo}</h3>
      {children ?? <p className="resumen-bloque-vacio">{vacio}</p>}
      {mas > 0 && <p className="resumen-bloque-mas">Y {mas} más</p>}
    </section>
  );
}

function Detalle({ id, proyecto, referenciaTexto, irA, hoy }) {
  const { salud, paso, viene, necesita } = proyecto;
  return (
    <div className="resumen-detalle" id={id}>
      <Bloque titulo="Estado">
        <dl className="resumen-como-va">
          <div><dt>Salud</dt><dd><b>{salud.label}</b><span className="tnum">{salud.puntaje} de 100</span></dd></div>
          <div><dt>Avance</dt><dd><b className="tnum">{salud.avance.real} %</b>{salud.avance.esperado !== null && <span className="tnum">se esperaba {salud.avance.esperado} %</span>}</dd></div>
          {proyecto.fechaFinal.actual && (
            <div><dt>Fecha final</dt><dd>
              <b className="tnum">{fmtCorto(proyecto.fechaFinal.actual)}</b>
              {proyecto.fechaFinal.dias !== 0 && (
                <span className="tnum" data-movida={proyecto.fechaFinal.dias > 0 ? 'postergada' : 'adelantada'}>
                  {proyecto.fechaFinal.dias > 0 ? 'se postergó' : 'se adelantó'} {Math.abs(proyecto.fechaFinal.dias)} {Math.abs(proyecto.fechaFinal.dias) === 1 ? 'día' : 'días'} frente al plan aprobado ({fmtCorto(proyecto.fechaFinal.aprobada)})
                </span>
              )}
            </dd></div>
          )}
          {/* Con alertas, «Pendientes» ya dice qué hacer; sin ellas, esta es la guía. */}
          {necesita.items.length === 0 && (
            <div><dt>Siguiente paso</dt><dd><span>{salud.accionSiguiente}</span></dd></div>
          )}
        </dl>
      </Bloque>
      <Bloque titulo={`Qué pasó ${referenciaTexto}`} vacio="Sin movimientos registrados en este periodo" mas={paso.mas}>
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
      <Bloque titulo="Próximas dos semanas" vacio="Nada programado en las próximas dos semanas" mas={viene.mas}>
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
      <Bloque titulo="Pendientes" vacio="Nada urgente que decidir" mas={necesita.mas}>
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
  const semanasDelPeriodo = Math.max(1, Math.round(diffDays(referencia.desde, hoy) / 7));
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
    return (
      <li
        key={proyecto.proyectoId}
        className="resumen-proyecto"
        data-nivel={proyecto.salud.nivel}
        data-abierto={abierto || undefined}
        data-arrastrando={arrastrado === proyecto.proyectoId || undefined}
        style={proyecto.color ? { '--p-color': colorPintado(proyecto.color) } : undefined}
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
            <span className="resumen-proyecto-icono">
              <IconoProyecto proyecto={{ icono: proyecto.icono, color: proyecto.color }} size="estandar" />
            </span>
            <span className="resumen-proyecto-nombre">
              <strong>{proyecto.nombre}</strong>
              {proyecto.codigo && <small className="tnum">{proyecto.codigo}</small>}
            </span>
            <span className="resumen-salud" data-nivel={proyecto.salud.nivel} aria-hidden="true">{proyecto.salud.label}</span>
            {/* Piezas a la vista; el lector de pantalla oye la frase entera. */}
            <span className="resumen-frase">
              <span className="sr-only">{proyecto.salud.label}. {proyecto.detalleFrase}</span>
              {proyecto.piezasFrase.map((pieza) => <span key={pieza} aria-hidden="true">{pieza}</span>)}
            </span>
          </button>
          </h2>
          <button type="button" className="btn-ghost resumen-abrir" onClick={() => irA(`/proyectos/${encodeURIComponent(proyecto.proyectoId)}/ficha`)} aria-label={`Ver el proyecto ${proyecto.nombre}`}>
            Ver proyecto<IconPasaA aria-hidden="true" />
          </button>
        </div>
        {abierto && <Detalle id={`resumen-detalle-${proyecto.proyectoId}`} proyecto={proyecto} referenciaTexto={referenciaTexto} irA={irA} hoy={resumen.hoy} />}
      </li>
    );
  };

  return (
    <div className="resumen-operativo">
      <aside className="resumen-apertura" aria-label="Resumen de la cartera">
        <div className="resumen-apertura-texto">
          <span className="micro-label resumen-apertura-etiqueta">Para empezar</span>
          <p className="resumen-apertura-frase">
            {resumen.aperturaCorta === resumen.apertura ? resumen.apertura : (
              <>
                <span className="resumen-apertura-larga">{resumen.apertura}</span>
                <span className="resumen-apertura-corta" aria-hidden="true">{resumen.aperturaCorta}</span>
              </>
            )}
          </p>
          {resumen.avanceDesde && <p className="resumen-apertura-desde">{resumen.avanceDesde}</p>}
        </div>
        <ul className="resumen-conteo" aria-label="Proyectos por salud">
          {NIVELES.filter((nivel) => !nivel.soloSiHay || resumen.conteo[nivel.id]).map((nivel) => (
            <li key={nivel.id} data-nivel={nivel.id} data-vacio={!resumen.conteo[nivel.id] || undefined}>
              <b className="tnum">{resumen.conteo[nivel.id] ?? 0}</b><span>{nivel.label}</span>
            </li>
          ))}
        </ul>
        <div className="resumen-periodo" role="group" aria-label="Periodo de «Qué pasó»">
          <span className="micro-label">Qué pasó en</span>
          <div className="resumen-periodo-control">
            <button ref={ampliarRef} type="button" className="resumen-periodo-paso" aria-label="Ampliar una semana"
              disabled={semanasExtra >= MAX_SEMANAS_EXTRA} onClick={() => moverPeriodo(1)}>
              <IconAnterior aria-hidden="true" />
            </button>
            <span className="resumen-periodo-texto" aria-live="polite">
              {/* Desde la reunión, el periodo no es «la última semana» (puede ser
                  de 3 días o de 10): se nombra la reunión y su fecha va abajo. */}
              {semanasExtra === 0 && referencia.origen === 'reunion' ? (
                <>
                  <b>{referencia.reunionHoy ? 'Desde la reunión anterior' : 'Desde la última reunión'}</b>
                  <small className="tnum">Reunión de estatus del {fmtCorto(referencia.desde)}</small>
                </>
              ) : (
                <>
                  <b>{semanasDelPeriodo === 1 ? 'La última semana' : `Las últimas ${semanasDelPeriodo} semanas`}</b>
                  <small className="tnum">Desde el {fmtCorto(referencia.desde)}</small>
                </>
              )}
            </span>
            <button ref={acortarRef} type="button" className="resumen-periodo-paso" aria-label="Acortar una semana"
              disabled={semanasExtra === 0} onClick={() => moverPeriodo(-1)}>
              <IconSiguiente aria-hidden="true" />
            </button>
          </div>
          {referenciaBase.origen === 'semana' && semanasExtra === 0 && (
            <p className="resumen-periodo-nota">Aún no hay reuniones de estatus registradas</p>
          )}
        </div>
      </aside>

      <div className="resumen-principal">
      {proyectos.length > 0 && <div className="resumen-lista-cabecera">
        <p>
          {miOrden
            ? 'Arrastra los proyectos o usa las flechas para dejarlos en el orden en que los presentas'
            : 'Abre un proyecto para ver qué pasó, qué viene y qué necesita'}
        </p>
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
      </div>}

      {proyectos.length > 0 && (grupos ? (
        <div className="resumen-grupos">
          {grupos.map((grupo) => (
            <section key={grupo.id} className="resumen-grupo" aria-labelledby={`resumen-grupo-${grupo.id}`}>
              <h3 className="resumen-grupo-titulo" id={`resumen-grupo-${grupo.id}`}>
                <span className="resumen-grupo-rotulo">
                  {grupo.titulo}
                  <span className="tnum" aria-label={`${grupo.proyectos.length} ${grupo.proyectos.length === 1 ? 'proyecto' : 'proyectos'}`}>{grupo.proyectos.length}</span>
                </span>
              </h3>
              <ol className="resumen-proyectos">
                {grupo.proyectos.map((proyecto) => filaDeProyecto(proyecto, proyectos.indexOf(proyecto)))}
              </ol>
            </section>
          ))}
        </div>
      ) : (
        <ol className="resumen-proyectos">
          {proyectos.map(filaDeProyecto)}
        </ol>
      ))}
      {proyectos.length === 0 && (
        <EmptyState
          Icon={IconProyectos}
          title="Aún no hay proyectos a tu cargo"
          description="Cuando registres un proyecto, aquí verás cómo va, qué pasó desde la última reunión y qué necesita."
        />
      )}
      </div>
    </div>
  );
}
