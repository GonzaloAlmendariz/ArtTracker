import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { ETAPA_ESTUDIO_LABEL, diffDays, fmtCorto, hoyISO } from '../../lib/domain.js';
import { misProyectos } from '../../lib/que-te-toca.js';
import { Cifras, PageHeader } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { IconEntregable } from '../../lib/icons.js';
import FilaMiDia, { useAccionesDeFila } from '../../components/FilaMiDia.jsx';
import TareaDelEquipo from '../../components/TareaDelEquipo.jsx';
import { usePersonaDelEquipo } from '../../lib/use-persona-sesion.js';
import '../puerto/hoy.css';
import './tu-espacio.css';
import './mis-proyectos.css';

const TOPE = 4;
const rutaFicha = (id) => `/proyectos/${encodeURIComponent(id)}/ficha`;

// Mis proyectos (vistas por rol, 16 dic, E2): en la vista del equipo, los
// proyectos en que participa la persona, con lo suyo primero. Sin salud,
// sobrecarga ni «a tu cargo»: eso es lectura de coordinación. Al pie, plegado,
// el trabajo de los demás para ver y comentar (antes «Trabajo del equipo»).
export default function MisProyectos({ navegar }) {
  const { data } = useStore();
  const hoy = hoyISO();
  const personaId = usePersonaDelEquipo(data);
  const { mios, otros } = useMemo(() => misProyectos(data, personaId, hoy), [data, personaId, hoy]);
  const [tarea, setTarea] = useState(null);
  const acciones = useAccionesDeFila(personaId);
  const otrosProductos = otros.reduce((n, g) => n + g.productos.length, 0);

  return (
    <div className="page-frame mis-proyectos-frame">
      <PageHeader
        title="Mis proyectos"
        meta={<Cifras items={[{ valor: mios.length, etiqueta: mios.length === 1 ? 'proyecto' : 'proyectos' }]} />}
      />
      {tarea && <TareaDelEquipo clave={tarea} personaId={personaId} navegar={navegar} onCerrar={() => setTarea(null)} />}
      <div className="page-frame-body es-workbench">
        <div className="mis-proyectos">
          {mios.length === 0 ? (
            <section className="panel hoy-principal"><p className="hoy-vacio">Todavía no participas en un proyecto en marcha.</p></section>
          ) : (
            <ul className="mis-proyectos-lista">
              {mios.map((g) => {
                const dias = g.fechaFinal ? diffDays(hoy, g.fechaFinal) : null;
                return (
                  <li key={g.proyecto.id} className="panel mis-proyectos-tarjeta">
                    <button type="button" className="mis-proyectos-cabeza" onClick={() => navegar?.(rutaFicha(g.proyecto.id))}>
                      <strong><ProyectoIdentidad proyecto={g.proyecto} mostrarCodigo={false} /></strong>
                      <span className="mis-proyectos-meta tnum">
                        {[ETAPA_ESTUDIO_LABEL[g.etapa], g.fechaFinal && (dias === 0 ? 'cierra hoy' : `${dias < 0 ? 'cerraba' : 'cierra'} el ${fmtCorto(g.fechaFinal)}${dias > 0 ? `, en ${dias} ${dias === 1 ? 'día' : 'días'}` : ''}`)].filter(Boolean).join(', ')}
                      </span>
                    </button>
                    {g.tareas.length > 0
                      ? (
                        <ul className="filas-mi-dia">
                          {g.tareas.slice(0, TOPE).map((x) => (
                            <FilaMiDia key={x.clave} data={data} hoy={hoy} item={x} proyecto={g.proyecto} conProyecto={false} navegar={navegar} onTarea={setTarea} entregar acciones={acciones} />
                          ))}
                        </ul>
                      )
                      : <p className="hoy-vacio">Nada pendiente en este proyecto</p>}
                    {g.tareas.length > TOPE && <button type="button" className="btn-quiet hoy-grupo-mas" onClick={() => navegar?.('/equipo/tu-espacio')}>Ver las {g.tareas.length} en Mi día</button>}
                  </li>
                );
              })}
            </ul>
          )}

          {otros.length > 0 && (
            <details className="panel mis-proyectos-otros">
              <summary>Otros proyectos del área <span className="tnum">{otros.length}</span></summary>
              {otros.map((g) => (
                <section key={g.proyecto.id} className="hoy-grupo" aria-label={g.proyecto.nombre}>
                  <div className="hoy-grupo-cabeza">
                    <button type="button" className="mis-proyectos-otro" onClick={() => navegar?.(rutaFicha(g.proyecto.id))}>
                      <ProyectoIdentidad proyecto={g.proyecto} mostrarCodigo={false} />
                    </button>
                    <span className="tnum mis-proyectos-cuenta">{g.productos.length ? `${g.productos.length} ${g.productos.length === 1 ? 'producto abierto' : 'productos abiertos'}` : 'Sin productos abiertos'}</span>
                  </div>
                  {g.productos.length > 0 && (
                    <ul>
                      {g.productos.map((x) => (
                        <li key={x.id}>
                          <button type="button" className="hoy-fila" onClick={() => navegar?.(x.ruta)}>
                            <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
                            <span className="hoy-fila-texto">
                              <strong>{x.nombre}</strong>
                              <span className="hoy-fila-linea">{x.personas.length ? x.personas.join(', ') : 'Sin responsable'}</span>
                            </span>
                            <MarcaEstado tono={x.estado.tono} className="hoy-fila-plazo">{x.estado.texto}</MarcaEstado>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
              {otrosProductos === 0 && <p className="hoy-vacio">Ninguno tiene productos abiertos.</p>}
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
