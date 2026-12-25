// Bandeja de novedades de ejemplo para la demo (?demo, solo dev): imita las
// rutas /api/novedades en memoria para revisar la vista sin servidor. Nombres
// y proyectos ficticios.
const MIN = 60_000;
let leidoHasta = null;
const leidas = new Set();
let correoDiario = true;

function ejemplos(ahora = Date.now()) {
  const hace = (min) => new Date(ahora - min * MIN).toISOString();
  return [
    {
      id: 'd0', en: hace(4), para: 'demo', tipo: 'reunion', texto: 'Reunión del lun 21 dic', detalle: '1 encargo, 2 fechas cambiadas', autor: 'Coordinación',
      cambios: [
        { texto: 'Te asignaron la actividad "Avance del informe"', detalle: 'Para el 4 de enero', proyecto: 'Evaluación del programa escolar', ruta: '/proyectos' },
        { texto: 'Cambió la fecha de "Trabajo de campo"', detalle: 'Ahora termina el 15 de enero (antes, el 8 de enero)', de: '2027-01-08', a: '2027-01-15', proyecto: 'Estudio de movilidad urbana', ruta: '/proyectos' },
        { texto: 'Cambió el plazo de "Base de datos depurada"', detalle: 'Pasó del 12 al 19 de enero', de: '2027-01-12', a: '2027-01-19', proyecto: 'Estudio de movilidad urbana', ruta: '/proyectos' },
      ],
    },
    { id: 'd1', en: hace(8), para: 'demo', tipo: 'observaciones', texto: '"Base limpia y codificada con su libro de códigos" volvió con observaciones', detalle: 'Corregir para mañana', proyecto: 'Encuesta de satisfacción ciudadana', autor: 'Coordinación', objetivo: { tipo: 'entregable', id: 'demo-base-codificada' } },
    { id: 'd8', en: hace(60 * 28), para: 'demo', tipo: 'recordatorio', texto: 'Vence hoy: Matriz de consistencia', autor: 'Coordinación', objetivo: { tipo: 'mensaje', id: 'demo-recordatorio' }, leida: true },
    { id: 'd2', en: hace(35), para: 'demo', tipo: 'drive', texto: 'Marta Salas agregó 3 archivos a 3. Trabajo de campo', detalle: 'base_hogares.xlsx, actas_campo.pdf, fotos_zona_norte.zip', proyecto: 'Estudio de movilidad urbana', autor: 'Marta Salas' },
    { id: 'd3', en: hace(90), para: 'demo', tipo: 'comentario', texto: 'Diego Paredes escribió sobre "Informe de resultados"', detalle: 'Ya subí la versión con los cuadros corregidos; queda pendiente la sección de conclusiones.', proyecto: 'Evaluación del programa escolar', autor: 'Diego Paredes' },
    { id: 'd4', en: hace(60 * 20), para: 'demo', tipo: 'asignado', texto: 'Te asignaron "Base de datos depurada"', detalle: 'Para el 22 de diciembre', proyecto: 'Encuesta de satisfacción', autor: 'Coordinación' },
    { id: 'd5', en: hace(60 * 26), para: 'demo', tipo: 'plazo', texto: 'Cambió el plazo de "Guía de entrevista"', detalle: 'Pasó del 16 al 19 de diciembre', de: '2026-12-16', a: '2026-12-19', proyecto: 'Estudio de movilidad urbana', autor: 'Coordinación' },
    { id: 'd6', en: hace(60 * 50), para: 'demo', tipo: 'visto_bueno', texto: '"Plan de muestreo" tiene visto bueno', proyecto: 'Encuesta de satisfacción', autor: 'Coordinación' },
    { id: 'd7', en: hace(60 * 75), para: 'demo', tipo: 'para_revisar', texto: 'Lucía Vega mandó "Instrumento cualitativo" para revisar', detalle: 'Versión 2', proyecto: 'Evaluación del programa escolar', autor: 'Lucía Vega' },
  ];
}

const conLeidas = (lista) => lista.map((n) => ({ ...n, leida: Boolean(leidas.has(n.id) || (leidoHasta && n.en <= leidoHasta)) }));

export const novedadesDeDemo = {
  async estado() {
    const novedades = conLeidas(ejemplos());
    return { ok: true, novedades, noLeidas: novedades.filter((n) => !n.leida).length, preferencias: { correoDiario }, correo: { configurado: false } };
  },
  async marcarLeidas(ids) {
    for (const id of ids) leidas.add(id);
    return { ok: true, leidas: [...leidas], noLeidas: conLeidas(ejemplos()).filter((n) => !n.leida).length };
  },
  async marcarLeido(hasta = null) {
    const tope = new Date().toISOString();
    const pedido = hasta && hasta < tope ? hasta : tope;
    if (!leidoHasta || pedido > leidoHasta) leidoHasta = pedido;
    return { ok: true, leidoHasta, noLeidas: conLeidas(ejemplos()).filter((n) => !n.leida).length };
  },
  async preferencias(cambio) {
    if (typeof cambio?.correoDiario === 'boolean') correoDiario = cambio.correoDiario;
    return { ok: true, preferencias: { correoDiario } };
  },
  async resumen() {
    const pendientes = conLeidas(ejemplos()).filter((n) => !n.leida);
    const texto = ['Hola.', '', 'Novedades sin leer:', ...pendientes.map((n) => `- ${n.texto}${n.detalle ? `. ${n.detalle}` : ''}`), '', 'Puedes apagar este correo en la app, en Novedades.'].join('\n');
    return { ok: true, vacio: !pendientes.length, asunto: `Pulso: ${pendientes.length} novedades para hoy`, texto, html: '' };
  },
};
