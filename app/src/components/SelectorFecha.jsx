// Selector de fechas de toda la app (reemplaza el calendario de macOS).
//
// Un globo con atajos a la izquierda y uno o dos meses a la derecha. Un toque
// en un día o en un atajo lo usa y cierra, como en el selector de hora. Con
// las flechas o escribiendo se marca primero: el pie lo describe y Enter lo
// usa. Un rango se arma con dos toques y se confirma.
//
// Con `contexto`, la fecha vive dentro de su macro o su fase: el mes la pinta
// como barra o píldora bajo los días, suma atajos propios y no deja elegir
// fuera. Sin contexto, `min` y `max` hacen de límite.
//
// Con `personas`, un punto señala los días en que alguna ya tiene algo. Al pasar
// el puntero se lee quién y qué; con el dedo, el primer toque lo muestra y el
// segundo usa el día. Ningún día se bloquea (calendario-c23).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../lib/use-montado-al-salir.js';
import { derivarEventosCalendario, hoyISO, nombresDeFeriados } from '../lib/domain.js';
import { agendaPorDia } from '../lib/carga-del-dia.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { avisoDiaNoLaborable } from '../lib/jornada.js';
import {
  INICIALES_SEMANA, anioPosible, atajosDeFecha, casillasDelMes, fechaCorta, fichasDeFecha, intersectarLimites, mesDe, mesMas,
  nombreDeMes, permitido, rangoCorto, relativo,
} from '../lib/selector-fecha.js';
import { sugerenciasDeFecha } from '../lib/fechas-naturales.js';
import { Avatar } from './ui.jsx';
import { IconAnterior, IconCalendario, IconDesplegar, IconSiguiente } from '../lib/icons.js';
import './selector-fecha.css';

const ANCHO_DOS_MESES = 940;
// Por debajo, los atajos van arriba del mes y el globo cabe en un diálogo.
const ANCHO_ANGOSTO = 760;

// El ancho en que se abre el globo: la ventana o, si el campo está en un
// diálogo, el diálogo.
function anchoDisponible(disparador) {
  if (typeof window === 'undefined') return 0;
  const dialogo = disparador?.closest?.('dialog[open], [role="dialog"]');
  return dialogo ? Math.min(window.innerWidth, dialogo.getBoundingClientRect().width) : window.innerWidth;
}

function Ficha({ ficha }) {
  return (
    <div className="sf-ficha" data-tenue={ficha.tenue || undefined} data-espera={ficha.espera || undefined}>
      <span className="sf-ficha-etq">
        {ficha.marca && <i className="sf-marca" data-tipo={ficha.marca} aria-hidden="true" />}
        {ficha.etiqueta}
      </span>
      <b className="tnum">{ficha.valor}</b>
      <span className="sf-ficha-linea">
        {ficha.sub && <span className="tnum">{ficha.sub}</span>}
        {(ficha.pastillas ?? []).map((p) => <span key={p.texto} className="sf-pastilla" data-tono={p.tono}>{p.texto}</span>)}
      </span>
    </div>
  );
}

