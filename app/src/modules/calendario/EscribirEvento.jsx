// Un evento escrito en una frase, encima del calendario (calendario-c4, 24 dic
// 2026). Mientras se escribe, aparece en su día y su hora con el borde
// punteado; al guardar, el borde se cierra. "Más detalles" abre el formulario
// con lo mismo ya puesto. Lo leído se marca en la frase misma, y el día, la hora,
// el proyecto y las personas se tocan para cambiarlos en su sitio (c6, c15 y c28).
import { startTransition, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { esFinDeSemana, feriadosSet, fmtCorto, hoyISO, parseISO } from '../../lib/domain.js';
import { calcularConflictosParaEvento, primeraHoraLibre } from '../../lib/calendar-conflicts.js';
import { avisoDeCarga, textoDeCarga } from '../../lib/carga-del-dia.js';
import { camposEscritos } from '../../lib/evento-borrador.js';
import { trozo } from '../../lib/evento-escrito.js';
import { horasEnComun } from '../../lib/horas-en-comun.js';
import { finTrasInicio, horaLegible } from '../../lib/selector-hora.js';
import { diaEnLima, horaEnLima } from '../../lib/momento-dia.js';
import { horaDeMinutos } from '../../lib/calendario-mover.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { sugerenciaDeReuniones } from '../../lib/reunion-anterior.js';
import { DIAS_CORTOS, textoDeRepeticion } from '../../lib/repeticion.js';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { useBorrador } from '../../components/useBorrador.js';
import { soloVigentes } from '../../lib/borrador.js';
import CampoConMarcas from '../../components/CampoConMarcas.jsx';
import { Capsula } from '../../components/Piezas.jsx';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import PersonasDelEvento from './PersonasDelEvento.jsx';
import { IconButton } from '../../components/ui.jsx';
import { IconAlerta, IconCalendario, IconCerrar, IconEnlaceExterno, IconHora, IconNuevoEvento, IconProyecto, IconRepetir } from '../../lib/icons.js';
import './escribir-evento.css';

const conDiaDicho = (fecha) => `${DIAS_CORTOS[parseISO(fecha).getDay()]} ${fmtCorto(fecha)}`;
const nombres = (data, ids) => ids.map((id) => data.responsables.find((r) => r.id === id)?.nombre).filter(Boolean).join(' y ');
const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const dicho = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
export const cambiosDeSugerencia = (s, campos) => ({
  ...(s.personas.length ? { responsableIds: [...campos.responsableIds, ...s.personas] } : {}),
  ...(s.enlace ? { enlace: s.enlace } : {}),
  ...(s.proyectoId ? { proyectoId: s.proyectoId } : {}),
  ...(s.dura && campos.horaInicio ? { horaFin: horaDeMinutos(minutos(campos.horaInicio) + s.dura) } : {}),
});

// Los cruces de hora y los días con varias entregas: se dicen, no impiden guardar.
// Sin `conSalidas`, las horas libres ya se ofrecen aparte.
export function AvisosDelEvento({ data, eventos, campos, onCambio, conCarga = true, conSalidas = true }) {
  const hoy = hoyISO();
  const cruces = useMemo(() => calcularConflictosParaEvento(data, campos), [data, campos]);
  const libre = useMemo(() => (conSalidas && cruces.length ? primeraHoraLibre(data, campos, { ahora: campos.fecha === diaEnLima() ? horaEnLima() : null }) : null), [conSalidas, cruces, data, campos]);
  const carga = useMemo(() => {
    if (!conCarga) return null;
    const feriados = feriadosSet(data);
    return avisoDeCarga(eventos, { ...campos, salvo: campos.id ? `evento:${campos.id}` : null }, { hoy, esHabil: (iso) => !esFinDeSemana(iso) && !feriados.has(iso) });
  }, [conCarga, data, eventos, campos, hoy]);
  if (!cruces.length && !carga) return null;
  const dichos = [...new Set(cruces.map((c) => {
    const otra = c.eventos.find((e) => e.eventId !== (campos.id || '__arttracker_draft__'));
    const persona = data.responsables.find((r) => r.id === c.responsableId);
    return `${persona?.nombre ?? 'Una persona'} está en "${otra?.title ?? 'otro evento'}", ${c.fecha !== campos.fecha ? `el ${fmtCorto(c.fecha)}, ` : ''}${otra?.horaInicio ?? ''}${otra?.horaFin ? ` a ${otra.horaFin}` : ''}`;
  }))].slice(0, 3);
  return (
    <div className="cal-cruce" role="status">
      <ul>{[...dichos, ...(carga ? textoDeCarga(carga, data.responsables) : [])].map((texto) => <li key={texto}><IconAlerta aria-hidden="true" />{texto}</li>)}</ul>
      {conSalidas && <span className="cal-cruce-salidas">
        {libre && <button type="button" className="btn-ghost" onClick={() => onCambio(libre)}><b className="tnum">{libre.horaInicio}</b> libre</button>}
        {carga?.otroDia && <button type="button" className="btn-ghost" onClick={() => onCambio({ fecha: carga.otroDia })}>Pasar al {conDiaDicho(carga.otroDia)}</button>}
      </span>}
    </div>
  );
}

// Lo de las reuniones anteriores, en gris hasta aceptarlo. Un toque en la × lo quita.
export function SugerenciaDeReunion({ data, sugerencia, onAceptar, onQuitar, conTecla = false }) {
  if (!sugerencia) return null;
  const proyecto = sugerencia.proyectoId && data.proyectos.find((p) => p.id === sugerencia.proyectoId);
  const piezas = [
    ...sugerencia.personas.map((id) => { const persona = data.responsables.find((r) => r.id === id); return { clave: id, nombre: persona?.nombre, props: { tipo: 'persona', persona } }; }),
    proyecto && { clave: 'proyecto', nombre: proyecto.nombre, props: { Icon: IconProyecto, proyecto, children: proyecto.nombre } },
    sugerencia.dura && { clave: 'dura', nombre: 'la duración', props: { tipo: 'fecha', Icon: IconHora, children: dicho(sugerencia.dura) } },
    sugerencia.enlace && { clave: 'enlace', nombre: 'el enlace', props: { tipo: 'fecha', Icon: IconEnlaceExterno, children: 'Mismo enlace' } },
  ].filter(Boolean);
  return (
    <div className="cal-sugerencia" role="group" aria-label="Datos de la reunión anterior">
      <span className="cal-sugerencia-rotulo">De la reunión anterior</span>
      {piezas.map(({ clave, nombre, props }) => (
        <span key={clave} className="cal-sugerencia-pieza"><Capsula {...props} />
          <button type="button" aria-label={`Quitar ${nombre}`} onClick={() => onQuitar(clave)}><IconCerrar aria-hidden="true" /></button></span>
      ))}
      <button type="button" className="btn-ghost" onClick={onAceptar}>Usar{conTecla && <kbd className="cal-pista-puntero" aria-hidden="true">Tab</kbd>}</button>
    </div>
  );
}

const CLAVE_FRASE = 'arttracker:borrador-evento';

export const sinQuitadas = (s, quitadas) => {
  if (!s) return null;
  const queda = {
    personas: s.personas.filter((id) => !quitadas.includes(id)),
    enlace: quitadas.includes('enlace') ? '' : s.enlace,
    dura: quitadas.includes('dura') ? null : s.dura,
    proyectoId: quitadas.includes('proyecto') ? null : s.proyectoId,
  };
  return queda.personas.length || queda.enlace || queda.dura || queda.proyectoId ? queda : null;
};

const ROTULO = { fecha: 'Fecha', hora: 'Hora', duracion: 'Duración', repeticion: 'Repetición', persona: 'Persona', proyecto: 'Proyecto' };
const TIPO_DE_MARCA = (m) => (m.duda ? 'duda' : m.tipo);

export default function EscribirEvento({ ref, data, eventos, inicial, saliendo = false, alTerminar, onBorrador, onGuardar: guardar, onDetalles, onCancelar: cancelar }) {
  const contexto = useMemo(() => ({
    hoy: hoyISO(), ahora: new Date().getHours() * 60 + new Date().getMinutes(), data,
    responsables: data.responsables, proyectos: proyectosOperativos(data.proyectos),
  }), [data]);
  // `conHora`, `conDia`: ya los eligió alguien, al tocar un hueco del calendario o
  // al cambiarlos aquí. `fuera`: a quien se quitó no se le vuelve a poner porque su
  // nombre esté en la frase.
  const { valor, setValor, borrador, olvidar } = useBorrador(CLAVE_FRASE, () => {
    const { clave, conHora: hora, conDia: dia, ...campos } = inicial;
    return { texto: '', base: campos, conHora: Boolean(hora), conDia: Boolean(dia), elegida: null, elecciones: {}, fuera: [] };
  }, {
    campos: ['texto'],
    unir: (nuevo, guardado) => {
      const escrito = { ...nuevo, ...guardado, base: soloVigentes(data, guardado.base) };
      if (!inicial.conDia) return escrito;
      // Manda el día que se tocó, y la frase queda con el nombre, como en `cambiar`.
      const { campos, dijo } = camposEscritos(escrito, contexto);
      const { fecha, horaInicio, horaFin } = nuevo.base;
      return {
        ...escrito, texto: campos.titulo, elegida: null, conDia: true, conHora: Boolean(inicial.conHora || escrito.conHora || dijo.hora),
        base: { ...campos, fecha, ...(inicial.conHora ? { horaInicio, horaFin } : {}) },
      };
    },
  });
  const { texto, base, conHora, conDia, elegida, elecciones, fuera } = valor;
  const poner = (clave) => (cambio) => setValor((v) => ({ ...v, [clave]: typeof cambio === 'function' ? cambio(v[clave]) : cambio }));
  const [setTexto, setBase, setConHora, setConDia, setElegida, setElecciones, setFuera] = ['texto', 'base', 'conHora', 'conDia', 'elegida', 'elecciones', 'fuera'].map(poner);
  const onGuardar = (campos) => { olvidar(); guardar(campos); };
  const onCancelar = () => { olvidar(); cancelar(); };
  // Tab usa la primera hora libre una vez; después vuelve a pasar al siguiente campo.
  const [usoLibre, setUsoLibre] = useState(false);
  const [quitadas, setQuitadas] = useState([]);
  // La palabra que se tocó, y si se dejó de escribir: el fondo no sigue a cada letra.
  const [tocada, setTocada] = useState(null);
  const [enPausa, setEnPausa] = useState(true);
  const campo = useRef(null);
  const { campos, opciones, noExiste, marcas, dijo } = useMemo(() => {
    const leido = camposEscritos({ texto, base, elegida, elecciones }, contexto);
    return { ...leido, campos: { ...leido.campos, responsableIds: leido.campos.responsableIds.filter((x) => !fuera.includes(x)) } };
  }, [texto, base, elegida, elecciones, contexto, fuera]);
  const sugerencia = useMemo(() => sinQuitadas(sugerenciaDeReuniones(data, campos, { hoy: contexto.hoy }), [...quitadas, ...fuera]), [data, campos, quitadas, fuera, contexto]);

  const proponeHoras = !conHora && !dijo.hora && !opciones && campos.recurrencia === 'ninguna' && campos.responsableIds.length > 0;
  const soloEseDia = conDia || dijo.fecha;
  const desde = dijo.fecha ? campos.fecha : conDia ? base.fecha : inicial.fecha;
  const dura = campos.horaInicio && campos.horaFin ? minutos(campos.horaFin) - minutos(campos.horaInicio) : 60;
  const personas = campos.responsableIds.join();
  const posiblesHoras = useMemo(() => (proponeHoras ? horasEnComun(data, eventos, {
    responsableIds: personas.split(','), dura, desde, soloEseDia, hoy: diaEnLima(), ahora: horaEnLima(), n: 4,
  }) : []), [proponeHoras, data, eventos, personas, dura, desde, soloEseDia]);
  // La hora con la que se abre no se ofrece, salvo que sea la mejor: puesta entre
  // las libres parecía recomendada aunque alguien entregue ese día.
  const libres = posiblesHoras.filter((o, i) => i === 0 || o.fecha !== desde || o.horaInicio !== inicial.horaInicio).slice(0, 3);
  const esLaPuesta = (o) => o.fecha === campos.fecha && o.horaInicio === campos.horaInicio;

  useEffect(() => { const t = setTimeout(() => setEnPausa(true), 350); return () => clearTimeout(t); }, [texto]);
  // El calendario lo dibuja sin frenar la escritura.
  useEffect(() => { startTransition(() => onBorrador(campos)); }, [campos]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que se toca o se arrastra después de escribir manda, y la frase queda con
  // el nombre: si dijera otra hora, contradiría lo que se ve.
  const cambiar = (cambios) => {
    setBase({ ...campos, ...cambios });
    setTexto(campos.titulo);
    setElegida(null);
    setTocada(null);
    if ('horaInicio' in cambios || dijo.hora) setConHora(true);
    if ('fecha' in cambios || dijo.fecha) setConDia(true);
  };
  useImperativeHandle(ref, () => ({ cambiar, enfocar: () => campo.current?.focus() }));
  useEffect(() => { campo.current?.focus(); }, []);

  const aceptar = () => { cambiar(cambiosDeSugerencia(sugerencia, campos)); campo.current?.focus(); };
  const usarLibre = ({ fecha, horaInicio, horaFin }) => { setUsoLibre(true); setBase((b) => ({ ...b, fecha, horaInicio, horaFin })); campo.current?.focus(); };
  const conTab = sugerencia ? aceptar : libres.length && !usoLibre && !esLaPuesta(libres[0]) ? () => usarLibre(libres[0]) : null;
  const elegir = (marca, valor) => { setElecciones((e) => ({ ...e, [trozo(texto, marca)]: valor })); setTocada(null); campo.current?.focus(); };
  const cambiarPersonas = (id) => {
    if (campos.responsableIds.includes(id)) { setFuera((f) => [...f, id]); setBase((b) => ({ ...b, responsableIds: b.responsableIds.filter((x) => x !== id) })); return; }
    setFuera((f) => f.filter((x) => x !== id));
    setBase((b) => ({ ...b, responsableIds: [...b.responsableIds, id] }));
  };
  // Otro proyecto que el de la frase: su nombre queda como parte del título.
  const cambiarProyecto = (proyectoId) => {
    const dicha = marcas.find((m) => m.tipo === 'proyecto');
    if (dicha) setElecciones((e) => ({ ...e, [trozo(texto, dicha)]: null }));
    setBase((b) => ({ ...b, proyectoId: proyectoId || null }));
  };
  const enEspera = (m) => !enPausa && m.fin === texto.length;
  // De dos personas con el mismo nombre no hay una por defecto: se pregunta sin tocar.
  const abierta = marcas.find((m) => (tocada ? trozo(texto, m) === tocada : m.tipo === 'persona' && m.duda && !enEspera(m)));
  const horaPasada = (hora) => campos.fecha === contexto.hoy && minutos(hora) <= contexto.ahora;
  const posibles = (abierta?.opciones ?? []).filter((o) => abierta.tipo !== 'hora' || !horaPasada(o));

  const listo = Boolean(campos.titulo && campos.fecha) && !opciones;
  const tramo = campos.recurrencia === 'diaria';
  const guardarSiEstaListo = () => { if (listo) onGuardar(campos); else campo.current?.focus(); };

  return (
    <form className="cal-escribir" aria-label="Nuevo evento" data-sale={saliendo || undefined} inert={saliendo}
      onAnimationEnd={(e) => { if (saliendo && e.target === e.currentTarget) alTerminar(); }}
      onSubmit={(e) => { e.preventDefault(); guardarSiEstaListo(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancelar(); } }}>
      <div className="cal-escribir-linea">
        <IconNuevoEvento aria-hidden="true" />
        <CampoConMarcas campoRef={campo} etiqueta="Evento en una frase" value={texto} autoComplete="off" enterKeyHint="done"
          marcas={marcas.filter((m) => !enEspera(m)).map((m) => ({ ini: m.ini, fin: m.fin, tipo: TIPO_DE_MARCA(m) }))}
          placeholder="Reunión el jueves 10am"
          onClick={(e) => {
            const { selectionStart: aqui, selectionEnd } = e.currentTarget;
            const marca = aqui === selectionEnd && marcas.find((m) => m.ini <= aqui && aqui < m.fin);
            setTocada(marca ? trozo(texto, marca) : null);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') { e.preventDefault(); guardarSiEstaListo(); }
            if (e.key === 'Tab' && !e.shiftKey && conTab) { e.preventDefault(); conTab(); }
          }}
          onChange={(e) => { setTexto(e.target.value.replace(/\n/g, ' ')); setElegida(null); setTocada(null); setEnPausa(false); }} />
      </div>
      <IconButton className="cal-escribir-cerrar" label="Cerrar sin guardar" Icon={IconCerrar} onClick={onCancelar} />
      <AvisoBorrador borrador={borrador} />
      {abierta && (
        <div className="cal-escribir-opciones" role="group" aria-label={`${ROTULO[abierta.tipo]}: "${texto.slice(abierta.ini, abierta.fin)}"`}>
          <span className="cal-sugerencia-rotulo">{ROTULO[abierta.tipo]}</span>
          {posibles.map((o) => (abierta.tipo === 'persona'
            ? <Capsula key={o} tipo="persona" persona={data.responsables.find((r) => r.id === o)} aria-pressed={campos.responsableIds.includes(o)} onClick={() => elegir(abierta, o)} />
            : <Capsula key={o} tipo="fecha" aria-pressed={campos.horaInicio === o} onClick={() => elegir(abierta, o)}>{horaLegible(o)}</Capsula>))}
          <button type="button" className="btn-ghost" onClick={() => elegir(abierta, null)}>Dejar como texto</button>
        </div>
      )}
      <div className="cal-escribir-datos" role="group" aria-label="Datos del evento">
        {opciones
          ? <span className="cal-escribir-opciones" role="group" aria-label="Día del evento">{opciones.map((dia) => <Capsula key={dia} tipo="fecha" Icon={IconCalendario} onClick={() => setElegida(dia)}>{conDiaDicho(dia)}</Capsula>)}</span>
          : tramo ? <Capsula tipo="fecha" Icon={IconCalendario}>{`${fmtCorto(campos.fecha)} al ${fmtCorto(campos.recurrenciaHasta)}`}</Capsula>
            : <SelectorFecha className="cal-dato" etiqueta="Día" valor={campos.fecha || null} personas={campos.responsableIds} onCambio={(v) => v && cambiar({ fecha: v })} />}
        <span className="cal-dato-horas">
          <SelectorHora className="cal-dato" etiqueta="Inicio" valor={campos.horaInicio || null} placeholder="Todo el día" permiteVaciar
            onCambio={(v) => cambiar({ horaInicio: v ?? '', horaFin: finTrasInicio(campos, v) })} />
          {campos.horaInicio && <><span>a</span><SelectorHora className="cal-dato" etiqueta="Fin" valor={campos.horaFin || null} min={campos.horaInicio} onCambio={(v) => cambiar({ horaInicio: campos.horaInicio, horaFin: v ?? '' })} /></>}
        </span>
        {campos.recurrencia !== 'ninguna' && !tramo && <Capsula tipo="fecha" Icon={IconRepetir}>{`${textoDeRepeticion(campos)}, hasta el ${fmtCorto(campos.recurrenciaHasta)}`}</Capsula>}
        <span className="cal-dato-proyecto" data-vacio={!campos.proyectoId || undefined}>
          <IconProyecto aria-hidden="true" />
          <select className="cal-dato" aria-label="Proyecto" value={campos.proyectoId ?? ''} onChange={(e) => cambiarProyecto(e.target.value)}>
            <option value="" data-titulo="Sin proyecto">Proyecto</option>
            {contexto.proyectos.map((p) => <option key={p.id} value={p.id} data-detalle={p.codigo} data-color={p.color ?? undefined}>{p.nombre}</option>)}
          </select>
        </span>
        <PersonasDelEvento responsables={data.responsables} elegidas={campos.responsableIds} onCambio={cambiarPersonas} />
        {noExiste && <span className="cal-propuesta-aviso" role="status">El {noExiste} no existe</span>}
      </div>
      <SugerenciaDeReunion data={data} sugerencia={sugerencia} conTecla onAceptar={aceptar} onQuitar={(clave) => setQuitadas((q) => [...q, clave])} />
      {libres.length > 0 && (
        <div className="cal-escribir-opciones cal-libres" role="group" aria-label="Horas libres para todos">
          <span className="cal-sugerencia-rotulo">Libre en ArtTracker</span>
          {libres.map((o, i) => (
            <Capsula key={`${o.fecha} ${o.horaInicio}`} tipo="fecha" aria-pressed={esLaPuesta(o)} onClick={() => usarLibre(o)}
              detalle={!esLaPuesta(o) && o.entregan.length > 0 && `${nombres(data, o.entregan)} ${o.entregan.length > 1 ? 'entregan' : 'entrega'} ese día`}>
              {`${conDiaDicho(o.fecha)}, ${horaLegible(o.horaInicio)}`}
              {i === 0 && !sugerencia && conTab && <kbd className="cal-pista-puntero" aria-hidden="true">Tab</kbd>}
            </Capsula>
          ))}
        </div>
      )}
      <AvisosDelEvento data={data} eventos={eventos} campos={campos} onCambio={cambiar} conSalidas={!libres.length} />
      <span className="cal-escribir-acciones">
        <button type="button" className="btn-ghost" onClick={() => { olvidar(); onDetalles(campos); }}>Más detalles</button>
        <button type="submit" className="btn-cta" aria-disabled={!listo || undefined}>Agregar</button>
      </span>
    </form>
  );
}
