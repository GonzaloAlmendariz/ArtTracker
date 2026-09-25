/* Puente de tema: viste los componentes de Astryx con la identidad de ArtTracker.
 *
 * NO es una identidad nueva. Es un adaptador delgado: mapea los tokens
 * canónicos de Astryx a las variables CSS ya definidas por ArtTracker
 * (tokens.css, frozen). Al apuntar a var(--...) el tema queda sincronizado
 * con la identidad — si tokens.css cambia, Astryx lo sigue solo.
 *
 * Regla del proyecto: ArtTracker manda; Astryx se adapta, nunca reemplaza.
 * Los patrones firma (command bar, pillbar, KPI band, bitácora) se quedan
 * en CSS propio de ArtTracker. Este tema solo sirve a los componentes Astryx.
 */
import { defineTheme } from '@astryxdesign/core/theme';

// ArtTracker es light-only (el shell corre con overflow:hidden, sin modo oscuro).
// Los tokens de Astryx esperan pares [light, dark]; damos el mismo valor a
// ambos y forzamos mode="light" en <Theme> para no depender del OS.
const same = (v) => [v, v];

export const arttrackerTheme = defineTheme({
  name: 'arttracker',

  // --- Escalas: derivados coherentes cercanos a ArtTracker ---
  color: {
    accent: '#134E4A',      // --primary
    neutralStyle: 'cool',   // superficies frías, como ArtTracker
    contrast: 'standard',
  },
  typography: {
    scale: { base: 15, ratio: 1.2 }, // body 15px, igual que ArtTracker
    body: {
      family: '-apple-system',
      fallbacks: 'BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    },
    code: {
      family: 'ui-monospace',
      fallbacks: 'SFMono-Regular, Menlo, Consolas, monospace',
    },
  },
  radius: { base: 10, multiplier: 1 }, // ancla en --radius-control (10px)
  motion: { fast: 160, medium: 280, ratio: 0.75 }, // --dur-fast / --dur-panel

  // --- Anclas exactas: apuntan a las variables de ArtTracker (fuente de verdad) ---
  tokens: {
    // Marca
    '--color-accent': same('var(--primary)'),
    '--color-accent-muted': same('var(--primary-soft)'),
    '--color-on-accent': same('#FFFFFF'),
    '--color-text-accent': same('var(--primary)'),
    '--color-icon-accent': same('var(--primary)'),

    // Superficies (Papel de Bordo → Marea Baja)
    '--color-background-surface': same('var(--surface-paper)'),
    '--color-background-card': same('var(--surface-paper)'),
    '--color-background-popover': same('var(--surface-paper)'),
    '--color-background-body': same('var(--surface-mist)'),
    '--color-background-muted': same('var(--surface-canvas)'),

    // Tintas
    '--color-text-primary': same('var(--ink)'),
    '--color-text-secondary': same('var(--ink-secondary)'),
    '--color-text-disabled': same('var(--ink-tertiary)'),
    '--color-icon-primary': same('var(--ink)'),
    '--color-icon-secondary': same('var(--ink-secondary)'),

    // Bordes
    '--color-border': same('var(--border)'),
    '--color-border-emphasized': same('var(--border-strong)'),

    // Semánticos (mismas triadas que ArtTracker)
    '--color-success': same('var(--success)'),
    '--color-on-success': same('#FFFFFF'),
    '--color-error': same('var(--danger)'),
    '--color-on-error': same('#FFFFFF'),
    '--color-warning': same('var(--warn)'),

    // Geometría: alinea los contenedores con los radios de ArtTracker
    '--radius-element': 'var(--radius-control)', // botones, inputs
    '--radius-container': 'var(--radius-card)',  // cards
    '--radius-page': 'var(--radius-overlay)',    // overlays/diálogos
    '--radius-inner': 'var(--radius-compact)',
    '--radius-chat': 'calc(var(--grid-module) - 2px)',
    '--radius-full': 'var(--radius-pill)',

    // Tipografía: consume las familias de ArtTracker
    '--font-family-body': 'var(--font-ui)',
    '--font-family-heading': 'var(--font-ui)',
    '--font-family-code': 'var(--font-data)',

    // Motion
    '--duration-fast': 'var(--dur-fast)',
    '--duration-medium': 'var(--dur-panel)',
    '--ease-standard': 'var(--ease-out)',
  },

  // --- Alineación de recetas (hallazgos V2-02 de la re-auditoría) ---
  // El Dialog no consume --radius-page y el Button md mide 32: se alinean por
  // override al contrato de ArtTracker (overlay 20 · toolbar/CTA 36).
  components: {
    dialog: {
      base: { borderRadius: 'var(--radius-overlay)' },
    },
    button: {
      'size:md': { height: 'var(--h-cta)' },
    },
  },
});

export default arttrackerTheme;
