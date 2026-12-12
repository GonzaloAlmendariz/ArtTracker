// Banco del loop de ingreso (U0 de docs/loops/loop-ingreso.md): el reporte diario
// del dueño del 2 oct 2026, tal como lo escribió (con sus erratas de tipeo),
// y lo que la app debería leer de cada parte. Los nombres de clientes,
// proyectos y contrapartes son ficticios; el equipo y la forma del reporte son
// los reales. `medirIngreso` dice cuánto de eso lee hoy `lineasCandidatas`.
//
// La vara del loop: pegar o dictar un reporte así y dejarlo registrado en la
// app en pocos minutos, sin scripts ni ir sección por sección.

export const FECHA_BANCO = '2026-10-02'; // viernes

export const DATOS_BANCO = {
  responsables: [
    { id: 'r-g', nombre: 'Gonzalo', estado: 'activo' },
    { id: 'r-r', nombre: 'Renzo', estado: 'activo' },
    { id: 'r-u', nombre: 'Ulises', estado: 'activo' },
    { id: 'r-k', nombre: 'Kamila', estado: 'activo' },
  ],
  proyectos: [
    { id: 'p-conv', codigo: 'CONV-2026', nombre: 'Convivencia Universitaria', estado: 'ejecucion', entregables: [] },
    { id: 'p-juv', codigo: 'JUV-2026', nombre: 'Juventud Hoy', estado: 'ejecucion', entregables: [] },
    { id: 'p-ayuda', codigo: 'AYU-2026', nombre: 'Ayuda Monetaria', estado: 'ejecucion', entregables: [] },
    { id: 'p-egre', codigo: 'EGR-2026', nombre: 'Perfil de Egresados', estado: 'ejecucion', entregables: [] },
    { id: 'p-acred', codigo: 'ACR-2026', nombre: 'Acreditación institucional', estado: 'iniciado', entregables: [] },
  ],
  macros: [], micros: [], bitacora: [], eventos: [],
  ajustes: { miResponsableId: 'r-g' },
};

export const REPORTE_BANCO = `Convivencia Universitaria

* Ayer tuvimos la reunión donde se tocaron los tres puntos de agenda: Todo conforme con el primer punto acerca del desarrollo de campo, se acordo que los detalles especificos seran agregados a la bitacora que forma parte de los entregables del servicio con los casos particulares comentados. Con respecto a los casos de burla se tomó la decisión de retirar los casos criticos y los casos ambiguos y queda pendiente dimensionar los casos que se pierden a raiz de ello, los casos leves estan sujetos a evaluación y hoy 2 de octubre se envían los casos con el contexto adicional (patrón de respuestas, duración). Se le va a recomendar a la Oficina mantener esos casos para no perder demasiado margen.
* Entre las recomendaciones o medidas que se plantearon para reducir los casos donde en los textos abiertos se escriben puntos u otras cosas para seguir con la encuesta se sugiere afrontarlo por varias vías: la primera es restringir la cantidad de caracteres mínimos, la segunda es hacer énfasis tanto en la capacitación a los aplicadores como en el speech al entrar al aula, y agregar a la etiqueta "Otros" la indicación "(especifique)".
* Evaluar una notación en las tablas de significancia para los cruces donde el segmento sea de un n muy reducido.
* Dentro de los entregables mantener la entrega de la base completa de casos y la base con la seleccion de la muestra (adicionando el script generador de la misma con la semilla para trazabilidad).
* Marta (Oficina) compartirá la tabla comparativa donde se establecen las equivalencias entre los instrumentos del año 24, 25 y 26 para la realizacion de las tablas comparativas por año.
* Se compartirá la lista y el formato de los entregables para su aprobación final por parte de la Oficina.
* La fechas definidas por el cronograma se mantienen al no haber retrasos en las fechas.

Juventud Hoy

* Hoy se envia el reporte de la retroalimentación con los ajustes decididos en la reunión. Se esta a la espera de las decisiones que el equipo investigador tome de forma adicional y se espera su respuesta hasta hoy por la mañana. Con ello hoy se envía el reporte junto con el instrumento en su versión final para su aprobación por parte del equipo investigador hasta el lunes de tal forma que el lunes al final del dia o martes al inicio ya pueda prepararse todo el material para ser enviado a Cusco y San Martín el día martes 6 de octubre.
* Preparar el material de campo entre hoy y el lunes y tenerlo finalizado para que se tenga todo listo y enviado el martes. Es necesario finalizar los materiales (mapas de la ciudad del Cusco y San Martín, fichas de 5 encuestas con seguimiento de cuotas, lista de centros periurbanos para provincia, fichas de seguimiento de rutas y consolidado).
* La capacitación es el miércoles 7. Kamila va a realizar el PPT de capacitación para el lunes 5 de octubre.

Ayuda Monetaria

* Terminar la codificación de Kamila.
* Kamila tiene hasta hoy al medio día para volver a revisar el script de limpieza que realizó con los ajustes solicitados y con la segunda pasada de limpieza viendo los casos del pulldata.
* Responder el correo de Tomás. Renzo hoy

Perfil de Egresados

* Esperar la respuesta de Lucía sobre el envío de correos a los estudiantes de noveno. Pero en paralelo redactar y diseñar el correo a los estudiantes y tener lista la lista de correos a enviar. Adicionalmente preparar el html del correo de los estudiantes de noveno (para hoy) y ver de ir preparando el correo para enviarles a los participantes del sorteo.
* Hoy Kamila me envia su avance de la redaccion del informe y debo enviarle comentarios.

Acreditación institucional

* Hoy Renzo envía su informe sobre SurveyMonkey y Mailchimp, sus limitaciones y costos. Ademas del calculo de envíos de correo por perfil.
* Hoy Renzo entrega los documentos con el cuerpo de los correos para los distintos perfiles`;

