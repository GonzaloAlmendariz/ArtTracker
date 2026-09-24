import React from 'react';
import { createRoot } from 'react-dom/client';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
// Orden maestro de cascade layers + identidad de Rumbo (dentro del layer `rumbo`).
// Va PRIMERO para fijar el orden: reset < rumbo < astryx-base < astryx-theme.
import './app/rumbo-identity.css';
// CSS de Astryx (declara sus propios layers reset/astryx-base/astryx-theme).
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
// Tema Rumbo precompilado: elimina la inyección de estilos en runtime y evita
// destellos de primer render sin perder el puente con los tokens congelados.
import './app/rumbo.css';
// Ajustes de convivencia sin layer (última palabra en los pocos puntos de contacto).
import './app/astryx-bridge.css';
import './app/dark-theme.css';
// Primitivas de formulario compartidas entre módulos: deben cargarse siempre,
// no depender de qué chunk de módulo se montó primero.
import './app/formularios.css';
// Superficie de redacción compartida por Bitácora y Reunión semanal, por el
// mismo motivo: son chunks distintos y ninguno puede ser dueño de la hoja.
import './app/editor-rico.css';
import { rumboTheme } from './app/rumbo.js';
import App from './app/App.jsx';

const THEME_STORAGE_KEY = 'rumbo:tema';
function temaInicial() {
  try {
    const guardado = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (guardado === 'light' || guardado === 'dark') return guardado;
  } catch { /* almacenamiento no disponible */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

if (window.rumbo?.platform === 'win32') {
  document.documentElement.dataset.platform = 'windows';
}

function RumboRoot() {
  const [tema, setTema] = React.useState(temaInicial);
  React.useEffect(() => {
    try { window.localStorage.setItem(THEME_STORAGE_KEY, tema); } catch { /* almacenamiento no disponible */ }
  }, [tema]);
  return (
    <Theme theme={rumboTheme} mode={tema}>
      <LayerProvider toast={{ position: 'bottomEnd', maxVisible: 3, inset: { bottom: 16, end: 16 } }}>
        <App tema={tema} onCambiarTema={setTema} />
      </LayerProvider>
    </Theme>
  );
}

createRoot(document.getElementById('root')).render(<React.StrictMode><RumboRoot /></React.StrictMode>);
