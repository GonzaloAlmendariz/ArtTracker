// Banco del loop del reporte del día (U0 de docs/loops/loop-reporte-dia.md): el
// reporte del dueño del lunes 5 oct 2026 con su forma real —un encabezado por
// proyecto, casi siempre con «:», viñetas con «- » y un «Adicionales:» al
// final— y nombres ficticios que reproducen cada trampa de los reales:
// dos proyectos que comparten palabra y uno escrito en orden invertido
// («Convivencia UNORTE» ↔ «UNORTE CONVIVENCIA»), palabras pegadas
// («PerfilCCEE» ↔ «Perfil de CCEE»), palabras de menos («AGORA CBT» ↔ «AGORA
// PDM CBT») y raíz parecida («Acredita» ↔ «Acreditación»).
//
// La vara: «Pego mis apuntes tal como los escribo y cada línea cae en su
// proyecto sin corregir nada».

export const FECHA_BANCO_5OCT = '2026-10-05'; // lunes

export const DATOS_BANCO_5OCT = {
  responsables: [
    { id: 'r-g', nombre: 'Gonzalo', estado: 'activo' },
    { id: 'r-r', nombre: 'Renzo', estado: 'activo' },
    { id: 'r-u', nombre: 'Ulises', estado: 'activo' },
    { id: 'r-k', nombre: 'Kamila', estado: 'activo' },
  ],
  proyectos: [
    { id: 'p-cbt', codigo: 'CBT26', nombre: 'AGORA PDM CBT', estado: 'ejecucion', entregables: [] },
    { id: 'p-ccee', codigo: 'CCEE26', nombre: 'Perfil de CCEE', estado: 'ejecucion', entregables: [] },
    { id: 'p-joven', codigo: 'SJOV26', nombre: 'Ser Joven', estado: 'ejecucion', entregables: [] },
    { id: 'p-norte', codigo: 'UNOR26', nombre: 'UNORTE CONVIVENCIA', estado: 'ejecucion', entregables: [] },
    { id: 'p-sur', codigo: 'USUR26', nombre: 'Convivencia USUR', estado: 'ejecucion', entregables: [] },
    { id: 'p-acred', codigo: 'ACRED26', nombre: 'Acreditación institucional', estado: 'ejecucion', entregables: [] },
  ],
  macros: [], micros: [], bitacora: [], eventos: [],
  ajustes: { miResponsableId: 'r-g' },
};

export const REPORTE_BANCO_5OCT = `Convivencia USUR:

- Coordinar con el Ing para la entrega de BBDD Hoy.
- Coordinar con Kamila para la elaboración del cálculo de la muestra y selección de aulas (debería estar lista para el 15 de octubre).
- Preparar material para las capacitaciones (3 PPTs).
- Preparar material para el seguimiento de la cuotas para el equipo de la USUR.

Convivencia UNORTE:

- Ulises inicia hoy el procesamiento. Revisión de inconsistencias, diferencia entre facultad declarada y facultad aplicada, codificación de preguntas abiertas. Eliminación de casos de burla y selección aleatoria de casos (2500), script en R.
- Ulises continua con la redacción de la bitácora.
- Esperar a la aprobación definitiva del formato de los entregables y los casos observados (casos menores).
- Elaborar el motor de generación de entregables comparativos por año.

Ser Joven:

- Revisar y finalizar los PPTs de capacitación elaborados por Kamila.
- Revisar y finalizar los materiales para el inicio de campo. Evaluar si mandamos el material a regiones o les indicamos imprimirlo allí
- Capacitación el miércoles 7. Ulises y yo.

PerfilCCEE:
- Cerrar campo el martes.
- Evaluar posible aulas adicionales para llegar a la cuota en nivel 9
- Seguimos a la espera de la respuesta de la facultad con respecto envío de correos a estudiantes de noveno.
- Iniciar con el procesamiento y gestionar el sorteo

AGORA CBT:

- Revisar el script de limpieza, bitácora y codificación de la Ronda 1 y 2 elaborada por Kamila
- Preguntarle a Jorge del Río por el envió de la nueva base. 
- Elaborar una tabla de avance de campo con porcentaje de efectividad. Kamila

Acredita Institucional
- Revisar el informe de Renzo sobre el envío de correos
- Renzo debe finalizar el cuerpo de los correos. 

Adicionales:
- Preparar material para la nueva convocatoria
- Revisar consultas de estudio (Paola)
- Elaboración de material modelo para los PPTs de acreditaciones.`;

