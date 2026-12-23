// El insumo de la reunión semanal (dueño, 22 dic: "tener el insumo de la reunión
// semanal con todos los puntos para recapitular la semana y apuntar las
// decisiones"). Una fila por proyecto con lo que se cuenta en ella: qué se
// entrega y para cuándo, qué pasó desde la anterior y qué falta conversar. Abajo,
// lo que le toca a cada persona hasta la siguiente. Se copia, se comparte o se
// imprime para quien no entra a la app.
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '@astryxdesign/core/Toast';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, IconButton } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import {
  IconAbrir, IconActual, IconAgregar, IconCalendario, IconCerrar, IconCompartir, IconCopiar, IconImprimir, IconSecEntregables,
} from '../../lib/icons.js';
import { insumoEnTexto } from '../../lib/insumo-reunion.js';
import { conDia, corta, deIso, enDias } from '../../lib/notas-plan/dias.js';
import { agregarPunto, quitarPunto } from '../../lib/puntos-de-reunion.js';
import { etiquetaProgramacion } from '../../lib/reunion-estatus.js';
import { conSigno, detalleDePunto, ICONO_DE_PUNTO, rotuloDeCambio } from '../bitacora/escribir/rotulos.jsx';
import './insumo.css';

const A_LA_VISTA = 4;
const dia = (iso) => conDia(deIso(iso));
const conColor = (proyecto) => ({ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') });
const enTelefono = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches && navigator.share);

const rotuloDelInsumo = (c) => (c.que === 'entregado' ? { Icono: IconSecEntregables, que: c.nombre, dato: <b>Entregado</b> } : rotuloDeCambio(c));

function Grupo({ titulo, vacio = null, children, items, dibujar }) {
  const [todo, setTodo] = useState(false);
  const visibles = todo ? items : items.slice(0, A_LA_VISTA);
  const resto = items.length - visibles.length;
  return (
    <div className="ins-grupo" data-vacio={items.length || children ? undefined : ''}>
      <h4>{titulo}</h4>
      {items.length > 0 ? <ul>{visibles.map(dibujar)}</ul> : vacio && <p className="ins-nada">{vacio}</p>}
      {(resto > 0 || todo) && <button type="button" className="ins-mas" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `${resto} más`}</button>}
      {children}
    </div>
  );
}

const Entrega = ({ e, porId }) => (
  <li key={e.id} className="ins-entrega" data-tarde={e.tarde || undefined}>
    <span className="ins-cuando tnum">
      {dia(e.fecha)}
      {e.corrida !== 0 && <em data-cambio={e.corrida > 0 ? 'tarde' : 'antes'}>{conSigno(e.corrida)}</em>}
    </span>
    <span className="ins-que">
      {e.nombre}
      {(e.fase || e.tarde || e.dependeDe) && (
        <small>
          {e.tarde && <b>Atrasado</b>}{e.fase && <span>{e.fase}</span>}{e.dependeDe && <span>Depende de {e.dependeDe}</span>}
        </small>
      )}
    </span>
    <span className="ins-quienes">{e.quienes.map(porId).filter(Boolean).slice(0, 2).map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>
  </li>
);

const Cambio = ({ c }) => {
  const r = rotuloDelInsumo(c);
  if (!r) return null;
  return (
    <li className="ins-linea" data-que={c.que}>
      <r.Icono aria-hidden="true" />
      <span className="ins-que">{r.que}{r.que && r.dato ? ' ' : ''}{r.dato && <span className="ins-dato">{r.dato}</span>}{c.motivo && <small>{c.motivo}</small>}</span>
    </li>
  );
};

function Punto({ p, porId, alQuitar }) {
  const Icono = ICONO_DE_PUNTO[p.que];
  const detalle = detalleDePunto(p);
  const quien = p.quien ? porId(p.quien) : null;
  return (
    <li className="ins-linea" data-que={p.que}>
      {quien ? <Avatar resp={quien} title={quien.nombre} /> : <Icono aria-hidden="true" />}
      <span className="ins-que">{p.texto}{detalle.length > 0 && <small>{detalle.map((d) => <span key={d}>{d}</span>)}</small>}</span>
      {alQuitar && <IconButton label={`Quitar ${p.texto}`} tooltip="Quitar" Icon={IconCerrar} onClick={alQuitar} />}
    </li>
  );
}

function AgregarPunto({ nombre, alAgregar }) {
  const [texto, setTexto] = useState(null);
  const boton = useRef(null);
  const cerrar = () => { setTexto(null); requestAnimationFrame(() => boton.current?.focus()); };
  if (texto === null) return <button ref={boton} type="button" className="ins-agregar" aria-label={`Agregar un punto de ${nombre}`} onClick={() => setTexto('')}><IconAgregar aria-hidden="true" />Agregar punto</button>;
  return (
    <form className="ins-nuevo" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) { alAgregar(texto); setTexto(''); } else cerrar(); }}>
      {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
      <input autoFocus type="text" value={texto} maxLength={240} enterKeyHint="done" aria-label={`Punto de ${nombre}`} placeholder="Qué hay que conversar"
        onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }} onBlur={() => { if (!texto.trim()) setTexto(null); }} />
      <button type="submit" className="btn-ghost" disabled={!texto.trim()} onMouseDown={(e) => e.preventDefault()}>Agregar</button>
    </form>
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

