// Los dos estudios con los que se evalúa la lectura de notas, vistos el martes
// 22 de diciembre de 2026: uno con el campo a la mitad y otro que recién empieza.
// Son inventados. Quien evalúa con otros planes pasa su propia cartera a
// `crearEvaluador` (ver scripts/evaluar-notas.mjs).
export const HOY = '2026-12-22';

export const EQUIPO = [
  { id: 'r-carla', nombre: 'Carla Medina' }, // Quien escribe.
  { id: 'r-samuel', nombre: 'Samuel Ortiz' },
  { id: 'r-daniel', nombre: 'Daniel Aguirre' },
  { id: 'r-daniela', nombre: 'Daniela' }, // A quien responde el equipo.
  { id: 'r-rita', nombre: 'Rita' },
  { id: 'r-bruno', nombre: 'Bruno Salas' },
];

// Cada actividad: [clave, nombre, inicio, fin, responsables, estado, pasos | extra].
const PLANES = [
  {
    id: 'sat', codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción ciudadana', cliente: 'Municipalidad', deadline: '2027-02-26',
    t: [
      ['instrumento', 'Revisión del instrumento', '2026-12-07', '2026-12-16', 'daniel', 'pendiente'],
      ['piloto', 'Piloto de campo', '2026-12-17', '2026-12-18', 'bruno', 'hecha'],
      ['capacitacion', 'Capacitación de encuestadores', '2026-12-21', '2026-12-21', 'bruno', 'hecha'],
      ['campo', 'Trabajo de campo', '2026-12-21', '2027-01-20', 'bruno', 'en_curso', [
        ['campo.norte', 'Cierre de cuotas en Lima Norte', '2026-12-29', '2026-12-30', 'bruno'],
        ['campo.sur', 'Cierre de cuotas en Lima Sur', '2027-01-04', '2027-01-05', 'bruno'],
        ['campo.callao', 'Cierre de cuotas en Callao', '2027-01-18', '2027-01-20', 'bruno'],
      ]],
      ['supervision', 'Supervisión de campo', '2026-12-23', '2027-01-22', 'rita'],
      ['informecampo', 'Redacción del informe de campo', '2027-01-21', '2027-01-26', 'bruno'],
      ['base', 'Depuración de la base', '2027-01-21', '2027-01-29', 'samuel'],
      ['tablas', 'Tablas de resultados', '2027-02-01', '2027-02-08', 'samuel'],
      ['informe', 'Informe final', '2027-02-09', '2027-02-19', 'daniel', 'pendiente', { entrega: true }],
      ['presentacion', 'Presentación al cliente', '2027-02-24', '2027-02-24', 'carla'],
    ],
    insumos: [
      { id: 'padron', nombre: 'Padrón de viviendas actualizado', de: 'Lucía', esperadoPara: '2026-12-21', estado: 'pendiente' },
      { id: 'bloque2', nombre: 'Encuestas del segundo bloque de campo', de: 'Equipo de campo de Cusco', esperadoPara: null, estado: 'pendiente' },
    ],
  },
  {
    id: 'vial', codigo: 'VIAL-2027', nombre: 'Estudio de movilidad escolar', cliente: 'Fundación Ruta', deadline: '2027-03-31',
    t: [
      ['muestra', 'Diseño de la muestra', '2026-12-14', '2026-12-23', 'samuel', 'en_curso'],
      ['cuestionario', 'Cuestionario', '2026-12-16', '2026-12-30', 'daniel', 'en_curso', [
        ['cuestionario.v1', 'Primera versión del cuestionario', '2026-12-21', '2026-12-23', 'daniel', 'en_curso'],
        ['cuestionario.validacion', 'Validación del cuestionario con la fundación', '2026-12-28', '2026-12-30', 'carla'],
      ]],
      ['permisos', 'Permisos de los colegios', '2026-12-21', '2027-01-15', 'rita', 'en_curso'],
      ['programacion', 'Programación del cuestionario', '2027-01-04', '2027-01-08', 'samuel'],
      ['piloto', 'Prueba piloto', '2027-01-11', '2027-01-13', 'bruno'],
      ['campo', 'Trabajo de campo', '2027-01-18', '2027-02-12', 'bruno'],
      ['base', 'Limpieza de la base', '2027-02-15', '2027-02-19', 'samuel'],
      ['tablas', 'Tablas y gráficos', '2027-02-22', '2027-03-05', 'daniel'],
      ['informe', 'Informe de resultados', '2027-03-08', '2027-03-24', 'carla', 'pendiente', { entrega: true }],
    ],
    insumos: [{ id: 'colegios', nombre: 'Lista de colegios con sus contactos', de: 'Elena', esperadoPara: '2026-12-29', estado: 'pendiente' }],
  },
];

const personas = (texto) => texto.split(' ').map((x) => `r-${x}`);

// Los datos tal como los guarda la app.
export function carteraDePrueba() {
  const macros = [];
  const micros = [];
  const proyectos = PLANES.map((p) => {
    const entregables = [];
    for (const [clave, nombre, inicio, fin, quienes, estado = 'pendiente', mas] of p.t) {
      const { entrega, ...extra } = Array.isArray(mas) ? {} : mas ?? {};
      macros.push({ id: `${p.id}.${clave}`, proyectoId: p.id, nombre, inicio, fin, estado, responsableIds: personas(quienes), responsableId: personas(quienes)[0], ...extra });
      if (entrega) entregables.push({ id: `${p.id}.e.${clave}`, nombre, clase: 'cliente', macroId: `${p.id}.${clave}`, fecha: fin, estado: 'pendiente' });
      for (const [suya, paso, desde, hasta, deQuienes, como = 'pendiente'] of Array.isArray(mas) ? mas : []) {
        micros.push({ id: `${p.id}.${suya}`, proyectoId: p.id, macroId: `${p.id}.${clave}`, nombre: paso, fecha: desde, inicio: desde, fin: hasta, estado: como, responsableIds: personas(deQuienes), responsableId: personas(deQuienes)[0] });
      }
    }
    return { id: p.id, codigo: p.codigo, nombre: p.nombre, cliente: p.cliente, estado: 'ejecucion', deadline: p.deadline, entregables, insumos: p.insumos ?? [] };
  });
  return { proyectos, macros, micros, responsables: EQUIPO.map((r) => ({ ...r, estado: 'activo' })), bitacora: [], eventos: [], ajustes: { miResponsableId: 'r-carla' } };
}

// El plan en texto, para quien escribe los casos.
export const enTexto = () => PLANES.map((p) => [
  `## ${p.id} — "${p.nombre}" (código ${p.codigo}). Cliente: ${p.cliente}`,
  ...p.t.flatMap(([clave, nombre, a, b, r, estado = 'pendiente', mas]) => [
    `- ${clave} | ${nombre} | ${a} a ${b} | ${r} | ${estado}${mas?.espera ? ` | abierta hasta ${mas.espera.que}` : ''}`,
    ...(Array.isArray(mas) ? mas.map(([c, n, x, y, q, e = 'pendiente']) => `    - ${c} | ${n} | ${x === y ? x : `${x} a ${y}`} | ${q} | ${e}`) : []),
  ]),
  ...(p.insumos ?? []).map((i) => `- ESPERA ${i.id} | ${i.nombre} | de ${i.de} | ${i.esperadoPara ?? 'sin fecha'}`),
].join('\n')).join('\n\n');
