import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import Indicadores from '../../components/Indicadores.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { Avatar, QuietAction } from '../../components/ui.jsx';
import { EjeLinea, LineaResumida } from '../../components/LineaProyecto.jsx';
import { IconDesplegar } from '../../lib/icons.js';
import { lineaDeProyecto, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { ETAPA_ESTUDIO_LABEL, diffDays, feriadosSet, fmtCorto } from '../../lib/domain.js';
import { gruposDeCartera, resumenOperativo } from '../../lib/resumen-operativo.js';
import { entregasDeLaSemana } from '../../lib/hoy.js';
import { dejarLinea, proyectoEnViaje, traerLinea } from '../../lib/viaje-de-linea.js';
import { entregasJuntas } from '../../lib/entregas-juntas.js';
import CoordinacionCartera from './CoordinacionCartera.jsx';
import DetalleProyecto from './DetalleProyecto.jsx';
import PreguntaDeCierre from '../../components/PreguntaDeCierre.jsx';
import { entregaPorConfirmar } from '../../lib/pregunta-de-cierre.js';
import { RESPUESTA_SEMANA_LABEL } from '../../lib/pregunta-semanal.js';
import { useDescartadas } from '../../lib/use-descartadas.js';
import './cartera-lectura.css';
import { frentesInternos, resumenDeFrente, textoResumenFrente } from '../../lib/frentes.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';

// Todos los proyectos en una sola lista (dueño, 23 dic 2026: "Solo la lista
// única"), agrupada por atención o por etapa. Las cifras de arriba y las
// personas de al lado la filtran. Cada fila dice su estado una vez: en el
// título del grupo cuando todo el grupo lo comparte, o en la fila.
const TONO_SALUD = { estable: 'hecho', vigilado: 'por-vencer', comprometido: 'vencido', critico: 'vencido', pausa: 'espera' };
const TOPE_FECHAS = 6;
const TOPE_ICONOS = 4;
const textoSemanas = (semanas) => `${semanas.length} ${semanas.length === 1 ? 'semana' : 'semanas'} desde el ${fmtCorto(semanas[0])}`;

// Todo el grupo comparte ese estado: ya lo dice su título.
const GRUPOS_DE_UN_ESTADO = new Set(['sin-plan', 'bien', 'pausa']);

const textoJuntas = (j) => (j.desde === j.hasta ? fmtCorto(j.desde)
  : j.desde.slice(0, 7) === j.hasta.slice(0, 7) ? `${Number(j.desde.slice(8))} y ${fmtCorto(j.hasta)}` : `${fmtCorto(j.desde)} y ${fmtCorto(j.hasta)}`);

// Una línea bajo el nombre: por qué pide atención o, si va bien, en qué está.
function detalleDeFila(p, linea, filtro, atrasado) {
  const delFiltro = filtro?.detalle?.(p);
  if (delFiltro) return delFiltro;
  // Lo propio del proyecto, con nombre y fecha, antes que el motivo general.
  const general = !p.salud.factor || ['ejecucion', 'linea-base'].includes(p.salud.factor);
  if (p.causa && general) return p.causa;
  if (p.salud.principal && !(atrasado && p.salud.factor === 'ejecucion')) return [p.salud.principal, p.causa].filter(Boolean).join('\n');
  if (p.enPausa) return null;
  const enCurso = linea?.tramos.filter((t) => t.estado === 'en-curso').sort((a, b) => a.fin.localeCompare(b.fin))[0];
  return enCurso ? `En curso: ${enCurso.nombre}, hasta el ${fmtCorto(enCurso.fin)}` : null;
}

export default function CarteraLectura({ data, hoy, agrupar = 'atencion', abrirProyecto, navegar, mutate }) {
  const resumen = useMemo(() => resumenOperativo(data, { hoy }), [data, hoy]);
  const [medidasAbiertas, setMedidasAbiertas] = useState(false);
  const fechas = useMemo(() => entregasDeLaSemana(data, hoy, 30).filter((f) => f.fecha >= hoy), [data, hoy]);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const frentes = useMemo(() => frentesInternos(proyectosOperativos(data.proyectos))
    .sort((x, y) => String(x.nombre).localeCompare(String(y.nombre), 'es')), [data]);

  const lineas = useMemo(() => new Map(resumen.proyectos.map((p) => {
    const proyecto = data.proyectos.find((x) => x.id === p.proyectoId);
    return [p.proyectoId, lineaDeProyecto(data, proyecto, hoy)];
  })), [data, resumen, hoy]);
  const ventana = useMemo(() => ventanaDeLineas([...lineas.values()], hoy), [lineas, hoy]);
  const [abierto, setAbierto] = useState(null);
  const [descartadas, descartar] = useDescartadas('cierres');
  const preguntas = useMemo(() => new Map(resumen.proyectos.filter((p) => mutate && !p.enPausa)
    .map((p) => [p.proyectoId, entregaPorConfirmar(data, data.proyectos.find((x) => x.id === p.proyectoId), hoy, descartadas)])), [data, resumen, hoy, descartadas, mutate]);
  const juntas = useMemo(() => entregasJuntas(data, hoy, feriadosSet(data)), [data, hoy]);
  // Un solo filtro a la vez, reconocido por su clave: si el dato que lo sostiene
  // desaparece, la lista vuelve completa.
  const [claveFiltro, setClaveFiltro] = useState(null);
  const filtros = useMemo(() => {
    const mapa = new Map();
    for (const item of resumen.indicadores.estado) if (item.ids) mapa.set(`estado:${item.etiqueta}`, { titulo: item.etiqueta, ids: item.ids });
    for (const item of resumen.indicadores.movimientos) {
      mapa.set(`movimiento:${item.etiqueta}`, {
        titulo: item.etiqueta, ids: item.ids,
        detalle: (p) => (item.hechos[p.proyectoId] ?? []).map((h) => `${fmtCorto(h.fecha)}: ${h.texto}`).join('\n'),
      });
    }
    for (const s of resumen.sobrecargas) mapa.set(`carga:${s.responsableId}`, { titulo: `Proyectos de ${s.persona.nombre}`, persona: s.persona, ids: s.proyectoIds });
    for (const j of juntas) {
      mapa.set(`juntas:${j.responsableId}`, {
        titulo: `${j.persona.nombre}: ${j.entregas.length} entregas, ${textoJuntas(j)}`, persona: j.persona, ids: j.proyectoIds,
        detalle: (p) => j.entregas.filter((e) => e.proyectoId === p.proyectoId).map((e) => `${e.nombre}, ${fmtCorto(e.fecha)}`).join('\n'),
      });
    }
    return mapa;
  }, [resumen, juntas]);
  const filtro = filtros.get(claveFiltro) ?? null;
  const entra = (id) => !filtro || filtro.ids.includes(id);
  const grupos = gruposDeCartera(resumen.proyectos.filter((p) => entra(p.proyectoId)), agrupar);
  // En una sola columna la lista queda arriba: se trae a la vista ya filtrada.
  const tablaRef = useRef(null);
  // Al volver del Resumen, la línea regresa a su fila.
  useLayoutEffect(() => {
    const id = proyectoEnViaje();
    const fila = id && [...(tablaRef.current?.querySelectorAll('[data-pieza]') ?? [])].find((el) => el.dataset.pieza === id);
    if (fila) traerLinea(id, fila.querySelector('.linea'));
  }, []);
  const filtrarPor = (clave) => {
    const nueva = clave === claveFiltro ? null : clave;
    setClaveFiltro(nueva);
    const tabla = tablaRef.current;
    if (nueva && tabla && tabla.getBoundingClientRect().top < 0) requestAnimationFrame(() => tabla.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const conFiltro = (tipo) => (item) => (item.ids
    ? { ...item, activo: claveFiltro === `${tipo}:${item.etiqueta}`, alTocar: () => filtrarPor(`${tipo}:${item.etiqueta}`) } : item);
  const frentesVisibles = frentes.filter((f) => entra(f.id));
  const conLado = resumen.sobrecargas.length > 0 || juntas.length > 0 || fechas.length > 0;
  const referenciaTexto = `${resumen.referencia.origen === 'reunion' ? 'desde la reunión del' : 'desde el'} ${fmtCorto(resumen.referencia.desde)}`;
  return (
    <div className="cartera-lectura lista-lectura" data-sin-lado={conLado ? undefined : ''}>
      {resumen.proyectos.length > 0 && <header className="cartera-frase">
        <Indicadores label="Estado de los proyectos" items={resumen.indicadores.estado.map(conFiltro('estado'))} />
        {resumen.indicadores.movimientos.length > 0 && (
          <div className="cartera-movimientos">
            <span className="cartera-movimientos-rotulo">
              {resumen.referencia.origen === 'reunion' ? 'Desde la reunión del' : 'Desde el'} {fmtCorto(resumen.referencia.desde)}
            </span>
            <Indicadores label="Movimientos" items={resumen.indicadores.movimientos.map(conFiltro('movimiento'))} />
          </div>
        )}
      </header>}
      <section ref={tablaRef} className={`panel cartera-tabla${ventana ? '' : ' cartera-tabla--sin-linea'}`} aria-label="Proyectos a tu cargo">
        <Reacomodo pliegue={abierto} clave={`${agrupar}|${claveFiltro}|${grupos.map((g) => g.proyectos.map((p) => p.proyectoId).join()).join('|')}`}
          raiz=".cartera-tabla" piezas=".cartera-grupo, .cartera-item, .cartera-frentes, .resumen-detalle" />
        {filtro && (
          <div className="cartera-filtro" role="status">
            {filtro.persona && <Avatar resp={filtro.persona} />}
            <span className="tnum">{filtro.titulo}</span>
            <button type="button" className="btn-quiet" onClick={() => setClaveFiltro(null)}>Quitar filtro</button>
          </div>
        )}
        {grupos.length > 0 && (
          <div className="cartera-fila cartera-cabeza" aria-hidden="true">
            <span className="cartera-cabeza-proyecto">Proyecto</span>
            {ventana && <EjeLinea ventana={ventana} hoy={hoy} />}
            <span className="cartera-cabeza-etapa">{agrupar === 'etapa' ? 'Avance' : 'Etapa'}</span><span className="cartera-cabeza-cierre">Fecha final</span>
          </div>
        )}
        {grupos.map((grupo) => (
        <section key={grupo.id} aria-labelledby={`cartera-grupo-${grupo.id}`}>
        <h2 id={`cartera-grupo-${grupo.id}`} className="cartera-grupo" data-pieza={`grupo-${grupo.id}`}>{grupo.titulo}<span className="tnum">{grupo.proyectos.length}</span></h2>
        <ul>
          {grupo.proyectos.map((p) => {
            const linea = lineas.get(p.proyectoId);
            const conEstado = !(agrupar === 'atencion' && GRUPOS_DE_UN_ESTADO.has(grupo.id)) && !(p.trabado && p.salud.nivel === 'estable');
            const { real, esperado } = p.salud.avance;
            const atrasado = !['pausa', 'estable'].includes(p.salud.nivel) && esperado !== null && esperado - real >= 5;
            const principal = detalleDeFila(p, linea, filtro, atrasado);
            const dias = p.deadline ? diffDays(hoy, p.deadline) : null;
            const estaAbierto = abierto === p.proyectoId;
            return (
              <li key={p.proyectoId} className="cartera-item" data-pieza={p.proyectoId} data-abierto={estaAbierto || undefined}>
                <div className="cartera-renglon">
                  <button type="button" className="cartera-fila" onClick={(e) => { dejarLinea(p.proyectoId, e.currentTarget.querySelector('.linea')); abrirProyecto(p.proyectoId); }}>
                    <span className="cartera-proyecto">
                      <span className="cartera-nombre">
                        <ProyectoIdentidad proyecto={proyectoDe(p.proyectoId)} mostrarCodigo={false} />
                        {conEstado && <MarcaEstado tono={TONO_SALUD[p.salud.nivel] ?? 'pendiente'}>{p.salud.label}</MarcaEstado>}
                      </span>
                      {principal && <span className="cartera-principal">{principal.split('\n').map((renglon, i) => <span key={i}>{renglon}</span>)}</span>}
                    </span>
                    {ventana && <LineaResumida linea={linea} ventana={ventana} hoy={hoy} color={p.color} />}
                    <span className="cartera-etapa">
                      {agrupar !== 'etapa' && (ETAPA_ESTUDIO_LABEL[p.etapaEstudio] ?? 'Sin etapa')}
                      {/* El avance, solo cuando dice algo: en 0 % y a tiempo no informa. */}
                      {(real > 0 || atrasado) && <small className="tnum" data-atrasado={atrasado || undefined}>Avance {real}{'\u00a0'}%{atrasado && <br />}{atrasado && `Esperado ${esperado}\u00a0%`}</small>}
                    </span>
                    <span className="cartera-cierre tnum">
                      {p.deadline ? <>{fmtCorto(p.deadline)} <small>{dias === 0 ? 'hoy' : dias > 0 ? `en ${dias} ${dias === 1 ? 'día' : 'días'}` : `hace ${-dias} ${dias === -1 ? 'día' : 'días'}`}</small></> : 'Sin fecha'}
                    </span>
                  </button>
                  <button type="button" className="cartera-abrir" aria-expanded={estaAbierto}
                    aria-controls={estaAbierto ? `cartera-detalle-${p.proyectoId}` : undefined}
                    aria-label={`Movimientos y próximas fechas de ${p.nombre}`} title={estaAbierto ? 'Cerrar' : 'Movimientos y próximas fechas'}
                    onClick={() => setAbierto(estaAbierto ? null : p.proyectoId)}>
                    <IconDesplegar aria-hidden="true" />
                  </button>
                </div>
                {!filtro && p.avisos.length > 0 && (
                  <ul className="cartera-avisos" aria-label="Respuestas del equipo">
                    {p.avisos.map((a) => (
                      <li key={a.personaId}><Avatar resp={a.persona} title={a.persona.nombre} />
                        <MarcaEstado tono={a.estado === 'trabada' ? 'por-vencer' : 'pendiente'}>{RESPUESTA_SEMANA_LABEL[a.estado]}</MarcaEstado>{a.nota && <span>{a.nota}</span>}</li>
                    ))}
                  </ul>
                )}
                {!filtro && preguntas.get(p.proyectoId) && (
                  <PreguntaDeCierre pregunta={preguntas.get(p.proyectoId)} hoy={hoy} mutate={mutate} conFecha
                    alDescartar={(clave) => descartar([clave])} />
                )}
                {estaAbierto && <DetalleProyecto id={`cartera-detalle-${p.proyectoId}`} proyecto={p} referenciaTexto={referenciaTexto} hoy={hoy} />}
              </li>
            );
          })}
        </ul>
        </section>
        ))}
        {resumen.proyectos.length === 0 && <p className="cartera-vacio">Cuando un proyecto pase a ejecución, aparece aquí.</p>}
        {/* Frentes internos (16 dic 2026): no entran en la salud de la
            cartera, pero se ven aquí para llegar a ellos. */}
        {frentesVisibles.length > 0 && (
          <div className="cartera-frentes">
            <h2 className="cartera-frentes-titulo">Trabajo interno</h2>
            <ul>
              {frentesVisibles.map((f) => (
                <li key={f.id}>
                  <button type="button" className="cartera-frente" onClick={() => abrirProyecto(f.id)}>
                    <ProyectoIdentidad proyecto={f} mostrarCodigo={false} />
                    <small>{textoResumenFrente(resumenDeFrente(data, f.id))}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {conLado && <div className="cartera-lado">
      {resumen.sobrecargas.length > 0 && (
        <aside className="panel cartera-fechas" aria-labelledby="cartera-carga-titulo">
          <h2 id="cartera-carga-titulo" className="cartera-fechas-titulo">Personas con sobrecarga</h2>
          <ul>
            {resumen.sobrecargas.map((s) => {
              const suyos = s.proyectoIds.map(proyectoDe).filter(Boolean);
              return (
                <li key={s.responsableId}>
                  <button type="button" className="cartera-persona" aria-pressed={claveFiltro === `carga:${s.responsableId}`}
                    aria-label={`${s.persona.nombre}, ${textoSemanas(s.semanas)}. Ver sus proyectos: ${suyos.map((p) => p.nombre).join(', ')}`}
                    onClick={() => filtrarPor(`carga:${s.responsableId}`)}>
                    <Avatar resp={s.persona} />
                    <span className="cartera-fecha-texto"><strong>{s.persona.nombre}</strong><small className="tnum">{textoSemanas(s.semanas)}</small></span>
                    <span className="cartera-persona-proyectos">
                      {suyos.slice(0, TOPE_ICONOS).map((p) => <IconoProyecto key={p.id} proyecto={p} size="micro" />)}
                      {suyos.length > TOPE_ICONOS && <small className="tnum">+{suyos.length - TOPE_ICONOS}</small>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      )}
      {juntas.length > 0 && (
        <aside className="panel cartera-fechas" aria-labelledby="cartera-juntas-titulo">
          <h2 id="cartera-juntas-titulo" className="cartera-fechas-titulo">Varias entregas en los mismos días</h2>
          <ul>
            {juntas.map((j) => (
              <li key={j.responsableId}>
                <button type="button" className="cartera-persona" aria-pressed={claveFiltro === `juntas:${j.responsableId}`}
                  onClick={() => filtrarPor(`juntas:${j.responsableId}`)}>
                  <Avatar resp={j.persona} />
                  <span className="cartera-fecha-texto"><strong>{j.persona.nombre}</strong><small className="tnum">{j.entregas.length} entregas, {textoJuntas(j)}</small></span>
                  <span className="cartera-persona-proyectos">
                    {j.proyectoIds.slice(0, TOPE_ICONOS).map(proyectoDe).filter(Boolean).map((p) => <IconoProyecto key={p.id} proyecto={p} size="micro" />)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}
      {fechas.length > 0 && <aside className="panel cartera-fechas" aria-labelledby="cartera-fechas-titulo">
        <h2 id="cartera-fechas-titulo" className="cartera-fechas-titulo">Próximas entregas</h2>
          <ul>
            {fechas.slice(0, TOPE_FECHAS).map((f) => (
              <li key={f.id}>
                <button type="button" className="cartera-fecha"
                  onClick={() => navegar?.(`/proyectos/${encodeURIComponent(f.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(f.entregableId)}`)}>
                  <span className="cartera-fecha-dia tnum">{f.fecha === hoy ? 'Hoy' : fmtCorto(f.fecha)}</span>
                  <span className="cartera-fecha-texto"><strong>{f.nombre}</strong><small><IconoProyecto proyecto={f.proyecto} size="micro" />{f.proyecto.nombre}</small></span>
                </button>
              </li>
            ))}
          </ul>
        {fechas.length > TOPE_FECHAS && (
          <QuietAction onClick={() => navegar?.('/panorama/linea-tiempo')}>{fechas.length - TOPE_FECHAS} más en el cronograma</QuietAction>
        )}
      </aside>}
      </div>}
      {/* Vistas por rol (16 dic, A2): las medidas de cómo trabaja el área,
          que antes vivían en Coordinación, plegadas al pie. */}
      <details className="panel cartera-medidas" open={medidasAbiertas} onToggle={(e) => setMedidasAbiertas(e.currentTarget.open)}>
        <summary>Medidas del área</summary>
        {/* Se arma solo al abrir: plegado no calcula ni deja texto oculto. */}
        {medidasAbiertas && <CoordinacionCartera data={data} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} soloMedidas />}
      </details>
    </div>
  );
}
