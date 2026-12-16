import { useEffect, useMemo, useState } from 'react';
import { Selector } from '@astryxdesign/core/Selector';
import { useStore } from '../../lib/store.jsx';
import { hoyISO } from '../../lib/domain.js';
import { esVistaDelEquipo, pedirYo } from '../../lib/como-equipo.js';
import { espacioDe, personaDelEspacio, queTeToca } from '../../lib/que-te-toca.js';
import { autorDeSesion } from '../../lib/mutators.js';
import { avanceDePersona } from '../../lib/avance.js';
import { Cifras, PageHeader } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { AnilloAvance } from '../../components/graficos.jsx';
import PrimeraEntrada from '../../components/PrimeraEntrada.jsx';
import { IconEnCurso, IconEntregable, IconPendiente } from '../../lib/icons.js';
import QueTeToca from './QueTeToca.jsx';
import { PreguntaSemanal, ReporteDelDia, useRutinas } from './RutinasDelEquipo.jsx';
import { RitmoSemanal } from '../../components/graficos-trabajo.jsx';
import { ritmoSemanal } from '../../lib/graficos-trabajo.js';
import '../puerto/hoy.css';
import './tu-espacio.css';

// La persona de la sesión (app web): /api/yo una vez; mientras llega, la que
// ya firmó el historial, si hay.
export function usePersonaSesion() {
  const [persona, setPersona] = useState(() => autorDeSesion());
  useEffect(() => {
    let vivo = true;
    pedirYo().then((yo) => { if (vivo && yo?.personaId) setPersona(yo.personaId); });
    return () => { vivo = false; };
  }, []);
  return persona;
}

const TOPE = 8;

// Tu avance (tanda 7): dos anillos con lo que ya está hecho. Lo tuyo en los
// proyectos en marcha y lo que termina esta semana. Sin rojo: el anillo solo
// cuenta lo hecho, nunca lo que falta.
function TuAvance({ avance }) {
  if (!avance) return null;
  const { productos, semana } = avance;
  const notaProductos = productos.total === 0 ? 'Aún no tienes productos'
    : productos.enRevision > 0 ? `${productos.enRevision} en revisión` : `${productos.total - productos.listos} por terminar`;
  const notaSemana = semana.total === 0 ? 'Nada tuyo termina esta semana'
    : semana.hechas === semana.total ? 'Todo al día' : `${semana.total - semana.hechas} por hacer`;
  return (
    <section className="panel hoy-principal tu-avance" aria-labelledby="tu-espacio-avance">
      <h2 id="tu-espacio-avance" className="hoy-grupo-titulo">Tu avance</h2>
      <div className="tu-avance-anillos">
        <div className="tu-avance-item">
          <AnilloAvance tamano="marca" titulo="Tus productos" valor={productos.listos} total={productos.total} etiqueta={productos.listos === 1 ? 'listo' : 'listos'} />
          <span className="tu-avance-texto"><strong>Tus productos listos</strong><span>{notaProductos}</span></span>
        </div>
        <div className="tu-avance-item">
          <AnilloAvance tamano="marca" titulo="Esta semana" valor={semana.hechas} total={semana.total} etiqueta={semana.hechas === 1 ? 'actividad hecha' : 'actividades hechas'} tono="exito" />
          <span className="tu-avance-texto"><strong>Actividades de esta semana</strong><span>{notaSemana}</span></span>
        </div>
      </div>
    </section>
  );
}

