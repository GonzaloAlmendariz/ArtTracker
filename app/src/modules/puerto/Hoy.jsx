import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import FraseDeHoy from '../../components/FraseDeHoy.jsx';
import ReportesDelEquipo from '../../components/ReporteRecibido.jsx';
import TiraDeDias from '../../components/TiraDeDias.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../../lib/store.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { AccionesRapidas, FechaRapida, useCierreRapido } from '../../components/CierreRapido.jsx';
import RecorridoEntrega, { AvancePasos } from '../../components/RecorridoEntrega.jsx';
import IconoPaso from '../proyectos/IconoPaso.jsx';
import { gruposDePersona, personasConPendientes, unaPorEntrega } from '../../lib/hoy-entregas.js';
import { movimientoReducido } from '../../lib/reacomodo.js';
import { reportePorEscribir } from '../../lib/recordatorio-reporte.js';
import Reacomodo from '../../components/Reacomodo.jsx';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { DURACION_RECIEN } from '../../lib/recien-agregados.js';
import { guardarLista, leerLista } from '../../lib/lista-al-volver.js';
import { BandejaPropuestas } from '../../components/BandejaPropuestas.jsx';
import { propuestasPendientes } from '../../lib/operaciones/propuestas.js';
import { textoEstadoCampo } from '../../components/CampoProyecto.jsx';
import { campoEnCurso } from '../../lib/operaciones/campo.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { Avatar } from '../../components/ui.jsx';
import MenuMas from '../../components/MenuMas.jsx';
import { nombreCorto } from '../../lib/team-management.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import {
  GRUPOS_URGENCIA, conformidadesPendientes, entregablesQueSeCierran, pedidosDeLote, urgenciasDeHoy,
} from '../../lib/hoy.js';
import { addDays, feriadosSet, fmtCorto, nombresDeFeriados, primerDiaHabil } from '../../lib/domain.js';
import { gruposDeCelda, tiraDeDias } from '../../lib/tira-dias.js';
import { cambiarReunion, reunionDeHoy } from '../../lib/reunion-semanal.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import {
  IconActividades, IconCalendario, IconDesplegar, IconEntregable, IconEstadoEspera, IconEstadoRevision, IconSecReporte, IconSecReuniones, IconUbicacion,
} from '../../lib/icons.js';
import QueTeToca from '../equipo/QueTeToca.jsx';
import { GRUPOS_QUE_TE_TOCA, queTeToca } from '../../lib/que-te-toca.js';
import './hoy.css';
import '../equipo/tu-espacio.css';

// «Qué te toca hoy» de coordinación (tanda 6): lo que espera tu revisión y lo
// atrasado ya están arriba en Hoy; se suma lo que cambió desde ayer.
const SOLO_CAMBIOS = GRUPOS_QUE_TE_TOCA.filter((g) => g.id === 'cambios');

// Hoy (oleada 2 de estética, dic 2026): el inicio de la app como lista de
// lectura ordenada por urgencia (Atrasado → Hoy → Esta semana → Sin fecha),
// sin duplicados, con la agenda del día al lado. Seleccionar una fila lleva a
// su lugar, donde están los botones de siempre (Dar visto bueno, Llegó…).
// Lo atrasado se puede marcar de a varios y cerrarse o moverse en un paso
// (con deshacer): el plan desactualizado fue lo que hizo dejar la app.
const ICONO_TIPO = {
  // El círculo vacío parecía una casilla y no respondía al clic.
  actividad: IconActividades,
  espera: IconEstadoEspera,
  revision: IconEstadoRevision,
  entregable: IconEntregable,
};
const TOPE = 8;

