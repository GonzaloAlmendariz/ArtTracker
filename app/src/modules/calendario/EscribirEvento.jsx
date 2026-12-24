// Un evento escrito en una frase, encima del calendario (calendario-c4, 24 dic
// 2026). Mientras se escribe, aparece en su día y su hora con el borde
// punteado; al guardar, el borde se cierra. "Más detalles" abre el formulario
// con lo mismo ya puesto.
import { startTransition, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { esFinDeSemana, feriadosSet, fmtCorto, hoyISO, parseISO } from '../../lib/domain.js';
import { calcularConflictosParaEvento, primeraHoraLibre } from '../../lib/calendar-conflicts.js';
import { avisoDeCarga, textoDeCarga } from '../../lib/carga-del-dia.js';
import { camposEscritos } from '../../lib/evento-borrador.js';
import { diaEnLima, horaEnLima } from '../../lib/momento-dia.js';
import { horaDeMinutos } from '../../lib/calendario-mover.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { sugerenciaDeReuniones } from '../../lib/reunion-anterior.js';
import { DIAS_CORTOS, textoDeRepeticion } from '../../lib/repeticion.js';
import { Capsula } from '../../components/Piezas.jsx';
import { IconButton } from '../../components/ui.jsx';
import { IconAlerta, IconCalendario, IconCerrar, IconEnlaceExterno, IconHora, IconNuevoEvento, IconProyecto, IconRepetir } from '../../lib/icons.js';
import './escribir-evento.css';

const conDia = (fecha) => `${DIAS_CORTOS[parseISO(fecha).getDay()]} ${fmtCorto(fecha)}`;
const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const dicho = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
export const cambiosDeSugerencia = (s, campos) => ({
  ...(s.personas.length ? { responsableIds: [...campos.responsableIds, ...s.personas] } : {}),
  ...(s.enlace ? { enlace: s.enlace } : {}),
  ...(s.proyectoId ? { proyectoId: s.proyectoId } : {}),
  ...(s.dura && campos.horaInicio ? { horaFin: horaDeMinutos(minutos(campos.horaInicio) + s.dura) } : {}),
});

// Los cruces de hora y los días con varias entregas: se dicen, no impiden guardar.
export function AvisosDelEvento({ data, eventos, campos, onCambio, conCarga = true }) {
  const hoy = hoyISO();
  const cruces = useMemo(() => calcularConflictosParaEvento(data, campos), [data, campos]);
  const libre = useMemo(() => (cruces.length ? primeraHoraLibre(data, campos, { ahora: campos.fecha === diaEnLima() ? horaEnLima() : null }) : null), [cruces, data, campos]);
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
      <span className="cal-cruce-salidas">
        {libre && <button type="button" className="btn-ghost" onClick={() => onCambio(libre)}><b className="tnum">{libre.horaInicio}</b> libre</button>}
        {carga?.otroDia && <button type="button" className="btn-ghost" onClick={() => onCambio({ fecha: carga.otroDia })}>Pasar al {conDia(carga.otroDia)}</button>}
      </span>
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

export default function EscribirEvento({ ref, data, eventos, inicial, saliendo = false, alTerminar, onBorrador, onGuardar, onDetalles, onCancelar }) {
  const [texto, setTexto] = useState('');
  const [base, setBase] = useState(() => { const { clave, ...campos } = inicial; return campos; });
  const [elegida, setElegida] = useState(null);
  const [quitadas, setQuitadas] = useState([]);
  // A quien se quitó no se le vuelve a poner porque su nombre esté en la frase.
  const [fuera, setFuera] = useState([]);
  const campo = useRef(null);
  const id = useId();
  const contexto = useMemo(() => ({
    hoy: hoyISO(), ahora: new Date().getHours() * 60 + new Date().getMinutes(), data,
    responsables: data.responsables, proyectos: proyectosOperativos(data.proyectos),
  }), [data]);
  const { campos, opciones, noExiste } = useMemo(() => {
    const leido = camposEscritos({ texto, base, elegida }, contexto);
    return { ...leido, campos: { ...leido.campos, responsableIds: leido.campos.responsableIds.filter((x) => !fuera.includes(x)) } };
  }, [texto, base, elegida, contexto, fuera]);
  const sugerencia = useMemo(() => sinQuitadas(sugerenciaDeReuniones(data, campos, { hoy: contexto.hoy }), [...quitadas, ...fuera]), [data, campos, quitadas, fuera, contexto]);

  // El calendario lo dibuja sin frenar la escritura.
  useEffect(() => { startTransition(() => onBorrador(campos)); }, [campos]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que se toca o se arrastra después de escribir manda, y la frase queda con
  // el nombre: si dijera otra hora, contradiría lo que se ve.
  const cambiar = (cambios) => { setBase({ ...campos, ...cambios }); setTexto(campos.titulo); setElegida(null); };
  useImperativeHandle(ref, () => ({ cambiar, enfocar: () => campo.current?.focus() }));
  useEffect(() => { campo.current?.focus(); }, []);

  const aceptar = () => { cambiar(cambiosDeSugerencia(sugerencia, campos)); campo.current?.focus(); };
  const listo = Boolean(campos.titulo && campos.fecha) && !opciones;
  const tramo = campos.recurrencia === 'diaria';
  const proyecto = campos.proyectoId && data.proyectos.find((p) => p.id === campos.proyectoId);

  return (
    <form className="cal-escribir" aria-label="Nuevo evento" data-sale={saliendo || undefined} inert={saliendo}
      onAnimationEnd={(e) => { if (saliendo && e.target === e.currentTarget) alTerminar(); }}
      onSubmit={(e) => { e.preventDefault(); if (listo) onGuardar(campos); else campo.current?.focus(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancelar(); } }}>
      <div className="cal-escribir-linea">
        <IconNuevoEvento aria-hidden="true" />
        <input ref={campo} id={id} value={texto} autoComplete="off" enterKeyHint="done" aria-label="Evento en una frase"
          placeholder="Reunión el jueves 10am"
          onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey && sugerencia && !e.nativeEvent.isComposing) { e.preventDefault(); aceptar(); } }}
          onChange={(e) => { setTexto(e.target.value); setElegida(null); }} />
        <span className="cal-escribir-acciones">
          <button type="button" className="btn-ghost" onClick={() => onDetalles(campos)}>Más detalles</button>
          <button type="submit" className="btn-cta" aria-disabled={!listo || undefined}>Agregar</button>
        </span>
        <IconButton label="Cerrar sin guardar" Icon={IconCerrar} onClick={onCancelar} />
      </div>
      <div className="cal-escribir-datos" role="status" aria-label="Datos del evento">
        {opciones
          ? <span className="cal-escribir-opciones" role="group" aria-label="Día del evento">{opciones.map((dia) => <Capsula key={dia} tipo="fecha" Icon={IconCalendario} onClick={() => setElegida(dia)}>{conDia(dia)}</Capsula>)}</span>
          : campos.fecha && <Capsula tipo="fecha" Icon={IconCalendario}>{tramo ? `${fmtCorto(campos.fecha)} al ${fmtCorto(campos.recurrenciaHasta)}` : conDia(campos.fecha)}</Capsula>}
        <Capsula tipo="fecha" Icon={IconHora}>{campos.horaInicio ? `${campos.horaInicio}${campos.horaFin ? ` a ${campos.horaFin}` : ''}` : 'Todo el día'}</Capsula>
        {campos.recurrencia !== 'ninguna' && !tramo && <Capsula tipo="fecha" Icon={IconRepetir}>{`${textoDeRepeticion(campos)}, hasta el ${fmtCorto(campos.recurrenciaHasta)}`}</Capsula>}
        {campos.responsableIds.map((persona) => {
          const resp = data.responsables.find((r) => r.id === persona);
          return resp && <span key={persona} className="cal-sugerencia-pieza"><Capsula tipo="persona" persona={resp} />
            <button type="button" aria-label={`Quitar a ${resp.nombre}`} onClick={() => setFuera((f) => [...f, persona])}><IconCerrar aria-hidden="true" /></button></span>;
        })}
        {proyecto && <Capsula Icon={IconProyecto} proyecto={proyecto}>{proyecto.nombre}</Capsula>}
        {noExiste && <span className="cal-propuesta-aviso">El {noExiste} no existe</span>}
      </div>
      <SugerenciaDeReunion data={data} sugerencia={sugerencia} conTecla onAceptar={aceptar} onQuitar={(clave) => setQuitadas((q) => [...q, clave])} />
      <AvisosDelEvento data={data} eventos={eventos} campos={campos} onCambio={cambiar} />
    </form>
  );
}
