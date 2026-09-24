import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import process from 'node:process';

const APP_ROOT = process.cwd();
const SRC_ROOT = path.join(APP_ROOT, 'src');
// Fuentes canónicas de tokens: contienen valores literales por definición y
// se verifican mediante contratos explícitos, no con las reglas de consumo.
const TOKEN_SOURCE_CSS = new Set([
  path.join(SRC_ROOT, 'app', 'tokens.css'),
  path.join(SRC_ROOT, 'app', 'rumbo.css'),
  path.join(SRC_ROOT, 'app', 'dark-theme.css'),
]);
const REPORTS = [
  'lib/portfolio-report.js',
  'lib/committee-report.js',
  'lib/schedule-report.js',
];
const GOVERNED_44 = new Set([
  'modules/proyectos/gantt.css:--gantt-row-project',
  'modules/calendario/calendario.css:--cal-week-lane',
]);

const failures = [];
const stats = {
  cssFiles: 0,
  declarations: 0,
  tokenRefs: 0,
  structuralPx: 0,
  governedPx: 0,
  magicPx: 0,
  rawFontSizes: 0,
  rawSolidColors: 0,
  rawMotionValues: 0,
  reducedMotionPins: 0,
  jsxFiles: 0,
  jsxGeometryValues: 0,
  jsxMagicGeometry: 0,
  rawChartSizeProps: 0,
  reportFiles: 0,
  reportStructuralPx: 0,
  reportMagicPx: 0,
  reportMagicMm: 0,
};

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

function relative(file) {
  return path.relative(SRC_ROOT, file).split(path.sep).join('/');
}

function lineAt(source, offset) {
  return source.slice(0, offset).split('\n').length;
}

function fail(file, source, offset, message) {
  failures.push(`${relative(file)}:${lineAt(source, offset)} ${message}`);
}

const cssFiles = walk(SRC_ROOT).filter((file) => file.endsWith('.css') && !TOKEN_SOURCE_CSS.has(file));
stats.cssFiles = cssFiles.length;

