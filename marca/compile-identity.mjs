#!/usr/bin/env node
// Compilador determinista de la identidad ArtTracker.
// Lee marca/identity.json (read-only) y emite derivados generados:
//   {base}/identity/  tokens.css, brand/*.svg, identity-reference.md, generation-manifest.json
//   {base}/logo/      suite de producción (10 SVG) + contact-sheet.html
//   {base}/tokens/    tokens.css espejo para piezas externas
// Generator: arttracker-identity-compiler v1.3.0
// Uso: node marca/compile-identity.mjs [baseOutputRoot]  (default: marca/)
// Determinismo: sin timestamps, sin paths absolutos, precisión numérica fija,
// orden de llaves estable. Doble corrida => bytes idénticos.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const GENERATOR = 'arttracker-identity-compiler';
const GENERATOR_VERSION = '1.3.0';
const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = dirname(here);
const manifestPath = join(here, 'identity.json');
const baseRoot = process.argv[2] ? process.argv[2] : here;
const outRoot = join(baseRoot, 'identity');

const raw = readFileSync(manifestPath, 'utf8');
const m = JSON.parse(raw);
if (m.identity.status !== 'frozen') {
  console.error(`ABORT: identity.status=${m.identity.status}, se requiere frozen`);
  process.exit(1);
}
const inputDigest = 'sha256:' + createHash('sha256').update(raw).digest('hex');

const tokens = Object.fromEntries(m.foundations.color.tokens.map(t => [t.name, t]));
const ext = m.extensions.arttracker;
const colorMeta = ext.color_metadata;
const hex = n => tokens[n].value;
const rgb = h => {
  const c = h.replace('#', '');
  return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)).join(',');
};
const primaryRgb = rgb(hex('primary'));
const a = ext.interaction_alphas;