// El mismo reporte dictado (U24 del loop de ingreso): la dictación entrega un
// solo párrafo, sin títulos ni viñetas, y el proyecto se nombra al inicio de
// la oración («En Juventud Hoy, hoy se envía…»). Cada parte cierra con punto.
export function reporteDictado(reporte = REPORTE_BANCO, proyectos = DATOS_BANCO.proyectos) {
  const nombres = new Set(proyectos.map((p) => p.nombre));
  const secciones = [];
  for (const linea of reporte.split('\n')) {
    const texto = linea.trim();
    if (!texto) continue;
    if (nombres.has(texto)) secciones.push({ nombre: texto, partes: [] });
    else secciones.at(-1)?.partes.push(texto.replace(/^\*\s*/, '').replace(/([^.!?])$/, '$1.'));
  }
  const bajar = (texto) => texto.charAt(0).toLocaleLowerCase('es') + texto.slice(1);
  return secciones.map((s) => `En ${s.nombre}, ${bajar(s.partes.join(' '))}`).join(' ');
}

// Y dictado sin ningún punto (U26): la dictación sin puntuación automática
// solo pone mayúscula a los nombres propios.
const PROPIOS_DEL_BANCO = /^(?:Kamila|Renzo|Ulises|Gonzalo|Lucía|Marta|Tomás|Oficina|Cusco|San|SurveyMonkey|Mailchimp|PPT|En)$/u;
export function sinPuntos(texto) {
  return String(texto)
    .replace(/[.;]\s+(\p{Lu}\p{L}*)/gu, (_m, palabra) => ` ${PROPIOS_DEL_BANCO.test(palabra) ? palabra : palabra.toLocaleLowerCase('es')}`)
    .replace(/[.;]/g, '')
    .replace(/\s+/g, ' ');
}