function Panel({ valor, rango, contexto, limite, hoy, feriados, nombresFeriados, fechaFinal, permiteVaciar, anchoDisponible, data, personas, salvo, onUsar, onCerrar }) {
  const modoRango = Array.isArray(rango);
  const lim = intersectarLimites(contexto, limite);
  const [pendiente, setPendiente] = useState(modoRango ? null : valor || null);
  const [seleccion, setSeleccion] = useState(modoRango && rango[0] && rango[1] ? [rango[0], rango[1]] : null);
  const [enCurso, setEnCurso] = useState(null);
  const [previa, setPrevia] = useState(null);
  const [enfocar, setEnfocar] = useState(null);
  const panelRef = useRef(null);
  const mesMin = lim?.inicio ? mesDe(lim.inicio) : null;
  const mesMax = lim?.fin ? mesDe(lim.fin) : null;
  // Dos meses solo si caben: en la ventana y, dentro de un diálogo, en el
  // diálogo (el globo no debe salirse de él; captura del dueño, 15 dic).
  const dosMeses = (anchoDisponible ?? 0) >= ANCHO_DOS_MESES && !(mesMin && mesMin === mesMax);
  const encuadrar = (mes) => {
    let m = mes;
    const ultimo = mesMax ? (dosMeses ? mesMas(mesMax, -1) : mesMax) : null;
    if (ultimo && m > ultimo) m = ultimo;
    if (mesMin && m < mesMin) m = mesMin;
    return m;
  };
  const [mes, setMes] = useState(() => encuadrar(mesDe((modoRango ? rango[0] : valor) || (lim?.inicio && hoy < lim.inicio ? lim.inicio : hoy))));
  const irAlMes = (d) => {
    const m = mesDe(d);
    if (m !== mes && !(dosMeses && m === mesMas(mes, 1))) setMes(encuadrar(m));
  };

  const { propios, generales } = useMemo(
    () => atajosDeFecha({ hoy, contexto, limite, modoRango, fechaFinal, feriados }),
    [hoy, contexto, limite, modoRango, fechaFinal, feriados],
  );
  const [r0, r1] = modoRango
    ? (enCurso ? [enCurso, previa ?? enCurso].sort() : seleccion ?? [null, null])
    : [null, null];
  const fichas = fichasDeFecha({
    modoRango, pendiente, valor, rango, seleccion: enCurso ? null : seleccion, enCurso,
    contexto, hoy, feriados, nombresFeriados, fechaFinal,
  });
  const listo = modoRango ? Boolean(!enCurso && seleccion) : Boolean(pendiente);
  const usar = () => { if (listo) onUsar(modoRango ? seleccion : pendiente); };

  useEffect(() => {
    if (!enfocar) return;
    panelRef.current?.querySelector(`[data-d="${enfocar}"]`)?.focus();
    setEnfocar(null);
  }, [enfocar, mes]);

  const elegirAtajo = (a) => {
    if (modoRango) { setSeleccion([a.inicio, a.fin]); setEnCurso(null); irAlMes(a.inicio); }
    else { onUsar(a.inicio); return; }
    requestAnimationFrame(() => panelRef.current?.querySelector('[data-usar]')?.focus());
  };
  const elegirDia = (d) => {
    if (!modoRango) {
      if (conDedo.current && agenda.has(d) && mirado !== d) { setPendiente(d); setMirado(d); return; }
      onUsar(d);
      return;
    }
    if (!enCurso) { setEnCurso(d); setPrevia(null); return; }
    setSeleccion(enCurso <= d ? [enCurso, d] : [d, enCurso]);
    setEnCurso(null);
    requestAnimationFrame(() => panelRef.current?.querySelector('[data-usar]')?.focus());
  };
  // Flechas: mueven el día marcado (y el foco) sin salir del límite.
  const teclaEnDia = (event, d) => {
    const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key === 'Enter' && !modoRango && pendiente === d) { event.preventDefault(); usar(); return; }
    if (!(event.key in pasos)) return;
    event.preventDefault();
    const siguiente = new Date(`${d}T12:00:00`);
    siguiente.setDate(siguiente.getDate() + pasos[event.key]);
    const iso = `${siguiente.getFullYear()}-${String(siguiente.getMonth() + 1).padStart(2, '0')}-${String(siguiente.getDate()).padStart(2, '0')}`;
    if (!permitido(iso, lim)) return;
    if (!modoRango) setPendiente(iso);
    irAlMes(iso);
    setEnfocar(iso);
  };

  // Escribir la fecha como se diría («viernes», «22», «fin de mes», «a
  // mediados de enero»): marca el día y Enter la usa. Solo para un día.
  const [escrito, setEscrito] = useState('');
  const leer = (texto) => {
    const fechas = texto.trim() && !modoRango ? sugerenciasDeFecha(texto, hoy) : [];
    const posibles = fechas.filter((s) => anioPosible(s.valor, hoy));
    return {
      leida: posibles.find((s) => permitido(s.valor, lim)) ?? null,
      motivo: posibles.length ? 'Ese día no se puede elegir aquí' : fechas.length ? 'Revisa el año' : 'No la entendí: prueba "viernes", "22" o "15 ene"',
    };
  };
  const { leida, motivo } = leer(escrito);
  const escribir = (texto) => {
    setEscrito(texto);
    const s = leer(texto).leida;
    // Lo que no se entiende no deja puesta la propuesta de las primeras letras.
    const dia = s?.valor ?? (valor || null);
    setPendiente(dia);
    irAlMes(dia ?? hoy);
  };
  const teclaEscrito = (event) => {
    if (event.key === 'Enter') { event.preventDefault(); if (leida) onUsar(leida.valor); }
  };

  const ocupadas = new Map((contexto?.micros ?? []).map((m) => [m.fecha, m.nombre]));
  const agenda = useMemo(
    () => (personas?.length && data ? agendaPorDia(derivarEventosCalendario(data), personas, { salvo }) : new Map()),
    [data, personas, salvo],
  );
  const [mirado, setMirado] = useState(null);
  const conDedo = useRef(false);
  const deEseDia = agenda.get(mirado) ?? agenda.get(pendiente) ?? [];
  const nombreDe = (id) => data?.responsables?.find((r) => r.id === id)?.nombre;
  const otras = new Map((contexto?.otras ?? []).map((m) => [m.fecha, m.nombre]));

  const mesHTML = (m, flechas) => {
    const casillas = casillasDelMes(m);
    return (
      <div className="sf-mes" key={m}>
        <div className="sf-mes-cab">
          {flechas.izq
            ? <button type="button" className="sf-flecha" aria-label="Mes anterior" disabled={Boolean(mesMin && m <= mesMin)} onClick={() => setMes(encuadrar(mesMas(mes, -1)))}><IconAnterior aria-hidden="true" /></button>
            : <span className="sf-flecha-hueco" />}
          <b>{nombreDeMes(m)}</b>
          {flechas.der
            ? <button type="button" className="sf-flecha" aria-label="Mes siguiente" disabled={Boolean(mesMax && m >= mesMax)} onClick={() => setMes(encuadrar(mesMas(mes, 1)))}><IconSiguiente aria-hidden="true" /></button>
            : <span className="sf-flecha-hueco" />}
        </div>
        <div className="sf-rejilla" role="grid" aria-label={nombreDeMes(m)}>
          {INICIALES_SEMANA.map((d) => <span key={d} className="sf-dsem" aria-hidden="true">{d}</span>)}
          {casillas.map((d, i) => {
            if (!d) return <span key={`v${i}`} className="sf-vacio" aria-hidden="true" />;
            const dentro = permitido(d, lim);
            const enCtx = contexto && d >= contexto.inicio && d <= contexto.fin;
            const dow = new Date(`${d}T12:00:00`).getDay();
            const ini = enCtx && (d === contexto.inicio || dow === 1 || d.endsWith('-01'));
            const fin = enCtx && (d === contexto.fin || dow === 0 || casillas[i + 1] === null || i === 41);
            const elegido = modoRango ? (r0 && (d === r0 || d === r1)) : d === pendiente;
            const titulo = [
              fechaCorta(d, hoy), d === hoy && 'Hoy', nombresFeriados?.get(d) && `Feriado: ${nombresFeriados.get(d)}`,
              d === fechaFinal && 'Fecha final del proyecto', ocupadas.get(d) && `Micro: ${ocupadas.get(d)}`,
              otras.get(d) && `Propuesta: ${otras.get(d)}`, agenda.has(d) && agenda.get(d).map((x) => `${x.ids.map(nombreDe).join(', ')}: ${x.titulo}${x.hora ? `, ${x.hora}` : ''}`).join('. '), !dentro && `Fuera de ${contexto?.tipo === 'fase' ? 'la fase' : contexto ? 'la macro' : 'lo permitido'}`,
            ].filter(Boolean).join('. ');
            return (
              <button
                key={d}
                type="button"
                className="sf-dia"
                data-d={d}
                disabled={!dentro}
                tabIndex={d === (pendiente ?? r0 ?? (dentro ? d : null)) ? 0 : -1}
                aria-label={titulo}
                aria-pressed={elegido || undefined}
                data-finde={dow === 0 || dow === 6 || undefined}
                data-hoy={d === hoy || undefined}
                data-feriado={nombresFeriados?.has(d) || undefined}
                data-final={d === fechaFinal || undefined}
                data-elegido={elegido || undefined}
                data-rango={(modoRango && r0 && r1 && d > r0 && d < r1) || undefined}
                data-rango-ini={(modoRango && r0 && r1 && d === r0 && r1 > r0) || undefined}
                data-rango-fin={(modoRango && r0 && r1 && d === r1 && r1 > r0) || undefined}
                data-antes={(!modoRango && valor && d === valor && d !== pendiente) || undefined}
                onPointerDown={(event) => { conDedo.current = event.pointerType === 'touch'; }}
                onClick={() => elegirDia(d)}
                onPointerEnter={(event) => {
                  if (enCurso && d !== previa) setPrevia(d);
                  if (agenda.size && event.pointerType === 'mouse') setMirado(d);
                }}
                onKeyDown={(event) => teclaEnDia(event, d)}
              >
                <span>{Number(d.slice(8))}</span>
                {(ocupadas.has(d) || agenda.has(d)) && <i className="sf-punto" aria-hidden="true" />}
                {!ocupadas.has(d) && !agenda.has(d) && otras.has(d) && <i className="sf-punto" data-otra aria-hidden="true" />}
                {enCtx && <i className="sf-ctx" data-tipo={contexto.tipo} data-ini={ini || undefined} data-fin={fin || undefined} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const atajoBoton = (a) => {
    const marcado = modoRango ? (!enCurso && seleccion?.[0] === a.inicio && seleccion?.[1] === a.fin) : pendiente === a.inicio;
    return (
      <button key={a.etiqueta} type="button" className="sf-atajo" role="option" aria-selected={marcado} onClick={() => elegirAtajo(a)}>
        <b>{a.etiqueta}</b>
        <span className="tnum">{modoRango ? rangoCorto(a.inicio, a.fin) : a.motivo ?? fechaCorta(a.inicio, hoy)}</span>
      </button>
    );
  };

  return (
    // Escape cierra solo el calendario: no debe llegar a la fila o el diálogo
    // que lo contiene (cancelaba toda la edición en fila).
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="sf-panel"
      data-dos={dosMeses || undefined}
      data-angosto={(anchoDisponible ?? 0) < ANCHO_ANGOSTO || undefined}
      ref={panelRef}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCerrar(); } }}
    >
      <div className="sf-atajos" role="listbox" aria-label="Atajos">
        {propios.length > 0 && (
          <>
            <span className="sf-atajos-grupo">En {contexto.tipo === 'fase' ? `la fase ${contexto.nombre}` : contexto.nombre}</span>
            {propios.map(atajoBoton)}
          </>
        )}
        {propios.length > 0 && generales.length > 0 && <span className="sf-atajos-grupo">Generales</span>}
        {generales.map(atajoBoton)}
        {permiteVaciar && (modoRango ? rango?.[0] : valor) && (
          <button type="button" className="sf-quitar" onClick={() => onUsar(null)}>Quitar la fecha</button>
        )}
      </div>
      <div className="sf-meses">
        {!modoRango && (
          <label className="sf-escribir">
            <span className="sr-only">Escribir la fecha</span>
            <input
              type="text"
              className="input"
              value={escrito}
              placeholder="viernes, 22, fin de mes"
              autoComplete="off"
              enterKeyHint="done"
              aria-describedby="sf-escribir-lectura"
              onChange={(event) => escribir(event.target.value)}
              onKeyDown={teclaEscrito}
            />
            <span id="sf-escribir-lectura" className="sf-escribir-lectura tnum" aria-live="polite">
              {!escrito.trim() || leida ? '' : motivo}
            </span>
          </label>
        )}
        {mesHTML(mes, { izq: true, der: !dosMeses })}
        {dosMeses && mesHTML(mesMas(mes, 1), { izq: false, der: true })}
        {agenda.size > 0 && (
          <ul className="sf-agenda" aria-hidden="true">
            {deEseDia.slice(0, deEseDia.length > 2 ? 1 : 2).map((x) => (
              <li key={x.id}>
                <b className="tnum">{x.hora || 'Entrega'}</b><span>{x.titulo}</span>
                {x.ids.slice(0, 3).map((id) => <Avatar key={id} resp={data.responsables.find((r) => r.id === id)} title="" />)}
              </li>
            ))}
            {deEseDia.length > 2 && <li>{deEseDia.length - 1} más ese día</li>}
          </ul>
        )}
        <div className="sf-leyenda">
          {agenda.size > 0 && <span><i className="sf-ley-punto" />{personas.length > 1 ? 'Alguien ya tiene algo' : `${nombreDe(personas[0]) ?? 'La persona'} ya tiene algo`}</span>}
          {contexto && <span><i className="sf-marca" data-tipo={contexto.tipo} />{contexto.tipo === 'fase' ? 'Fase' : 'Macro'}</span>}
          {ocupadas.size > 0 && <span><i className="sf-ley-punto" />Micros</span>}
          {otras.size > 0 && <span><i className="sf-ley-punto" data-otra />Otras propuestas</span>}
          <span><i className="sf-ley-hoy" />Hoy</span>
          {nombresFeriados?.size > 0 && <span><i className="sf-ley-feriado" />Feriado</span>}
          {fechaFinal && <span><i className="sf-ley-final" />Fecha final</span>}
          {!modoRango && valor && pendiente !== valor && <span><i className="sf-ley-antes" />Antes</span>}
          {lim && (lim.inicio || lim.fin) && <span><i className="sf-ley-fuera">12</i>{contexto ? `Fuera de ${contexto.tipo === 'fase' ? 'la fase' : 'la macro'}` : 'No disponible'}</span>}
        </div>
      </div>
      {(modoRango || (pendiente && pendiente !== valor)) && <div className="sf-pie">
        <div className="sf-fichas" style={{ '--sf-n': fichas.length }}>
          {fichas.map((ficha) => <Ficha key={ficha.etiqueta} ficha={ficha} />)}
        </div>
        <div className="sf-botones">
          <button type="button" className="btn-cta" data-usar disabled={!listo} onClick={usar}>
            {modoRango ? 'Usar este rango' : 'Usar esta fecha'}
          </button>
          <button type="button" className="btn-ghost" onClick={onCerrar}>Cancelar</button>
        </div>
      </div>}
    </div>
  );
}

export default function SelectorFecha({
  valor = null, rango = null, onCambio, etiqueta = 'Fecha', contexto = null, min, max, fechaFinal = null,
  isDisabled = false, permiteVaciar = false, variante = 'campo', aviso = null, detalle = null, className = '', id,
  invalido = false, describedBy, refDisparador, plazoDe, texto = null, personas = null, salvo = null,
}) {
  const store = useStoreOpcional();
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  const botonRef = useRef(null);
  const hoy = hoyISO();
  const feriadosDatos = store?.data?.feriados;
  const nombresFeriados = useMemo(() => nombresDeFeriados({ feriados: feriadosDatos }), [feriadosDatos]);
  const feriados = useMemo(() => new Set(nombresFeriados.keys()), [nombresFeriados]);
  const limite = useMemo(() => (min || max ? { inicio: min || null, fin: max || null } : null), [min, max]);
  const modoRango = Array.isArray(rango);
  const vacio = modoRango ? !(rango[0] && rango[1]) : !valor;
  const titulo = vacio ? (modoRango ? 'Elegir rango' : 'Elegir fecha')
    : modoRango ? rangoCorto(rango[0], rango[1]) : fechaCorta(valor, hoy);
  // `aviso` se pinta en ámbar (falta decidir o algo no cuadra); `detalle` es
  // la segunda línea normal. Sin ninguno, cuánto falta.
  // `plazoDe` (tanda 6): la fecha es un plazo de esa persona (o personas; null,
  // del equipo en general). Si cae en un día que no trabaja, se marca en ámbar.
  const avisoPlazo = plazoDe !== undefined && !modoRango && !aviso
    ? avisoDiaNoLaborable(store?.data, valor, Array.isArray(plazoDe) ? { responsableIds: plazoDe } : { responsableId: plazoDe })
    : null;
  const avisoFinal = aviso || avisoPlazo;
  const sub = avisoFinal || detalle || (vacio ? '' : modoRango ? '' : relativo(valor, hoy));

  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      isEnabled={!isDisabled}
      placement="below"
      alignment="start"
      label={etiqueta}
      closeButtonLabel="Cerrar calendario"
      className="sf-popover"
      content={montado ? (
        <Panel
          valor={valor} rango={rango} contexto={contexto} limite={limite} hoy={hoy}
          anchoDisponible={anchoDisponible(botonRef.current)}
          feriados={feriados} nombresFeriados={nombresFeriados} fechaFinal={fechaFinal}
          permiteVaciar={permiteVaciar} data={store?.data} personas={personas} salvo={salvo}
          onUsar={(v) => {
            onCambio?.(v);
            setAbierto(false);
            // Cuenta como lo escrito en un formulario: Esc pregunta antes de descartar.
            botonRef.current?.dispatchEvent(new Event('input', { bubbles: true }));
          }}
          onCerrar={() => setAbierto(false)}
        />
      ) : <span />}
    >
      {(trigger) => (
        <button
          {...trigger}
          ref={(el) => {
            trigger.ref(el);
            botonRef.current = el;
            if (typeof refDisparador === 'function') refDisparador(el);
            else if (refDisparador) refDisparador.current = el;
          }}
          id={id}
          type="button"
          className={`sf-disparador ${className}`.trim()}
          data-variante={variante}
          data-vacio={vacio || undefined}
          data-aviso={avisoFinal ? true : undefined}
          title={avisoPlazo || undefined}
          disabled={isDisabled}
          aria-label={`${texto ? `${texto}. ` : ''}${etiqueta}: ${vacio ? 'sin fecha' : titulo}`}
          aria-invalid={invalido || undefined}
          aria-describedby={describedBy}
        >
          <span className="sf-disparador-ico" aria-hidden="true"><IconCalendario /></span>
          <span className="sf-disparador-texto">
            <b className="tnum">{texto ?? titulo}</b>
            {variante === 'doble' && sub && <span>{sub}</span>}
          </span>
          <IconDesplegar className="sf-disparador-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}
