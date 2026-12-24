import { useMemo, useRef, useState } from 'react';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import Indicadores from '../../components/Indicadores.jsx';
import { Avatar, QuietAction } from '../../components/ui.jsx';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import { IconDesplegar } from '../../lib/icons.js';
import { lineaDeProyecto, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { ETAPA_ESTUDIO_LABEL, diffDays, fmtCorto } from '../../lib/domain.js';
import { resumenOperativo } from '../../lib/resumen-operativo.js';
import { entregasDeLaSemana } from '../../lib/hoy.js';
import CoordinacionCartera from './CoordinacionCartera.jsx';
import { DetalleProyecto } from './ResumenOperativo.jsx';
import './cartera-lectura.css';
import { frentesInternos, resumenDeFrente, textoResumenFrente } from '../../lib/frentes.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';

// Cartera (ola 2 de estética, dic 2026): «Cómo van» se funde aquí. Arriba la
// los indicadores; debajo, una fila por proyecto con su estado, su plan en una
// línea de tiempo común, su etapa y su cierre, que se abre ahí mismo con qué
// pasó y qué viene; al lado, las fechas clave de 30 días como lista. Un solo estado por proyecto:
// el de su salud, dicho con tono, ícono y palabra.
const TONO_SALUD = { estable: 'hecho', vigilado: 'por-vencer', comprometido: 'vencido', critico: 'vencido', pausa: 'espera' };
const TOPE_FECHAS = 6;
const TOPE_ICONOS = 4;
const textoSemanas = (semanas) => (semanas.length === 1
  ? `Semana del ${fmtCorto(semanas[0])}` : `${semanas.length} semanas desde el ${fmtCorto(semanas[0])}`);

function loPrincipal(p) {
  const principal = p.piezasFrase?.find((pieza) => pieza.startsWith('Lo principal: '));
  if (principal) {
    const texto = principal.slice('Lo principal: '.length);
    return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
  }
  const siguiente = p.viene?.items?.[0] ?? p.viene?.[0];
  return siguiente ? `${siguiente.texto} el ${fmtCorto(siguiente.fecha)}` : null;
}

export default function CarteraLectura({ data, hoy, abrirProyecto, navegar }) {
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
  // Tocar a una persona con sobrecarga deja en la lista solo sus proyectos.
  const [personaId, setPersonaId] = useState(null);
  const elegida = resumen.sobrecargas.find((s) => s.responsableId === personaId) ?? null;
  const deLaPersona = (id) => !elegida || elegida.proyectoIds.includes(id);
  const visibles = resumen.proyectos.filter((p) => deLaPersona(p.proyectoId));
  // En una sola columna la lista queda arriba: se trae a la vista ya filtrada.
  const tablaRef = useRef(null);
  const filtrarPor = (id) => {
    setPersonaId(id);
    const tabla = tablaRef.current;
    if (id && tabla && tabla.getBoundingClientRect().top < 0) requestAnimationFrame(() => tabla.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const frentesVisibles = frentes.filter((f) => deLaPersona(f.id));
  const referenciaTexto = `${resumen.referencia.origen === 'reunion' ? 'desde la reunión del' : 'desde el'} ${fmtCorto(resumen.referencia.desde)}`;
  return (
    <div className="cartera-lectura lista-lectura">
      <header className="cartera-frase">
        <Indicadores label="Estado de los proyectos" items={resumen.indicadores.estado} />
        {resumen.indicadores.movimientos.length > 0 && (
          <div className="cartera-movimientos">
            <span className="cartera-movimientos-rotulo">
              {resumen.referencia.origen === 'reunion' ? 'Desde la reunión del' : 'Desde el'} {fmtCorto(resumen.referencia.desde)}
            </span>
            <Indicadores label="Movimientos" items={resumen.indicadores.movimientos} />
          </div>
        )}
      </header>
      <section ref={tablaRef} className={`panel cartera-tabla${ventana ? '' : ' cartera-tabla--sin-linea'}`} aria-label="Proyectos a tu cargo">
        {elegida && (
          <div className="cartera-filtro">
            <Avatar resp={elegida.persona} />
            <span>Proyectos de {elegida.persona.nombre}</span>
            <button type="button" className="btn-quiet" onClick={() => setPersonaId(null)}>Quitar filtro</button>
          </div>
        )}
        {visibles.length > 0 && (
          <div className="cartera-fila cartera-cabeza" aria-hidden="true">
            <span className="cartera-cabeza-proyecto">Proyecto</span>
            {ventana && <EjeLinea ventana={ventana} hoy={hoy} />}
            <span className="cartera-cabeza-etapa">Etapa</span><span className="cartera-cabeza-cierre">Fecha final</span>
          </div>
        )}
        <ul>
          {visibles.map((p, indice) => {
            const { real, esperado } = p.salud.avance;
            const atrasado = !['pausa', 'estable'].includes(p.salud.nivel) && esperado !== null && esperado - real >= 5;
            const principal = loPrincipal(p);
            const dias = p.deadline ? diffDays(hoy, p.deadline) : null;
            const estaAbierto = abierto === p.proyectoId;
            return (
              <li key={p.proyectoId} data-abierto={estaAbierto || undefined}>
                <div className="cartera-renglon">
                  <button type="button" className="cartera-fila" onClick={() => abrirProyecto(p.proyectoId)}>
                    <span className="cartera-proyecto">
                      <span className="cartera-nombre">
                        <ProyectoIdentidad proyecto={proyectoDe(p.proyectoId)} mostrarCodigo={false} />
                        <MarcaEstado tono={TONO_SALUD[p.salud.nivel] ?? 'pendiente'}>{p.salud.label}</MarcaEstado>
                      </span>
                      {principal && <span className="cartera-principal">{principal}</span>}
                    </span>
                    {ventana && <LineaProyecto linea={lineas.get(p.proyectoId)} ventana={ventana} hoy={hoy} color={p.color} orden={indice} />}
                    <span className="cartera-etapa">
                      {ETAPA_ESTUDIO_LABEL[p.etapaEstudio] ?? 'Sin etapa'}
                      {/* El avance, solo cuando dice algo: en 0 % y a tiempo no informa. */}
                      {(real > 0 || atrasado) && <small className="tnum" data-atrasado={atrasado || undefined}>{real}{'\u00a0'}%{atrasado && ` de ${esperado}\u00a0% esperado`}</small>}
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
                {estaAbierto && <DetalleProyecto id={`cartera-detalle-${p.proyectoId}`} proyecto={p} referenciaTexto={referenciaTexto} hoy={hoy} />}
              </li>
            );
          })}
        </ul>
        {resumen.proyectos.length === 0 && <p className="cartera-vacio">Cuando un proyecto pase a ejecución, aparece aquí.</p>}
        {resumen.proyectos.length > 0 && (
          <div className="cartera-pie">
            <QuietAction onClick={() => navegar?.('/panorama/resumen-operativo')}>Abrir Cómo van</QuietAction>
          </div>
        )}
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
      <div className="cartera-lado">
      {resumen.sobrecargas.length > 0 && (
        <aside className="panel cartera-fechas" aria-labelledby="cartera-carga-titulo">
          <h2 id="cartera-carga-titulo" className="cartera-fechas-titulo">Personas con sobrecarga</h2>
          <ul>
            {resumen.sobrecargas.map((s) => {
              const suyos = s.proyectoIds.map(proyectoDe).filter(Boolean);
              return (
                <li key={s.responsableId}>
                  <button type="button" className="cartera-persona" aria-pressed={personaId === s.responsableId}
                    aria-label={`${s.persona.nombre}, ${textoSemanas(s.semanas)}. Ver sus proyectos: ${suyos.map((p) => p.nombre).join(', ')}`}
                    onClick={() => filtrarPor(personaId === s.responsableId ? null : s.responsableId)}>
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
      <aside className="panel cartera-fechas" aria-labelledby="cartera-fechas-titulo">
        <h2 id="cartera-fechas-titulo" className="cartera-fechas-titulo">Próximas entregas</h2>
        {fechas.length === 0 ? <p className="cartera-vacio">Nada en los próximos 30 días</p> : (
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
        )}
        {fechas.length > TOPE_FECHAS && (
          <QuietAction onClick={() => navegar?.('/panorama/linea-tiempo')}>{fechas.length - TOPE_FECHAS} más en el cronograma</QuietAction>
        )}
      </aside>
      </div>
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