// Una viñeta del reporte y el proyecto donde debe caer (`null` = sin
// proyecto). `clave` es un trozo que la identifica.
export const ESPERADO_5OCT = [
  { clave: 'entrega de BBDD', proyecto: 'p-sur' },
  { clave: 'cálculo de la muestra', proyecto: 'p-sur' },
  { clave: 'capacitaciones (3 PPTs)', proyecto: 'p-sur' },
  { clave: 'seguimiento de la cuotas', proyecto: 'p-sur' },
  { clave: 'inicia hoy el procesamiento', proyecto: 'p-norte' },
  { clave: 'redacción de la bitácora', proyecto: 'p-norte' },
  { clave: 'aprobación definitiva del formato', proyecto: 'p-norte' },
  { clave: 'motor de generación', proyecto: 'p-norte' },
  { clave: 'PPTs de capacitación elaborados', proyecto: 'p-joven' },
  { clave: 'materiales para el inicio de campo', proyecto: 'p-joven' },
  { clave: 'Evaluar si mandamos el material', proyecto: 'p-joven' },
  { clave: 'miércoles 7', proyecto: 'p-joven' },
  { clave: 'Cerrar campo el martes', proyecto: 'p-ccee' },
  { clave: 'aulas adicionales', proyecto: 'p-ccee' },
  { clave: 'a la espera de la respuesta de la facultad', proyecto: 'p-ccee' },
  { clave: 'gestionar el sorteo', proyecto: 'p-ccee' },
  { clave: 'script de limpieza', proyecto: 'p-cbt' },
  { clave: 'Jorge del Río', proyecto: 'p-cbt' },
  { clave: 'porcentaje de efectividad', proyecto: 'p-cbt' },
  { clave: 'informe de Renzo', proyecto: 'p-acred' },
  { clave: 'cuerpo de los correos', proyecto: 'p-acred' },
  { clave: 'nueva convocatoria', proyecto: null },
  { clave: 'consultas de estudio', proyecto: null },
  { clave: 'material modelo', proyecto: null },
];

const sinTildes = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// Lo que la línea dice sin las marcas que añade el lector (@[Kamila](persona:…)).
const textoDe = (linea) => sinTildes(String(linea?.original ?? linea?.linea ?? '').replace(/@\[([^\]]+)\]\([^)]*\)/g, '$1'));

// Cuántas viñetas se leen y caen en su proyecto. Una viñeta se pierde si
// ninguna línea la contiene; cae bien si su línea va al proyecto esperado sin
// pedir revisión (o sin proyecto, cuando se espera `null`).
export function medirReporte(lineas, esperado = ESPERADO_5OCT) {
  const partes = esperado.map((parte) => {
    const linea = lineas.find((item) => textoDe(item).includes(sinTildes(parte.clave))) ?? null;
    const encontrada = Boolean(linea);
    const enSuProyecto = encontrada && (linea.proyectoId ?? null) === parte.proyecto && !linea.revisarProyecto;
    return { clave: parte.clave, esperado: parte.proyecto, leido: linea?.proyectoId ?? null, encontrada, enSuProyecto };
  });
  return {
    enSuProyecto: partes.filter((p) => p.enSuProyecto).length,
    perdidas: partes.filter((p) => !p.encontrada).length,
    total: partes.length,
    partes,
  };
}
