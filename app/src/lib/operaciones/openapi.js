// Contrato OpenAPI 3.1 generado desde el catálogo: cualquier agente o
// herramienta (Claude, Codex, n8n, Atajos de iOS, scripts) lo entiende.
import { listarOperaciones } from './index.js';

const RESPUESTA_OP = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    op: { type: 'string' },
    resumen: { type: 'string', description: 'Qué se hizo, en una línea.' },
    lineas: { type: 'array', items: { type: 'string' }, description: 'Cambios en lenguaje claro.' },
    cambios: { type: 'object', description: 'Diff por colección: creados, modificados (campo por campo), eliminados.' },
    creados: { type: 'array', items: { type: 'object' } },
    id: { type: ['string', 'null'], description: 'Id del primer elemento creado.' },
    version: { type: ['string', 'null'] },
  },
};
const ERROR = {
  description: 'Error',
  content: { 'application/json': { schema: { type: 'object', properties: { ok: { const: false }, codigo: { type: 'string' }, errores: { type: 'array', items: { type: 'string' } } } } } },
};
const RESPUESTAS_OP = {
  200: { description: 'Hecho (o vista previa)', content: { 'application/json': { schema: RESPUESTA_OP } } },
  401: ERROR, 403: ERROR, 404: ERROR, 409: ERROR, 412: ERROR, 422: ERROR,
};
const lectura = (resumen, descripcion, parametros = []) => ({
  get: {
    summary: resumen,
    description: descripcion,
    parameters: parametros,
    responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: ['object', 'array'] } } } }, 401: ERROR },
  },
});
const param = (name, descripcion, extra = {}) => ({ name, in: 'query', required: false, description: descripcion, schema: { type: 'string', ...extra } });

