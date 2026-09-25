// Validación suplementaria de ArtTracker. El schema canónico se valida con
// App Identity OS; este script añade contratos locales y contrastes WCAG.
import { readFileSync } from 'node:fs';

const path = process.argv[2];
const m = JSON.parse(readFileSync(path, 'utf8'));
const errors = [];
const warns = [];

// 1. Top-level keys del contrato
const required = ['schema_version','identity','brief','strategy','evidence','decisions','territories','direction','foundations','systems','architecture','platforms','governance','verification','outputs','extensions'];
for (const k of required) if (!(k in m)) errors.push(`Falta llave top-level: ${k}`);
for (const k of Object.keys(m)) if (!required.includes(k)) errors.push(`Llave top-level no contractual: ${k}`);

// 2. Lifecycle y modo
if (!['proposed','approved','frozen','deprecated'].includes(m.identity?.status)) errors.push(`identity.status inválido: ${m.identity?.status}`);
if (!['genesis','evolution','reconstruction'].includes(m.identity?.mode)) errors.push(`identity.mode inválido: ${m.identity?.mode}`);
if (!/^sha256:[0-9a-f]{64}$/.test(m.identity?.manifest_hash ?? '')) errors.push('manifest_hash sin formato sha256:<64 hex>');

// 3. Gates humanos como decisiones
const gates = (m.decisions ?? []).map(d => d.gate);
for (const g of ['brief','territory']) if (!gates.includes(g)) errors.push(`Falta decisión de gate: ${g}`);
if (m.identity?.status === 'frozen' && !gates.includes('freeze')) errors.push('Estado frozen sin decisión de gate freeze');
for (const d of m.decisions ?? []) {
  for (const f of ['id','owner','timestamp','rationale','status']) if (!d[f]) errors.push(`Decisión ${d.id ?? '?'} sin campo ${f}`);
}

// 4. Territorio seleccionado coherente
const sel = m.direction?.selected_territory_id;
const selT = (m.territories ?? []).find(t => t.id === sel);
if (!selT) errors.push(`direction.selected_territory_id no existe: ${sel}`);
else if (selT.status !== 'selected') errors.push(`Territorio ${sel} no está status=selected`);

// 5. Systems y architecture requeridos
for (const k of ['brand','iconography','imagery','data_visualization','motion','voice']) if (!m.systems?.[k]) errors.push(`Falta systems.${k}`);
for (const k of ['navigation','layouts','surfaces','component_recipes']) if (!m.architecture?.[k]) errors.push(`Falta architecture.${k}`);
if (m.systems?.motion?.max_duration_ms > 420) errors.push('motion.max_duration_ms > 420');
if (m.systems?.motion?.reduced_motion !== true) errors.push('reduced_motion debe ser true');

// 6. Contrastes WCAG computados (evidencia numérica)
function lum(hex) {
  const c = hex.replace('#','');
  const [r,g,b] = [0,2,4].map(i => parseInt(c.slice(i,i+2),16)/255)
    .map(v => v <= 0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4));
  return 0.2126*r + 0.7152*g + 0.0722*b;
}
function ratio(a, b) {
  const [l1, l2] = [lum(a), lum(b)].sort((x,y)=>y-x);
  return (l1+0.05)/(l2+0.05);
}
const tokens = Object.fromEntries(m.foundations.color.tokens.map(t => [t.name, t]));
const checks = [
  ['primary sobre blanco ≥7:1', ratio(tokens.primary.value, '#FFFFFF'), 7],
  ['signal sobre blanco ≥4.5:1', ratio(tokens.signal.value, '#FFFFFF'), 4.5],
  ['ink sobre surface-deep ≥7:1', ratio(tokens.ink.value, tokens['surface-deep'].value), 7],
  ['ink-secondary sobre blanco ≥4.5:1', ratio(tokens['ink-secondary'].value, '#FFFFFF'), 4.5],
  // D21: el texto tenue (Vaho) también es texto: AA sobre blanco.
  ['ink-tertiary sobre blanco ≥4.5:1', ratio(tokens['ink-tertiary'].value, '#FFFFFF'), 4.5],
  ['success fg/bg ≥4.5:1', ratio(tokens['status-success-fg'].value, tokens['status-success-bg'].value), 4.5],
  ['warn fg/bg ≥4.5:1', ratio(tokens['status-warn-fg'].value, tokens['status-warn-bg'].value), 4.5],
  ['danger fg/bg ≥4.5:1', ratio(tokens['status-danger-fg'].value, tokens['status-danger-bg'].value), 4.5],
];
for (const [name, r, min] of checks) {
  const line = `${name}: ${r.toFixed(2)}:1`;
  if (r < min) errors.push(`CONTRASTE INSUFICIENTE — ${line}`); else console.log(`  OK ${line}`);
}
// Acentos modulares legibles como texto sobre blanco (AA)
for (const [slug, mod] of Object.entries(m.extensions?.arttracker?.module_spectrum ?? {})) {
  const r = ratio(mod.accent, '#FFFFFF');
  const line = `módulo ${slug} (${mod.accent}) sobre blanco: ${r.toFixed(2)}:1`;
  if (r < 4.5) warns.push(`AA justo/insuficiente — ${line}`); else console.log(`  OK ${line}`);
}

console.log('');
for (const w of warns) console.log(`  WARN ${w}`);
if (errors.length) {
  console.log('\nRESULTADO: INVÁLIDO');
  for (const e of errors) console.log(`  ERROR ${e}`);
  process.exit(1);
}
console.log(`RESULTADO: VÁLIDO estructuralmente (${required.length} llaves, ${m.decisions.length} decisiones, ${checks.length} contrastes computados, ${warns.length} advertencias)`);