// Al final de la fila, el día que importa: en «Hoy», lo que termina después
// dice hasta cuándo, y una revisión dice cuándo sale. Lo de hoy no lo repite.
function DiaDeLaFila({ item, hoy, responde = null }) {
  // Lo que dice la frase que se está escribiendo arriba.
  if (responde) return <MarcaEstado tono={responde.que === 'hecho' ? 'hecho' : 'curso'} className="hoy-fila-plazo">{responde.que === 'hecho' ? 'Hecho' : `Pasa al ${fmtCorto(responde.fecha)}`}</MarcaEstado>;
  if (item.aviso) return <MarcaEstado tono={item.tono ?? 'pendiente'} className="hoy-fila-plazo">{item.avisoCorto ?? item.aviso}</MarcaEstado>;
  if (!item.fecha || (item.fecha === hoy && item.grupo === 'hoy' && item.tipo !== 'revision')) return null;
  const dia = item.fecha === hoy ? 'hoy' : fmtCorto(item.fecha);
  const texto = item.tipo === 'revision' ? `Entrega ${dia}` : item.grupo === 'hoy' ? `Hasta ${dia}` : dia;
  return <span className="hoy-fila-plazo hoy-fila-fecha tnum">{texto}</span>;
}

export default function Hoy({ data, hoy, navegar }) {
  // Una fila por entrega: el borrador, la revisión y el envío van juntos.
  const todo = useMemo(() => {
    const u = urgenciasDeHoy(data, hoy);
    return { ...u, grupos: unaPorEntrega(data, u.grupos, hoy) };
  }, [data, hoy]);
  // La tira de arriba: tocar un día deja solo lo de ese día; al vaciarse, o al
  // volver a tocarlo, vuelve la lista entera.
  const { state } = useLocation();
  const volviendo = [useNavigationType() === 'POP', Boolean(state?.retornando)].some(Boolean);
  const [antes] = useState(() => leerLista('hoy', { volviendo }));
  // Las personas con algo pendiente: tocar una deja solo lo suyo.
  const personas = useMemo(() => personasConPendientes(data, todo.grupos), [data, todo]);
  const [personaElegida, setPersonaElegida] = useState(antes.persona ?? null);
  const persona = personas.find((p) => p.id === personaElegida) ?? null;
  // La elegida crece con su nombre: en el teléfono la fila se corre para que se lea entero.
  const personasRef = useRef(null);
  useLayoutEffect(() => {
    const fila = personasRef.current;
    const boton = fila?.querySelector('[aria-pressed="true"]');
    if (boton) fila.scrollLeft += Math.max(0, boton.getBoundingClientRect().right - fila.getBoundingClientRect().right);
  }, [persona?.id]);
  const r = useMemo(() => ({ ...todo, grupos: gruposDePersona(todo.grupos, persona?.id) }), [todo, persona?.id]);
  const celdas = useMemo(() => tiraDeDias(r.grupos, { hoy, feriados: nombresDeFeriados(data) }), [r, data, hoy]);
  const [diaElegido, setDiaElegido] = useState(antes.dia ?? null);
  const celda = celdas.find((c) => c.id === diaElegido && c.valor > 0) ?? null;
  const grupos = useMemo(() => gruposDeCelda(r.grupos, celda?.id), [r, celda?.id]);
  // Filtrar no desliza las filas por toda la pantalla: se apagan y las que
  // quedan aparecen en su sitio. Deslizar queda para cuando algo cambia.
  const cuerpoRef = useRef(null);
  const apareciendo = useRef(false);
  const filtrar = (cambio) => {
    const cuerpo = cuerpoRef.current;
    if (!cuerpo?.animate || movimientoReducido()) { cambio(); return; }
    const salida = cuerpo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' });
    salida.onfinish = () => { apareciendo.current = true; cambio(); salida.cancel(); };
  };
  useLayoutEffect(() => {
    if (!apareciendo.current) return;
    apareciendo.current = false;
    cuerpoRef.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  });
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  // Quién lo lleva, siempre en su columna y con su avatar; lo tuyo dice «Tú».
  const responsable = (ids = []) => data.responsables?.find((p) => p.id === ids[0]) ?? null;
  const nombreDe = (persona) => (persona.id === data.ajustes?.miResponsableId ? 'Tú' : nombreCorto(persona, data.responsables));
  const { mutate, soloLectura } = useStore();
  const toast = useToast();
  const [marcadas, setMarcadas] = useState(() => new Set());
  const [verTodo, setVerTodo] = useState(() => new Set(Array.isArray(antes.verTodo) ? antes.verTodo : []));
  const [moviendo, setMoviendo] = useState(false);
  const [nuevaFecha, setNuevaFecha] = useState(() => primerDiaHabil(addDays(hoy, 7), feriadosSet(data)));
  const [error, setError] = useState('');
  const rapida = useCierreRapido({ data, hoy });
  // Lo que vuelve con «Deshacer» (o entra nuevo a la lista) llega con una marca.
  const recientes = useRecienAgregados(Object.values(todo.grupos).flat().map((item) => item.clave), { desplazar: false });
  const conformidades = useMemo(() => conformidadesPendientes(data, hoy).map((i) => ({ ...i, tipo: 'conformidad' })), [data, hoy]);
  const [verConformidades, setVerConformidades] = useState(antes.verConformidades === true);
  // La lista vuelve como estaba, con la fila que se abrió señalada un instante.
  const [visitada, setVisitada] = useState(antes.visitada ?? null);
  useEffect(() => {
    if (!visitada) return undefined;
    const t = window.setTimeout(() => setVisitada(null), DURACION_RECIEN);
    return () => window.clearTimeout(t);
  }, [visitada]);
  const irA = (ruta, clave = null) => {
    guardarLista('hoy', { dia: celda?.id ?? null, persona: persona?.id ?? null, verTodo: [...verTodo], verConformidades, visitada: clave });
    navegar?.(ruta);
  };
  const marcaDe = (clave) => (rapida.regresa === clave ? { 'data-regresa': '' } : visitada === clave ? { 'data-recien-agregado': '' } : marcaRecien(recientes, clave));
  // Campo detenido o que no llega a su cierre (dic 2026): se avisa aquí y se
  // anota el avance en el Resumen del proyecto.
  const desdeAyer = useMemo(() => queTeToca(data, { personaId: data.ajustes?.miResponsableId || null, hoy, coordinacion: true }), [data, hoy]);
  const faltaReporte = Boolean(reportePorEscribir(data));
  const campoEnRiesgo = useMemo(() => campoEnCurso(data, { hoy }).filter((c) => c.estado === 'detenido' || c.estado === 'atrasado'), [data, hoy]);

  // La reunión de la semana va en la agenda a su hora; si está en el calendario,
  // en lugar de su evento.
  const reunion = useMemo(() => reunionDeHoy(data, hoy), [data, hoy]);
  const agenda = useMemo(() => {
    if (!reunion) return r.agenda;
    const otras = r.agenda.filter((e) => !reunion.serieId || e.eventoId !== reunion.serieId);
    return [...otras, { id: 'reunion', hora: reunion.hora, reunion }].sort((a, b) => String(a.hora ?? '').localeCompare(String(b.hora ?? '')));
  }, [r.agenda, reunion]);
  const saltarReunion = () => aplicarConDeshacer({
    toast, mutate, mensaje: 'Esta semana no hay reunión', uniqueID: 'reunion-semanal', colecciones: ['eventos', 'ajustes'],
    cambio: cambiarReunion({ original: reunion.original, fecha: null }),
  });

  // Escribir en Hoy: qué le pasa a cada fila según la frase (FraseDeHoy.jsx).
  const [responden, setResponden] = useState(null);
  const respondeA = (item) => [item.lote?.id, item.entrega?.microId, item.espera?.id].map((id) => id && responden?.get(id)).find(Boolean) ?? null;

  const hayEsperas = Object.values(grupos).some((items) => items.some((i) => i.espera));
  const conLote = grupos.atrasado.filter((i) => i.lote);
  const elegidos = conLote.filter((i) => marcadas.has(i.clave));
  const puedeLote = !soloLectura && conLote.length > 0;
  const alternar = (clave) => setMarcadas((prev) => {
    const nuevo = new Set(prev);
    if (nuevo.has(clave)) nuevo.delete(clave); else nuevo.add(clave);
    return nuevo;
  });
  const soloActividades = elegidos.some((i) => i.lote.tipo !== 'entregable');
  const arrastra = entregablesQueSeCierran(elegidos);
  const todasMarcadas = conLote.length > 0 && elegidos.length === conLote.length;
  const marcarTodas = () => setMarcadas(todasMarcadas ? new Set() : new Set(conLote.map((i) => i.clave)));

  // Al cerrar, mover o abrir algo, el resto de la lista se desliza a su lugar.
  const listaRef = useRef(null);
  const claveLista = [
    ...GRUPOS_URGENCIA.map((g) => `${g.id}:${todo.grupos[g.id].map((i) => i.clave).join()}`),
    conformidades.map((i) => i.clave).join(), [...verTodo].join(), verConformidades,
    elegidos.length > 0, moviendo, rapida.enFila?.clave,
  ].join('|');

  const aplicar = (accion) => {
    const pedidos = pedidosDeLote(elegidos, accion, nuevaFecha);
    if (!pedidos.length) return;
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setError(`No se pudo: ${prueba.errores?.join('; ') || prueba.mensaje || 'revisa la selección'}.`);
      return;
    }
    setError('');
    aplicarConDeshacer({
      toast,
      mutate,
      colecciones: COLECCIONES_OPERACION,
      cambio: (d) => {
        const res = aplicarLote(d, pedidos, ctx);
        return res.ok ? res.datos : d;
      },
      mensaje: {
        hecha: elegidos.length === 1 ? 'Se marcó como hecha' : `Se marcaron ${elegidos.length} como hechas`,
        no_aplica: elegidos.length === 1 ? 'Se marcó que ya no aplica' : `Se marcaron ${elegidos.length} como "ya no aplica"`,
        mover: elegidos.length === 1 ? `Se movió al ${fmtCorto(nuevaFecha)}` : `Se movieron ${elegidos.length} al ${fmtCorto(nuevaFecha)}`,
      }[accion],
      uniqueID: 'hoy-lote',
    });
    setMarcadas(new Set());
    setMoviendo(false);
  };

  return (
    <div className="hoy hoy-lectura lista-lectura">
      <section ref={listaRef} className="panel hoy-principal" aria-label="Prioridades">
        <Reacomodo clave={claveLista} raiz={listaRef} piezas=".hoy-grupo-cabeza, .hoy-lote, .hoy-grupo > ul > li, .hoy-grupo-mas" />
        <header className="hoy-cabeza">
          <TiraDeDias label="Pendientes por día" celdas={celdas} elegida={celda?.id ?? null} onElegir={(dia) => filtrar(() => setDiaElegido(dia))} colorDe={(id) => proyectoDe(id)?.color} />
          <button type="button" className={faltaReporte ? 'btn-cta' : 'btn-ghost'} onClick={() => irA('/gestion-area/reporte')}>
            <IconSecReporte aria-hidden="true" /> <span><span className="hoy-solo-ancho">Escribir el reporte</span><span className="hoy-solo-tel">Reporte</span> del día</span>
          </button>
          {personas.length > 1 && (
            <div className="hoy-personas" ref={personasRef} role="group" aria-label="Pendientes por persona">
              {personas.map((p) => (
                <button key={p.id} type="button" className="hoy-persona" aria-pressed={persona?.id === p.id}
                  onClick={() => filtrar(() => setPersonaElegida(persona?.id === p.id ? null : p.id))}>
                  <Avatar resp={p} title={p.nombre} /> <span>{nombreDe(p)}</span>
                </button>
              ))}
            </div>
          )}
        </header>
        {/* La agenda, solo cuando hay algo (dueño, 23 dic): una línea por evento
            sobre la lista. Vacía ocupaba una columna todo el día. */}
        {agenda.length > 0 && (
          <ul className="hoy-agenda-lineas" aria-label="Agenda de hoy">
            {agenda.map((e) => (e.reunion ? (
              <li key="reunion" className="hoy-agenda-reunion">
                <button type="button" onClick={() => irA('/gestion-area/reuniones')}>
                  <IconSecReuniones aria-hidden="true" />
                  {e.hora && <span className="hoy-agenda-hora tnum">{e.hora}</span>}
                  <span className="hoy-agenda-texto">
                    <strong>Reunión de la semana</strong>
                    {e.reunion.porConversar > 0 && <span className="hoy-agenda-proyecto tnum">Por conversar {e.reunion.porConversar}</span>}
                  </span>
                </button>
                {!soloLectura && (
                  <>
                    <button type="button" className="btn-ghost" onClick={() => irA('/gestion-area/reuniones?reunion=nueva')}>Empezar</button>
                    <MenuMas label="Más acciones de la reunión" items={[{ label: 'Saltar esta semana', icon: <IconCalendario aria-hidden="true" />, onClick: saltarReunion }]} />
                  </>
                )}
              </li>
            ) : (
              <li key={e.id}>
                <button type="button" onClick={() => irA('/calendario/calendario')}>
                  <IconCalendario aria-hidden="true" />
                  <span className="hoy-agenda-hora tnum">{e.hora ?? 'Todo el día'}</span>
                  <span className="hoy-agenda-texto">
                    <strong>{e.titulo}</strong>
                    {proyectoDe(e.proyectoId) && <span className="hoy-agenda-proyecto">{proyectoDe(e.proyectoId).nombre}</span>}
                  </span>
                </button>
              </li>
            )))}
          </ul>
        )}
        <ReportesDelEquipo data={data} hoy={hoy} desde={addDays(hoy, -4)} navegar={irA} />
        {!soloLectura && <FraseDeHoy data={data} hoy={hoy} grupos={todo.grupos} mutate={mutate} onResponden={setResponden} />}
        <BandejaPropuestas data={data} navegar={irA} />
        <div ref={cuerpoRef} className="hoy-cuerpo">
        {GRUPOS_URGENCIA.map((g) => {
          const items = grupos[g.id];
          if (!items.length) return null;
          const enLote = g.id === 'atrasado' && puedeLote;
          const tope = verTodo.has(g.id) ? items.length : TOPE;
          return (
            <section key={g.id} className="hoy-grupo" data-grupo={g.id} aria-label={g.titulo}>
              <div className="hoy-grupo-cabeza">
                <h2 className="hoy-grupo-titulo">{g.id === 'semana' && celda ? celda.titulo : g.titulo}</h2>
                {enLote && (
                  <button type="button" className="btn-quiet hoy-grupo-accion" onClick={marcarTodas}>
                    {todasMarcadas ? 'Quitar la selección' : 'Seleccionar todo'}
                  </button>
                )}
              </div>
              {enLote && elegidos.length > 0 && (
                <div className="hoy-lote" role="group" aria-label="Acciones para lo seleccionado">
                  <span className="hoy-lote-cuenta tnum">{elegidos.length === 1 ? '1 seleccionada' : `${elegidos.length} seleccionadas`}</span>
                  {moviendo ? (
                    <>
                      <AppDateField label="Nueva fecha" value={nuevaFecha} min={hoy} onChange={(v) => setNuevaFecha(v ?? '')} />
                      <button type="button" className="btn-cta" disabled={!nuevaFecha} onClick={() => aplicar('mover')}>Mover</button>
                      <button type="button" className="btn-ghost" onClick={() => setMoviendo(false)}>Cancelar</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn-cta" onClick={() => aplicar('hecha')}>Marcar hecho</button>
                      <button type="button" className="btn-ghost" onClick={() => setMoviendo(true)}>Mover fecha</button>
                      <button type="button" className="btn-ghost" disabled={!soloActividades} title={soloActividades ? 'Queda cerrada con esa marca y se puede reabrir' : 'Solo para actividades del plan'} onClick={() => aplicar('no_aplica')}>Ya no aplica</button>
                    </>
                  )}
                  {!moviendo && arrastra > 0 && (
                    <p className="hoy-lote-nota">{arrastra === 1 ? 'Incluye 1 entregable pendiente de esas actividades, que se cierra con ellas.' : `Incluye ${arrastra} entregables pendientes de esas actividades, que se cierran con ellas.`}</p>
                  )}
                  {error && <p className="hoy-lote-error" role="alert">{error}</p>}
                </div>
              )}
              <ul>
                {items.slice(0, tope).map((item) => {
                  const Icono = item.pasos ? IconEntregable : ICONO_TIPO[item.tipo] ?? IconActividades;
                  const quien = responsable(item.responsableIds);
                  const marcable = enLote && item.lote;
                  const responde = respondeA(item);
                  const rapido = !soloLectura && Boolean(item.lote || item.espera);
                  return (
                    <li key={item.clave} data-pieza={item.clave} className={[marcable && 'hoy-li-marcable', (rapido || item.accion) && 'hoy-li-rapido'].filter(Boolean).join(' ') || undefined} data-marcada={marcadas.has(item.clave) || undefined} data-lote={item.lote?.tipo} style={{ '--p-color': colorPintado(proyectoDe(item.proyectoId)?.color) }} {...marcaDe(item.clave)}>
                      {marcable && (
                        <label className="hoy-marca">
                          <input type="checkbox" checked={marcadas.has(item.clave)} onChange={() => alternar(item.clave)} />
                          <span className="sr-only">Seleccionar {item.titulo}</span>
                        </label>
                      )}
                      <button type="button" className={`hoy-fila fila-tinte${item.pasos ? ' hoy-fila--entrega' : ''}`} data-elegida={responde ? '' : undefined} onClick={() => irA(item.ruta, item.clave)}>
                        {!marcable && (item.paso ? <IconoPaso tipo={item.paso} className="hoy-fila-paso" /> : <Icono className="hoy-fila-icono" aria-hidden="true" />)}
                        <span className="hoy-fila-texto">
                          <strong>{marcable && item.paso && <IconoPaso tipo={item.paso} className="hoy-fila-paso" />}{item.titulo}</strong>
                          <span className="hoy-fila-linea">
                            <ProyectoIdentidad proyecto={proyectoDe(item.proyectoId)} mostrarCodigo={false} />
                            {item.detalle && <span>{item.detalle}</span>}
                            {item.detiene && <span className="hoy-fila-detiene">Detiene "{item.detiene}"</span>}
                          </span>
                          {(item.pasos || item.avance) && (
                            <span className="hoy-fila-recorrido">
                              {item.pasos && <RecorridoEntrega pasos={item.pasos} personas={data.responsables} />}
                              <AvancePasos avance={item.avance} />
                            </span>
                          )}
                        </span>
                        <span className="hoy-fila-quien">{quien && <><Avatar resp={quien} title={quien.nombre} /><span>{nombreDe(quien)}</span></>}</span>
                        <DiaDeLaFila item={item} hoy={hoy} responde={responde} />
                      </button>
                      {rapido && <AccionesRapidas item={item} ctl={rapida} hoy={hoy} />}
                      {item.accion && !rapido && (
                        <span className="hoy-rapido hoy-rapido--sola">
                          <button type="button" className="btn-cta hoy-rapido-boton" aria-label={item.titulo} onClick={() => irA(item.ruta, item.clave)}>{item.accion}</button>
                        </span>
                      )}
                      <FechaRapida item={item} ctl={rapida} hoy={hoy} />
                    </li>
                  );
                })}
              </ul>
              {items.length > tope && (
                <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => setVerTodo((prev) => new Set(prev).add(g.id))}>Ver las {items.length}</button>
              )}
            </section>
          );
        })}
        {/* El tablero completo de esperas sigue a un toque (dueño, 12 dic). */}
        {hayEsperas && <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => irA('/panorama/esperas')}>Ver todas las esperas</button>}
        {!celda && !persona && campoEnRiesgo.length > 0 && (
          <section className="hoy-grupo" data-grupo="campo" aria-label="Campo">
            <div className="hoy-grupo-cabeza">
              <h2 className="hoy-grupo-titulo">Campo <span className="tnum">{campoEnRiesgo.length}</span></h2>
            </div>
            <ul>
              {campoEnRiesgo.map((c) => (
                <li key={c.proyectoId}>
                  <button type="button" className="hoy-fila" onClick={() => irA(`/proyectos/${encodeURIComponent(c.proyectoId)}/ficha`)}>
                    <IconUbicacion className="hoy-fila-icono" aria-hidden="true" />
                    <span className="hoy-fila-texto">
                      <strong>{textoEstadoCampo(c)}</strong>
                      <span className="hoy-fila-linea">
                        <ProyectoIdentidad proyecto={proyectoDe(c.proyectoId)} mostrarCodigo={false} />
                        <span>{c.meta ? `${c.total} de ${c.meta} ${c.unidad}` : `${c.total} ${c.unidad}`}</span>
                      </span>
                    </span>
                    <span className="hoy-fila-quien" aria-hidden="true" />
                    <MarcaEstado tono={c.estado === 'detenido' ? 'vencido' : 'por-vencer'} className="hoy-fila-plazo">
                      {c.estado === 'detenido' ? 'Detenido' : 'No llega a tiempo'}
                    </MarcaEstado>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!celda && !persona && conformidades.length > 0 && (
          <section className="hoy-grupo" data-grupo="conformidad" aria-label="Esperando conformidad">
            <div className="hoy-grupo-cabeza">
              <h2 className="hoy-grupo-titulo">Esperando conformidad <span className="tnum">{conformidades.length}</span></h2>
            </div>
            <ul>
              {conformidades.slice(0, verConformidades ? conformidades.length : TOPE).map((item) => (
                <li key={item.clave} {...marcaDe(item.clave)} className={soloLectura ? undefined : 'hoy-li-rapido hoy-li-conformidad'}>
                  <button type="button" className="hoy-fila" onClick={() => irA(`/proyectos/${encodeURIComponent(item.proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(item.clave.replace(/^conformidad:/, ''))}`, item.clave)}>
                    <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
                    <span className="hoy-fila-texto">
                      <strong>{item.titulo}</strong>
                      <span className="hoy-fila-linea">
                        <ProyectoIdentidad proyecto={proyectoDe(item.proyectoId)} mostrarCodigo={false} />
                        <span>{item.entregadoEl ? `entregado el ${fmtCorto(item.entregadoEl)}` : 'entregado'}</span>
                      </span>
                    </span>
                    <span className="hoy-fila-quien" aria-hidden="true" />
                    {item.diasEsperando != null && (
                      <MarcaEstado tono={item.hasta && item.hasta < hoy ? 'vencido' : 'espera'} className="hoy-fila-plazo">
                        {item.hasta ? `${item.hasta < hoy ? 'Podía comentar' : 'Comenta'} hasta el ${fmtCorto(item.hasta)}` : item.diasEsperando === 0 ? 'Desde hoy' : `Hace ${item.diasEsperando} ${item.diasEsperando === 1 ? 'día' : 'días'}`}
                      </MarcaEstado>
                    )}
                  </button>
                  <AccionesRapidas item={item} ctl={rapida} hoy={hoy} />
                  <FechaRapida item={item} ctl={rapida} hoy={hoy} />
                </li>
              ))}
            </ul>
            {conformidades.length > TOPE && !verConformidades && (
              <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => setVerConformidades(true)}>Ver las {conformidades.length}</button>
            )}
          </section>
        )}
        </div>
        {/* Plegado (22 dic): lo que hay que atender va primero; lo que ya pasó
            también está en Novedades y alargaba la lista en el teléfono. */}
        {!celda && !persona && desdeAyer.grupos.cambios.length > 0 && (
          <details className="hoy-cambios">
            <summary><IconDesplegar aria-hidden="true" />Cambió desde ayer <span className="tnum">{desdeAyer.grupos.cambios.length}</span></summary>
            <QueTeToca lectura={desdeAyer} grupos={SOLO_CAMBIOS} proyectoDe={proyectoDe} navegar={irA} titulo="Cambió desde ayer" sinCabeza />
          </details>
        )}
        {todo.total === 0 && desdeAyer.grupos.cambios.length === 0 && !conformidades.length && !campoEnRiesgo.length && !propuestasPendientes(data).length && <p className="hoy-vacio">Cuando algo se atrase, venza hoy o esperes una respuesta, aparece aquí.</p>}
      </section>

    </div>
  );
}
