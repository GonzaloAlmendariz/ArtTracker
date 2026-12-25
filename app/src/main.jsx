import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
// Orden maestro de cascade layers + identidad de ArtTracker (dentro del layer `arttracker`).
// Va PRIMERO para fijar el orden: reset < arttracker < astryx-base < astryx-theme.
import './app/arttracker-identity.css';
// CSS de Astryx (declara sus propios layers reset/astryx-base/astryx-theme).
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
// Tema ArtTracker precompilado: elimina la inyección de estilos en runtime y evita
// destellos de primer render sin perder el puente con los tokens congelados.
import './app/arttracker.css';
// Ajustes de convivencia sin layer (última palabra en los pocos puntos de contacto).
import './app/astryx-bridge.css';
import './app/dark-theme.css';
// Primitivas de formulario compartidas entre módulos: deben cargarse siempre,
// no depender de qué chunk de módulo se montó primero.
import './app/formularios.css';
import './app/casillas.css';
// El contenido de una nota lo leen Bitácora, Reuniones y el editor.
import './app/nota-contenido.css';
// Superficie de redacción compartida por Bitácora y Reunión semanal, por el
// mismo motivo: son chunks distintos y ninguno puede ser dueño de la hoja.
import './app/editor-rico.css';
// Cómo responden los controles al dedo (iPad e iPhone): presión, sin hover
// pegado y área táctil de 44 px. Sin layer, después del tema.
import './app/tacto.css';
// Lo recién agregado llega con una marca y el estado que cambia da un pulso.
import './app/movimiento.css';
// Destacado, cápsulas, filas con tinte: lo visual de Notas para toda la app.
import './app/piezas.css';
import { arttrackerTheme } from './app/arttracker.js';
import App from './app/App.jsx';
import LimiteDeSeccion from './components/LimiteDeSeccion.jsx';
import { instalarSalidaDeGlobos } from './lib/salida-globos.js';
import { instalarSalidaDeDialogos } from './lib/salida-dialogos.js';
import { vigilarPaginaFija } from './lib/pagina-suelta.js';
import { ignorarArchivosFuera } from './lib/archivo-fuera.js';
import { movimientoReducido } from './lib/reacomodo.js';
import { empezarEnPrioridades } from './lib/entrada.js';

// Cada entrada empieza en Hoy › Prioridades; recargar conserva la vista.
empezarEnPrioridades();

// Safari no sabe animar la salida de un globo con CSS: se hace con una copia.
instalarSalidaDeGlobos();
// Los diálogos se cierran con su entrada al revés (copia que sale).
instalarSalidaDeDialogos();
// Al cerrar dos ventanas seguidas, la página quedaba fija.
vigilarPaginaFija();
ignorarArchivosFuera();

const THEME_STORAGE_KEY = 'arttracker:tema';
function temaInicial() {
  try {
    const guardado = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (guardado === 'light' || guardado === 'dark') return guardado;
  } catch { /* almacenamiento no disponible */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

if (window.arttracker?.platform === 'win32') {
  document.documentElement.dataset.platform = 'windows';
}

// De claro a oscuro con un fundido de toda la pantalla: sin él, cada caja
// cambiaba a su propio ritmo. Solo en Chromium (el único con `overlay`): en
// WebKit de prueba esta transición cerró la página, así que en Safari el tema
// cambia como siempre.
const fundirPantalla = (cambio) => {
  if (!document.startViewTransition || !window.CSS?.supports?.('overlay', 'auto') || movimientoReducido()) { cambio(); return; }
  document.startViewTransition(() => {
    document.documentElement.dataset.fundiendoTema = '';
    flushSync(cambio);
  }).finished.finally(() => { delete document.documentElement.dataset.fundiendoTema; });
};

function ArtTrackerRoot() {
  const [tema, setTema] = React.useState(temaInicial);
  React.useEffect(() => {
    try { window.localStorage.setItem(THEME_STORAGE_KEY, tema); } catch { /* almacenamiento no disponible */ }
  }, [tema]);
  const cambiarTema = React.useCallback((nuevo) => fundirPantalla(() => setTema(nuevo)), []);
  return (
    <Theme theme={arttrackerTheme} mode={tema}>
      {/* Abajo a la izquierda, junto al riel: a la derecha tapaba los botones del pie
          de diálogos y paneles de detalle (Guardar, Cancelar). */}
      <LayerProvider toast={{ position: 'bottomStart', maxVisible: 3, inset: { bottom: 0, start: 72 } }}>
        <LimiteDeSeccion deTodaLaApp seccion="ArtTracker">
          <App tema={tema} onCambiarTema={cambiarTema} />
        </LimiteDeSeccion>
      </LayerProvider>
    </Theme>
  );
}

createRoot(document.getElementById('root')).render(<React.StrictMode><ArtTrackerRoot /></React.StrictMode>);