// Lo que se espera leer. `clave` es un trozo del texto que identifica la
// parte; el resto son los campos que debería traer. Tipos: compromiso,
// espera, decision, acuerdo, leccion, estado, hito. `momento`: primera_hora,
// mediodia o fin_dia; `de`: de quién se espera; `dependeDe`: la clave de la
// parte que tiene que ocurrir antes.
export const ESPERADO_BANCO = [
  { clave: 'detalles especificos seran agregados', proyecto: 'p-conv', tipo: 'acuerdo' },
  { clave: 'retirar los casos criticos', proyecto: 'p-conv', tipo: 'decision' },
  { clave: 'dimensionar los casos que se pierden', proyecto: 'p-conv', tipo: 'compromiso' },
  { clave: 'se envían los casos con el contexto', proyecto: 'p-conv', tipo: 'compromiso', fecha: '2026-10-02' },
  { clave: 'recomendar a la Oficina mantener', proyecto: 'p-conv', tipo: 'acuerdo' },
  { clave: 'restringir la cantidad de caracteres', proyecto: 'p-conv', tipo: 'leccion' },
  { clave: 'Evaluar una notación', proyecto: 'p-conv', tipo: 'compromiso' },
  { clave: 'mantener la entrega de la base completa', proyecto: 'p-conv', tipo: 'decision' },
  { clave: 'Marta (Oficina) compartirá', proyecto: 'p-conv', tipo: 'espera', de: 'Marta' },
  { clave: 'Se compartirá la lista y el formato', proyecto: 'p-conv', tipo: 'compromiso' },
  { clave: 'definidas por el cronograma se mantienen', proyecto: 'p-conv', tipo: 'estado' },
  { clave: 'Hoy se envia el reporte de la retroalimentación', proyecto: 'p-juv', tipo: 'compromiso', fecha: '2026-10-02' },
  { clave: 'a la espera de las decisiones', proyecto: 'p-juv', tipo: 'espera', de: 'equipo investigador', fecha: '2026-10-02', momento: 'mediodia' },
  { clave: 'aprobación por parte del equipo investigador hasta el lunes', proyecto: 'p-juv', tipo: 'espera', de: 'equipo investigador', fecha: '2026-10-05' },
  { clave: 'enviado a Cusco y San Martín', proyecto: 'p-juv', tipo: 'compromiso', fecha: '2026-10-06', dependeDe: 'aprobación por parte del equipo investigador hasta el lunes' },
  { clave: 'Preparar el material de campo', proyecto: 'p-juv', tipo: 'compromiso', fecha: '2026-10-05' },
  { clave: 'La capacitación es el miércoles 7', proyecto: 'p-juv', tipo: 'hito', fecha: '2026-10-07' },
  { clave: 'Kamila va a realizar el PPT', proyecto: 'p-juv', tipo: 'compromiso', persona: 'r-k', fecha: '2026-10-05' },
  { clave: 'Terminar la codificación', proyecto: 'p-ayuda', tipo: 'compromiso', persona: 'r-k' },
  { clave: 'Kamila tiene hasta hoy', proyecto: 'p-ayuda', tipo: 'compromiso', persona: 'r-k', fecha: '2026-10-02', momento: 'mediodia' },
  { clave: 'Responder el correo de Tomás', proyecto: 'p-ayuda', tipo: 'compromiso', persona: 'r-r', fecha: '2026-10-02' },
  { clave: 'Esperar la respuesta de Lucía', proyecto: 'p-egre', tipo: 'espera', de: 'Lucía' },
  { clave: 'redactar y diseñar el correo', proyecto: 'p-egre', tipo: 'compromiso' },
  { clave: 'preparar el html', proyecto: 'p-egre', tipo: 'compromiso', fecha: '2026-10-02' },
  { clave: 'Kamila me envia su avance', proyecto: 'p-egre', tipo: 'compromiso', persona: 'r-k', fecha: '2026-10-02' },
  { clave: 'Renzo envía su informe', proyecto: 'p-acred', tipo: 'compromiso', persona: 'r-r', fecha: '2026-10-02' },
  { clave: 'Renzo entrega los documentos', proyecto: 'p-acred', tipo: 'compromiso', persona: 'r-r', fecha: '2026-10-02' },
];

// Cómo se llama hoy cada tipo de línea candidata en el lenguaje del banco.
const TIPO_DEL_BANCO = { pendiente: 'compromiso', decision: 'decision', estado: 'estado', hito: 'hito', enviado: 'hecho', reunion: 'reunion' };
const tipoDe = (linea) => (linea.espera ? 'espera' : TIPO_DEL_BANCO[linea.tipo] ?? linea.tipo);
const sinTildes = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const contiene = (linea, clave) => sinTildes(linea.original).includes(sinTildes(clave));

// Cada parte esperada suma un punto por campo que se lee bien: encontrarla,
// su proyecto, su tipo y, si se esperan, persona, fecha, hora límite, de quién
// y de qué depende. Devuelve el total y el detalle por campo y por parte.
export function medirIngreso(lineas, esperado = ESPERADO_BANCO) {
  const porCampo = {};
  const sumar = (campo, bien) => {
    porCampo[campo] ??= { bien: 0, de: 0 };
    porCampo[campo].de += 1;
    if (bien) porCampo[campo].bien += 1;
  };
  const partes = esperado.map((parte) => {
    const linea = lineas.find((item) => contiene(item, parte.clave)) ?? null;
    const fallas = [];
    const revisar = (campo, bien) => { sumar(campo, bien); if (!bien) fallas.push(campo); };
    revisar('encontrada', Boolean(linea));
    revisar('proyecto', linea?.proyectoId === parte.proyecto && !linea?.revisarProyecto);
    revisar('tipo', Boolean(linea) && tipoDe(linea) === parte.tipo);
    if (parte.persona) revisar('persona', Boolean(linea?.personas?.includes(parte.persona)));
    if (parte.fecha) revisar('fecha', Boolean(linea?.fechas?.includes(parte.fecha)));
    if (parte.momento) revisar('momento', linea?.momento === parte.momento);
    if (parte.de) revisar('de', sinTildes(linea?.espera?.de ?? '').includes(sinTildes(parte.de)));
    if (parte.dependeDe) {
      const previa = lineas.find((item) => contiene(item, parte.dependeDe));
      revisar('dependeDe', Boolean(previa && linea?.dependeDe === previa.id));
    }
    return { clave: parte.clave, linea: linea?.original ?? null, fallas };
  });
  const bien = Object.values(porCampo).reduce((suma, campo) => suma + campo.bien, 0);
  const total = Object.values(porCampo).reduce((suma, campo) => suma + campo.de, 0);
  return { bien, total, porCampo, partes };
}
