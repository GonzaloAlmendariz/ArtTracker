// El insumo de la reunión semanal (dueño, 22 dic: "tener el insumo de la reunión
// semanal con todos los puntos para recapitular la semana y apuntar las
// decisiones"). Una fila por proyecto con las tres cosas que se hacen en ella
// (dueño, 23 dic): ver en resumen lo que pasó en la semana, ver lo que viene y
// anotar los acuerdos. Abajo, lo que le toca a cada persona hasta la siguiente.
// Se copia, se comparte o se imprime para quien no entra a la app.
import { useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '@astryxdesign/core/Toast';
import ComoVa from '../../components/ComoVa.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import Indicadores from '../../components/Indicadores.jsx';
import { GrupoDeLineas, LineaConFecha, LineaDeCambio, LineaDePunto, seDice } from '../../components/LineasDeProyecto.jsx';
import RespuestasDeAcuerdo, { useResponderAcuerdo } from '../../components/RespuestasDeAcuerdo.jsx';
import MenuMas from '../../components/MenuMas.jsx';
import Plegable from '../../components/Plegable.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { Avatar, EmptyState, IconButton } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import {
  IconAbrir, IconActual, IconAgregar, IconCalendario, IconCompartir, IconCopiar, IconDesplegar, IconEditar, IconImprimir, IconSecReuniones,
} from '../../lib/icons.js';
import { insumoEnTexto, juntarRepetidos, sinPendientes, tituloDePaso } from '../../lib/insumo-reunion.js';
import { hoyISO } from '../../lib/domain.js';
import { conDia, corta, deIso, enDias } from '../../lib/notas-plan/dias.js';
import { agregarPunto, quitarPunto } from '../../lib/puntos-de-reunion.js';
import { movimientoReducido } from '../../lib/reacomodo.js';
import { etiquetaProgramacion } from '../../lib/reunion-estatus.js';
import { useIrA } from '../../app/ir-a.jsx';
import { useChat } from '../chat/chat-contexto.jsx';
import { conSigno, detalleDePunto } from '../bitacora/escribir/rotulos.jsx';
import './insumo.css';

const dia = (iso) => conDia(deIso(iso));
const conColor = (proyecto) => ({ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') });
const enTelefono = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches && navigator.share);

// En el teléfono la lista va con una fila por proyecto (R19, 25 dic).
const TELEFONO = '(max-width: 767px)';
const alGirar = (avisar) => { const m = window.matchMedia(TELEFONO); m.addEventListener('change', avisar); return () => m.removeEventListener('change', avisar); };
const useTelefono = () => useSyncExternalStore(alGirar, () => window.matchMedia(TELEFONO).matches);

function AgregarPunto({ nombre, alAgregar }) {
  const [texto, setTexto] = useState(null);
  const [cierra, setCierra] = useState(false);
  const boton = useRef(null);
  const quitar = () => { setCierra(false); setTexto(null); };
  // Se va igual que llegó.
  const irse = () => { if (movimientoReducido()) quitar(); else setCierra(true); };
  const cerrar = () => { quitar(); requestAnimationFrame(() => boton.current?.focus()); };
  if (texto === null) return <button ref={boton} type="button" className="lin-accion ins-agregar" aria-label={`Agregar un punto de ${nombre}`} onClick={() => setTexto('')}><IconAgregar aria-hidden="true" />Agregar punto</button>;
  return (
    <form className="ins-nuevo" data-cierra={cierra || undefined} onAnimationEnd={(e) => { if (cierra && e.target === e.currentTarget) quitar(); }} onSubmit={(e) => { e.preventDefault(); if (texto.trim()) { alAgregar(texto); setTexto(''); } else cerrar(); }}>
      {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
      <input autoFocus type="text" value={texto} maxLength={240} enterKeyHint="done" aria-label={`Punto de ${nombre}`} placeholder="Tema por conversar"
        onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }} onBlur={() => { if (!texto.trim()) irse(); }} />
      <button type="submit" className="btn-ghost" disabled={!texto.trim()} onMouseDown={(e) => e.preventDefault()}>Agregar</button>
    </form>
  );
}

