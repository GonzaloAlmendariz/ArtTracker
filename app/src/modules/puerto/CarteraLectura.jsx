import { useMemo, useState } from 'react';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import Indicadores from '../../components/Indicadores.jsx';
import { QuietAction } from '../../components/ui.jsx';
import { ETAPA_ESTUDIO_LABEL, diffDays, fmtCorto } from '../../lib/domain.js';
import { resumenOperativo } from '../../lib/resumen-operativo.js';
import { entregasDeLaSemana } from '../../lib/hoy.js';
import CoordinacionCartera from './CoordinacionCartera.jsx';
import './cartera-lectura.css';
import { frentesInternos, resumenDeFrente, textoResumenFrente } from '../../lib/frentes.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';

// Cartera (ola 2 de estética, dic 2026): «Cómo van» se funde aquí. Arriba la
// los indicadores; debajo, una tabla de 4 columnas (proyecto con su
// estado y lo principal, etapa, avance frente a lo esperado, cierre) y al
// lado las fechas clave de 30 días como lista. Un solo estado por proyecto:
// el de su salud, dicho con tono, ícono y palabra.
const TONO_SALUD = { estable: 'hecho', vigilado: 'por-vencer', comprometido: 'vencido', critico: 'vencido', pausa: 'espera' };
const TOPE_FECHAS = 6;

function loPrincipal(p) {
  const principal = p.piezasFrase?.find((pieza) => pieza.startsWith('Lo principal: '));
  if (principal) {
    const texto = principal.slice('Lo principal: '.length);
    return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
  }
  const siguiente = p.viene?.items?.[0] ?? p.viene?.[0];
  return siguiente ? `${siguiente.texto} el ${fmtCorto(siguiente.fecha)}` : null;
}

