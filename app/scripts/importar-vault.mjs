#!/usr/bin/env node
// Importador COW PULSO → ArtTracker (unidad E3 del plan de evolución).
// Lee las fichas de proyecto del vault Obsidian (frontmatter YAML plano +
// tabla de bitácora + riesgos) y emite un JSON importable desde ArtTracker
// (botón «Importar» de la command bar).
//
// Uso:
//   node app/scripts/importar-vault.mjs ["/ruta/al/vault"] [--out archivo.json] [--sin-finalizados]
//
// Read-only sobre el vault. Sin dependencias.

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const outFlag = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'arttracker-import.json';
const vault = args.find((a) => !a.startsWith('--') && a !== outFlag)
  ?? join(process.env.HOME, 'Documents/Pulso/COW PULSO');
const dirProyectos = join(vault, 'Proyectos');
if (!existsSync(dirProyectos)) {
  console.error(`No encuentro ${dirProyectos} — pásame la ruta del vault como primer argumento.`);
  process.exit(1);
}

// ---------- helpers ----------
const slug = (s) => s.toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Frontmatter YAML plano (clave: valor por línea; suficiente para el vault)
function parseFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim().replace(/^"(.*)"$/, '$1');
    fm[kv[1]] = v;
  }
  return fm;
}

// «2026-07-06 → 09», «2026-06-29 → 07-03», «2026-06-25», «—»
function primeraFecha(s, fallback) {
  const m = (s ?? '').match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : fallback;
}

const TIPO_MAP = new Map(Object.entries({
  decision: 'decision', decisión: 'decision', acuerdo: 'decision',
  dificultad: 'dificultad', riesgo: 'dificultad', bloqueo: 'dificultad', problema: 'dificultad',
  avance: 'avance', hito: 'avance', entrega: 'avance',
  // Estado / Campo / Cambio / Nota y desconocidos → observación
}));
const mapTipo = (t) => TIPO_MAP.get(slug(t ?? '')) ?? 'observacion';

function mapEstado(fm) {
  const e = slug(fm.estado ?? '');
  if (e.includes('finalizado') || e.includes('cerrado')) return 'cerrado';
  if (e.includes('pausa')) return 'pausado';
  if (e.includes('por-iniciar') || e.includes('preparacion')) return 'planificado';
  return 'activo';
}
const PIPELINE_OK = new Set(['diseno', 'campo', 'procesamiento', 'analisis', 'informe', 'cierre']);
function mapPipeline(fm) {
  const p = slug(fm.etapa_pipeline ?? fm.estado ?? '');
  for (const paso of PIPELINE_OK) if (p.includes(paso)) return paso;
  return null;
}

