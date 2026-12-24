import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FilaProyecto } from './CambiarProyecto.jsx';
import {
  IconAjustes, IconBuscar, IconCerrar, IconEquipo, IconPanelLateral, IconProyectos, IconSecBitacora, IconTema,
} from '../lib/icons.js';
import {
  atajosDelPanel, cambiarDeProyecto, cifrasDelPanel, gruposFueraDeBarra, herramientasDelPanel, proyectosDelPanel,
} from '../lib/barra-telefono.js';

const ICONO_HERRAMIENTA = { personas: IconEquipo };
const ICONO_ATAJO = { nota: IconSecBitacora };

// Arriba en el teléfono, como Drive (dueño, 13 dic 2026): el botón del panel
// lateral, el buscador como una barra («Buscar en ArtTracker») y Ajustes.
// El panel no repite (dueño, 13 dic): los grupos ya están en la barra de
// abajo y sus secciones arriba como pestañas. Como el cajón de FlowTracker,
// lleva solo lo que no tiene otro camino: los proyectos para saltar de uno a
// otro y las herramientas para consultar. Bajo 768 px; en escritorio no se
// dibuja (CSS).
export default function BarraSuperior({
  proyectos: objeto, esperas = 0, soloLectura = false, onBuscar, onAjustes, onPersonas, tema = 'light', onCambiarTema,
  grupos = [], grupoActivoId = null, iconosGrupo = {},
}) {
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const dialogoRef = useRef(null);

  // <dialog> nativo: deja el resto inerte, cierra con Escape y devuelve el
  // foco al botón que lo abrió.
  useEffect(() => {
    const d = dialogoRef.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal?.();
    else if (!abierto && d.open) d.close();
  }, [abierto]);

  // Volver atrás cambia la pantalla de debajo: el panel no queda encima de otra.
  const { pathname } = useLocation();
  useEffect(() => { setAbierto(false); }, [pathname]);

  const cerrarY = (accion) => () => { setAbierto(false); accion?.(); };
  const { fijados, activos, frentes } = objeto ? proyectosDelPanel(objeto) : { fijados: [], activos: [], frentes: [] };
  const { abierto: actual, otros } = objeto ? cambiarDeProyecto(objeto) : { abierto: null, otros: [] };
  const herramientas = herramientasDelPanel({ conPersonas: Boolean(onPersonas) });
  const accionDe = { personas: onPersonas };
  const abiertoId = objeto?.proyecto?.id ?? null;
  const todos = objeto?.proyectos ?? [];
  const cifras = cifrasDelPanel({ proyectos: todos, esperas });
  const atajos = atajosDelPanel({ soloLectura });
  const masGrupos = gruposFueraDeBarra(grupos, grupoActivoId);
  const publicacion = typeof __PUBLICACION__ === 'undefined' ? null : __PUBLICACION__;

  const filaProyecto = (p) => (
    <FilaProyecto key={p.id} proyecto={p} actual={p.id === abiertoId} onElegir={cerrarY(() => objeto.onSeleccionar(p.id))} />
  );

  return (
    <div className="barra-superior">
      <button type="button" className="barra-superior-boton" aria-label="Abrir el panel" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <IconPanelLateral aria-hidden="true" />
      </button>
      <button type="button" className="barra-superior-buscar" onClick={onBuscar}>
        <IconBuscar aria-hidden="true" />
        <span>Buscar en ArtTracker</span>
      </button>
      <button type="button" className="barra-superior-boton" aria-label="Ajustes" onClick={onAjustes}>
        <IconAjustes aria-hidden="true" />
      </button>
      <dialog
        ref={dialogoRef}
        className="panel-lateral"
        aria-label="Más de ArtTracker"
        onClose={() => setAbierto(false)}
        onClick={(e) => { if (e.target === e.currentTarget) setAbierto(false); }}
      >
        {abierto && (
          <div className="panel-lateral-hoja">
            <header className="panel-lateral-cabeza">
              <div className="panel-lateral-titulo">
                <strong>ArtTracker</strong>
                <button type="button" className="barra-superior-boton" aria-label="Cerrar el panel" onClick={() => setAbierto(false)}>
                  <IconCerrar aria-hidden="true" />
                </button>
              </div>
              <dl className="panel-lateral-cifras">
                {cifras.map((c) => (
                  <div key={c.id}>
                    <dt>{c.texto}</dt>
                    <dd className="tnum">{c.valor}</dd>
                  </div>
                ))}
              </dl>
            </header>
            <nav className="panel-lateral-lista" aria-label="Más de ArtTracker">
              {masGrupos.length > 0 && (
                <section className="panel-lateral-grupo" aria-label="Más secciones">
                  {masGrupos.map((g) => {
                    const Icon = iconosGrupo[g.id];
                    return (
                      <button key={g.id} type="button" className={`panel-lateral-fila ${g.activo ? 'is-actual' : ''}`.trim()} aria-current={g.activo ? 'page' : undefined} onClick={cerrarY(() => navigate(g.to))}>
                        <span className="panel-lateral-icono">{Icon && <Icon aria-hidden="true" />}</span>
                        <span className="panel-lateral-texto"><strong>{g.titulo}</strong></span>
                      </button>
                    );
                  })}
                </section>
              )}
              {(actual || otros.length > 0) && (
                <section className="panel-lateral-grupo" aria-label="Proyectos">
                  {/* Como la C de escritorio: el abierto arriba y los demás en
                      «Cambiar a», con el último visitado primero. */}
                  {actual ? (
                    <>
                      <h3>Proyecto abierto</h3>
                      {filaProyecto(actual)}
                      {otros.length > 0 && <h3>Cambiar a</h3>}
                      {otros.map(filaProyecto)}
                    </>
                  ) : (
                    <>
                      {fijados.length > 0 && <h3>Fijados</h3>}
                      {fijados.map(filaProyecto)}
                      {activos.length > 0 && <h3>{fijados.length > 0 ? 'Activos' : 'Proyectos'}</h3>}
                      {activos.map(filaProyecto)}
                      {frentes.length > 0 && <h3>Trabajo interno</h3>}
                      {frentes.map(filaProyecto)}
                    </>
                  )}
                  {/* La lista tiene tope: al final, el camino a todos. */}
                  <button type="button" className="panel-lateral-fila" onClick={cerrarY(() => navigate('/panorama/vista-general'))}>
                    <span className="panel-lateral-icono"><IconProyectos aria-hidden="true" /></span>
                    <span className="panel-lateral-texto">
                      <strong>Todos los proyectos</strong>
                      <small className="tnum">{todos.length === 1 ? '1 en total' : `${todos.length} en total`}</small>
                    </span>
                  </button>
                </section>
              )}
              {atajos.length > 0 && (
                <section className="panel-lateral-grupo" aria-label="Atajos">
                  <h3>Atajos</h3>
                  {atajos.map((a) => {
                    const Icon = ICONO_ATAJO[a.id];
                    return (
                      <button key={a.id} type="button" className="panel-lateral-fila" onClick={cerrarY(() => navigate(a.to))}>
                        <span className="panel-lateral-icono">{Icon && <Icon aria-hidden="true" />}</span>
                        <span className="panel-lateral-texto"><strong>{a.titulo}</strong><small>{a.detalle}</small></span>
                      </button>
                    );
                  })}
                </section>
              )}
              {herramientas.length > 0 && (
              <section className="panel-lateral-grupo" aria-label="Herramientas">
                <h3>Herramientas</h3>
                {herramientas.map((h) => {
                  const Icon = ICONO_HERRAMIENTA[h.id];
                  return (
                    <button key={h.id} type="button" className="panel-lateral-fila" onClick={cerrarY(accionDe[h.id])}>
                      <span className="panel-lateral-icono"><Icon aria-hidden="true" /></span>
                      <span className="panel-lateral-texto"><strong>{h.titulo}</strong>{h.detalle && <small>{h.detalle}</small>}</span>
                    </button>
                  );
                })}
              </section>
              )}
            </nav>
            <footer className="panel-lateral-pie">
              <button type="button" role="switch" aria-checked={tema === 'dark'} className="panel-lateral-fila" onClick={onCambiarTema}>
                <span className="panel-lateral-icono"><IconTema aria-hidden="true" /></span>
                <span className="panel-lateral-texto"><strong>Modo oscuro</strong></span>
                <span className="panel-lateral-interruptor" aria-hidden="true" />
              </button>
              {publicacion?.fecha && (
                <p className="panel-lateral-version">
                  Publicado {publicacion.fecha}{publicacion.commit ? ` (${publicacion.commit})` : ''}
                </p>
              )}
            </footer>
          </div>
        )}
      </dialog>
    </div>
  );
}