for (const file of cssFiles) {
  const original = fs.readFileSync(file, 'utf8');
  const source = original.replace(/\/\*[\s\S]*?\*\//g, (comment) => ' '.repeat(comment.length));
  const declarationPattern = /(?:^|[{;])\s*([\w-]+)\s*:\s*([^;{}]+)/g;
  let declaration;

  while ((declaration = declarationPattern.exec(source))) {
    const property = declaration[1];
    const value = declaration[2];
    const valueOffset = declaration.index + declaration[0].indexOf(value);
    stats.declarations += 1;
    stats.tokenRefs += (value.match(/var\(--[\w-]+/g) ?? []).length;

    for (const match of value.matchAll(/(-?\d*\.?\d+)px\b/g)) {
      const numeric = Math.abs(Number(match[1]));
      const offset = valueOffset + match.index;
      const governedKey = `${relative(file)}:${property}`;

      if (numeric <= 2) {
        stats.structuralPx += 1;
      } else if (numeric === 44 && GOVERNED_44.has(governedKey)) {
        stats.governedPx += 1;
      } else {
        stats.magicPx += 1;
        fail(file, original, offset, `literal geométrico no gobernado: ${match[0]} en ${property}`);
      }

      if (property === 'font-size') {
        stats.rawFontSizes += 1;
        fail(file, original, offset, `font-size debe usar un token: ${match[0]}`);
      }
    }

    for (const match of value.matchAll(/(-?\d*\.?\d+)(ms|s)\b/g)) {
      const milliseconds = Math.abs(Number(match[1])) * (match[2] === 's' ? 1000 : 1);
      const offset = valueOffset + match.index;
      if (milliseconds <= 0.01) {
        stats.reducedMotionPins += 1;
        continue;
      }
      stats.rawMotionValues += 1;
      fail(file, original, offset, `duración literal sin token: ${match[0]} en ${property}`);
    }
  }

  for (const match of source.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
    stats.rawSolidColors += 1;
    fail(file, original, match.index, `color sólido sin token: ${match[0]}`);
  }
}

const jsxFiles = walk(SRC_ROOT).filter((file) => file.endsWith('.jsx'));
stats.jsxFiles = jsxFiles.length;
const inlineGeometryProperty = '(?:width|height|minWidth|maxWidth|minHeight|maxHeight|gap|padding|margin|inset|top|right|bottom|left)';

for (const file of jsxFiles) {
  const source = fs.readFileSync(file, 'utf8');

  for (const style of source.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    const body = style[1];
    const bodyOffset = style.index + style[0].indexOf(body);
    const pattern = new RegExp(`\\b${inlineGeometryProperty}\\s*:\\s*(-?\\d*\\.?\\d+)\\b`, 'g');
    for (const match of body.matchAll(pattern)) {
      const numeric = Math.abs(Number(match[1]));
      stats.jsxGeometryValues += 1;
      if (numeric <= 2) continue;
      stats.jsxMagicGeometry += 1;
      fail(file, source, bodyOffset + match.index, `geometría inline JSX sin token: ${match[0]}`);
    }
  }

  for (const match of source.matchAll(/\b(width|height|size|tam)\s*=\s*\{\s*(\d+(?:\.\d+)?)\s*\}/g)) {
    const numeric = Number(match[2]);
    stats.jsxGeometryValues += 1;
    if (numeric <= 2) continue;
    stats.jsxMagicGeometry += 1;
    fail(file, source, match.index, `prop geométrica JSX sin receta semántica: ${match[0]}`);
  }

  for (const dialog of source.matchAll(/<Dialog\b/g)) {
    const openingWindow = source.slice(dialog.index, dialog.index + 500);
    if (!/\bwidth="var\(--dialog-width-[\w-]+\)"/.test(openingWindow)) {
      fail(file, source, dialog.index, 'Dialog debe consumir una receta --dialog-width-*');
    }
  }

  for (const match of source.matchAll(/<(?:BarrasApiladas|PillApilada|ColumnasPorDia)\b[^>]*\balto\s*=/g)) {
    stats.rawChartSizeProps += 1;
    fail(file, source, match.index, 'la gráfica debe pedir una variante semántica, no un tamaño numérico');
  }
}

for (const report of REPORTS) {
  const file = path.join(SRC_ROOT, report);
  const source = fs.readFileSync(file, 'utf8');
  stats.reportFiles += 1;
  for (const match of source.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
    fail(file, source, match.index, `el reporte debe consumir REPORT_VISUAL_TOKENS: ${match[0]}`);
  }
  for (const match of source.matchAll(/(-?\d*\.?\d+)mm\b/g)) {
    stats.reportMagicMm += 1;
    fail(file, source, match.index, `geometría impresa fuera del kit: ${match[0]}`);
  }
  for (const match of source.matchAll(/(-?\d*\.?\d+)px\b/g)) {
    const numeric = Math.abs(Number(match[1]));
    if (numeric <= 2) {
      stats.reportStructuralPx += 1;
      continue;
    }
    stats.reportMagicPx += 1;
    fail(file, source, match.index, `geometría óptica de reporte sin token: ${match[0]}`);
  }
  if (!source.includes('REPORT_VISUAL_TOKENS')) {
    failures.push(`${report} no importa el kit visual de reportes`);
  }
}

const reportKitSource = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'report-visual-kit.js'), 'utf8');
for (const token of [
  '--r-page-portrait-width', '--r-page-portrait-height',
  '--r-page-landscape-width', '--r-page-landscape-height',
  '--r-page-padding-portfolio', '--r-page-padding-committee', '--r-page-padding-schedule',
  '--r-metadata-width-portfolio', '--r-metadata-width-schedule',
  '--r-committee-resolution-width', '--r-section-copy-max', '--r-timeline-bar-offset',
]) {
  if (!reportKitSource.includes(`${token}:`)) failures.push(`report-visual-kit.js no contiene ${token}`);
}

const appSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'App.jsx'), 'utf8');
for (const developmentBoundary of [
  'const IS_DEVELOPMENT = import.meta.env.DEV;',
  "const KitVisual = IS_DEVELOPMENT ? lazy(() => import('../modules/kit/KitVisual.jsx')) : null;",
  '{IS_DEVELOPMENT && KitVisual && <Route path="/kit" element={<KitVisual />} />}',
  "onKit={IS_DEVELOPMENT ? () => navigate('/kit') : undefined}",
]) {
  if (!appSource.includes(developmentBoundary)) {
    failures.push(`app/App.jsx no conserva el límite de desarrollo ${developmentBoundary}`);
  }
}
if (appSource.includes('abrirKit:')) {
  failures.push('app/App.jsx expone una acción productiva residual para abrir el Kit');
}
const sidebarSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'AppSidebar.jsx'), 'utf8');
if (!sidebarSource.includes('...(import.meta.env.DEV && onKit')) {
  failures.push('AppSidebar no restringe el acceso al Kit a import.meta.env.DEV');
}
const mainSource = fs.readFileSync(path.join(SRC_ROOT, 'main.jsx'), 'utf8');
const darkThemeSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'dark-theme.css'), 'utf8');
for (const themeContract of [
  "const THEME_STORAGE_KEY = 'rumbo:tema';",
  "guardado === 'light' || guardado === 'dark'",
  "window.matchMedia?.('(prefers-color-scheme: dark)').matches",
  '<Theme theme={rumboTheme} mode={tema}>',
  '<App tema={tema} onCambiarTema={setTema} />',
]) {
  if (!mainSource.includes(themeContract)) {
    failures.push(`main.jsx no conserva el contrato de tema ${themeContract}`);
  }
}
for (const themeControlContract of [
  "tema === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro'",
  'onClick: onCambiarTema',
]) {
  if (!sidebarSource.includes(themeControlContract)) {
    failures.push(`AppSidebar no conserva el control de tema ${themeControlContract}`);
  }
}
for (const darkThemeContract of [
  ':root[data-theme="dark"] {',
  'color-scheme: dark;',
  '--surface-paper:',
  '--ink:',
  '--primary:',
  '--success:',
  '--warn:',
  '--danger:',
  '--data-primary:',
  '--module-puerto:',
  '--shadow-popover:',
  '--color-overlay:',
]) {
  if (!darkThemeSource.includes(darkThemeContract)) {
    failures.push(`dark-theme.css no conserva el contrato ${darkThemeContract}`);
  }
}
if (!fs.existsSync(path.join(SRC_ROOT, 'modules', 'kit', 'KitVisual.jsx'))) {
  failures.push('falta modules/kit/KitVisual.jsx');
}
const kitSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'kit', 'KitVisual.jsx'), 'utf8');
if (!kitSource.includes('Harmony Contract 1.2.18')) {
  failures.push('el catálogo vivo no declara Harmony Contract 1.2.18');
}
const projectsSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'Proyectos.jsx'), 'utf8');
const panoramaSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'puerto', 'Puerto.jsx'), 'utf8');
const projectsGanttSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'Gantt.jsx'), 'utf8');
const projectsGanttDateHeaderSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'GanttDateHeader.jsx'), 'utf8');
const projectsGanttInspectorSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'GanttInspector.jsx'), 'utf8');
const activityCompletionSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'ActivityCompletionControl.jsx'), 'utf8');
const projectsGanttLabelLayoutsSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'useGanttLabelLayouts.js'), 'utf8');
const projectsGanttLabelPolicySource = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'gantt-label-layout.js'), 'utf8');
const projectsGanttCssSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'gantt.css'), 'utf8');
const projectRailSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'ProjectRail.jsx'), 'utf8');
const projectStudyPhaseSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'ProjectStudyPhase.jsx'), 'utf8');
const projectControlSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'ControlProyecto.jsx'), 'utf8');
const projectRailCssSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'project-rail.css'), 'utf8');
const insumosEntregablesSource = [
  'InsumosEntregables.jsx',
  'EntregablesLane.jsx',
  'InsumosCommand.jsx',
  'InsumosLane.jsx',
  'NombreListaEditable.jsx',
  'useEditorEntregableVisible.js',
  'useFormularioVisible.js',
  'useNavegacionVerticalEntregables.js',
].map((fileName) => fs.readFileSync(
  path.join(SRC_ROOT, 'modules', 'proyectos', fileName),
  'utf8',
)).join('\n');
const confirmActionDialogSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'ConfirmActionDialog.jsx'), 'utf8');
const projectsCssSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'proyectos.css'), 'utf8');
const ganttModelSource = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'gantt-model.js'), 'utf8');
for (const [consumer, source] of [['Proyectos', projectsSource], ['Gantt', projectsGanttSource]]) {
  if (!source.includes("import ProjectRail from './ProjectRail.jsx';") || !source.includes('<ProjectRail')) {
    failures.push(`${consumer} no consume el selector horizontal compartido de proyectos`);
  }
}
for (const [consumer, source] of [['Plan de trabajo', projectsSource], ['Inspector de Cronograma', projectsGanttInspectorSource]]) {
  if (!source.includes('ActivityCompletionControl')) {
    failures.push(`${consumer} perdió el control compartido de confirmación de actividades`);
  }
}
for (const completionContract of [
  'EJECUTORES_REALIZACION.PULSO',
  'EJECUTORES_REALIZACION.CLIENTE',
  'role="radio"',
  'Responsables que lo realizaron',
  'Confirmar realizado',
  'Marcar en curso',
  'Volver a pendiente',
]) {
  if (!activityCompletionSource.includes(completionContract)) {
    failures.push(`el cierre compartido de actividades no conserva ${completionContract}`);
  }
}
if (!projectsSource.includes("incluirFinalizados={['ficha', 'presupuesto', 'cierre'].includes(seccionVisible)}")) {
  failures.push('Proyectos no limita la consulta de finalizados a Ficha, Presupuesto y Cierre');
}
for (const portfolioScopeContract of [
  'const alcanceControladoValido = alcanceControlado === \'todos\' || alcanceControlado === \'proyecto\';',
  'const alcanceFijo = alcanceControladoValido && !onCambiarAlcance;',
  'if (alcanceControladoValido) onCambiarAlcance?.(siguiente);',
  "cambiarAlcance('todos');",
  'proyectosCronogramaVisibles(data.proyectos, { incluirPlanificados: true })',
  "cambiarAlcance('proyecto');",
  'projects={proyectosActivos}',
  "label: 'Todos los activos',",
  'meta: `${proyectosActivos.length} activos`',
]) {
  if (!projectsGanttSource.includes(portfolioScopeContract)) {
    failures.push(`Gantt no conserva la navegación entre proyecto y cartera ${portfolioScopeContract}`);
  }
}
for (const projectPortfolioContract of [
  'alcance="proyecto"',
  'mostrarRail={false}',
  "onCambiarAlcance={(alcance) => alcance === 'todos' && navegar?.('/panorama/resumen?vista=cronograma')}",
]) {
  if (!projectsSource.includes(projectPortfolioContract)) {
    failures.push(`Cronograma de proyecto no deriva la lectura transversal a Panorama ${projectPortfolioContract}`);
  }
}
for (const portfolioPanoramaContract of [
  "panoramaVista === 'cronograma'",
  '<Gantt',
  'alcance="todos"',
]) {
  if (!panoramaSource.includes(portfolioPanoramaContract)) {
    failures.push(`Panorama no conserva el cronograma maestro ${portfolioPanoramaContract}`);
  }
}
if (projectsSource.includes('className="proy-lista"') || projectsGanttSource.includes('gantt-project-strip')) {
  failures.push('Proyectos reintrodujo un selector lateral o una tira de cronograma divergente');
}
if (projectsGanttSource.includes('className="gantt-resumen"') || projectsGanttSource.includes('className="gantt-metricas"')) {
  failures.push('Cronograma reintrodujo el bloque KPI que resta altura al área de trabajo');
}
for (const phaseContract of [
  'draggable={!lectura}',
  'onDrop={lectura || estado === \'current\' ? undefined : (event) => soltarEn(event, etapa)}',
  "const umbralPermanencia = actual === 'campo' ? 21 : 30;",
  'Revisar permanencia · supera',
]) {
  if (!projectStudyPhaseSource.includes(phaseContract)) {
    failures.push(`Fase del estudio no conserva cambio directo y señal de permanencia ${phaseContract}`);
  }
}
for (const riskMatrixContract of [
  'const ESCALA_RIESGO = [1, 2, 3, 4, 5];',
  'aria-label="Matriz de riesgo cinco por cinco; filas de probabilidad y columnas de impacto"',
  "if (puntaje >= 15) return 'alto';",
]) {
  if (!projectControlSource.includes(riskMatrixContract)) {
    failures.push(`Control y riesgos no conserva la matriz 5×5 ${riskMatrixContract}`);
  }
}
for (const dateHeaderBoundaryContract of [
  "import GanttDateHeader from './GanttDateHeader.jsx';",
  '<GanttDateHeader',
]) {
  if (!projectsGanttSource.includes(dateHeaderBoundaryContract)) {
    failures.push(`Cronograma no conserva la frontera de cabecera temporal ${dateHeaderBoundaryContract}`);
  }
}
for (const inspectorBoundaryContract of [
  "import GanttInspector from './GanttInspector.jsx';",
  '<GanttInspector',
]) {
  if (!projectsGanttSource.includes(inspectorBoundaryContract)) {
    failures.push(`Cronograma no conserva la frontera del inspector ${inspectorBoundaryContract}`);
  }
}
for (const inspectorContract of [
  'aria-label={`Detalle de ${detalle.nombre}`}',
  '<dt><IconParticipantes aria-hidden="true" />Responsable</dt>',
  'Lectura del Plan de trabajo; allí se cambia la asignación.',
  'gantt-inspector-margin',
  'Abrir plan de trabajo',
]) {
  if (!projectsGanttInspectorSource.includes(inspectorContract)) {
    failures.push(`Inspector del cronograma no conserva el contrato ${inspectorContract}`);
  }
}
for (const ganttViewportContract of [
  'role="figure" tabIndex={0}',
  'aria-label="Cronograma desplazable horizontalmente"',
  'onKeyDown={desplazarCronograma}',
  'diaW * DIAS_POR_SEMANA',
  'Math.round(destino / diaW) * diaW',
  "behavior: 'instant'",
]) {
  if (!projectsGanttSource.includes(ganttViewportContract)) {
    failures.push(`Cronograma no conserva el lienzo navegable ${ganttViewportContract}`);
  }
}
for (const ganttLabelContract of [
  'scrollWidth > clientWidth + 1',
  'scrollHeight > clientHeight + 1',
  "return LAYOUT_ETIQUETA.DOS_LINEAS;",
  'return LAYOUT_ETIQUETA.FUERA;',
]) {
  if (!projectsGanttLabelPolicySource.includes(ganttLabelContract)) {
    failures.push(`Cronograma no conserva la medición de etiquetas ${ganttLabelContract}`);
  }
}
for (const ganttLabelResponsiveContract of [
  "bodyRef.current?.closest('.gantt-scroll')",
  'new ResizeObserver',
  'resolverLayoutEtiqueta({',
]) {
  if (!projectsGanttLabelLayoutsSource.includes(ganttLabelResponsiveContract)) {
    failures.push(`Cronograma no conserva la adaptación de etiquetas ${ganttLabelResponsiveContract}`);
  }
}
for (const ganttLabelBoundaryContract of [
  "import useGanttLabelLayouts from './useGanttLabelLayouts.js';",
  'const layoutsEtiqueta = useGanttLabelLayouts({',
  "const etiquetaDentro = layoutEtiqueta !== 'fuera';",
  "data-gantt-label-layout={dosLineas ? 'dos-lineas' : 'una-linea'}",
  'className="gantt-barra-texto-fuera" aria-hidden="true"',
]) {
  if (!projectsGanttSource.includes(ganttLabelBoundaryContract)) {
    failures.push(`Cronograma no conserva la frontera de etiquetas ${ganttLabelBoundaryContract}`);
  }
}
for (const dateHeaderContract of [
  'gantt-track-meses',
  'gantt-track-semanas',
  'gantt-track-dias',
  'aria-label={fmtLargo(dia)}',
  '<strong className="tnum">{parseISO(dia).getDate()}</strong>',
  'aria-label="Fecha final del proyecto"',
]) {
  if (!projectsGanttDateHeaderSource.includes(dateHeaderContract)) {
    failures.push(`Cabecera temporal no conserva el contrato ${dateHeaderContract}`);
  }
}
if (!projectsGanttSource.includes('const ZOOM_DIA = [18, 22, 26, 32, 40];')) {
  failures.push('Cronograma no reserva ancho suficiente para todos los números diarios en escala panorámica');
}
for (const compactDateHeaderContract of [
  '--gantt-head-week-h: var(--space-5);',
  '--gantt-head-day-top: var(--space-8);',
  'position: static;',
  '.gantt-scroll.is-panorama .gantt-semana span { display: none; }',
  '.gantt-scroll.is-panorama .gantt-semana strong { color: var(--text-faint); font-weight: 600; opacity: .72; }',
  '.gantt-scroll.is-panorama .gantt-dia strong { font-size: var(--text-micro); font-weight: 700; }',
  '.gantt-scroll.is-panorama .gantt-dia:not(.is-hoy) strong { opacity: .92; }',
  '.gantt-scroll.is-panorama .gantt-dia.is-hoy strong { min-width: var(--space-4); }',
]) {
  if (!projectsGanttCssSource.includes(compactDateHeaderContract)) {
    failures.push(`Cronograma no conserva la cabecera panorámica compacta ${compactDateHeaderContract}`);
  }
}
if (projectsGanttCssSource.includes('.gantt-dia:not(.is-marca-panorama) strong')) {
  failures.push('Cronograma vuelve a ocultar números diarios en escala panorámica');
}
for (const creationContract of ['gantt-create-tools', 'Editar plan', 'gantt-create-target', 'Las fases, macros, micros y responsables se gestionan en Plan de trabajo']) {
  if (!projectsGanttSource.includes(creationContract)) {
    failures.push(`Cronograma no conserva la acción contextual ${creationContract}`);
  }
}
if (projectsGanttSource.includes("alcance === 'proyecto' && proyecto && <div className=\"gantt-toolbar-cluster gantt-create-tools\"")) {
  failures.push('Cronograma vuelve a ocultar la creación de macros y micros en la vista de cartera');
}
for (const contextualDetailContract of [
  "? ['resumen', 'etapas', 'detalle']",
  ": ['etapas', 'detalle']",
]) {
  if (!projectsGanttSource.includes(contextualDetailContract)) {
    failures.push(`Cronograma no adapta el nivel de detalle al alcance ${contextualDetailContract}`);
  }
}
if (!ganttModelSource.includes("nivel = 'etapas'") || ganttModelSource.includes("nivel = 'resumen'")) {
  failures.push('El modelo Gantt no conserva Fases como densidad mínima predeterminada');
}
for (const railContract of [
  'project.nombre',
  'project.codigo',
  'progresoProyecto',
  'scrollIntoView',
  "@astryxdesign/core/Tooltip",
  'new ResizeObserver(measure)',
  'useListFocus',
  "itemSelector: '.project-rail-item'",
  'hasRovingTabIndex: true',
  'tabIndex={tabbable ? 0 : -1}',
  'const proyectoSeleccionadoVisible = proyectosVisibles.some((project) => project.id === selectedProjectId);',
  'tabbable={portfolio.active || !proyectoSeleccionadoVisible}',
  'const [railOverflow, setRailOverflow] = useState({',
  'const railItemCount = proyectosVisibles.length + (portfolio ? 1 : 0) + (incluirFinalizados && finalizados.length ? 1 : 0);',
  'const maxScroll = rail.scrollWidth - rail.clientWidth;',
  'hasOverflow: rail.scrollWidth > rail.clientWidth + tolerance,',
  'overflowStart: Math.abs(rail.scrollLeft) > tolerance,',
  'overflowEnd: Math.abs(rail.scrollLeft) < maxScroll - tolerance,',
  'const mantenerActivoVisible = useCallback(() => {',
  "const activo = rail?.querySelector('[aria-current=\"page\"]');",
  'activoRect.left >= railRect.left && activoRect.right <= railRect.right',
  'const handleRailResize = () => {',
  'mantenerActivoVisible();',
  'new ResizeObserver(handleRailResize)',
  'onScroll={measureRail}',
  'data-overflow={hasOverflow || undefined}',
  "label={overflowStart ? 'Desplazar proyectos hacia la izquierda' : 'Inicio de la lista de proyectos'}",
  "label={overflowEnd ? 'Desplazar proyectos hacia la derecha' : 'Fin de la lista de proyectos'}",
  'aria-describedby={`${railId}-instructions`}',
  'Usa las flechas izquierda y derecha para recorrer los proyectos; Inicio y Fin saltan a los extremos.',
  'anchorRef={anchorRef}',
  'const [suppressTooltip, setSuppressTooltip] = useState(false);',
  'onPointerDown={() => setSuppressTooltip(true)}',
  'onPointerCancel={() => setSuppressTooltip(false)}',
  'onPointerLeave={() => setSuppressTooltip(false)}',
  'onBlur={() => setSuppressTooltip(false)}',
  'truncated && !suppressTooltip',
  "aria-current={active ? 'page' : undefined}",
  'onClick={onSelect}',
  'onSelect={() => onSelectProject(project.id)}',
  "label={portfolio.label ?? 'Todos los proyectos'}",
  "detail={portfolio.meta ?? `${proyectosVisibles.length} en cartera`}",
]) {
  if (!projectRailSource.includes(railContract)) {
    failures.push(`ProjectRail no conserva el contrato legible ${railContract}`);
  }
}
if (projectRailSource.includes('title={`${project.nombre}')) {
  failures.push('ProjectRail reintrodujo ayuda nativa redundante fuera de Astryx');
}
if (!projectRailCssSource.includes('width: var(--column-context);')) {
  failures.push('ProjectRail no conserva pestañas compactas de ancho contextual');
}
for (const railContrastContract of [
  '.project-rail-copy small { color: var(--text-soft);',
  '.project-rail-empty { align-self: center; padding-inline: var(--space-2); color: var(--text-soft);',
]) {
  if (!projectRailCssSource.includes(railContrastContract)) {
    failures.push(`ProjectRail debilita la lectura compacta ${railContrastContract}`);
  }
}
for (const railOverflowContract of [
  '.project-rail-frame[data-overflow] {',
  'grid-template-columns: var(--row-compact) minmax(0, 1fr) var(--row-compact);',
  '@media (hover: hover) and (pointer: fine) {',
]) {
  if (!projectRailCssSource.includes(railOverflowContract)) {
    failures.push(`ProjectRail no conserva el overflow navegable ${railOverflowContract}`);
  }
}
if (projectRailCssSource.includes('.project-rail-control[aria-disabled="true"] { visibility: hidden; }')) {
  failures.push('ProjectRail no debe ocultar el límite deshabilitado y dejar un margen sin significado');
}
for (const railBoundaryContract of [
  "tooltip={overflowStart ? 'Proyectos anteriores' : 'Inicio de la lista'}",
  "tooltip={overflowEnd ? 'Más proyectos' : 'Fin de la lista'}",
]) {
  if (!projectRailSource.includes(railBoundaryContract)) {
    failures.push(`ProjectRail no conserva la explicación del límite ${railBoundaryContract}`);
  }
}
for (const interactionContract of [
  "@astryxdesign/core/Tooltip",
  "@astryxdesign/core/Badge",
  "@astryxdesign/core/VisuallyHidden",
  '<VisuallyHidden as="div" role="status" aria-live="polite" aria-atomic="true">',
  "const [anuncio, setAnuncioState] = useState({ id: 0, texto: '' });",
  'setAnuncioState((actual) => ({ id: actual.id + 1, texto }));',
  '<span key={anuncio.id}>{anuncio.texto}</span>',
  'aria-label="Área operativa de insumos y entregables"',
  'new ResizeObserver(medir)',
  'anchorRef={anchorRef}',
  'tabIndex={scrollEntregables.puedeSubir ? 0 : -1}',
  'tabIndex={scrollEntregables.puedeBajar ? 0 : -1}',
  'export default function NombreListaEditable({',
  'function borradorTieneCambios(kind, item, borrador) {',
  'const cambioNombre = borrador.nombre !== item.nombre',
  '&& borrador.nombre.trim() !== item.nombre;',
  'const abrirEliminacion = (elemento) => {',
  'setModoCreacion(null);',
  'pausarEdicion();',
  'setElementoEliminar(elemento);',
  'onSolicitarEliminacion={abrirEliminacion}',
  "? razonEdicionNoGuardable('insumo', insumo, edicionInsumo)",
  "? razonEdicionNoGuardable('entregable', entregable, edicionEntregable)",
  "setAnuncio('Escribe el nombre del insumo.');",
  'if (razonNuevoEntregable) {',
  'setAnuncio(razonNuevoEntregable);',
  'const guiaDependencias = siguienteEntregable',
  "? 'Confirma su recepción antes del siguiente compromiso para evitar trasladar el atraso al cronograma.'",
  ": 'Confirma su recepción y define el próximo compromiso para mantener activa la cadena operativa.';",
  "const fallbackEliminacionRef = elementoEliminar?.kind === 'insumo'",
  '? (proyecto.insumos.length === 1 ? primerInsumoRef : nuevoInsumoRef)',
  ': (proyecto.entregables.length === 1 ? primerEntregableRef : nuevoEntregableRef);',
  'fallbackFocusRef={fallbackEliminacionRef}',
  'const confirmarEliminacion = () => {',
  "const coleccion = elementoEliminar.kind === 'insumo' ? 'insumos' : 'entregables';",
  'const existe = proyecto[coleccion].some((item) => item.id === elementoEliminar.item.id);',
  "ya no está disponible.`);",
  'onConfirm={confirmarEliminacion}',
  "tieneBorrador={borradorTieneCambios('entregable', entregable, borradoresEdicion[`entregable:${entregable.id}`])}",
  'label="Borrador"',
  'borrador sin guardar',
  ': `Editar ${tipo} ${nombre}`}',
  'content={nombre}',
  'focusTrigger="always"',
  'nombre={insumo.nombre}',
  'nombre={entregable.nombre}',
]) {
  if (!insumosEntregablesSource.includes(interactionContract)) {
    failures.push(`Insumos y entregables no conserva el contrato accesible ${interactionContract}`);
  }
}
for (const featureBoundary of [
  "import InsumosCommand from './InsumosCommand.jsx';",
  "import EntregablesLane from './EntregablesLane.jsx';",
  "import InsumosLane from './InsumosLane.jsx';",
  "import NombreListaEditable from './NombreListaEditable.jsx';",
  "import useEditorEntregableVisible from './useEditorEntregableVisible.js';",
  "import useFormularioVisible from './useFormularioVisible.js';",
  "import useNavegacionVerticalEntregables from './useNavegacionVerticalEntregables.js';",
  '<InsumosCommand',
  '<EntregablesLane',
  '<InsumosLane',
]) {
  if (!insumosEntregablesSource.includes(featureBoundary)) {
    failures.push(`Insumos y entregables no conserva la frontera funcional ${featureBoundary}`);
  }
}
for (const creationFormVisibilityContract of [
  'function useFormularioVisible(activo) {',
  "scrollIntoView({",
  "block: 'nearest',",
  "inline: 'nearest',",
  "const contenedor = formulario?.closest('.proy-contenido');",
  'new ResizeObserver(mantenerVisible)',
  "window.addEventListener('resize', mantenerVisible);",
  'observer?.observe(formulario);',
  'observer?.observe(contenedor);',
  "window.removeEventListener('resize', mantenerVisible);",
  'observer?.disconnect();',
  'const formularioCreacionRef = useFormularioVisible(creandoInsumo);',
  'const formularioCreacionRef = useFormularioVisible(creandoEntregable);',
  'ref={formularioCreacionRef}',
  'const formularioEdicionRef = useFormularioVisible(Boolean(edicionInsumo));',
  'ref={formularioEdicionRef}',
]) {
  if (!insumosEntregablesSource.includes(creationFormVisibilityContract)) {
    failures.push(`Insumos y entregables no mantiene visible el formulario de creación ${creationFormVisibilityContract}`);
  }
}
if (!projectsCssSource.includes('.insumos-create-form {\n  min-width: 0;\n  scroll-margin-block: var(--space-3);')) {
  failures.push('Insumos y entregables no conserva el margen visible del formulario');
}
for (const projectContextScrollContract of [
  'const workbenchRef = useRef(null);',
  "workbenchRef.current?.closest('.proy-contenido')?.scrollTo({",
  'top: 0,',
  '}, []);',
  'ref={workbenchRef}',
]) {
  if (!insumosEntregablesSource.includes(projectContextScrollContract)) {
    failures.push(`Insumos y entregables no reinicia el contexto al cambiar de proyecto ${projectContextScrollContract}`);
  }
}
if (!projectsCssSource.includes('.lista-nombre-editable {\n  min-width: 0;\n  min-height: var(--row-compact);')) {
  failures.push('Insumos y entregables no conserva el objetivo compacto del nombre editable');
}
for (const inputEditorContract of [
  '.lista-edicion-insumo {\n  grid-template-columns: minmax(0, 1fr);',
  '.lista-edicion-insumo .lista-edicion-actions { flex-wrap: wrap; }',
  '.insumos-rows > li:has(.lista-edicion-insumo) {',
]) {
  if (!projectsCssSource.includes(inputEditorContract)) {
    failures.push(`Insumos y entregables comprime el editor de entrada ${inputEditorContract}`);
  }
}
for (const supportingContrastContract of [
  '.insumos-command-copy p {\n  color: var(--text-soft);',
  '.insumos-flow-stage > span {\n  color: var(--text-soft);',
  '.insumos-flow-stage > small {\n  overflow: hidden;\n  color: var(--text-soft);',
  '.insumos-next p {\n  color: var(--text-soft);',
  '.insumos-lane-header p {\n  color: var(--text-soft);',
  '.insumos-lane-header h2 span {\n  color: var(--text-soft);',
  '.entregable-deadline small {\n  overflow: hidden;\n  color: var(--text-soft);',
  '.entregables-horizon-copy small {\n  color: var(--text-soft);',
]) {
  if (!projectsCssSource.includes(supportingContrastContract)) {
    failures.push(`Insumos y entregables debilita el contraste funcional ${supportingContrastContract}`);
  }
}
const dependencyNoteStart = projectsCssSource.indexOf('.insumos-dependency-note {');
const dependencyNoteEnd = projectsCssSource.indexOf('}', dependencyNoteStart);
const dependencyNoteSource = projectsCssSource.slice(dependencyNoteStart, dependencyNoteEnd);
if (dependencyNoteStart < 0 || !dependencyNoteSource.includes('color: var(--text-soft);')) {
  failures.push('Insumos y entregables debilita la nota de dependencias');
}
for (const laneContract of [
  '<InsumosLane\n          creacion={{',
  '<EntregablesLane\n          creacion={{',
  'edicion={{',
  'const fechaReferencia = hoyISO();',
  '? lecturaTemporal(siguienteEntregable, fechaReferencia)',
  'modelo={{ estados: ESTADO_ENTREGABLE, fechaReferencia, lecturaTemporal }}',
  'const temporal = lecturaTemporal(entregable, fechaReferencia);',
  'recorrido={{',
]) {
  if (!insumosEntregablesSource.includes(laneContract)) {
    failures.push(`Insumos y entregables no conserva el contrato agrupado de sus lanes ${laneContract}`);
  }
}
for (const workbenchLandmarkContract of [
  'Conecta lo que debe llegar, el trabajo en curso y cada compromiso.',
  ": 'Sin dependencias'}</small>",
  '<div className="insumos-flow" role="group" aria-labelledby="cadena-operativa">',
  'aria-labelledby="proximo-compromiso-label"',
  'id="proximo-compromiso-label"',
  '<time dateTime={siguienteEntregable.fecha}>{fmtLargo(siguienteEntregable.fecha)}</time>',
  'aria-label="Recorrido y acciones de entregables"',
]) {
  if (!insumosEntregablesSource.includes(workbenchLandmarkContract)) {
    failures.push(`Insumos y entregables no conserva landmarks operativos nombrados ${workbenchLandmarkContract}`);
  }
}
for (const nextCommitmentActionContract of [
  "const movimientoReducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;",
  "const comportamiento = movimientoReducido || event.detail === 0 ? 'auto' : 'smooth';",
  'const hayDesbordeInterno = lista && lista.scrollHeight > lista.clientHeight + 1;',
  "const fila = objetivo.closest('li');",
  'lista.scrollTo({ top: Math.max(0, destino), behavior: comportamiento });',
  "fila.scrollIntoView({ block: 'nearest', behavior: comportamiento });",
  'label={`Ir al próximo compromiso: ${siguienteEntregable.nombre}`}',
  'tooltip={`Ir a ${siguienteEntregable.nombre}`}',
  'className="insumos-next-action"',
  'onClick={onEnfocarSiguiente}',
]) {
  if (!insumosEntregablesSource.includes(nextCommitmentActionContract)) {
    failures.push(`Insumos y entregables no conserva el salto al próximo compromiso ${nextCommitmentActionContract}`);
  }
}
if (!projectsCssSource.includes('.insumos-next-action {')) {
  failures.push('Insumos y entregables no conserva el ajuste denso de la acción de próximo compromiso');
}
for (const editorContract of [
  'const [modoCreacion, setModoCreacion] = useState(null);',
  'const [edicionActiva, setEdicionActiva] = useState(null);',
  'const [borradoresEdicion, setBorradoresEdicion] = useState({});',
  "const creandoInsumo = modoCreacion === 'insumo';",
  "const creandoEntregable = modoCreacion === 'entregable';",
  'const hayBorradorNuevoInsumo = !creandoInsumo && Boolean(nuevoInsumo.trim());',
  'const hayBorradorNuevoEntregable = !creandoEntregable',
  "label={creandoInsumo ? 'Descartar' : hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Nuevo insumo'}",
  "label={creandoEntregable ? 'Descartar' : hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Nuevo entregable'}",
  'endContent={hayBorradorNuevoInsumo ? <Badge variant="neutral" label="Borrador" /> : undefined}',
  'endContent={hayBorradorNuevoEntregable ? <Badge variant="neutral" label="Borrador" /> : undefined}',
  "aria-label={hayBorradorNuevoInsumo ? 'Continuar creación de insumo; borrador sin guardar' : undefined}",
  "aria-label={hayBorradorNuevoEntregable ? 'Continuar creación de entregable; borrador sin guardar' : undefined}",
  "setModoCreacion('insumo');",
  "setModoCreacion('entregable');",
  'const abrirEdicionInsumo = (insumo) => {',
  'const abrirEdicionEntregable = (entregable) => {',
  'const pausarEdicion = () => setEdicionActiva(null);',
  'const actualizarEdicionActiva = (cambios) => {',
  'const retirarBorradorEdicion = (kind, id) => {',
  'onEdit={() => abrirEdicionInsumo(insumo)}',
  'onEdit={() => abrirEdicionEntregable(entregable)}',
  "import AppDateField from '../../components/AppDateField.jsx';",
  'className="lista-edicion-inline lista-edicion-insumo"',
  'className="lista-edicion-inline lista-edicion-entregable"',
  'className="lista-edicion-fecha"',
  'className="entrega-date-field"',
  "label={edicionEntregable.macroId ? 'Fecha · fin de la macro' : 'Fecha de compromiso'}",
  '<time className="tnum" dateTime={entregable.fecha}>{fmtLargo(entregable.fecha)}</time>',
  'const ultimoEntregable = entregablesOrdenados.at(-1) ?? null;',
  'aria-label="Entregables ordenados por fecha"',
  'ultimoEntregable && !creandoEntregable && !edicionEntregable && insumosPendientes === 0',
  'className="entregables-horizon"',
  'Horizonte temporal',
  '`Último de ${entregablesOrdenados.length} compromisos`',
  '<time className="tnum" dateTime={ultimoEntregable.fecha}>{fmtLargo(ultimoEntregable.fecha)}</time>',
  "fecha: fecha ?? ''",
  'className="lista-edicion-actions"',
  'label="Guardar cambios"',
  "return borradorTieneCambios(kind, item, borrador) ? undefined : 'No hay cambios por guardar.';",
  "isDisabled={Boolean(razonEdicionNoGuardable('insumo', insumo, edicionInsumo))}",
  "tooltip={razonEdicionNoGuardable('insumo', insumo, edicionInsumo)}",
  "isDisabled={Boolean(razonEdicionNoGuardable('entregable', entregable, edicionEntregable))}",
  "tooltip={razonEdicionNoGuardable('entregable', entregable, edicionEntregable)}",
  'tooltip={razonNuevoEntregable}',
  'className="lista-eliminar"',
  'onSubmit={(event) => guardarEdicionInsumo(event, insumo.id)}',
  'onSubmit={(event) => guardarEdicionEntregable(event, entregable.id)}',
  "if (event.key !== 'Escape') return;",
  'aria-labelledby="form-nuevo-insumo-title"',
  'id="form-nuevo-insumo-title"',
  'aria-labelledby="form-nuevo-entregable-title"',
  'id="form-nuevo-entregable-title"',
  'Se descartará junto con el registro',
  'retirarBorradorEdicion(elementoEliminar.kind, elementoEliminar.item.id);',
  'label={`Cancelar edición de insumo ${insumo.nombre}`}',
  'label="Cancelar registro de insumo"',
  'label={`Cancelar edición de entregable ${entregable.nombre}`}',
  'label="Cancelar registro de entregable"',
]) {
  if (!insumosEntregablesSource.includes(editorContract)) {
    failures.push(`Insumos y entregables no conserva el editor inline reversible ${editorContract}`);
  }
}
// Contrato reemplazado por decisión del usuario (21 de julio de 2026): el
// ciclo del entregable pasa a ser un instrumento de primera clase. Se retira
// el modo de altura intrínseca —la vista ocupa siempre la ventana completa,
// como los demás workbenches— y en su lugar se protegen: (1) el stepper con
// los cinco estados canónicos del dominio, capaz de avanzar y retroceder;
// (2) la confirmación explícita vía ConfirmActionDialog antes de persistir
// cualquier cambio de estado (cancelar no muta); y (3) el historial visible
// de transiciones con su contador de rondas de revisión.
for (const deliverableCycleContract of [
  'className="entregable-stepper"',
  'className="entregable-paso"',
  "aria-current={esActual ? 'step' : undefined}",
  'aria-disabled={esActual || undefined}',
  'data-recorrido={indice < indiceActual || undefined}',
  '; requiere confirmación`}',
  'onClick={() => onSolicitarCambioEstado(entregable, paso)}',
  'const solicitarCambioEstado = (entregable, estadoDestino) => {',
  'const confirmarCambioEstado = () => {',
  "mutate(mut.updSub(proyecto.id, 'entregables', cambioEstado.id, { estado: cambioEstado.a }));",
  'onConfirm={confirmarCambioEstado}',
  'onClose={() => setCambioEstado(null)}',
  'Nada se guarda hasta confirmar.',
  'className="entregable-historial"',
  'El historial de revisiones se registra desde hoy.',
  "transiciones.filter((paso) => paso.a === 'en_revision').length",
  'className="entregable-rondas"',
  'aria-expanded={historialVisible}',
]) {
  if (!insumosEntregablesSource.includes(deliverableCycleContract)) {
    failures.push(`Insumos y entregables no conserva el ciclo gobernado del entregable ${deliverableCycleContract}`);
  }
}
// El chip de mutación directa no puede volver: ningún cambio de estado del
// entregable se persiste con un solo clic.
if (insumosEntregablesSource.includes('{ estado: estado.siguiente }')) {
  failures.push('Insumos y entregables reintrodujo el avance de estado sin confirmación explícita');
}
if (insumosEntregablesSource.includes('data-altura-intrinseca') || projectsCssSource.includes('data-altura-intrinseca')) {
  failures.push('Insumos y entregables reintrodujo el modo de altura intrínseca retirado el 21 de julio de 2026');
}
for (const fullHeightWorkbenchCssContract of [
  '.insumos-workbench {',
  'height: 100%;',
  'max-height: 100%;',
  'grid-template-rows: auto minmax(0, 1fr);',
  '.entregable-ciclo {',
  '.entregable-stepper {',
  '.entregable-historial {',
  // Salvaguarda responsiva: por debajo del ancho soportado las lanes se
  // apilan y la página vuelve a scrollear (no es el modo intrínseco).
  '.insumos-workbench { min-height: auto; height: auto; max-height: none; grid-template-rows: auto auto; }',
]) {
  if (!projectsCssSource.includes(fullHeightWorkbenchCssContract)) {
    failures.push(`Insumos y entregables no conserva el workbench de ventana completa ${fullHeightWorkbenchCssContract}`);
  }
}
if (/setCreando(?:Insumo|Entregable)/.test(insumosEntregablesSource)) {
  failures.push('Insumos y entregables no debe representar dos modos de creación independientes');
}
if (/onEdit=\{\(\) => setEdicion/.test(insumosEntregablesSource)) {
  failures.push('Insumos y entregables debe activar la edición mediante el modo de trabajo exclusivo');
}
if (/setEdicion(?:Insumo|Entregable)/.test(insumosEntregablesSource)) {
  failures.push('Insumos y entregables no debe confundir el borrador con la edición activa');
}
if ((insumosEntregablesSource.match(/<AppDateField/g) ?? []).length !== 2) {
  failures.push('Insumos y entregables debe usar AppDateField en creación y edición');
}
if (insumosEntregablesSource.includes('fmtCorto(')) {
  failures.push('Insumos y entregables no debe ocultar el año de sus compromisos');
}
if ((insumosEntregablesSource.match(/if \(event\.key !== 'Escape'\) return;/g) ?? []).length !== 4) {
  failures.push('Insumos y entregables debe permitir Escape en ambos modos de creación y edición');
}
if (/<input\s+[^>]*type=["']date["']/s.test(insumosEntregablesSource)) {
  failures.push('Insumos y entregables no debe duplicar controles de fecha nativos fuera de AppDateField');
}
for (const editorGeometryContract of [
  '.lista-edicion-entregable {',
  'grid-column: 2 / 4;',
  'min-height: calc(var(--row-comfortable) + var(--space-7));',
  '.lista-edicion-entregable .lista-edicion-actions { grid-column: 1 / -1; }',
]) {
  if (!projectsCssSource.includes(editorGeometryContract)) {
    failures.push(`Insumos y entregables no conserva la geometría gobernada del editor ${editorGeometryContract}`);
  }
}
for (const createFieldLabelContract of [
  '.entregable-create-form .astryx-field-label {',
  'font-size: var(--text-micro);',
  'letter-spacing: .06em;',
  'text-transform: uppercase;',
]) {
  if (!projectsCssSource.includes(createFieldLabelContract)) {
    failures.push(`Insumos y entregables no conserva etiquetas de creación coherentes ${createFieldLabelContract}`);
  }
}
for (const priorityContract of [
  'data-prioritario={esSiguiente || undefined}',
  "'próximo compromiso, '",
  'const resumenTemporal = esSiguiente ? `Próximo · ${temporal.texto}` : temporal.texto;',
  '`Compromiso externo · ${resumenTemporal}`',
]) {
  if (!insumosEntregablesSource.includes(priorityContract)) {
    failures.push(`Insumos y entregables no conserva la prioridad del siguiente compromiso ${priorityContract}`);
  }
}
for (const emptyActionContract of [
  'data-insumos-vacio={proyecto.insumos.length === 0 || undefined}',
  '{proyecto.insumos.length > 0 && (',
  '{proyecto.entregables.length > 0 && (',
  "label={hayBorradorNuevoInsumo ? 'Continuar insumo' : 'Registrar primer insumo'}",
  "description={hayBorradorNuevoInsumo",
  "label={hayBorradorNuevoEntregable ? 'Continuar entregable' : 'Registrar primer entregable'}",
  "description={hayBorradorNuevoEntregable",
  "? 'El borrador sigue disponible.'",
  'const entregablesPorCerrar = proyecto.entregables.length - entregablesCerrados;',
  "proyecto.entregables.length ? `${entregablesPorCerrar} por cerrar` : 'Sin compromisos'",
  "proyecto.entregables.length ? 'Sin compromisos abiertos' : 'Sin compromisos definidos'",
  "proyecto.entregables.length ? 'Todos los entregables están cerrados.' : 'Registra el primer entregable para activar el seguimiento.'",
]) {
  if (!insumosEntregablesSource.includes(emptyActionContract)) {
    failures.push(`Insumos y entregables no conserva una única acción contextual en vacío ${emptyActionContract}`);
  }
}
for (const disclosureContract of [
  'aria-expanded={creandoInsumo}',
  "aria-controls={creandoInsumo ? 'form-nuevo-insumo' : undefined}",
  'aria-expanded={creandoEntregable}',
  "aria-controls={creandoEntregable ? 'form-nuevo-entregable' : undefined}",
]) {
  if (!insumosEntregablesSource.includes(disclosureContract)) {
    failures.push(`Los controles persistentes de creación no conservan su relación montada ${disclosureContract}`);
  }
}
if (insumosEntregablesSource.includes('aria-expanded={false}')) {
  failures.push('Las acciones efímeras de primer registro no deben simular un disclosure persistente');
}
for (const dialogAccessibilityContract of [
  "role={tone === 'destructive' ? 'alertdialog' : undefined}",
  'aria-label={title}',
  'aria-describedby={children ? descriptionId : undefined}',
  '<div id={descriptionId}>{children}</div>',
]) {
  if (!confirmActionDialogSource.includes(dialogAccessibilityContract)) {
    failures.push(`ConfirmActionDialog no conserva el contrato accesible ${dialogAccessibilityContract}`);
  }
}
if (!projectsCssSource.includes('.entregables-rows > li[data-vencido][data-prioritario] {')) {
  failures.push('Insumos y entregables vuelve a teñir todas las filas atrasadas en lugar de priorizar el siguiente compromiso');
}
for (const overdueHierarchyContract of [
  '.entregables-rows > li[data-vencido] .entregable-deadline small {',
  '.entregables-rows > li[data-vencido][data-prioritario] .entregable-deadline small {',
  'color: var(--danger-fg);',
]) {
  if (!projectsCssSource.includes(overdueHierarchyContract)) {
    failures.push(`Insumos y entregables no conserva la jerarquía cromática del atraso ${overdueHierarchyContract}`);
  }
}
if ((insumosEntregablesSource.match(/className="lista-eliminar"/g) || []).length !== 2) {
  failures.push('Insumos y entregables no identifica ambas acciones destructivas de fila');
}
for (const quietDeleteContract of [
  '@media (hover: hover) and (pointer: fine) {',
  '.insumos-rows > li .lista-eliminar:not(:focus-visible),',
  '.entregables-rows > li .lista-eliminar:not(:focus-visible) {',
  '.insumos-rows > li:focus-within .lista-eliminar,',
  '.entregables-rows > li:focus-within .lista-eliminar {',
]) {
  if (!projectsCssSource.includes(quietDeleteContract)) {
    failures.push(`Insumos y entregables no conserva la acción destructiva silenciosa y accesible ${quietDeleteContract}`);
  }
}
for (const rowContextContract of [
  '.lista-nombre-editable > .lista-nombre-texto {',
  '.lista-nombre-editable > .astryx-badge { flex: 0 0 auto; }',
  '.lista-nombre-editable:focus-visible {',
  '.insumos-rows > li:focus-within,',
  '.entregables-rows > li:not([data-prioritario]):focus-within {',
  '.insumos-rows > li:hover,',
  '.entregables-rows > li:not([data-prioritario]):hover {',
  'background: var(--surface-subtle);',
]) {
  if (!projectsCssSource.includes(rowContextContract)) {
    failures.push(`Insumos y entregables no conserva el contexto inmediato de la fila activa ${rowContextContract}`);
  }
}
for (const activeEditorVisibilityContract of [
  'function useEditorEntregableVisible({ entregableId, listaRef, medir }) {',
  'const idEdicionActiva = edicionEntregable?.id;',
  'useEditorEntregableVisible({',
  'entregableId: idEdicionActiva,',
  'elemento.dataset.entregableId === String(entregableId)',
  'data-entregable-id={entregable.id}',
  "const objetivo = fila.querySelector('form') ?? fila;",
  'objetivoRect.bottom > listaRect.bottom',
  'lista.scrollTop + ajuste',
  "behavior: 'auto',",
  "objetivo.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });",
  'new ResizeObserver(mantenerEditorVisible)',
  "window.addEventListener('resize', mantenerEditorVisible);",
  'observer?.observe(lista);',
  'observer?.observe(objetivo);',
  "window.removeEventListener('resize', mantenerEditorVisible);",
  'medir();',
]) {
  if (!insumosEntregablesSource.includes(activeEditorVisibilityContract)) {
    failures.push(`Insumos y entregables no mantiene visible el editor activo ${activeEditorVisibilityContract}`);
  }
}
if (!projectsCssSource.includes('.lista-edicion-inline {\n  min-width: 0;\n  scroll-margin-block: var(--space-3);')) {
  failures.push('Insumos y entregables no conserva el margen visible del editor');
}
if (!projectsCssSource.includes('.entregables-rows:has(.lista-edicion-entregable) {\n  padding-block-end: calc(var(--space-3) + var(--space-2));')) {
  failures.push('Insumos y entregables no conserva el cierre interno del editor');
}
for (const temporalHorizonContract of [
  '.entregables-horizon {',
  'background: color-mix(in srgb, var(--surface-mist) 48%, var(--surface));',
  '.entregables-horizon-copy > svg {',
  '.entregables-horizon > time { flex: 0 0 auto; }',
]) {
  if (!projectsCssSource.includes(temporalHorizonContract)) {
    failures.push(`Insumos y entregables no conserva el cierre temporal ${temporalHorizonContract}`);
  }
}
for (const verticalScrollContract of [
  'function useNavegacionVerticalEntregables(claveMedida) {',
  'const alturaFilaMinima = alturasFilas.length ? Math.min(...alturasFilas) : 0;',
  'const tolerancia = Math.max(1, alturaFilaMinima / 8);',
  'lista.scrollHeight - lista.clientHeight',
  'inicioVisible: visibles.length ? visibles[0].indice + 1 : 0,',
  'finVisible: visibles.length ? visibles.at(-1).indice + 1 : 0,',
  'total: lista.children.length,',
  'hasTabularNumbers\n                  role="status"\n                  aria-live="polite"\n                  aria-atomic="true"',
  '{scrollEntregables.inicioVisible}–{scrollEntregables.finVisible} de {scrollEntregables.total}',
  "typeof ResizeObserver === 'undefined'",
  "label={scrollEntregables.puedeSubir",
  "? 'Ver entregables anteriores'",
  "label={scrollEntregables.puedeBajar",
  "? 'Ver más entregables'",
  'isDisabled={!scrollEntregables.puedeSubir}',
  'isDisabled={!scrollEntregables.puedeBajar}',
  'id="lista-entregables"',
  'aria-controls="lista-entregables"',
  'onScroll={medirScrollEntregables}',
  "behavior: 'auto',",
]) {
  if (!insumosEntregablesSource.includes(verticalScrollContract)) {
    failures.push(`Insumos y entregables no conserva la navegación vertical densa ${verticalScrollContract}`);
  }
}
for (const creationCloseContract of [
  "label={creandoInsumo ? 'Descartar'",
  'icon={creandoInsumo ? <IconCerrar /> : <IconAgregar />}',
  "? 'Descartar registro de insumo'",
  "label={creandoEntregable ? 'Descartar'",
  'icon={creandoEntregable ? <IconCerrar /> : <IconAgregar />}',
  "? 'Descartar registro de entregable'",
]) {
  if (!insumosEntregablesSource.includes(creationCloseContract)) {
    failures.push(`Insumos y entregables no conserva el cierre contextual de creación ${creationCloseContract}`);
  }
}
if (!projectsCssSource.includes('.entregables-scroll-icon--up { transform: rotate(180deg); }')) {
  failures.push('Insumos y entregables no distingue la dirección de sus controles de recorrido vertical');
}
if (insumosEntregablesSource.includes('data-contenido-breve') || projectsCssSource.includes('[data-contenido-breve]')) {
  failures.push('Insumos y entregables vuelve a colapsar su frame cuando el contenido es breve');
}
for (const responsiveContract of [
  '@container proyecto (min-width: 821px) {',
  '.insumos-lanes[data-insumos-vacio] {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--inputs {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables > .astryx-empty-state {',
  'align-self: stretch;',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables { border-inline-start: 0; }',
  '.insumos-lane .astryx-empty-state { padding-block: var(--space-4); }',
  '.insumos-lane .astryx-empty-state > [aria-hidden="true"] { display: none; }',
  '.insumos-lane--inputs > .astryx-empty-state {',
  'grid-template-columns: minmax(0, 1fr) auto;',
  '.insumos-lane--inputs > .astryx-empty-state > [aria-hidden="true"] + div {',
  '.insumos-lane--deliverables > .astryx-empty-state {',
  '.insumos-lane--deliverables > .astryx-empty-state > [aria-hidden="true"] + div {',
  '@container proyecto (max-width: 440px) {',
  '@container proyecto (max-width: 360px) {',
]) {
  if (!projectsCssSource.includes(responsiveContract)) {
    failures.push(`Insumos y entregables no conserva la degradación compacta progresiva ${responsiveContract}`);
  }
}
for (const compactCommandContract of [
  '@container proyecto (min-width: 760px) and (max-width: 1000px) {',
  'grid-template-columns: minmax(0, .8fr) minmax(0, 1.3fr) minmax(0, .9fr);',
  'gap: var(--space-3);',
  'padding: var(--space-3);',
  '.insumos-flow { gap: var(--space-1); }',
  '.insumos-flow-stage { padding-inline: var(--space-1); }',
]) {
  if (!projectsCssSource.includes(compactCommandContract)) {
    failures.push(`Insumos y entregables no conserva la cadena horizontal en escritorio compacto ${compactCommandContract}`);
  }
}
for (const compactDeliverableFormContract of [
  '@container proyecto (min-width: 721px) and (max-width: 1000px) {',
  'grid-template-columns: minmax(var(--column-label), .55fr) minmax(0, 1fr) minmax(var(--column-label), .7fr);',
  '.entregable-create-form .insumos-create-copy { grid-column: 1; }',
]) {
  if (!projectsCssSource.includes(compactDeliverableFormContract)) {
    failures.push(`Insumos y entregables no conserva el formulario horizontal en escritorio compacto ${compactDeliverableFormContract}`);
  }
}
for (const compactEmptyLaneContract of [
  '@container proyecto (min-width: 720px) and (max-width: 820px) {',
  '.insumos-lane:has(> .astryx-empty-state) {',
  'grid-template-columns: minmax(0, .72fr) minmax(0, 1.28fr);',
  '.insumos-lane:has(> .astryx-empty-state) > .insumos-lane-header {',
  '.insumos-lane:has(> .astryx-empty-state) > .astryx-empty-state {',
  'border-inline-start: var(--border-width) solid var(--border);',
]) {
  if (!projectsCssSource.includes(compactEmptyLaneContract)) {
    failures.push(`Insumos y entregables no conserva el vacío horizontal compacto ${compactEmptyLaneContract}`);
  }
}
for (const wideEmptyDeliverableContract of [
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables:has(> .astryx-empty-state) {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables:has(> .astryx-empty-state) > .insumos-lane-header {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables > .astryx-empty-state {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane .astryx-empty-state > [aria-hidden="true"] {',
  'grid-template-columns: minmax(0, 1fr) auto;',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables > .astryx-empty-state > [aria-hidden="true"] + div {',
  '.insumos-lanes[data-insumos-vacio] .insumos-lane--deliverables > .astryx-empty-state > div:last-child {',
]) {
  if (!projectsCssSource.includes(wideEmptyDeliverableContract)) {
    failures.push(`Insumos y entregables no conserva el vacío de entregables editorial ${wideEmptyDeliverableContract}`);
  }
}
const compactWorkbenchStart = projectsCssSource.indexOf('@container proyecto (max-width: 720px) {');
const compactCommandStart = projectsCssSource.indexOf('@container proyecto (max-width: 440px) {');
const compactWorkbenchSource = projectsCssSource.slice(compactWorkbenchStart, compactCommandStart);
if (
  compactWorkbenchSource.includes('.insumos-command {')
  || compactWorkbenchSource.includes('.insumos-flow {')
  || compactWorkbenchSource.includes('.insumos-lane-header {')
) {
  failures.push('Insumos y entregables vuelve a apilar prematuramente la cadena o sus cabeceras a 720px útiles');
}
for (const compactFormContract of [
  '.insumos-create-form:not(.entregable-create-form) { grid-template-columns: minmax(0, 1fr); }',
  '.entregable-create-form { grid-template-columns: minmax(0, 1fr) minmax(var(--column-label), .7fr); }',
  '.entregable-create-form .insumos-create-copy { grid-column: 1 / -1; }',
]) {
  if (!compactWorkbenchSource.includes(compactFormContract)) {
    failures.push(`Insumos y entregables no conserva el formulario de entregable en dos columnas a 720px útiles: ${compactFormContract}`);
  }
}
const compactCommandSource = projectsCssSource.slice(compactCommandStart);
for (const compactHeaderContract of [
  '.lista-edicion-entregable { grid-template-columns: minmax(0, 1fr); }',
  '.insumos-lane-header { align-items: stretch; flex-direction: column; }',
  '.insumos-lane-header > .astryx-button { justify-content: center; }',
  '.insumos-lane--inputs > .astryx-empty-state > div:last-child { justify-self: center; }',
  '.insumos-lane--deliverables > .astryx-empty-state > div:last-child { justify-self: center; }',
  '.entregable-create-form .insumos-create-copy { grid-column: 1; }',
]) {
  if (!compactCommandSource.includes(compactHeaderContract)) {
    failures.push(`Insumos y entregables no reserva el apilado de cabeceras para el ancho compacto ${compactHeaderContract}`);
  }
}
if (!projectsSource.includes("aria-live={seccionVisible === 'insumos-entregables' ? undefined : 'polite'}")) {
  failures.push('Proyectos vuelve a anunciar todo el workbench de insumos y entregables como una única región viva');
}
if (!projectsSource.includes('<InsumosEntregables\n                  key={proyecto.id}')) {
  failures.push('Proyectos no aísla el estado local de insumos y entregables por identidad de proyecto');
}
if (insumosEntregablesSource.includes('}, [proyecto.id]);')) {
  failures.push('Insumos y entregables duplica con un efecto pasivo el remonte sincrónico por proyecto');
}
for (const nativeTooltip of ['title="Alternar recibido/pendiente"', 'title={`Cambiar a ', 'title={`Editar insumo: ', 'title={`Editar entregable: ']) {
  if (insumosEntregablesSource.includes(nativeTooltip)) {
    failures.push(`Insumos y entregables reintrodujo ayuda nativa fuera de Astryx: ${nativeTooltip}`);
  }
}
if (!kitSource.includes('id="M04"') || !kitSource.includes('<BrandBootMark')) {
  failures.push('el Kit no expone M04 con la firma de arranque compartida');
}
for (const actionPrimitive of ['AppDateField', 'ConfirmActionDialog']) {
  if (!kitSource.includes(`<${actionPrimitive}`)) {
    failures.push(`el Kit A03/A04 no ejercita la primitiva compartida ${actionPrimitive}`);
  }
}
const uiSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'ui.jsx'), 'utf8');
for (const tooltipContract of [
  "@astryxdesign/core/Tooltip",
  'buttonRef',
  'disabledReason',
  "tooltipPlacement = 'above'",
  "tooltipAlignment = 'center'",
  'placement={tooltipPlacement}',
  'alignment={tooltipAlignment}',
  'aria-disabled={hasDisabledReason || undefined}',
  '<IconButton label={closeLabel} Icon={IconCerrar}',
  'export function useInspectorEscape',
  "document.querySelector('[role=\"dialog\"], dialog[open]')",
  'returnFocusRef?.current?.focus()',
]) {
  if (!uiSource.includes(tooltipContract)) {
    failures.push(`IconButton no conserva el contrato contextual ${tooltipContract}`);
  }
}
if ((insumosEntregablesSource.match(/tooltipPlacement="start"/g) ?? []).length !== 2) {
  failures.push('Las acciones destructivas de Insumos y entregables deben orientar su ayuda hacia el interior');
}
if (!kitSource.includes('disabledReason="Disponible cuando no existan vínculos activos"')) {
  failures.push('el Kit A01 no ejercita la razón accesible de un IconButton inactivo');
}
if (!kitSource.includes('Toda acción solo-icono usa IconButton + Tooltip')) {
  failures.push('el Kit A01 no declara la regla sistémica para acciones solo-icono');
}
const iconActionConsumers = [
  ['app/App.jsx', ['label="Cerrar aviso"']],
  ['components/AppDialogHeader.jsx', ['label="Cerrar diálogo"', 'buttonRef={closeControlRef}']],
  ['components/AsignacionesProyecto.jsx', ['className="asignacion-quitar"', 'tooltip="Quitar asignación"']],
  ['components/Catalogos.jsx', ['<IconButton danger label={`Eliminar ${item.nombre}`}']],
  ['components/CentroAtencion.jsx', ['tooltip={[\'agenda\', \'alistamiento\'].includes(item.tipo)']],
  ['components/ControlProyecto.jsx', ['tooltip="Eliminar riesgo"']],
  ['components/GobernanzaCartera.jsx', ['className="gobernanza-abrir"']],
  ['components/OportunidadesCartera.jsx', ['label="Cerrar inspector"']],
  ['components/SaludCartera.jsx', ['className="salud-proyecto-abrir"']],
  ['modules/calendario/Calendario.jsx', ['label="Cancelar edición"', 'label="Periodo anterior"', 'label="Periodo siguiente"', 'label="Limpiar búsqueda"']],
  ['modules/proyectos/Gantt.jsx', ['disabledReason="Ya estás en la escala más global"', 'className={`gantt-toggle']],
  ['modules/proyectos/GanttInspector.jsx', ['label="Cerrar detalle"']],
  ['modules/proyectos/Proyectos.jsx', ['tooltip="Eliminar fase"']],
  ['modules/proyectos/EntregablesLane.jsx', ['tooltip="Eliminar entregable"']],
  ['modules/proyectos/InsumosLane.jsx', ['tooltip="Eliminar insumo"']],
];
for (const [consumer, contracts] of iconActionConsumers) {
  const source = fs.readFileSync(path.join(SRC_ROOT, consumer), 'utf8');
  for (const contract of contracts) {
    if (!source.includes(contract)) failures.push(`${consumer} no consume el contrato IconButton ${contract}`);
  }
}
for (const file of jsxFiles) {
  if (relative(file) === 'components/ui.jsx') continue;
  const source = fs.readFileSync(file, 'utf8');
  for (const marker of [
    '<button className="icon-btn"',
    '<button type="button" className="cal-icon-btn"',
    '<button className="gantt-inspector-close"',
    '>×</button>',
  ]) {
    const offset = source.indexOf(marker);
    if (offset >= 0) fail(file, source, offset, `acción solo-icono heredada fuera de IconButton: ${marker}`);
  }
}
for (const temporalContract of ['kit-temporal-range', 'Ajustar ventana', 'cancelarRangeEditor', '<dt>Edición</dt>', '<dt>Editor compacto</dt>']) {
  if (!kitSource.includes(temporalContract)) {
    failures.push(`el Kit C01 no conserva el contrato temporal ${temporalContract}`);
  }
}
const equipoSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'equipo', 'Equipo.jsx'), 'utf8');
if (!equipoSource.includes('<IconButton') || !equipoSource.includes('disabledReason={!sePuedeRetirar')) {
  failures.push('Equipo > Gestión no consume el IconButton contextual compartido');
}
for (const teamContract of [
  'function GestionGrupos',
  'mut.addGrupoEquipo',
  'mut.updGrupoEquipo',
  'mut.delGrupoEquipo',
  'label="Grupo"',
  'seccionesPersonas.map',
]) {
  if (!equipoSource.includes(teamContract)) failures.push(`Equipo no conserva el contrato de grupos editables ${teamContract}`);
}
const cargaSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'carga', 'Carga.jsx'), 'utf8');
const capacityPlanningSource = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'capacity-planning.js'), 'utf8');
for (const capacityProjectionContract of [
  'const HORIZONTES = [4, 8, 12];',
  "{ id: 'carga', label: 'Ver carga' }",
  "{ id: 'aliviar', label: 'Cómo aliviar' }",
  'responsables: responsablesActivos(data)',
  'data={datosFiltrados}',
  'Sin integrantes activos',
]) {
  if (!cargaSource.includes(capacityProjectionContract)) {
    failures.push(`Proyección de carga no conserva el universo operativo dinámico ${capacityProjectionContract}`);
  }
}
const avatarThemeSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'theme.css'), 'utf8');
for (const avatarContract of [
  'avatar--rol-${rol}',
  'avatar--rol-analista',
  'avatar--rol-practicante',
  'avatar--rol-consultor',
  'avatar--rol-sin_definir',
]) {
  const source = avatarContract.startsWith('avatar--rol-${') ? uiSource : avatarThemeSource;
  if (!source.includes(avatarContract)) failures.push(`Avatar no conserva la identidad cromática por rol ${avatarContract}`);
}
for (const primitive of ['BarrasApiladas', 'PillApilada', 'ColumnasPorDia', 'FilaAvance', 'ChartEmptyState']) {
  if (!kitSource.includes(`<${primitive}`)) {
    failures.push(`el Kit D03 no ejercita la primitiva compartida ${primitive}`);
  }
}
const chartKitSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'graficos.jsx'), 'utf8');
for (const recipe of ['CHART_GEOMETRY', 'stacked:', 'stackedHeight:', 'pillHeight:', 'pulseHeight:', 'barMaxWidth:', 'axisLabelOffsetX:']) {
  if (!chartKitSource.includes(recipe)) failures.push(`graficos.jsx no gobierna la receta ${recipe}`);
}
if (!chartKitSource.includes("size = 'standard'")) {
  failures.push('las primitivas compactas no exponen tamaños semánticos');
}
if (fs.existsSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'gantt-redesign.css'))) {
  failures.push('gantt-redesign.css reapareció: Gantt debe tener una sola capa visual');
}
const ganttSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'Gantt.jsx'), 'utf8');
const ganttCss = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'proyectos', 'gantt.css'), 'utf8');
const scheduleBaselineSource = fs.readFileSync(path.join(SRC_ROOT, 'lib', 'schedule-baseline.js'), 'utf8');
for (const temporalContract of [
  'const [editandoVentana, setEditandoVentana] = useState(false);',
  'ventanaTriggerRef',
  'cancelarEdicionVentana',
  "event.key !== 'Escape'",
  'className="gantt-date-cancel"',
  'useInspectorEscape(cerrarInspector, Boolean(detalleSeleccionado))',
]) {
  if (!ganttSource.includes(temporalContract)) failures.push(`Gantt no conserva el contrato temporal ${temporalContract}`);
}
for (const baselineConfirmationContract of [
  'aceptarCambiosLineasBaseCronograma',
  'cambiosPendientesPlan',
  'cambiosPendientesCartera',
  'proyectosConCambiosPlan',
  'confirmacionCartera',
  "'Confirmar cambios'",
  "'Confirmar cambios de la cartera'",
  "'Plan confirmado'",
  'etiquetas +/− días',
  'gantt-change-count',
  'gantt-baseline-project-list',
]) {
  if (!ganttSource.includes(baselineConfirmationContract) && !ganttCss.includes(baselineConfirmationContract)) {
    failures.push(`Gantt no conserva la confirmación contextual de variaciones ${baselineConfirmationContract}`);
  }
}
for (const atomicBaselineContract of [
  'export function aceptarCambiosLineasBaseCronograma',
  'if (!analysis.existe || analysis.desviadas === 0) continue;',
  'proyectos: data.proyectos.map',
]) {
  if (!scheduleBaselineSource.includes(atomicBaselineContract)) {
    failures.push(`La línea base no conserva la aceptación atómica multi-proyecto ${atomicBaselineContract}`);
  }
}
for (const inspectorContract of [
  'returnFocusRef={inspectorTriggerRef}',
  'returnFocusRef={readInspectorTriggerRef}',
  '<dt>Salida</dt>',
  'un diálogo abierto conserva prioridad',
]) {
  if (!kitSource.includes(inspectorContract)) failures.push(`el Kit no conserva el contrato reversible de inspector ${inspectorContract}`);
}
if (!ganttCss.includes('.gantt-date-cancel')) {
  failures.push('Gantt no estiliza la salida reversible de su editor temporal');
}
const calendarSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'calendario', 'Calendario.jsx'), 'utf8');
for (const temporalContract of [
  'cancelarInspectorConEscape',
  "event.key !== 'Escape'",
  'const editorAbierto = Boolean(',
  "cal-workspace ${editorAbierto ? 'is-editing' : ''}",
  'cal-inspector cal-inspector-editor',
  'onEditarCronograma',
  'evento.esEntregable',
  'Los cambios actualizan el mismo elemento que usa Cronograma.',
]) {
  if (!calendarSource.includes(temporalContract)) failures.push(`Calendario no conserva el contrato reversible ${temporalContract}`);
}
if (calendarSource.includes('FormularioCronograma')) {
  failures.push('Calendario reintrodujo un editor duplicado del cronograma');
}
const calendarCss = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'calendario', 'calendario.css'), 'utf8');
for (const temporalContract of [
  '.cal-workspace.is-editing .cal-canvas',
  '.cal-workspace.is-editing .cal-inspector',
  '.cal-inspector-editor > .cal-form',
  'flex: 1 1 var(--column-label);',
  'margin-top: auto;',
]) {
  if (!calendarCss.includes(temporalContract)) failures.push(`Calendario no conserva la geometría compacta ${temporalContract}`);
}