// ---------- tokens.css ----------
const seq = colorMeta.data_sequence.map(hex);
const mods = ext.module_spectrum;
const mo = ext.motion_tokens;
const pageFrameRule = m.systems.motion.rules.find(rule => rule.startsWith('Firma PageFrame'));
const pageFrameMatch = pageFrameRule?.match(/cuerpo (\d+)ms \/ header (\d+)ms \/ toolbar (\d+)ms/);
const brandMotionRule = m.systems.motion.rules.find(rule => rule.startsWith('Firma de arranque del isotipo'));
const brandMotionMatch = brandMotionRule?.match(/stagger (\d+)ms/);
if (!pageFrameMatch || !brandMotionMatch) {
  throw new Error('systems.motion no expone las firmas PageFrame/isotipo requeridas por el compilador');
}
const motionSignatures = {
  routeBody: Number(pageFrameMatch[1]),
  routeHeader: Number(pageFrameMatch[2]),
  routeToolbar: Number(pageFrameMatch[3]),
  stagger: Number(brandMotionMatch[1]),
};
const css = `/* GENERATED — no editar a mano.
 * Fuente canónica: marca/identity.json
 * identity: ${m.identity.id} v${m.identity.version} (${m.identity.status})
 * manifest_hash: ${m.identity.manifest_hash}
 * generator: ${GENERATOR} v${GENERATOR_VERSION}
 */
:root {
  /* Superficies (Papel de Bordo → Marea Baja) */
  --surface-paper: ${hex('surface-paper')};
  --surface-ice: ${hex('surface-ice')};
  --surface-mist: ${hex('surface-mist')};
  --surface-canvas: ${hex('surface-canvas')};
  --surface-deep: ${hex('surface-deep')};
  --border: ${hex('border')};
  --border-strong: ${hex('border-strong')};

  /* Tintas */
  --ink: ${hex('ink')};
  --ink-secondary: ${hex('ink-secondary')};
  --ink-tertiary: ${hex('ink-tertiary')};

  /* Marca */
  --primary: ${hex('primary')};
  --primary-rgb: ${primaryRgb};
  --primary-deep: ${hex('primary-deep')};
  --signal: ${hex('signal')};

  /* Alphas de interacción sobre el primario */
  --primary-soft: rgba(${primaryRgb},${a.soft});
  --primary-border: rgba(${primaryRgb},${a.border});
  --focus-ring: rgba(${primaryRgb},${a.focus});
  --selection-ring: rgba(${primaryRgb},${a.ring});
  --info-bg: ${hex('status-info-bg')};

  /* Semánticos (triadas bg/fg) */
  --success: ${hex('status-success')};
  --success-bg: ${hex('status-success-bg')};
  --success-fg: ${hex('status-success-fg')};
  --warn: ${hex('status-warn')};
  --warn-bg: ${hex('status-warn-bg')};
  --warn-fg: ${hex('status-warn-fg')};
  --danger: ${hex('status-danger')};
  --danger-bg: ${hex('status-danger-bg')};
  --danger-fg: ${hex('status-danger-fg')};
  --info: ${hex('status-info')};
  --info-fg: ${hex('status-info')};

  /* Tipos de nota de la bitácora (v1.4): Observación usa --info */
  --tipo-decision: ${hex('note-decision')};
  --tipo-reporte: ${hex('note-report')};

  /* Datos */
  --data-primary: ${hex('data-primary')};
  --data-bright: ${hex('data-bright')};
  --data-success: ${hex('data-success')};
  --data-warn: ${hex('data-warn')};
  --data-danger: ${hex('data-danger')};
  --data-neutral: ${hex('data-neutral')};
  --seq-1: ${seq[0]};
  --seq-2: ${seq[1]};
  --seq-3: ${seq[2]};
  --seq-4: ${seq[3]};

  /* Espectro modular (el acento entra reasignando --module-accent por scope) */
${Object.entries(mods).map(([slug, v]) => {
  const r = rgb(v.accent);
  return `  --module-${slug}: ${v.accent};\n  --module-${slug}-soft: rgba(${r},${a.module_soft});\n  --module-${slug}-border: rgba(${r},${a.module_border});`;
}).join('\n')}

  /* Sombra fría — dos niveles (v1.3): e1 en flujo, e2 lo que se superpone.
     Los seis nombres de v1.2 quedan como alias. */
  --shadow-e1: 0 1px 2px rgba(${primaryRgb},0.05);
  --shadow-e2: 0 1px 3px rgba(15,23,42,0.06), 0 12px 32px rgba(15,23,42,0.12);
  --shadow-low: var(--shadow-e1);
  --shadow-soft: var(--shadow-e1);
  --shadow-raised: var(--shadow-e1);
  --shadow-med: var(--shadow-e2);
  --shadow-high: var(--shadow-e2);
  --shadow-popover: var(--shadow-e2);

  /* Materiales (solo navegación y capas de comando) */
  --material-base: color-mix(in srgb, var(--surface-paper) 82%, transparent);
  --material-strong: color-mix(in srgb, var(--surface-paper) 92%, transparent);
  --material-chrome: color-mix(in srgb, #fff 74%, transparent);
  --material-border: color-mix(in srgb, var(--primary-border) 78%, var(--border));
  --material-shadow: inset 0 1px 0 rgba(255,255,255,0.72), 0 8px 24px rgba(${primaryRgb},0.07);
  --blur-1: 10px;
  --blur-2: 14px;
  --blur-3: 18px;

  /* Geometría */
  /* Radios (v1.3): interior 6 · control 8 · hoja 12 · capa 16 · círculo */
  --radius-control: 8px;
  --radius-card: 12px;
  --radius-panel: 12px;
  --radius-overlay: 16px;
  --radius-pill: 999px;
  --h-control: 28px;
  --h-cta: 36px;
  --sidebar-w: 208px;
  --sidebar-w-collapsed: 56px;
  --content-margin: 12px;
  --content-gutter: 12px;
  --h-nav-item: 34px;
  --h-subnav-item: 29px;
  --active-rail-w: 3px;
  --rail-w: var(--sidebar-w); /* alias de migración; retirar tras v1.2 */

  /* Espaciado canónico (base 4) */
  --grid-unit: 4px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-7: 32px; --space-8: 40px; --space-9: 48px;

  /* Alias de una migración para consumidores v1.1 */
  --sp-1: var(--space-1); --sp-2: var(--space-2); --sp-3: var(--space-3);
  --sp-4: var(--space-4); --sp-5: var(--space-5); --sp-6: var(--space-6);
  --sp-8: var(--space-7); --sp-10: var(--space-8); --sp-12: var(--space-9);

  /* Tipografía — voz nativa */
  --font-ui: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  --font-data: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --text-display: 28px;
  --text-title: 22px;
  --text-section: 17px;
  --text-body: 15px;
  --text-note: 13px;
  --text-caption: 12px;
  --text-micro: 11px;
  --text-kpi: 21px;
  --text-kpi-label: 11px;
  /* Una voz (v1.3): tres pesos */
  --weight-regular: 400;
  --weight-medium: 500;
  --weight-strong: 600;
  --control-weight: 500;

  /* Motion (v1.3): rápido · medio · lento; el resto son alias */
  --mov-rapido: ${mo.fast}ms;
  --mov-medio: ${mo.base}ms;
  --mov-lento: ${mo.panel}ms;
  --dur-press: ${mo.press}ms;
  --dur-fast: ${mo.fast}ms;
  --dur-base: ${mo.base}ms;
  --dur-panel: ${mo.panel}ms;
  --dur-slow: ${mo.slow}ms;
  --dur-route-header: ${motionSignatures.routeHeader}ms;
  --dur-route-toolbar: ${motionSignatures.routeToolbar}ms;
  --dur-route-body: ${motionSignatures.routeBody}ms;
  --dur-stagger: ${motionSignatures.stagger}ms;
  --ease-out: ${mo.easing_salida};
  --ease-std: ${mo.easing_estandar};
  --ease-drawer: ${mo.easing_drawer};
  --ease-productive: ${mo.easing_productivo};
  --ease-inout: ${mo.easing_inout};
  --ease-arrive: ${mo.easing_llegada};
  --dur-stagger-rail: ${mo.riel_stagger}ms;
  --dur-rail-offset: ${mo.riel_desfase}ms;
  --dur-label-offset: ${mo.riel_desfase_texto}ms;
  --dur-pop: ${mo.pop}ms;
}

:root[data-platform="windows"] {
  --control-weight: 600;
}
`;