export default function CarteraLectura({ data, hoy, sobrecargados = 0, abrirProyecto, navegar }) {
  const resumen = useMemo(() => resumenOperativo(data, { hoy }), [data, hoy]);
  const [medidasAbiertas, setMedidasAbiertas] = useState(false);
  const fechas = useMemo(() => entregasDeLaSemana(data, hoy, 30).filter((f) => f.fecha >= hoy), [data, hoy]);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const frentes = useMemo(() => frentesInternos(proyectosOperativos(data.proyectos))
    .sort((x, y) => String(x.nombre).localeCompare(String(y.nombre), 'es')), [data]);

  const conAvance = resumen.proyectos.some((p) => p.salud.avance.real > 0
    || (p.salud.avance.esperado !== null && p.salud.avance.esperado - p.salud.avance.real >= 5));
  return (
    <div className="cartera-lectura lista-lectura">
      <header className="cartera-frase">
        <Indicadores label="Cómo están los proyectos" items={[
          ...resumen.indicadores.estado,
          sobrecargados > 0 && { valor: sobrecargados, etiqueta: 'Personas con sobrecarga', tono: 'danger' },
        ]} />
        {resumen.indicadores.movimientos.length > 0 && (
          <div className="cartera-movimientos">
            <span className="cartera-movimientos-rotulo">
              {resumen.referencia.origen === 'reunion' ? 'Desde la reunión del' : 'Desde el'} {fmtCorto(resumen.referencia.desde)}
            </span>
            <Indicadores label="Qué cambió" items={resumen.indicadores.movimientos} />
          </div>
        )}
      </header>
      {/* Con todos los proyectos en 0 % y sin atraso que marcar, la columna
          de avance eran cuatro barras vacías (18 dic): aparece con el primer avance. */}
      <section className={`panel cartera-tabla${conAvance ? '' : ' cartera-tabla--sin-avance'}`} aria-label="Proyectos a tu cargo">
        <div className="cartera-fila cartera-cabeza" aria-hidden="true">
          <span>Proyecto</span><span>Etapa</span>{conAvance && <span>Avance</span>}<span>Cierra</span>
        </div>
        <ul>
          {resumen.proyectos.map((p) => {
            const { real, esperado } = p.salud.avance;
            const principal = loPrincipal(p);
            const dias = p.deadline ? diffDays(hoy, p.deadline) : null;
            return (
              <li key={p.proyectoId}>
                <button type="button" className="cartera-fila" onClick={() => abrirProyecto(p.proyectoId)}>
                  <span className="cartera-proyecto">
                    <span className="cartera-nombre">
                      <ProyectoIdentidad proyecto={proyectoDe(p.proyectoId)} mostrarCodigo={false} />
                      <MarcaEstado tono={TONO_SALUD[p.salud.nivel] ?? 'pendiente'}>{p.salud.label}</MarcaEstado>
                    </span>
                    {principal && <span className="cartera-principal">{principal}</span>}
                  </span>
                  <span className="cartera-etapa">{ETAPA_ESTUDIO_LABEL[p.etapaEstudio] ?? 'Sin etapa'}</span>
                  {conAvance && <span className="cartera-avance">
                    <span className="cartera-barra" aria-hidden="true">
                      <span className="cartera-barra-real" style={{ width: `${Math.min(100, real)}%` }} />
                      {esperado !== null && esperado > real && <span className="cartera-barra-esperado" style={{ left: `${Math.min(100, esperado)}%` }} />}
                    </span>
                    <span className="cartera-avance-texto tnum">
                      <span>{real} %</span>
                      {esperado !== null && esperado - real >= 5 && <span className="cartera-avance-esperado">Esperado {esperado} %</span>}
                    </span>
                  </span>}
                  <span className="cartera-cierre tnum">
                    {p.deadline ? <>{fmtCorto(p.deadline)} <small>{dias >= 0 ? `en ${dias} ${dias === 1 ? 'día' : 'días'}` : `hace ${-dias} ${dias === -1 ? 'día' : 'días'}`}</small></> : 'Sin fecha'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {resumen.proyectos.length === 0 && <p className="cartera-vacio">Cuando un proyecto pase a ejecución, aparece aquí.</p>}
        <div className="cartera-pie">
          <QuietAction onClick={() => navegar?.('/panorama/resumen-operativo')}>Ver qué pasó y qué viene en cada proyecto</QuietAction>
        </div>
        {/* Frentes internos (16 dic 2026): no entran en la salud de la
            cartera, pero se ven aquí para llegar a ellos. */}
        {frentes.length > 0 && (
          <div className="cartera-frentes">
            <h2 className="cartera-frentes-titulo">Trabajo interno</h2>
            <ul>
              {frentes.map((f) => (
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
      <aside className="panel cartera-fechas" aria-labelledby="cartera-fechas-titulo">
        <h2 id="cartera-fechas-titulo" className="cartera-fechas-titulo">Fechas clave de los próximos 30 días</h2>
        {fechas.length === 0 ? <p className="cartera-vacio">Sin entregas en los próximos 30 días.</p> : (
          <ul>
            {fechas.slice(0, TOPE_FECHAS).map((f) => (
              <li key={f.id}>
                <button type="button" className="cartera-fecha"
                  onClick={() => navegar?.(`/proyectos/${encodeURIComponent(f.proyecto.id)}/insumos-entregables?entregable=${encodeURIComponent(f.entregableId)}`)}>
                  <span className="cartera-fecha-dia tnum">{f.fecha === hoy ? 'Hoy' : fmtCorto(f.fecha)}</span>
                  <span className="cartera-fecha-texto"><strong>{f.nombre}</strong><small>{f.proyecto.nombre}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {fechas.length > TOPE_FECHAS && (
          <QuietAction onClick={() => navegar?.('/panorama/linea-tiempo')}>{fechas.length - TOPE_FECHAS} más en el cronograma general</QuietAction>
        )}
      </aside>
      {/* Vistas por rol (16 dic, A2): las medidas de cómo trabaja el área,
          que antes vivían en Coordinación, plegadas al pie. */}
      <details className="panel cartera-medidas" open={medidasAbiertas} onToggle={(e) => setMedidasAbiertas(e.currentTarget.open)}>
        <summary>Cómo trabajamos</summary>
        {/* Se arma solo al abrir: plegado no calcula ni deja texto oculto. */}
        {medidasAbiertas && <CoordinacionCartera data={data} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} soloMedidas />}
      </details>
    </div>
  );
}