// Tu espacio (tanda 6 del plan del equipo): lo que le toca a cada persona.
// Arriba «Qué te toca hoy»; debajo lo que está en tus manos, tu parte del
// cronograma y los proyectos en que participas. Solo lectura: cada fila abre
// su lugar.
export default function TuEspacio({ navegar, persona: elegida = null, onPersona }) {
  const { data, accionDelEquipo } = useStore();
  const hoy = hoyISO();
  const sesion = usePersonaSesion();
  const equipo = esVistaDelEquipo(data);
  // Regla del dueño (15 dic): en la vista del equipo cada persona ve solo su
  // propio espacio; mirar el de otra persona es de coordinación. (La demo
  // ?demo=equipo, solo en desarrollo, deja elegir para revisar la pantalla.)
  const puedeElegir = Boolean(onPersona) && (!equipo || (import.meta.env?.DEV && !sesion));
  const personaId = personaDelEspacio(data, { elegida: puedeElegir ? elegida : null, sesion, demo: Boolean(import.meta.env?.DEV) });
  const activas = useMemo(() => (data.responsables ?? []).filter((r) => r.estado !== 'retirado'), [data.responsables]);
  const persona = activas.find((r) => r.id === personaId) ?? null;
  // Coordinación revisa lo que el equipo envía; en la vista del equipo, nadie.
  const coordinacion = !equipo && Boolean(personaId) && personaId === data.ajustes?.miResponsableId;
  const lectura = useMemo(() => queTeToca(data, { personaId, hoy, coordinacion }), [data, personaId, hoy, coordinacion]);
  const espacio = useMemo(() => (personaId ? espacioDe(data, personaId, hoy) : null), [data, personaId, hoy]);
  const avance = useMemo(() => (personaId ? avanceDePersona(data, personaId, hoy) : null), [data, personaId, hoy]);
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id) ?? null;
  const [verTodo, setVerTodo] = useState(false);
  // Pregunta semanal y reporte del día (tanda 12): solo en la vista del
  // equipo, de la persona de la sesión (en la demo, la elegida).
  const conRutinas = equipo && Boolean(accionDelEquipo) && Boolean(persona);
  const [rutinas, recargarRutinas] = useRutinas(conRutinas ? personaId : null);

  const elegir = puedeElegir && (
    <Selector
      label="Ver el espacio de"
      isLabelHidden
      placeholder="Elige a una persona"
      options={activas.map((r) => ({ value: r.id, label: r.nombre }))}
      value={personaId ?? ''}
      onChange={(v) => onPersona(v || null)}
    />
  );

  return (
    <div className="page-frame tu-espacio-frame">
      <PageHeader
        eyebrow="Hoy"
        title="Tu espacio"
        meta={espacio ? <Cifras items={[
          { valor: espacio.productos.length, etiqueta: espacio.productos.length === 1 ? 'producto en tus manos' : 'productos en tus manos' },
          { valor: espacio.cronograma.filter((a) => a.enCurso).length, etiqueta: 'en curso' },
        ]} /> : null}
        action={persona && activas.length > 1 ? elegir : null}
      />
      <div className="page-frame-body es-workbench">
        <div className="tu-espacio hoy-lectura">
          <PrimeraEntrada />
          {!persona ? (
            <section className="panel tu-espacio-sin-persona">
              <p className="hoy-vacio">{puedeElegir ? 'Elige de quién es el espacio para ver lo que le toca.' : 'Tu cuenta todavía no está unida a una persona del equipo. Pídeselo a coordinación.'}</p>
              {puedeElegir && activas.length > 0 && <div className="tu-espacio-elegir">{elegir}</div>}
            </section>
          ) : (
            <div className="lista-lectura">
              <div className="tu-espacio-principal">
                {conRutinas && (
                  <>
                    <ReporteDelDia reporte={rutinas?.reporte} accion={accionDelEquipo} personaId={personaId} alEnviar={recargarRutinas} />
                    <PreguntaSemanal pregunta={rutinas?.pregunta} accion={accionDelEquipo} personaId={personaId} alResponder={recargarRutinas} />
                  </>
                )}
                <section className="panel hoy-principal">
                  <QueTeToca lectura={lectura} proyectoDe={proyectoDe} navegar={navegar} />
                </section>

                <TuAvance avance={avance} />

                <section className="panel hoy-principal" aria-labelledby="tu-espacio-manos">
                  <h2 id="tu-espacio-manos" className="hoy-grupo-titulo">En tus manos <span className="tnum">{espacio.productos.length}</span></h2>
                  {espacio.productos.length === 0 ? (
                    <p className="hoy-vacio">No tienes productos abiertos.</p>
                  ) : (
                    <ul className="hoy-grupo">
                      {espacio.productos.slice(0, verTodo ? undefined : TOPE).map((x) => (
                        <li key={x.id}>
                          <button type="button" className="hoy-fila" onClick={() => navegar?.(x.ruta)}>
                            <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
                            <span className="hoy-fila-texto">
                              <strong>{x.nombre}</strong>
                              <span className="hoy-fila-linea"><ProyectoIdentidad proyecto={proyectoDe(x.proyectoId)} mostrarCodigo={false} /></span>
                            </span>
                            <MarcaEstado tono={x.estado.tono} className="hoy-fila-plazo">{x.estado.texto}</MarcaEstado>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {espacio.productos.length > TOPE && !verTodo && (
                    <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => setVerTodo(true)}>Ver los {espacio.productos.length}</button>
                  )}
                </section>
              </div>

              <aside className="panel hoy-agenda" aria-labelledby="tu-espacio-cronograma">
                <h2 id="tu-espacio-cronograma" className="hoy-grupo-titulo">Tu parte del cronograma</h2>
                {espacio.cronograma.length === 0 ? (
                  <p className="hoy-vacio">Nada tuyo en las próximas dos semanas.</p>
                ) : (
                  <ul>
                    {espacio.cronograma.slice(0, 12).map((a) => {
                      const Icono = a.enCurso ? IconEnCurso : IconPendiente;
                      return (
                        <li key={a.clave}>
                          <button type="button" className="hoy-fila tu-espacio-actividad" onClick={() => navegar?.(a.ruta)}>
                            <Icono className="hoy-fila-icono" aria-hidden="true" />
                            <span className="hoy-fila-texto">
                              <strong>{a.nombre}</strong>
                              <span className="hoy-fila-linea">
                                <ProyectoIdentidad proyecto={proyectoDe(a.proyectoId)} mostrarCodigo={false} />
                                <span><span className="hoy-fila-punto" aria-hidden="true">· </span>{a.texto}</span>
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {espacio.proyectos.length > 0 && (
                  <>
                    <h2 className="hoy-grupo-titulo tu-espacio-proyectos-titulo">Tus proyectos</h2>
                    <ul>
                      {espacio.proyectos.map((g) => (
                        <li key={g.proyecto.id}>
                          <button type="button" className="hoy-fila tu-espacio-actividad" onClick={() => navegar?.(`/proyectos/${encodeURIComponent(g.proyecto.id)}/plan-trabajo`)}>
                            <span className="hoy-fila-texto">
                              <strong><ProyectoIdentidad proyecto={g.proyecto} mostrarCodigo={false} /></strong>
                              <span className="hoy-fila-linea tnum">
                                <span>{g.actividades ? `${g.hechas} de ${g.actividades} ${g.actividades === 1 ? 'actividad hecha' : 'actividades hechas'}` : 'Sin actividades tuyas'}</span>
                                {g.productosAbiertos > 0 && <span>{g.productosAbiertos} {g.productosAbiertos === 1 ? 'producto abierto' : 'productos abiertos'}</span>}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <RitmoSemanal
                  ritmo={ritmoSemanal(data, personaId, hoy)}
                  quien={persona?.nombre}
                  titulo={personaId === (sesion ?? data.ajustes?.miResponsableId) ? 'Tu ritmo semanal' : `Ritmo semanal de ${persona?.nombre ?? 'esta persona'}`}
                  className="tu-espacio-ritmo"
                />
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