// ---------- suite de marca SVG ----------
// Geometría congelada (systems.brand, D24 «Cascada», afinada 2026-09-27):
// retícula 64, squircle rx 24% = 15.36; tres barras de cronograma de alto 8 y
// extremos redondos (micro, macro y tramo en curso, blanco al 55/80/100%)
// escalonadas hacia arriba a la derecha sobre la retícula de 4, y un hito:
// rombo de lado 8 (radio 1.5) centrado en (50,20), separado de la barra
// superior. La figura queda centrada ópticamente en el squircle. Los blancos
// translúcidos cuentan como una sola tinta.
const fix = n => Number(n.toFixed(2));
const cascada = Object.freeze([
  { x: 8, y: 40, w: 20, opacidad: 0.55 },
  { x: 16, y: 28, w: 20, opacidad: 0.8 },
  { x: 26, y: 16, w: 16, opacidad: 1 },
]);
const altoBarra = 8;
const hitoCentro = { x: 50, y: 20 };
const hito = { lado: 8, r: 1.5, x: fix(hitoCentro.x - 4), y: fix(hitoCentro.y - 4) };
const figure = (ink) => [
  ...cascada.map(({ x, y, w, opacidad }) => `  <rect x="${x}" y="${y}" width="${w}" height="${altoBarra}" rx="${altoBarra / 2}" fill="${ink}"${opacidad < 1 ? ` opacity="${opacidad}"` : ''}/>`),
  `  <rect x="${hito.x}" y="${hito.y}" width="${hito.lado}" height="${hito.lado}" rx="${hito.r}" transform="rotate(45 ${hitoCentro.x} ${hitoCentro.y})" fill="${ink}"/>`,
].join('\n');

