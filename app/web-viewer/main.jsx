import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
// Mismo orden de cascade layers + identidad que la app (src/main.jsx).
import '../src/app/arttracker-identity.css';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '../src/app/arttracker.css';
import '../src/app/astryx-bridge.css';
import '../src/app/dark-theme.css';
import './viewer.css';
import { arttrackerTheme } from '../src/app/arttracker.js';
import { migrarDatos } from '../src/lib/domain.js';
import { ViewerStoreProvider } from '../src/lib/store.jsx';
import Gantt from '../src/modules/proyectos/Gantt.jsx';

const noop = () => {};

function temaInicial() {
  try {
    const guardado = window.localStorage.getItem('arttracker:tema');
    if (guardado === 'light' || guardado === 'dark') return guardado;
  } catch { /* almacenamiento no disponible */ }
  // Por defecto claro (no seguir el modo oscuro del SO); si el usuario elige
  // un tema, su preferencia queda guardada y manda en visitas posteriores.
  return 'light';
}

function Estado({ children }) {
  return (
    <div className="viewer-estado" role="status">
      <span className="viewer-mark" aria-hidden="true">R</span>
      <p>{children}</p>
    </div>
  );
}

function Visor() {
  const [snapshot, setSnapshot] = React.useState(null);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    let activo = true;
    fetch(`${import.meta.env.BASE_URL}snapshot.json`, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => { if (activo) setSnapshot(migrarDatos(data)); })
      .catch((e) => { if (activo) setError(String(e?.message ?? e)); });
    return () => { activo = false; };
  }, []);

  if (error) return <Estado>No se pudo cargar el cronograma publicado ({error}).</Estado>;
  if (!snapshot) return <Estado>Cargando la línea de tiempo…</Estado>;

  return (
    // El Gantt lee y escribe su enfoque en la URL (useSearchParams): sin un
    // router el visor se caía al cargar. En memoria, para no tocar la URL.
    <MemoryRouter>
    <ViewerStoreProvider data={snapshot}>
      <div className="viewer-shell">
        <header className="viewer-topbar">
          <span className="viewer-mark" aria-hidden="true">R</span>
          <div>
            <span className="viewer-eyebrow">ArtTracker · publicado</span>
            <strong>Línea de tiempo de la cartera</strong>
          </div>
        </header>
        <div className="viewer-canvas es-workbench">
          <Gantt
            data={snapshot}
            proyecto={null}
            alcance="todos"
            readOnly
            mostrarRail={false}
            onSeleccionarProyecto={noop}
            onCambiarAlcance={noop}
            onIrAFicha={noop}
            onAbrirEntregables={noop}
          />
        </div>
      </div>
    </ViewerStoreProvider>
    </MemoryRouter>
  );
}

function VisorRoot() {
  const [tema, setTema] = React.useState(temaInicial);
  React.useEffect(() => {
    // El visor es dueño de su tema: fija data-theme en <html> para que los
    // tokens arttracker (dark-theme.css → :root[data-theme="dark"]) cambien junto
    // con el modo de Astryx, sin depender de su sincronización interna.
    document.documentElement.dataset.theme = tema;
    document.documentElement.style.colorScheme = tema;
    try { window.localStorage.setItem('arttracker:tema', tema); } catch { /* almacenamiento no disponible */ }
  }, [tema]);
  return (
    <Theme theme={arttrackerTheme} mode={tema}>
      <LayerProvider toast={{ position: 'bottomEnd', maxVisible: 3, inset: { bottom: 16, end: 16 } }}>
        <button
          type="button"
          className="viewer-tema"
          onClick={() => setTema((t) => (t === 'dark' ? 'light' : 'dark'))}
          aria-label={`Cambiar a tema ${tema === 'dark' ? 'claro' : 'oscuro'}`}
          title={`Cambiar a tema ${tema === 'dark' ? 'claro' : 'oscuro'}`}
        >
          <span className="viewer-tema-icono" aria-hidden="true">{tema === 'dark' ? '☀' : '☾'}</span>
          <span>{tema === 'dark' ? 'Claro' : 'Oscuro'}</span>
        </button>
        <Visor />
      </LayerProvider>
    </Theme>
  );
}

// Fija el tema en <html> antes del primer render (sin destello ni desajuste
// entre el chrome de Astryx y las superficies arttracker).
try {
  const temaArranque = temaInicial();
  document.documentElement.dataset.theme = temaArranque;
  document.documentElement.style.colorScheme = temaArranque;
} catch { /* entorno sin DOM/almacenamiento */ }

createRoot(document.getElementById('root')).render(<React.StrictMode><VisorRoot /></React.StrictMode>);