// Sección «## 🗒️ Bitácora» → filas | Fecha | Tipo | Detalle |
function parseBitacora(md) {
  const sec = md.match(/##[^\n]*Bitácora[^\n]*\n([\s\S]*?)(?=\n#|$)/);
  if (!sec) return [];
  const filas = [];
  for (const line of sec[1].split('\n')) {
    const celdas = line.split('|').map((c) => c.trim());
    // | fecha | tipo | detalle | => ['', fecha, tipo, detalle, '']
    if (celdas.length < 4 || celdas[1] === 'Fecha' || /^[-\s:]*$/.test(celdas[1])) continue;
    if (!celdas[3]) continue;
    filas.push({ fecha: celdas[1], tipo: celdas[2], detalle: celdas[3] });
  }
  return filas;
}

// Sección «## ⚠️ Riesgos / pendientes» → bullets como dificultades vivas
function parseRiesgos(md) {
  const sec = md.match(/##[^\n]*Riesgos[^\n]*\n([\s\S]*?)(?=\n#|$)/);
  if (!sec) return [];
  return sec[1].split('\n')
    .map((l) => l.match(/^\s*-\s+(.+)$/)?.[1])
    .filter(Boolean)
    .map((t) => t.replace(/\*\*/g, '').trim());
}

// ---------- lectura ----------
const archivos = [];
for (const f of readdirSync(dirProyectos)) {
  if (f.endsWith('.md')) archivos.push(join(dirProyectos, f));
}
const dirFin = join(dirProyectos, 'Finalizados');
if (!flags.has('--sin-finalizados') && existsSync(dirFin)) {
  for (const f of readdirSync(dirFin)) {
    if (f.endsWith('.md') && !f.startsWith('_')) archivos.push(join(dirFin, f));
  }
}

const GA = { id: 'r-ga', nombre: 'Gonzalo Almendáriz', rol: 'analista', iniciales: 'GA' };
const proyectos = [];
const bitacora = [];
const advertencias = [];
let nEntradas = 0;

// Categorías desde el frontmatter del vault, con color de la paleta asignable
const PALETA = ['#2563EB', '#7C3AED', '#0E7490', '#A16207', '#4338CA', '#86198F', '#C2410C', '#4D7C0F', '#475569', '#134E4A', '#6B7280'];
const categorias = new Map(); // nombre normalizado → {id, nombre, color}
function categoriaId(nombreCat) {
  if (!nombreCat) return null;
  // Agrupa variantes: «Encuesta telefónica (PDM)» → «Encuesta telefónica»
  const nombre = nombreCat.replace(/\s*\(.*\)\s*$/, '').trim();
  const clave = slug(nombre);
  if (!categorias.has(clave)) {
    categorias.set(clave, { id: 'c-' + clave, nombre, color: PALETA[categorias.size % PALETA.length] });
  }
  return categorias.get(clave).id;
}

for (const ruta of archivos.sort()) {
  const md = readFileSync(ruta, 'utf8');
  const fm = parseFrontmatter(md);
  if (fm.tipo !== 'proyecto') continue;

  const crudo = basename(ruta, '.md');
  const EMOJI_A_ICONO = {
    '📞': 'Phone', '⚖️': 'Scale', '🏕️': 'Tent', '🧮': 'Calculator',
    '🎨': 'Palette', '🛡️': 'Shield', '🧒': 'Baby', '⚙️': 'Settings',
    '📚': 'BookOpen', '🗳️': 'Vote', '📉': 'TrendingDown', '📈': 'TrendingUp',
    '🏙️': 'Building2', '⛏️': 'Pickaxe', '📊': 'BarChart3', '♀️': 'Venus',
  };
  const emoji = crudo.match(/^([^\p{L}\p{N}\s]+)/u)?.[1]?.trim() ?? null;
  const icono = emoji ? (EMOJI_A_ICONO[emoji] ?? null) : null;
  const nombreArchivo = crudo.replace(/^[^\p{L}\p{N}]+\s*/u, '');
  const nombre = (fm.nombre || nombreArchivo).replace(/\s*·\s*/g, ' — ');
  const id = 'p-' + slug(fm.codigo || nombre);
  const esCerrado = ruta.includes('Finalizados');
  const actualizado = primeraFecha(fm.actualizado, null);

  let deadline = primeraFecha(fm.fin_estimado, null);
  if (!deadline) {
    deadline = actualizado ?? '2026-12-31';
    advertencias.push(`${nombre}: sin fin_estimado — deadline provisional ${deadline}, ajústalo en la Ficha`);
  }

  const p = {
    id,
    nombre,
    codigo: fm.codigo || slug(nombre).toUpperCase(),
    cliente: fm.cliente ?? '',
    estado: esCerrado ? 'cerrado' : mapEstado(fm),
    etapaPipeline: mapPipeline(fm),
    confianzaFin: slug(fm.confianza_fin ?? '') === 'confirmada' ? 'confirmada' : 'estimada',
    driveUrl: fm.drive ?? '',
    cronogramaUrl: fm.cronograma ?? '',
    deadline,
    avanceManual: Number(fm.avance) || 0,
    color: PALETA[proyectos.length % PALETA.length],
    icono,
    categoriaId: categoriaId(fm.categoria),
    propuesta: '',
    responsableIds: [GA.id],
    etapas: [],
    insumos: [],
    entregables: [],
  };
  proyectos.push(p);

  let i = 0;
  for (const fila of parseBitacora(md)) {
    bitacora.push({
      id: `b-${slug(p.codigo)}-${i++}`,
      proyectoId: id,
      tipo: mapTipo(fila.tipo),
      fecha: primeraFecha(fila.fecha, actualizado ?? deadline),
      autorId: GA.id,
      texto: `[${fila.tipo}] ${fila.detalle}`,
    });
    nEntradas++;
  }
  if (!esCerrado) {
    for (const riesgo of parseRiesgos(md)) {
      bitacora.push({
        id: `b-${slug(p.codigo)}-${i++}`,
        proyectoId: id,
        tipo: 'dificultad',
        fecha: actualizado ?? deadline,
        autorId: GA.id,
        texto: `[Riesgo/pendiente] ${riesgo}`,
      });
      nEntradas++;
    }
  }
}

const catalogos = {
  categorias: [...categorias.values()],
  estadosProyecto: [
    { id: 'planificado', nombre: 'Planificado', color: '#475569' },
    { id: 'activo', nombre: 'Activo', color: '#134E4A' },
    { id: 'pausado', nombre: 'En pausa', color: '#A16207' },
    { id: 'cerrado', nombre: 'Cerrado', color: '#6B7280' },
  ],
};
const data = { version: 1, responsables: [GA], proyectos, macros: [], micros: [], bitacora, catalogos };
writeFileSync(outFlag, JSON.stringify(data, null, 2) + '\n');
console.error(`Categorías detectadas: ${catalogos.categorias.map((c) => c.nombre).join(' · ') || '—'}`);

console.error(`Vault: ${vault}`);
console.error(`Proyectos importados: ${proyectos.length} (${proyectos.filter((p) => p.estado !== 'cerrado').length} vivos, ${proyectos.filter((p) => p.estado === 'cerrado').length} cerrados)`);
for (const p of proyectos) {
  console.error(`  ${p.estado.padEnd(11)} ${(p.etapaPipeline ?? '—').padEnd(13)} ${String(p.avanceManual).padStart(3)}%  ${p.codigo.padEnd(10)} ${p.nombre}`);
}
console.error(`Entradas de bitácora: ${nEntradas}`);
for (const a of advertencias) console.error(`  AVISO: ${a}`);
console.error(`\nEscrito: ${outFlag} — impórtalo desde ArtTracker (command bar → Importar).`);
console.error('Nota: el import REEMPLAZA los datos actuales; exporta antes si quieres conservarlos.');