const svgHead = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img">`;
const isotipo = `${svgHead}
  <title>ArtTracker</title>
  <rect width="64" height="64" rx="15.36" fill="${hex('primary')}"/>
${figure('#FFFFFF')}
</svg>
`;
const appicon = `${svgHead}
  <title>ArtTracker — app icon</title>
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${hex('primary-deep')}"/>
      <stop offset="1" stop-color="${hex('primary')}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="15.36" fill="url(#g)"/>
${figure('#FFFFFF')}
</svg>
`;
const isotipoMono = `${svgHead}
  <title>ArtTracker — mono</title>
${figure('currentColor')}
</svg>
`;
const isotipoOscuro = `${svgHead}
  <title>ArtTracker — sobre fondo oscuro</title>
  <rect width="64" height="64" rx="15.36" fill="#FFFFFF"/>
${figure(hex('primary'))}
</svg>
`;

// ---------- identity-reference.md ----------
const reference = `<!-- GENERATED — no editar a mano. Fuente: marca/identity.json -->
# ArtTracker — referencia de identidad compilada

- identity: **${m.identity.name}** v${m.identity.version} (${m.identity.status})
- manifest_hash: \`${m.identity.manifest_hash}\`
- generator: ${GENERATOR} v${GENERATOR_VERSION}

## Paleta

| Token | Valor | Alias |
| --- | --- | --- |
${m.foundations.color.tokens.filter(t => typeof t.value === 'string').map(t => `| ${t.name} | \`${t.value}\` | ${colorMeta.aliases[t.name] ?? ''} |`).join('\n')}
| data-sequential | \`${seq.join(' → ')}\` | intensidad del primario |

## Espectro modular

| Módulo | Acento | Alias |
| --- | --- | --- |
${Object.entries(mods).map(([slug, v]) => `| ${v.title} (${slug}) | \`${v.accent}\` | ${v.alias ?? '—'} |`).join('\n')}

## Contratos clave

- Motion: press ${mo.press} · fast ${mo.fast} · base ${mo.base} · panel ${mo.panel} · slow ${mo.slow} (ms); PageFrame ${motionSignatures.routeHeader}/${motionSignatures.routeToolbar}/${motionSignatures.routeBody}ms; stagger ${motionSignatures.stagger}ms; tope 420ms; easing de salida dominante \`${mo.easing_salida}\`; reduced-motion obligatorio.
- Geometría: radios 10/14/16/20/999; control 28, CTA 36; switch 44×24 knob 18; sidebar 208/56; margen y gutter 12.
- Armonía: espacio canónico 4/8/12/16/20/24/32/40/48; tipografía 28/22/17/15/13/12/11 más pines KPI 21/9.5.
- KPI discreto: 21px/900 tabular-nums, etiqueta 9.5px/900 MAYÚSCULAS, hairline 2px.
- Bitácora: hairline izquierda 4px por tipo — avance=success · dificultad=warn · observación=info · decisión=signal.
- Carga: secuencial del primario; sobrecarga real (>5 días/semana) = danger.
- La metáfora náutica vive en nombres de módulo y momentos de marca; labels operativos literales.

La autoridad canónica es \`marca/identity.json\`; este archivo es un derivado.
`;

// ---------- suite de producción (logo/) ----------
// Wordmark: stack del sistema, 800/−0.01em (systems.brand). El SVG usa <text>:
// requiere la fuente del OS al rasterizar (decisión de voz nativa, sin webfonts).
const fontStack = `-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif`;
const wordmarkText = (fill, x = 0, y = 46, size = 40) =>
  `<text x="${x}" y="${y}" font-family="${fontStack}" font-size="${size}" font-weight="800" letter-spacing="-0.01em" fill="${fill}">ArtTracker</text>`;
const svgBox = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img">
  <title>${title}</title>
${body}
</svg>
`;
const isotipoGroup = (x, y, escala) =>
  `  <g transform="translate(${x},${y}) scale(${escala})">
    <rect width="64" height="64" rx="15.36" fill="${hex('primary')}"/>
