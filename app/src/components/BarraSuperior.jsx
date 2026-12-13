import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IconoProyecto from './IconoProyecto.jsx';
import {
  IconAjustes, IconBuscar, IconCatalogos, IconCerrar, IconEquipo, IconPanelLateral, IconProyectos, IconTema,
} from '../lib/icons.js';
import { herramientasDelPanel, proyectosDelPanel } from '../lib/barra-telefono.js';

const ICONO_HERRAMIENTA = { personas: IconEquipo, catalogos: IconCatalogos };

// Arriba en el teléfono, como Drive (dueño, 13 dic 2026): el botón del panel
// lateral, el buscador como una barra («Buscar en ArtTracker») y Ajustes.
// El panel no repite (dueño, 13 dic): los grupos ya están en la barra de
// abajo y sus secciones arriba como pestañas. Como el cajón de FlowTracker,
// lleva solo lo que no tiene otro camino: los proyectos para saltar de uno a
// otro y las herramientas para consultar. Bajo 768 px; en escritorio no se
// dibuja (CSS).
export default function BarraSuperior({
  proyectos: objeto, onBuscar, onAjustes, onCatalogos, onPersonas, tema = 'light', onCambiarTema,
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

  const cerrarY = (accion) => () => { setAbierto(false); accion?.(); };
  const { fijados, activos } = objeto ? proyectosDelPanel(objeto) : { fijados: [], activos: [] };
  const herramientas = herramientasDelPanel({ conPersonas: Boolean(onPersonas) });
  const accionDe = { personas: onPersonas, catalogos: onCatalogos };
  const abiertoId = objeto?.proyecto?.id ?? null;

  const filaProyecto = (p) => (
    <button
      key={p.id}
      type="button"
      className={`panel-lateral-fila ${p.id === abiertoId ? 'is-actual' : ''}`.trim()}
      aria-current={p.id === abiertoId ? 'page' : undefined}
      onClick={cerrarY(() => objeto.onSeleccionar(p.id))}
    >
      <span className="panel-lateral-icono"><IconoProyecto proyecto={p} size="proyecto" /></span>
      <span className="panel-lateral-texto"><strong>{p.nombre}</strong></span>
    </button>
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
              <strong>ArtTracker</strong>
              <button type="button" className="barra-superior-boton" aria-label="Cerrar el panel" onClick={() => setAbierto(false)}>
                <IconCerrar aria-hidden="true" />
              </button>
            </header>
            <nav className="panel-lateral-lista" aria-label="Más de ArtTracker">
              {(fijados.length > 0 || activos.length > 0) && (
                <section className="panel-lateral-grupo" aria-label="Proyectos">
                  {fijados.length > 0 && <h3>Fijados</h3>}
                  {fijados.map(filaProyecto)}
                  {activos.length > 0 && <h3>{fijados.length > 0 ? 'Activos' : 'Proyectos'}</h3>}
                  {activos.map(filaProyecto)}
                  {/* Dentro de un proyecto, las pestañas de arriba son las del
                      proyecto: volver a la lista no tiene otro camino. */}
                  {abiertoId && (
                    <button type="button" className="panel-lateral-fila" onClick={cerrarY(() => navigate('/panorama/vista-general'))}>
                      <span className="panel-lateral-icono"><IconProyectos aria-hidden="true" /></span>
                      <span className="panel-lateral-texto"><strong>Todos los proyectos</strong></span>
                    </button>
                  )}
                </section>
              )}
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
            </nav>
            <footer className="panel-lateral-pie">
              <button type="button" role="switch" aria-checked={tema === 'dark'} className="panel-lateral-fila" onClick={onCambiarTema}>
                <span className="panel-lateral-icono"><IconTema aria-hidden="true" /></span>
                <span className="panel-lateral-texto"><strong>Modo oscuro</strong></span>
                <span className="panel-lateral-interruptor" aria-hidden="true" />
              </button>
            </footer>
          </div>
        )}
      </dialog>
    </div>
  );
}