export function documentoOpenApi({ servidor = '/api/v1' } = {}) {
  const operaciones = listarOperaciones();
  const paths = {
    '/manana': lectura('Resumen de la mañana', 'Agenda de hoy, atrasos, esperas vencidas, entregas de la semana y acuerdos de los últimos días, con el texto ya armado en Markdown (campo "texto") para mostrarlo tal cual.'),
    '/hoy': lectura('Resumen de hoy', 'Atrasos, lo que vence en los próximos días, entregables, esperas, agenda y acuerdos abiertos.', [param('dias', 'Días hacia adelante (1–31, por omisión 7).')]),
    '/proyectos': lectura('Proyectos en curso', 'Lista de proyectos con avance, atrasos y próximo entregable.', [param('cerrados', '1 para incluir los cerrados.')]),
    '/proyectos/{id}': {
      get: {
        ...lectura('Un proyecto', 'Fases, macros con sus micros, entregables, insumos y notas recientes.').get,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      },
    },
    '/agenda': lectura('Agenda', 'Eventos e hitos entre dos fechas.', [param('desde', 'AAAA-MM-DD', { format: 'date' }), param('hasta', 'AAAA-MM-DD', { format: 'date' })]),
    '/notas': lectura('Notas', 'Bitácora, la más reciente primero.', [param('proyecto', 'Id del proyecto.'), param('desde', 'AAAA-MM-DD', { format: 'date' }), param('limite', 'Máximo 200.')]),
    '/buscar': lectura('Buscar', 'Busca en proyectos, actividades, entregables y notas.', [param('q', 'Texto a buscar (mínimo 2 letras).')]),
    '/equipo': lectura('Equipo', 'Personas activas con su id (para responsableIds).'),
    '/propuestas': lectura('Bandeja de propuestas', 'Propuestas pendientes (origen, resumen, operaciones y evidencia). Se crean con POST /operaciones/propuestas.crear; solo se aceptan desde la app.', [param('proyecto', 'Id del proyecto (opcional).')]),
    '/conformidad': lectura('Esperando conformidad', 'Entregables entregados que esperan la conformidad del cliente, lo más antiguo primero (entregadoEl, diasEsperando). Se registra con POST /operaciones/entregable.registrar_conformidad.', [param('proyecto', 'Id del proyecto (opcional).')]),
    '/campo': lectura('Avance de campo', 'Proyectos en curso con meta o registros de campo: total, meta, porcentaje, efectivas por día (general y de los últimos 7 días), días sin avance, proyección al cierre y si llega al fin del campo. Lo detenido o atrasado primero. Se registra con POST /operaciones/campo.registrar_avance.', [param('proyecto', 'Id del proyecto (opcional).')]),
    '/vencidos': lectura('Vencido sin cerrar', 'Macros y micros vencidas sin cerrar de los proyectos en curso, lo más atrasado primero, con sus entregables pendientes. Se resuelven con POST /operaciones/vencidos.resolver.', [param('proyecto', 'Id del proyecto (opcional).')]),
    '/entregas': lectura('Entregas con archivos', 'Versiones enviadas con archivos, la más reciente primero, con el enlace de cada archivo y el del zip.', [param('proyecto', 'Id del proyecto (opcional).')]),
    '/archivos/{id}': {
      get: {
        summary: 'Un archivo entregado',
        description: 'Los bytes del archivo, como descarga. Con id = zip y ?ids=a,b, varios en un .zip.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, param('ids', 'Solo con zip: hasta 12 ids separados por comas.'), param('nombre', 'Solo con zip: nombre del archivo.')],
        responses: { 200: { description: 'El archivo', content: { 'application/octet-stream': {} } }, 401: ERROR, 403: ERROR, 404: ERROR },
      },
    },
    '/operaciones': lectura('Catálogo de operaciones', 'Operaciones que se pueden pedir, con su esquema de entrada.'),
    '/lote': {
      post: {
        summary: 'Varias operaciones, todo o nada',
        parameters: [param('vista_previa', '1 = no guarda; devuelve lo que haría.')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['operaciones'], properties: { operaciones: { type: 'array', maxItems: 50, items: { type: 'object', required: ['op'], properties: { op: { type: 'string', enum: operaciones.map((o) => o.nombre) }, args: { type: 'object' }, motivo: { type: 'string' } } } } } } } },
        },
        responses: RESPUESTAS_OP,
      },
    },
  };
  paths['/correo'] = {
    post: {
      summary: 'Correo a propuestas',
      description: 'Lee un correo pegado a mano (la app no se conecta al correo) y devuelve propuestas para la bandeja (entregas, conformidad del cliente, parte de campo, proyecto nuevo) con su evidencia. No guarda: se dejan con POST /operaciones/propuestas.crear.',
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object', required: ['texto'], properties: {
          texto: { type: 'string', maxLength: 60000 }, asunto: { type: 'string' }, fecha: { type: 'string', format: 'date' },
          de: { type: 'string' }, enlace: { type: 'string' },
          idExterno: { type: 'string', maxLength: 200, description: 'Id del mensaje de origen, opcional: evita duplicados si se pega dos veces.' },
          proyectoId: { type: 'string', description: 'Proyecto del correo, si ya se sabe; si se da, no se adivina por el asunto.' },
          nuevo: { type: 'boolean', description: 'true = posible proyecto nuevo (TDR, invitación).' },
        } } } },
      },
      responses: { 200: { description: 'Propuestas', content: { 'application/json': { schema: { type: 'object' } } } }, 401: ERROR },
    },
  };
  paths['/anotador'] = {
    post: {
      summary: 'Anotador: texto a operaciones',
      description: 'Lee texto pegado (correo, acta, reporte del día) y devuelve operaciones propuestas con su vista previa. No guarda: las marcadas se aplican con POST /lote.',
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object', required: ['texto'], properties: {
          texto: { type: 'string', maxLength: 60000 }, tipo: { type: 'string', enum: ['reunion', 'reporte', 'correo'] },
          proyectoId: { type: 'string' }, fecha: { type: 'string', format: 'date' }, titulo: { type: 'string' },
        } } } },
      },
      responses: { 200: { description: 'Propuestas', content: { 'application/json': { schema: { type: 'object' } } } }, 401: ERROR },
    },
  };
  for (const op of operaciones) {
    paths[`/operaciones/${op.nombre}`] = {
      post: {
        operationId: op.nombre.replace('.', '_'),
        summary: op.titulo,
        description: `${op.descripcion}\n\nCon ?vista_previa=1 devuelve el cambio sin guardarlo.`,
        tags: [op.grupo],
        parameters: [param('vista_previa', '1 = no guarda; devuelve lo que haría.')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['args'], properties: { args: op.esquema, motivo: { type: 'string', maxLength: 300, description: 'Por qué (queda en el registro).' } } } } },
        },
        responses: RESPUESTAS_OP,
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'ArtTracker API',
      version: '1.0.0',
      description: 'Lectura de la cartera y operaciones con nombre. Opcional: la app no la necesita. Fechas en AAAA-MM-DD, día de Lima.',
    },
    servers: [{ url: servidor }],
    security: [{ clave: [] }],
    components: { securitySchemes: { clave: { type: 'http', scheme: 'bearer', description: 'Clave personal "at_…" creada en Ajustes › Conexiones.' } } },
    paths,
  };
}