${figure('#FFFFFF').split('\n').map(l => '  ' + l).join('\n')}
  </g>`;
const wordmark = svgBox(220, 64, 'ArtTracker — wordmark', `  ${wordmarkText(hex('primary'), 2)}`);
const wordmarkBlanco = svgBox(220, 64, 'ArtTracker — wordmark blanco', `  ${wordmarkText('#FFFFFF', 2)}`);
const lockupH = svgBox(300, 64, 'ArtTracker — lockup horizontal', `${isotipoGroup(0, 0, 1)}\n  ${wordmarkText(hex('primary'), 80)}`);
const lockupHOscuro = svgBox(300, 64, 'ArtTracker — lockup horizontal sobre fondo oscuro', `${isotipoGroup(0, 0, 1)}\n  ${wordmarkText('#FFFFFF', 80)}`);
const lockupV = svgBox(200, 128, 'ArtTracker — lockup vertical', `${isotipoGroup(68, 0, 1)}\n  ${wordmarkText(hex('primary'), 12, 108, 34)}`);
const lockupVOscuro = svgBox(200, 128, 'ArtTracker — lockup vertical sobre fondo oscuro', `${isotipoGroup(68, 0, 1)}\n  ${wordmarkText('#FFFFFF', 12, 108, 34)}`);

const logoFiles = [
  ['isotipo.svg', isotipo, 'Isotipo — uso general sobre fondos claros'],
  ['isotipo-oscuro.svg', isotipoOscuro, 'Isotipo para fondos oscuros (squircle blanco)'],
  ['isotipo-mono.svg', isotipoMono, 'Mono — hereda currentColor, sin contenedor'],
  ['appicon.svg', appicon, 'App icon — único uso del gradiente'],
  ['wordmark.svg', wordmark, 'Wordmark en Petróleo (fuente del OS)'],
  ['wordmark-blanco.svg', wordmarkBlanco, 'Wordmark blanco para fondos oscuros'],
  ['lockup-horizontal.svg', lockupH, 'Lockup horizontal — claro'],
  ['lockup-horizontal-oscuro.svg', lockupHOscuro, 'Lockup horizontal — fondos oscuros'],
  ['lockup-vertical.svg', lockupV, 'Lockup vertical — claro'],
  ['lockup-vertical-oscuro.svg', lockupVOscuro, 'Lockup vertical — fondos oscuros'],
];
const contactSheet = `<!-- GENERATED — no editar a mano. Fuente: marca/identity.json v${m.identity.version} · ${GENERATOR} v${GENERATOR_VERSION} -->
<!doctype html>
<html lang="es-PE"><head><meta charset="utf-8"><title>ArtTracker — contact sheet de marca</title>
<style>
  body { font-family: ${fontStack}; margin: 0; padding: 32px; background: ${hex('surface-mist')}; color: ${hex('ink')}; }
  h1 { font-size: 22px; font-weight: 600; } p.meta { color: ${hex('ink-secondary')}; font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; margin-top: 24px; }
  figure { margin: 0; border: 1px solid ${hex('border')}; border-radius: 12px; background: #fff; overflow: hidden; }
  .muestra { display: grid; grid-template-columns: 1fr 1fr; }
  .muestra > div { display: grid; place-items: center; padding: 24px; min-height: 120px; }
  .claro { background: #fff; } .oscuro { background: ${hex('primary')}; }
  img { max-width: 82%; max-height: 96px; }
  figcaption { padding: 10px 14px; font-size: 12.5px; border-top: 1px solid ${hex('border')}; }
  figcaption code { font-family: ui-monospace, Menlo, monospace; font-size: 11px; color: ${hex('ink-secondary')}; display: block; }
</style></head><body>
<h1>ArtTracker — suite de marca (producción)</h1>
<p class="meta">identity v${m.identity.version} · ${m.identity.manifest_hash} · clearspace: ¼ de la altura del isotipo · dos tintas máximo · toda reproducción parte de estos SVG</p>
<div class="grid">
${logoFiles.map(([f, , nota]) => `  <figure><div class="muestra"><div class="claro"><img src="./${f}" alt="${f}"></div><div class="oscuro"><img src="./${f}" alt=""></div></div><figcaption>${nota}<code>${f}</code></figcaption></figure>`).join('\n')}
</div>
</body></html>
`;

// ---------- espejo de tokens para piezas externas ----------
const tokensExterno = css.replace(
  '/* GENERATED — no editar a mano.',
  '/* GENERATED — espejo para piezas externas (PDF, HTML embebido, plantillas)\n * que no ven el bundle de la app. Misma fuente canónica; sincronía por recompilación.'
);

// ---------- escribir + manifest de generación ----------
mkdirSync(join(outRoot, 'brand'), { recursive: true });
mkdirSync(join(baseRoot, 'logo'), { recursive: true });
mkdirSync(join(baseRoot, 'tokens'), { recursive: true });
const artifacts = [
  { id: 'tokens-css', path: 'identity/tokens.css', media: 'text/css', source: ['foundations.color', 'foundations.geometry', 'foundations.spacing', 'foundations.elevation', 'foundations.focus', 'systems.motion', 'architecture.surfaces', 'extensions.arttracker'], content: css },
  { id: 'brand-isotipo', path: 'identity/brand/isotipo.svg', media: 'image/svg+xml', source: ['systems.brand'], content: isotipo },
  { id: 'brand-appicon', path: 'identity/brand/appicon.svg', media: 'image/svg+xml', source: ['systems.brand'], content: appicon },
  { id: 'brand-isotipo-mono', path: 'identity/brand/isotipo-mono.svg', media: 'image/svg+xml', source: ['systems.brand'], content: isotipoMono },
  { id: 'brand-isotipo-oscuro', path: 'identity/brand/isotipo-oscuro.svg', media: 'image/svg+xml', source: ['systems.brand'], content: isotipoOscuro },
  { id: 'identity-reference', path: 'identity/identity-reference.md', media: 'text/markdown', source: ['*'], content: reference },
  ...logoFiles.map(([f, content]) => ({
    id: `logo-${f.replace('.svg', '')}`, path: `logo/${f}`, media: 'image/svg+xml', source: ['systems.brand'], content,
  })),
  { id: 'logo-contact-sheet', path: 'logo/contact-sheet.html', media: 'text/html', source: ['systems.brand', 'foundations.color'], content: contactSheet },
  { id: 'tokens-espejo-externo', path: 'tokens/tokens.css', media: 'text/css', source: ['foundations.color', 'systems.motion', 'extensions.arttracker'], content: tokensExterno },
];
const entries = artifacts.map(art => {
  writeFileSync(join(baseRoot, art.path), art.content);
  return {
    artifact_id: art.id,
    path: art.path,
    media_type: art.media,
    source_fields: art.source,
    template_version: GENERATOR_VERSION,
    ownership: 'generated',
    bytes: Buffer.byteLength(art.content),
    digest: 'sha256:' + createHash('sha256').update(art.content).digest('hex'),
    validations: ['exists', 'content-digest-recorded', 'utf8-generated'],
  };
});
const genManifest = JSON.stringify({
  contract_version: '1.0.0',
  generator: GENERATOR,
  generator_version: GENERATOR_VERSION,
  selected_targets: m.outputs.map(output => output.id),
  invocation: 'node marca/compile-identity.mjs [baseOutputRoot]',
  runtime: { node: process.versions.node },
  manifest: {
    path: 'marca/identity.json',
    schema_version: m.schema_version,
    identity_id: m.identity.id,
    identity_version: m.identity.version,
    identity_status: m.identity.status,
    manifest_hash: m.identity.manifest_hash,
    input_digest: inputDigest,
  },
  normalized_output_root_policy: 'paths persistidos relativos al output root; sin paths absolutos',
  reproducibility_policy: 'sin timestamps ni paths absolutos en contenido comparado; doble corrida debe ser byte-idéntica',
  result: 'success',
  exceptions: [],
  artifacts: entries,
}, null, 2) + '\n';
writeFileSync(join(outRoot, 'generation-manifest.json'), genManifest);

console.log(`OK ${GENERATOR} v${GENERATOR_VERSION}`);
console.log(`input:  ${relative(projectRoot, manifestPath)} (${inputDigest.slice(0, 23)}…)`);
for (const e of entries) console.log(`  ${e.digest.slice(7, 19)}  ${e.bytes}B  ${e.path}`);