const puertoCss = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'puerto', 'puerto.css'), 'utf8');
for (const token of ['--puerto-project-col', '--puerto-progress-col', '--puerto-owner-col']) {
  if (!puertoCss.includes(token)) failures.push(`Puerto no declara su receta compartida ${token}`);
}
const puertoSource = fs.readFileSync(path.join(SRC_ROOT, 'modules', 'puerto', 'Puerto.jsx'), 'utf8');
const kanbanSource = fs.readFileSync(path.join(SRC_ROOT, 'components', 'KanbanBoard.jsx'), 'utf8');
const kanbanCss = fs.readFileSync(path.join(SRC_ROOT, 'components', 'kanban-board.css'), 'utf8');
const kanbanImport = "import { KanbanBoard, KanbanCard, KanbanLane } from '../../components/KanbanBoard.jsx';";
for (const [consumer, source] of [['Cartera', puertoSource], ['Kit C02', kitSource]]) {
  if (!source.includes(kanbanImport)) failures.push(`${consumer} no importa el Kanban compartido`);
}
for (const component of ['KanbanBoard', 'KanbanLane', 'KanbanCard']) {
  if (!kanbanSource.includes(`export function ${component}`)) {
    failures.push(`el Kit Kanban compartido no exporta ${component}`);
  }
  for (const [consumer, source] of [['Cartera', puertoSource], ['Kit C02', kitSource]]) {
    if (!source.includes(`<${component}`)) failures.push(`${consumer} no consume ${component} compartido`);
  }
}
for (const sharedContract of [
  'grid-auto-flow: column;',
  'overflow-x: auto;',
  '.kanban-lane-body',
  'overflow-y: auto;',
  'data-drop-target',
]) {
  const source = sharedContract === 'data-drop-target' ? kanbanSource : kanbanCss;
  if (!source.includes(sharedContract)) failures.push(`Kanban compartido no conserva ${sharedContract}`);
}
for (const productionContract of [
  'compararUrgencia',
  'dias <= 14',
  "responsabilidad === 'coordina'",
  'Sin coordinación',
  '<ChipEstadoProyecto proyecto={p} data={data} siempre />',
  '<strong>Etapas de cartera</strong>',
]) {
  if (!puertoSource.includes(productionContract)) failures.push(`Cartera > Kanban no conserva ${productionContract}`);
}
for (const duplicatedRecipe of [
  ['Puerto JSX', puertoSource, 'pipeline-col-head'],
  ['Puerto CSS', puertoCss, '.pipeline-col-head'],
  ['Kit JSX', kitSource, 'className="kit-kanban-lane"'],
  ['Kit JSX', kitSource, 'className="kit-kanban-card"'],
  ['Kit CSS', fs.readFileSync(path.join(SRC_ROOT, 'modules', 'kit', 'kit-visual.css'), 'utf8'), '.kit-kanban-lane'],
]) {
  if (duplicatedRecipe[1].includes(duplicatedRecipe[2])) {
    failures.push(`${duplicatedRecipe[0]} reintrodujo una implementación Kanban paralela: ${duplicatedRecipe[2]}`);
  }
}
if (!kitSource.includes('<dt>Componente</dt>') || !kitSource.includes('KanbanBoard, KanbanLane y KanbanCard')) {
  failures.push('el Kit C02 no documenta el consumo de los componentes Kanban compartidos');
}

const astryxSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'astryx-theme.js'), 'utf8');
const astryxGenerated = fs.readFileSync(path.join(SRC_ROOT, 'app', 'rumbo.css'), 'utf8');
for (const token of ['--radius-inner', '--radius-chat', '--radius-full']) {
  if (!astryxSource.includes(`'${token}'`) || !astryxGenerated.includes(`${token}: var(`) && token !== '--radius-chat') {
    failures.push(`el tema Astryx no compila de forma reproducible ${token}`);
  }
}
if (!astryxGenerated.includes('--radius-chat: calc(var(--grid-module) - 2px)')) {
  failures.push('el tema Astryx generado no conserva --radius-chat semántico');
}

const requiredTokens = [
  '--grid-unit', '--space-1', '--space-9', '--text-body', '--text-section',
  '--sidebar-w', '--content-margin', '--radius-card', '--data-primary', '--seq-4',
  '--dur-route-header', '--dur-route-toolbar', '--dur-route-body', '--dur-stagger',
];
const tokensSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'tokens.css'), 'utf8');
for (const token of requiredTokens) {
  if (!tokensSource.includes(`${token}:`)) failures.push(`tokens.css no contiene ${token}`);
}
const tokensDigest = crypto.createHash('sha256').update(tokensSource).digest('hex');
const harmonySource = fs.readFileSync(path.join(APP_ROOT, '..', 'branding', 'harmony-contract.md'), 'utf8');
if (!harmonySource.includes(`sha256:${tokensDigest}`)) {
  failures.push(`Harmony Contract no fija el hash vigente de app/src/app/tokens.css: sha256:${tokensDigest}`);
}