// Lo que hay que conversar de un proyecto. Al quitar un punto, la fila sale y las
// demás suben.
function PorConversar({ fila, porId, alAgregar, alQuitar, responderA, alResponder }) {
  const caja = useRef(null);
  const quitar = (p, boton) => {
    const linea = boton?.closest('.lin');
    if (!linea || movimientoReducido()) { alQuitar(p); return; }
    linea.animate([{ opacity: 1 }, { opacity: 0, translate: '0 8px' }], { duration: 200, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished.then(() => alQuitar(p), () => alQuitar(p));
  };
  return (
    <div ref={caja}>
      <Reacomodo raiz={caja} piezas=".lin, .lin-accion" clave={fila.puntos.map((p) => p.id).join()} />
      <GrupoDeLineas titulo={fila.puntos.length > 0 ? 'Por conversar' : null} Titulo="h5" items={fila.puntos}
        dibujar={(p) => (
          <LineaDePunto key={p.id} p={p} porId={porId} alQuitar={p.que === 'tema' ? (e) => quitar(p, e?.currentTarget) : null} alResponder={p.que === 'respuesta' ? responderA(p.quien) : null}>
            {p.que === 'acuerdo' && <RespuestasDeAcuerdo punto={p} alResponder={alResponder} />}
          </LineaDePunto>
        )}>
        <AgregarPunto nombre={fila.proyecto.nombre} alAgregar={alAgregar} />
      </GrupoDeLineas>
    </div>
  );
}

function Termina({ fila }) {
  if (fila.termina == null) return null;
  return (
    <dl className="ins-termina">
      <div><dt>Termina</dt><dd className="tnum">{conDia(fila.termina)}{fila.corrida !== 0 && <em data-cambio={fila.corrida > 0 ? 'tarde' : 'antes'}>{conSigno(fila.corrida)}</em>}</dd></div>
      {fila.sePasa > 0 && <div data-pasa=""><dt>Fecha final</dt><dd className="tnum">{conDia(fila.final)}<em data-cambio="tarde">Se pasa {enDias(fila.sePasa)}</em></dd></div>}
    </dl>
  );
}

// Un proyecto en el teléfono: su nombre y lo que pide atención. El detalle se abre
// en su lugar.
function FilaDeTelefono({ fila, abierta, alTocar, children }) {
  const cifras = [
    { rotulo: 'Atrasado', valor: fila.paso.filter((c) => c.que === 'vencida' && !c.fase).length, tono: 'warn' },
    { rotulo: 'Por conversar', valor: fila.puntos.length },
    { rotulo: 'Acuerdos', valor: fila.acuerdos.length },
  ].filter((c) => c.valor > 0);
  return (
    <article className="ins-fila" style={conColor(fila.proyecto)} aria-labelledby={`ins-${fila.id}`}>
      <h3 id={`ins-${fila.id}`}>
        <button type="button" aria-expanded={abierta} onClick={alTocar}>
          <IconoProyecto proyecto={fila.proyecto} size="estandar" />
          <span className="ins-fila-que">
            {fila.proyecto.nombre}
            {cifras.length > 0 && <small className="tnum">{cifras.map((c) => <span key={c.rotulo} data-tono={c.tono}><b>{c.valor}</b> {c.rotulo}</span>)}</small>}
          </span>
          {fila.conNota && <IconActual className="ins-con-nota" role="img" aria-label="Con nota" />}
          <IconDesplegar className="ins-flecha" aria-hidden="true" />
        </button>
      </h3>
      <Plegable abierto={abierta}><div className="ins-detalle">{children}</div></Plegable>
    </article>
  );
}

export default function Insumo({ data, mutate, insumo, hoy, serie, navegar, alAbrir }) {
  const toast = useToast();
  const porId = (id) => (data.responsables ?? []).find((r) => r.id === id) ?? null;
  // A quien tiene dudas o está trabado se le responde por su chat directo.
  const chat = useChat();
  const irA = useIrA();
  const responderA = (personaId) => {
    const canal = chat?.estado?.personas?.find((p) => p.id === personaId)?.canal;
    return canal ? () => (chat.caben > 0 ? chat.abrir(canal) : irA(`/equipo/chat?canal=${encodeURIComponent(canal)}`)) : null;
  };
  const responderAcuerdo = useResponderAcuerdo({ data, mutate });
  const comparte = enTelefono();
  const telefono = useTelefono();
  const [abiertos, setAbiertos] = useState(() => new Set());
  const alternar = (id) => setAbiertos((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const llevar = async () => {
    const texto = insumoEnTexto(insumo, { persona: porId });
    if (comparte) { try { await navigator.share({ title: `Reunión del ${dia(insumo.fecha)}`, text: texto }); } catch { /* Se cerró la hoja de compartir. */ } return; }
    try {
      await navigator.clipboard.writeText(texto);
      toast({ body: 'Insumo copiado', uniqueID: 'insumo-copiado' });
    } catch {
      toast({ body: 'No se pudo copiar. Usa Imprimir para llevarlo en papel o PDF.', uniqueID: 'insumo-copiado' });
    }
  };
  const agregar = (proyectoId, texto) => aplicarConDeshacer({
    toast, mutate, colecciones: ['bitacora'], uniqueID: 'punto-de-reunion', mensaje: 'Punto agregado',
    cambio: agregarPunto({ proyectoId, texto, autorId: data.ajustes?.miResponsableId || null }),
  });
  const quitar = (p) => aplicarConDeshacer({ toast, mutate, colecciones: ['bitacora'], uniqueID: 'punto-de-reunion', mensaje: 'Punto quitado', cambio: quitarPunto(p) });
  const paso = tituloDePaso(insumo);
  const hayProyectos = insumo.proyectos.length > 0;
  // La reunión de hoy ya se puede ir anotando.
  const esHoy = insumo.fecha === hoy || Boolean(insumo.deHoy);
  // Los que no tienen nada que contar van juntos al final, y se abren al tocarlos.
  const [mostrados, setMostrados] = useState(() => new Set());
  const libres = insumo.proyectos.filter((p) => sinPendientes(p) && !mostrados.has(p.id));
  const filas = insumo.proyectos.filter((p) => !libres.includes(p));
  const hayAcuerdos = esHoy || filas.some((p) => p.acuerdos.length > 0);
  const cuantos = (f) => insumo.proyectos.reduce((n, p) => n + f(p), 0);
  const del = (...que) => (p) => p.paso.filter((c) => que.includes(c.que)).length;
  return (
    <>
      <section className="panel reu-panel ins" aria-labelledby="ins-titulo">
        <header className="reu-panel-cabeza">
          <h2 id="ins-titulo">Reunión del {dia(insumo.fecha)}{insumo.hora && <small className="tnum">{insumo.hora}</small>}</h2>
          <span className="ins-acciones">
            {/* La serie semanal se programa una vez; se ajusta en el Calendario. */}
            {serie && <IconButton label={`${etiquetaProgramacion(serie)}. Abrir en el calendario`} tooltip="Abrir en el calendario" Icon={IconCalendario} onClick={() => navegar?.(`/calendario/calendario?evento=${encodeURIComponent(serie.id)}`)} />}
            {hayProyectos && telefono && (
              <MenuMas label="Más acciones de la reunión" items={[
                { label: comparte ? 'Compartir' : 'Copiar', icon: comparte ? <IconCompartir aria-hidden="true" /> : <IconCopiar aria-hidden="true" />, onClick: llevar },
                { label: 'Imprimir', icon: <IconImprimir aria-hidden="true" />, onClick: () => window.print() },
              ]} />
            )}
            {hayProyectos && !telefono && <button type="button" className="btn-ghost" onClick={llevar}>{comparte ? <IconCompartir aria-hidden="true" /> : <IconCopiar aria-hidden="true" />}{comparte ? 'Compartir' : 'Copiar'}</button>}
            {hayProyectos && !telefono && <button type="button" className="btn-ghost" onClick={() => window.print()}><IconImprimir aria-hidden="true" />Imprimir</button>}
          </span>
        </header>
        {!telefono && <Indicadores label="Resumen de la semana" items={[
          { etiqueta: 'Terminado', valor: cuantos(del('hecha', 'entregado')), tono: 'ok' },
          { etiqueta: 'Con otra fecha', valor: cuantos(del('fecha', 'inicio')) },
          { etiqueta: 'Atrasado', valor: cuantos((p) => p.paso.filter((c) => c.que === 'vencida' && !c.fase).length), tono: 'warn' },
          { etiqueta: `Se entrega hasta el ${dia(insumo.hasta)}`, valor: cuantos((p) => p.viene.filter((e) => e.fecha <= insumo.hasta).length) },
          { etiqueta: 'Por conversar', valor: cuantos((p) => p.puntos.length) },
          { etiqueta: 'Equipo sin responder', valor: insumo.sinResponder },
          { etiqueta: 'Acuerdos', valor: cuantos((p) => p.acuerdos.length) },
        ].filter((x) => x.valor > 0)} />}
        {!hayProyectos && <EmptyState title="No hay proyectos en marcha" actions={<button type="button" className="btn-cta" onClick={() => navegar?.('/proyectos?nuevo=1')}><IconAgregar aria-hidden="true" />Nuevo proyecto</button>} />}
        {hayProyectos && (
          <div className="ins-tabla" data-sin-acuerdos={hayAcuerdos ? undefined : ''}>
            <div className="ins-titulos" aria-hidden="true"><span>Proyecto</span><span>{paso}</span><span>Lo que viene</span><span>{hayAcuerdos ? 'Acuerdos' : 'Por conversar'}</span></div>
            {filas.map((fila) => {
              const detalle = (
                <>
                  <GrupoDeLineas titulo={paso} vacio="Sin cambios" items={juntarRepetidos(fila.paso).filter(seDice)} dibujar={(c, i) => <LineaDeCambio key={i} c={c} porId={porId} />} />
                  <GrupoDeLineas titulo="Lo que viene" vacio="Sin entregas con fecha" aLaVista={4} items={fila.viene} dibujar={(e) => <LineaConFecha key={e.id} e={e} porId={porId} />} />
                  <div className="ins-acuerdos">
                    {(esHoy || fila.acuerdos.length > 0) && (
                      <GrupoDeLineas titulo="Acuerdos" items={fila.acuerdos.filter(seDice)} dibujar={(c, i) => <LineaDeCambio key={i} c={{ ...c, enAcuerdos: true }} porId={porId} />}>
                        {esHoy && <button type="button" className="lin-accion" aria-label={`Anotar un acuerdo de ${fila.proyecto.nombre}`} onClick={() => alAbrir(fila.id)}><IconEditar aria-hidden="true" />Anotar acuerdo</button>}
                      </GrupoDeLineas>
                    )}
                    <PorConversar fila={fila} porId={porId} alAgregar={(texto) => agregar(fila.id, texto)} alQuitar={quitar} responderA={responderA} alResponder={responderAcuerdo} />
                  </div>
                </>
              );
              if (telefono) {
                return (
                  <FilaDeTelefono key={fila.id} fila={fila} abierta={abiertos.has(fila.id)} alTocar={() => alternar(fila.id)}>
                    <ComoVa salud={fila.salud} equipo={fila.equipo} porId={porId} />
                    <Termina fila={fila} />
                    {detalle}
                    <button type="button" className="btn-ghost" onClick={() => alAbrir(fila.id)}><IconSecReuniones aria-hidden="true" />Abrir en la reunión</button>
                  </FilaDeTelefono>
                );
              }
              return (
                <article key={fila.id} className="ins-proyecto" style={conColor(fila.proyecto)} aria-labelledby={`ins-${fila.id}`}>
                  <div className="ins-cabeza">
                    <h3 id={`ins-${fila.id}`}>
                      <button type="button" onClick={() => alAbrir(fila.id)} title="Abrir en la reunión">
                        <IconoProyecto proyecto={fila.proyecto} size="estandar" /><span>{fila.proyecto.nombre}</span>
                        {fila.conNota ? <IconActual className="ins-con-nota" role="img" aria-label="Con nota" /> : <IconAbrir className="ins-abrir" aria-hidden="true" />}
                      </button>
                    </h3>
                    <ComoVa salud={fila.salud} equipo={fila.equipo} porId={porId} />
                    <Termina fila={fila} />
                  </div>
                  {detalle}
                </article>
              );
            })}
            {libres.length > 0 && (
              <div className="ins-libres">
                <h3>Sin pendientes</h3>
                <ul>
                  {libres.map(({ id, proyecto }) => (
                    <li key={id}>
                      <button type="button" style={conColor(proyecto)} aria-label={`Mostrar ${proyecto.nombre}`} onClick={() => setMostrados((s) => new Set(s).add(id))}>
                        <IconoProyecto proyecto={proyecto} size="compacto" /><span>{proyecto.nombre}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
      {insumo.equipo.length > 0 && (
        <section className="panel reu-panel ins-equipo" aria-labelledby="ins-equipo">
          <header className="reu-panel-cabeza"><h2 id="ins-equipo">Equipo hasta el {dia(insumo.hasta)}</h2></header>
          <ul className="ins-personas">
            {insumo.equipo.map(({ persona, tareas }) => (
              <li key={persona.id}>
                <h3><Avatar resp={persona} title={persona.nombre} /><span>{persona.nombre}</span></h3>
                <ul>
                  {tareas.map((t) => (
                    <li key={t.id} className="lin lin--fecha" style={conColor(t.proyecto)}>
                      <span className="lin-cuando tnum">{dia(t.fecha)}</span>
                      <span className="lin-que">
                        {t.nombre}
                        <small>{t.tarde && <b>Atrasado</b>}{t.para ? <span>{t.para.nombre}, se entrega el {dia(t.para.fecha)}</span> : <span>{t.proyecto.nombre}</span>}</small>
                      </span>
                      <span className="lin-quienes" role="img" aria-label={t.proyecto.nombre} title={t.proyecto.nombre}><IconoProyecto proyecto={t.proyecto} size="compacto" /></span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
      <InsumoImpreso insumo={insumo} porId={porId} paso={paso} />
    </>
  );
}

// Lo que acompaña a cada línea en el papel.
const enPapel = (c) => [
  {
    fecha: c.a && `Del ${corta(deIso(c.de))} al ${corta(deIso(c.a))}`, inicio: c.a && `Empieza el ${corta(deIso(c.a))}`,
    juntas: c.que === 'juntas' && `${enDias(c.corrida)} ${c.corrida > 0 ? 'después' : 'antes'}`, hecha: 'Terminado', entregado: 'Entregado', llego: 'Recibido', decision: 'Acuerdo',
    vencida: c.que === 'vencida' && `${c.fase ?? 'Atrasado'}, era para el ${dia(c.fecha)}`,
    etapa: 'Etapa',
    encargo: encargoEnPapel(c, c.fecha), pendiente: encargoEnPapel(c, c.a),
  }[c.que], c.motivo,
].filter(Boolean).join('. ');
const encargoEnPapel = (c, fecha) => (c.hecho ? 'Terminado' : fecha && `${fecha < hoyISO() ? 'Atrasado, era para' : 'Para'} el ${dia(fecha)}`);

// La hoja que sale al imprimir (o al guardar como PDF): lo mismo, con renglones
// para apuntar a mano lo que se decida de cada proyecto.
function InsumoImpreso({ insumo, porId, paso }) {
  const linea = (clave, cuando, texto, mas = '') => <li key={clave}>{cuando && <b>{cuando}</b>}<span>{texto}{mas && <i>{mas}</i>}</span></li>;
  const deQuien = (ids) => { const n = (ids ?? []).map((id) => id && porId(id)?.nombre).filter(Boolean); return n.length ? `${n.join(' y ')}: ` : ''; };
  return createPortal(
    <div className="ins-hoja" aria-hidden="true">
      <h1>Reunión del {dia(insumo.fecha)} {insumo.fecha.slice(0, 4)}</h1>
      {insumo.proyectos.map((p) => (
        <section key={p.id}>
          <header>
            <h2>{p.proyecto.nombre}</h2>
            {(p.termina != null || p.salud) && <p>{p.salud && <b>{p.salud.texto}</b>}{p.termina != null && <>{p.salud && '. '}Termina el {conDia(p.termina)}{p.corrida ? ` (${conSigno(p.corrida)})` : ''}{p.sePasa ? `, se pasa ${enDias(p.sePasa)} de la fecha final` : ''}</>}</p>}
          </header>
          <div>
            {p.paso.length > 0 && <div><h3>{paso}</h3><ul>{juntarRepetidos(p.paso).map((c, i) => linea(i, null, `${deQuien(c.quienes)}${c.texto ?? c.nombre}`, enPapel(c)))}</ul></div>}
            {p.viene.length > 0 && <div><h3>Lo que viene</h3><ul>{p.viene.map((e) => linea(e.id, dia(e.fecha), e.nombre, [e.fase, e.corrida && conSigno(e.corrida), e.dependeDe && `Depende de ${e.dependeDe}`].filter(Boolean).join(', ')))}</ul></div>}
            {p.puntos.length > 0 && <div><h3>Por conversar</h3><ul>{p.puntos.map((x) => linea(x.id, null, `${deQuien([x.quien, ...(x.quienes ?? [])])}${x.texto}`, [x.segunPlan && `${x.segunPlan}, según el plan`, x.estado, ...detalleDePunto(x)].filter(Boolean).join('. ')))}</ul></div>}
          </div>
          <h3>Acuerdos</h3>
          {p.acuerdos.length > 0 && <ul>{p.acuerdos.map((c, i) => linea(i, null, `${deQuien(c.quienes)}${c.texto ?? c.nombre}`, enPapel(c)))}</ul>}
          <hr /><hr />
        </section>
      ))}
      {insumo.equipo.length > 0 && (
        <section>
          <header><h2>Equipo hasta el {dia(insumo.hasta)}</h2></header>
          <div>{insumo.equipo.map(({ persona, tareas }) => <div key={persona.id}><h3>{persona.nombre}</h3><ul>{tareas.map((t) => linea(t.id, dia(t.fecha), t.nombre, t.para ? `${t.para.nombre}, se entrega el ${dia(t.para.fecha)}` : t.proyecto.nombre))}</ul></div>)}</div>
        </section>
      )}
    </div>,
    document.body,
  );
}