export default function Insumo({ data, mutate, insumo, serie, navegar, alAbrir }) {
  const toast = useToast();
  const porId = (id) => (data.responsables ?? []).find((r) => r.id === id) ?? null;
  const comparte = enTelefono();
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
  const desde = `Desde el ${dia(insumo.desde)}`;
  return (
    <>
      <section className="panel reu-panel ins" aria-labelledby="ins-titulo">
        <header className="reu-panel-cabeza">
          <h2 id="ins-titulo">Reunión del {dia(insumo.fecha)}{insumo.hora && <small className="tnum">{insumo.hora}</small>}</h2>
          <span className="ins-acciones">
            {/* La serie semanal se programa una vez; se ajusta en el Calendario. */}
            {serie && <IconButton label={`${etiquetaProgramacion(serie)}. Abrir en el calendario`} tooltip="Abrir en el calendario" Icon={IconCalendario} onClick={() => navegar?.(`/calendario/calendario?evento=${encodeURIComponent(serie.id)}`)} />}
            <button type="button" className="btn-ghost" onClick={llevar}>{comparte ? <IconCompartir aria-hidden="true" /> : <IconCopiar aria-hidden="true" />}{comparte ? 'Compartir' : 'Copiar'}</button>
            <button type="button" className="btn-ghost" onClick={() => window.print()}><IconImprimir aria-hidden="true" />Imprimir</button>
          </span>
        </header>
        {insumo.proyectos.length === 0 && <p className="reu-vacio">No hay proyectos en marcha</p>}
        {insumo.proyectos.length > 0 && (
          <div className="ins-tabla">
            <div className="ins-titulos" aria-hidden="true"><span>Proyecto</span><span>Entregas</span><span>{desde}</span><span>Por conversar</span></div>
            {insumo.proyectos.map((fila) => (
              <article key={fila.id} className="ins-proyecto" style={conColor(fila.proyecto)} aria-labelledby={`ins-${fila.id}`}>
                <div className="ins-cabeza">
                  <h3 id={`ins-${fila.id}`}>
                    <button type="button" onClick={() => alAbrir(fila.id)} title="Abrir en la reunión">
                      <IconoProyecto proyecto={fila.proyecto} size="estandar" /><span>{fila.proyecto.nombre}</span>
                      {fila.conNota ? <IconActual className="ins-con-nota" role="img" aria-label="Con nota" /> : <IconAbrir className="ins-abrir" aria-hidden="true" />}
                    </button>
                  </h3>
                  <Termina fila={fila} />
                </div>
                <Grupo titulo="Entregas" vacio="Sin entregas con fecha" items={fila.entregas} dibujar={(e) => <Entrega key={e.id} e={e} porId={porId} />} />
                <Grupo titulo={desde} vacio="Sin cambios" items={fila.cambios.filter((c) => rotuloDelInsumo(c))} dibujar={(c, i) => <Cambio key={i} c={c} />} />
                <Grupo titulo="Por conversar" items={fila.puntos} dibujar={(p) => <Punto key={p.id} p={p} porId={porId} alQuitar={p.que === 'tema' ? () => quitar(p) : null} />}>
                  <AgregarPunto nombre={fila.proyecto.nombre} alAgregar={(texto) => agregar(fila.id, texto)} />
                </Grupo>
              </article>
            ))}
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
                    <li key={t.id} className="ins-entrega" data-tarde={t.tarde || undefined} style={conColor(t.proyecto)}>
                      <span className="ins-cuando tnum">{dia(t.fecha)}</span>
                      <span className="ins-que">
                        {t.nombre}
                        <small>{t.tarde && <b>Atrasado</b>}{t.para ? <span>{t.para.nombre}, se entrega el {dia(t.para.fecha)}</span> : <span>{t.proyecto.nombre}</span>}</small>
                      </span>
                      <span className="ins-quienes" role="img" aria-label={t.proyecto.nombre} title={t.proyecto.nombre}><IconoProyecto proyecto={t.proyecto} size="compacto" /></span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
      <InsumoImpreso insumo={insumo} porId={porId} desde={desde} />
    </>
  );
}

// La hoja que sale al imprimir (o al guardar como PDF): lo mismo, con renglones
// para apuntar a mano lo que se decida de cada proyecto.
function InsumoImpreso({ insumo, porId, desde }) {
  const linea = (clave, cuando, texto, mas = '') => <li key={clave}>{cuando && <b>{cuando}</b>}<span>{texto}{mas && <i>{mas}</i>}</span></li>;
  return createPortal(
    <div className="ins-hoja" aria-hidden="true">
      <h1>Reunión del {dia(insumo.fecha)} {insumo.fecha.slice(0, 4)}</h1>
      {insumo.proyectos.map((p) => (
        <section key={p.id}>
          <header>
            <h2>{p.proyecto.nombre}</h2>
            {p.termina != null && <p>Termina el {conDia(p.termina)}{p.corrida ? ` (${conSigno(p.corrida)})` : ''}{p.sePasa ? `, se pasa ${enDias(p.sePasa)} de la fecha final` : ''}</p>}
          </header>
          <div>
            {p.entregas.length > 0 && <div><h3>Entregas</h3><ul>{p.entregas.map((e) => linea(e.id, dia(e.fecha), e.nombre, [e.tarde && 'Atrasado', e.fase, e.corrida && conSigno(e.corrida), e.dependeDe && `Depende de ${e.dependeDe}`].filter(Boolean).join(', ')))}</ul></div>}
            {p.cambios.length > 0 && <div><h3>{desde}</h3><ul>{p.cambios.map((c, i) => linea(i, null, c.que === 'decision' ? c.texto : c.nombre, [{ fecha: c.a && `Del ${corta(deIso(c.de))} al ${corta(deIso(c.a))}`, inicio: c.a && `Empieza el ${corta(deIso(c.a))}`, hecha: 'Terminado', entregado: 'Entregado', llego: 'Recibido', decision: 'Acuerdo' }[c.que], c.motivo].filter(Boolean).join('. ')))}</ul></div>}
            {p.puntos.length > 0 && <div><h3>Por conversar</h3><ul>{p.puntos.map((x) => linea(x.id, null, `${x.quien ? `${porId(x.quien)?.nombre ?? ''}: ` : ''}${x.texto}`, detalleDePunto(x).join('. ')))}</ul></div>}
          </div>
          <h3>Decisiones</h3>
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