const themeSource = fs.readFileSync(path.join(SRC_ROOT, 'app', 'theme.css'), 'utf8');
for (const token of ['--field-min-compact', '--field-min-standard', '--field-min-wide', '--dialog-width-compact', '--dialog-width-form', '--dialog-width-import']) {
  if (!themeSource.includes(`${token}:`)) failures.push(`theme.css no contiene la receta runtime ${token}`);
}

const spacingAdherence = stats.magicPx === 0 ? 100 : Number((100 * (stats.structuralPx + stats.governedPx) / (stats.structuralPx + stats.governedPx + stats.magicPx)).toFixed(1));
const tokenization = stats.magicPx === 0 ? 100 : Number((100 * stats.tokenRefs / (stats.tokenRefs + stats.magicPx)).toFixed(1));
const typeAdherence = stats.rawFontSizes === 0 ? 100 : 0;

console.log('Rumbo Visual Kit — gate estático');
console.log(`CSS auditado: ${stats.cssFiles} archivos · ${stats.declarations} declaraciones`);
console.log(`Geometría: ${spacingAdherence}% adherencia · ${tokenization}% tokenización · ${stats.magicPx} magic`);
console.log(`JSX auditado: ${stats.jsxFiles} archivos · ${stats.jsxGeometryValues} valores geométricos · ${stats.jsxMagicGeometry} magic`);
console.log(`Reportes: ${stats.reportFiles} generadores · ${stats.reportMagicMm} mm fuera del kit · ${stats.reportMagicPx} px magic`);
console.log(`Tipografía: ${typeAdherence}% · colores sólidos sin token: ${stats.rawSolidColors}`);
console.log(`Motion: ${stats.rawMotionValues} duraciones literales · ${stats.reducedMotionPins} pines de reduced-motion`);
console.log(`Gráficas: CHART_GEOMETRY compartida · ${stats.rawChartSizeProps} tamaños numéricos en consumidores`);
console.log(`Ayuda contextual: Tooltip Astryx + razón de inactividad · ${iconActionConsumers.length} consumidores gobernados`);
console.log('Workbench temporal: ventana compacta + edición contextual reversible compartidas');
console.log(`Excepciones: ${stats.structuralPx + stats.reportStructuralPx} hairlines/ópticos ≤2px · ${stats.governedPx} lanes de 44px gobernados`);

if (failures.length) {
  console.error(`\nFAIL (${failures.length})`);
  failures.slice(0, 80).forEach((failure) => console.error(`- ${failure}`));
  if (failures.length > 80) console.error(`- … ${failures.length - 80} adicionales`);
  process.exit(1);
}

console.log('PASS · kit visual reproducible, tokenizado y con catálogo vivo');
