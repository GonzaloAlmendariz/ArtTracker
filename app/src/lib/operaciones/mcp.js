// Conector MCP (Model Context Protocol) sobre Streamable HTTP, sin estado y
// sin dependencias: un manejador fetch(Request) → Response que responde
// JSON-RPC en JSON. Sirve a cualquier cliente MCP (Claude, Codex, ChatGPT,
// Cursor, otros). Habla la versión 2026-07-28 (sin handshake, con
// server/discover) y las anteriores (initialize) para clientes que aún no
// se actualizan.
//
//   const mcp = crearManejadorMcp({ almacen, autenticar });
//   if (url.pathname === '/mcp') return mcp(request);
//
// Es una capa delgada sobre el mismo servicio que la API: mismas lecturas,
// mismas operaciones, misma lista blanca.
import { proyectoComoMarkdown } from '../proyecto-markdown.js';
import { listarOperaciones } from './index.js';
import { contextoCompleto } from './reloj.js';
import { alcancePermite, crearServicio, ErrorServicio } from './servicio.js';
import { anotar } from './anotador.js';
import { propuestasDeCorreo } from './correo.js';

export const VERSIONES_MCP = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
const SERVIDOR = { name: 'arttracker', title: 'ArtTracker', version: '1.0.0' };
const INSTRUCCIONES = [
  'ArtTracker es la cartera de proyectos de investigación de su dueño: proyectos con fases, macros (actividades del cronograma), micros (pasos de 1 a 4 días), entregables, esperas de terceros, notas y agenda.',
  'Para un brief del día usa resumen_manana. Empieza por resumen_hoy o listar_proyectos para obtener ids. Las fechas son AAAA-MM-DD en hora de Lima.',
  'Antes de cambiar algo, llama la herramienta con vista_previa: true, muestra las líneas al usuario y aplica solo con su visto bueno.',
  'Para fechas renegociadas con el cliente usa actividad_mover o entregable_mover_fecha con un motivo. Para texto pegado (correo, acta, reporte del día) usa anotar: devuelve operaciones propuestas que luego se aplican con aplicar_lote.',
].join(' ');

const objeto = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const LECTURAS = [
  { name: 'resumen_manana', title: 'Resumen de la mañana', description: 'El brief del día en texto corto (Markdown) y en datos: agenda de hoy, atrasos, esperas vencidas, entregas de la semana, lo que espera conformidad del cliente, el campo que pide atención y acuerdos recientes. Muéstralo tal cual.', inputSchema: objeto(), consulta: 'manana' },
  { name: 'resumen_hoy', title: 'Resumen de hoy', description: 'Atrasos, lo que vence en los próximos días, entregables, esperas, agenda y acuerdos abiertos.', inputSchema: objeto({ dias: { type: 'integer', minimum: 1, maximum: 31 } }), consulta: 'hoy' },
  { name: 'listar_proyectos', title: 'Proyectos', description: 'Proyectos en curso con avance, atrasos y próximo entregable.', inputSchema: objeto({ incluirCerrados: { type: 'boolean' } }), consulta: 'proyectos' },
  { name: 'ver_proyecto', title: 'Ver un proyecto', description: 'Fases, macros con micros, entregables, insumos y notas recientes de un proyecto.', inputSchema: objeto({ id: { type: 'string' } }, ['id']), consulta: 'proyecto' },
  { name: 'agenda', title: 'Agenda', description: 'Eventos e hitos entre dos fechas.', inputSchema: objeto({ desde: { type: 'string', format: 'date' }, hasta: { type: 'string', format: 'date' } }), consulta: 'agenda' },
  { name: 'notas', title: 'Notas', description: 'Bitácora (reuniones, decisiones, avances), la más reciente primero.', inputSchema: objeto({ proyectoId: { type: 'string' }, desde: { type: 'string', format: 'date' }, limite: { type: 'integer', minimum: 1, maximum: 200 } }), consulta: 'notas' },
  { name: 'buscar', title: 'Buscar', description: 'Busca en proyectos, actividades, entregables y notas.', inputSchema: objeto({ q: { type: 'string', minLength: 2 } }, ['q']), consulta: 'buscar' },
  { name: 'propuestas', title: 'Bandeja de propuestas', description: 'Propuestas pendientes en la bandeja (de correos, agentes o notas), la más reciente primero. Para dejar una nueva usa propuestas_crear; solo la persona las acepta.', inputSchema: objeto({ proyectoId: { type: 'string' } }), consulta: 'propuestas' },
  { name: 'esperando_conformidad', title: 'Esperando conformidad', description: 'Entregables ya entregados que esperan la conformidad del cliente, lo más antiguo primero, con los días de espera. Cuando el cliente la dé, usa entregable_registrar_conformidad.', inputSchema: objeto({ proyectoId: { type: 'string' } }), consulta: 'conformidad' },
  { name: 'avance_campo', title: 'Avance de campo', description: 'Efectivas contra la meta, ritmo por día, días sin avance y proyección al cierre de cada proyecto con campo en marcha (lo detenido o atrasado primero). Para anotar el parte del día usa campo_registrar_avance (efectivas del día o acumulado).', inputSchema: objeto({ proyectoId: { type: 'string' } }), consulta: 'campo' },
  { name: 'vencidos', title: 'Vencido sin cerrar', description: 'Macros y micros vencidas sin cerrar, lo más atrasado primero. Para ponerlas al día usa vencidos_resolver (hecha, mover o no_aplica), primero con vista_previa.', inputSchema: objeto({ proyectoId: { type: 'string' } }), consulta: 'vencidos' },
  { name: 'equipo', title: 'Equipo', description: 'Personas activas con su id (para responsableIds).', inputSchema: objeto(), consulta: 'equipo' },
];

const herramientaDeOperacion = (op) => ({
  name: op.nombre.replace('.', '_'),
  title: op.titulo,
  description: `${op.descripcion} Con vista_previa: true no guarda y devuelve lo que haría.`,
  inputSchema: {
    ...op.esquema,
    properties: {
      ...op.esquema.properties,
      vista_previa: { type: 'boolean', description: 'true = solo mostrar el cambio.' },
      motivo_registro: { type: 'string', maxLength: 300, description: 'Por qué se hace (queda en el registro de operaciones).' },
    },
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  op: op.nombre,
});

const LOTE = {
  name: 'aplicar_lote',
  title: 'Aplicar varias operaciones',
  description: 'Aplica una lista de operaciones del catálogo en un solo cambio (todo o nada). Úsalo con lo que devuelve anotar. Con vista_previa: true no guarda.',
  inputSchema: objeto({
    operaciones: { type: 'array', maxItems: 50, items: { type: 'object', required: ['op'], properties: { op: { type: 'string' }, args: { type: 'object' }, motivo: { type: 'string' } } } },
    vista_previa: { type: 'boolean' },
  }, ['operaciones']),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};
const LEER_CORREO = {
  name: 'leer_correo',
  title: 'Leer un correo pegado',
  description: 'Lee un correo que la persona te pegó o pasó a mano (texto con su asunto) y devuelve propuestas para la bandeja: entregas, conformidad del cliente o un posible proyecto nuevo, con su evidencia. No guarda: para dejarlas en la bandeja usa propuestas_crear con cada una. No recorras ni vigiles su buzón por tu cuenta: la app no se conecta al correo.',
  inputSchema: objeto({
    texto: { type: 'string', minLength: 1, maxLength: 60000 },
    asunto: { type: 'string', maxLength: 300 },
    fecha: { type: 'string', format: 'date', description: 'Día del correo (por omisión, hoy).' },
    de: { type: 'string', maxLength: 200 },
    enlace: { type: 'string', maxLength: 500, description: 'Enlace al correo, para la evidencia.' },
    idExterno: { type: 'string', maxLength: 200, description: 'Id del mensaje de origen, opcional (evita duplicados si se pega dos veces).' },
    proyectoId: { type: 'string', description: 'Proyecto al que pertenece el correo, si ya se sabe. Si se da, no se adivina por el asunto.' },
    nuevo: { type: 'boolean', description: 'true = el correo trata de un posible proyecto nuevo (TDR, invitación).' },
  }, ['texto']),
  annotations: { readOnlyHint: true, openWorldHint: false },
};
const ANOTAR = {
  name: 'anotar',
  title: 'Anotador: texto a operaciones',
  description: 'Lee texto pegado (correo, acta de reunión, reporte del día, dictado) y devuelve operaciones propuestas del catálogo con su vista previa. No guarda nada.',
  inputSchema: objeto({
    texto: { type: 'string', minLength: 1, maxLength: 60000 },
    tipo: { type: 'string', enum: ['reunion', 'reporte', 'correo'] },
    proyectoId: { type: 'string', description: 'Si el texto es de un solo proyecto.' },
    fecha: { type: 'string', format: 'date', description: 'Día del texto (por omisión, hoy).' },
  }, ['texto']),
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const respuesta = (id, result) => ({ jsonrpc: '2.0', id, result: { resultType: 'complete', ...result, _meta: { ...(result?._meta ?? {}), 'io.modelcontextprotocol/serverInfo': SERVIDOR } } });
const fallo = (id, code, message, data) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });
const texto = (valor) => ({ content: [{ type: 'text', text: typeof valor === 'string' ? valor : JSON.stringify(valor, null, 2) }], ...(typeof valor === 'object' && valor && !Array.isArray(valor) ? { structuredContent: valor } : {}) });
const errorDeHerramienta = (mensaje) => ({ content: [{ type: 'text', text: mensaje }], isError: true });

export function crearManejadorMcp({ almacen, autenticar, reloj, anotador: anotadorPropio } = {}) {
  // Por omisión, el anotador por reglas; `anotador: null` lo apaga.
  const anotador = anotadorPropio === undefined
    ? (datos, entrada) => anotar(datos, { ...entrada, texto: String(entrada?.texto ?? '') }, { ahora: (reloj?.() ?? new Date()).toISOString() })
    : anotadorPropio;
  if (typeof autenticar !== 'function') throw new Error('crearManejadorMcp necesita autenticar(request)');
  const servicio = crearServicio({ almacen, reloj });
  const escrituras = listarOperaciones().map(herramientaDeOperacion);
  const herramientas = [...LECTURAS, ...escrituras, LOTE, LEER_CORREO, ...(anotador ? [ANOTAR] : [])];
  const publica = ({ consulta: _c, op: _o, ...h }) => h;

  async function llamar(nombre, args = {}, quien) {
    const puede = (permiso) => (quien.alcance ?? []).includes(permiso);
    const lectura = LECTURAS.find((h) => h.name === nombre);
    if (lectura) {
      if (!puede('leer')) return errorDeHerramienta('La clave no permite leer');
      const { resultado } = await servicio.consultar(lectura.consulta, args);
      // El brief va como texto legible; los datos, como contenido estructurado.
      if (lectura.consulta === 'manana') return { content: [{ type: 'text', text: resultado.texto }], structuredContent: resultado };
      return texto(Array.isArray(resultado) ? { resultados: resultado } : resultado);
    }
    if (nombre === LEER_CORREO.name) {
      if (!puede('leer')) return errorDeHerramienta('La clave no permite leer');
      const { datos } = await almacen.leer();
      return texto({ propuestas: propuestasDeCorreo(datos, args, { ahora: (reloj?.() ?? new Date()).toISOString() }) });
    }
    if (nombre === 'anotar' && anotador) {
      if (!puede('leer')) return errorDeHerramienta('La clave no permite leer');
      const { datos } = await almacen.leer();
      return texto(await anotador(datos, args));
    }
    const escritura = escrituras.find((h) => h.name === nombre);
    if (!escritura && nombre !== LOTE.name) return null;
    const vistaPrevia = args.vista_previa === true;
    const pedidos = escritura
      ? [(({ vista_previa: _v, motivo_registro: motivo, ...resto }) => ({ op: escritura.op, args: resto, motivo }))(args)]
      : (Array.isArray(args.operaciones) ? args.operaciones : []);
    if (!alcancePermite(quien.alcance, pedidos.map((p) => p?.op)) && !(vistaPrevia && puede('leer'))) {
      return errorDeHerramienta(puede('proponer')
        ? 'La clave solo permite dejar propuestas (propuestas_crear)'
        : 'La clave es de solo lectura');
    }
    const r = await servicio.ejecutar(pedidos, { vistaPrevia, autor: quien.nombre ?? quien.id, canal: 'mcp' });
    if (!r.ok) return errorDeHerramienta(`${r.codigo}: ${r.errores.join('; ')}${r.indice != null ? ` (operación ${r.indice})` : ''}`);
    return texto({ vista_previa: vistaPrevia, lineas: r.lineas, resultados: r.resultados, version: r.version ?? null });
  }

  async function atender(mensaje, quien) {
    const { id, method, params = {} } = mensaje ?? {};
    const esNotificacion = id === undefined;
    if (mensaje?.jsonrpc !== '2.0' || typeof method !== 'string') return fallo(id, -32600, 'Invalid Request');
    if (esNotificacion) return null;
    const pedida = params?._meta?.['io.modelcontextprotocol/protocolVersion'];
    if (pedida && !VERSIONES_MCP.includes(pedida)) {
      return fallo(id, -32022, 'Unsupported protocol version', { supported: VERSIONES_MCP, requested: pedida });
    }
    const capacidades = { tools: { listChanged: false }, resources: { listChanged: false } };
    switch (method) {
      case 'initialize': {
        const version = VERSIONES_MCP.includes(params.protocolVersion) ? params.protocolVersion : VERSIONES_MCP[1];
        return respuesta(id, { protocolVersion: version, capabilities: capacidades, serverInfo: SERVIDOR, instructions: INSTRUCCIONES });
      }
      case 'server/discover':
        return respuesta(id, { supportedVersions: VERSIONES_MCP, capabilities: capacidades, instructions: INSTRUCCIONES, ttlMs: 3_600_000, cacheScope: 'private' });
      case 'ping':
        return respuesta(id, {});
      case 'tools/list':
        return respuesta(id, { tools: herramientas.map(publica), ttlMs: 3_600_000, cacheScope: 'private' });
      case 'tools/call': {
        try {
          const r = await llamar(params.name, params.arguments ?? {}, quien);
          return r ? respuesta(id, r) : fallo(id, -32602, `Herramienta desconocida: ${params.name}`);
        } catch (e) {
          if (e instanceof ErrorServicio) return respuesta(id, errorDeHerramienta(`${e.codigo}: ${e.message}`));
          return fallo(id, -32603, 'Internal error');
        }
      }
      case 'resources/list': {
        if (!(quien.alcance ?? []).includes('leer')) return respuesta(id, { resources: [], ttlMs: 0, cacheScope: 'private' });
        const { resultado } = await servicio.consultar('proyectos');
        return respuesta(id, {
          resources: resultado.map((p) => ({ uri: `arttracker://proyecto/${p.id}`, name: p.codigo ?? p.id, title: p.nombre, mimeType: 'text/markdown', description: `Proyecto ${p.nombre} en Markdown` })),
          ttlMs: 60_000, cacheScope: 'private',
        });
      }
      case 'resources/read': {
        const [, proyectoId] = String(params.uri ?? '').match(/^arttracker:\/\/proyecto\/(.+)$/) ?? [];
        if (!proyectoId || !(quien.alcance ?? []).includes('leer')) return fallo(id, -32602, 'Resource not found', { uri: params.uri });
        const { datos } = await almacen.leer();
        if (!(datos.proyectos ?? []).some((p) => p.id === proyectoId)) return fallo(id, -32602, 'Resource not found', { uri: params.uri });
        const markdown = proyectoComoMarkdown(datos, proyectoId, contextoCompleto({ ahora: (reloj?.() ?? new Date()).toISOString() }).hoy);
        return respuesta(id, { contents: [{ uri: params.uri, mimeType: 'text/markdown', text: markdown }], ttlMs: 0, cacheScope: 'private' });
      }
      default:
        return fallo(id, -32601, `Method not found: ${method}`);
    }
  }

  return async function manejar(request) {
    const metodo = request.method.toUpperCase();
    if (metodo !== 'POST') {
      return new Response(null, { status: 405, headers: { allow: 'POST' } });
    }
    const quien = await autenticar(request);
    if (!quien) {
      return new Response(JSON.stringify(fallo(null, -32001, 'Falta una clave válida (Authorization: Bearer at_…)')), {
        status: 401, headers: { 'content-type': 'application/json', 'www-authenticate': 'Bearer' },
      });
    }
    let cuerpo;
    try {
      const crudo = await request.text();
      if (crudo.length > 256 * 1024) throw new Error('grande');
      cuerpo = JSON.parse(crudo);
    } catch {
      return new Response(JSON.stringify(fallo(null, -32700, 'Parse error')), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    const mensajes = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    const respuestas = (await Promise.all(mensajes.map((m) => atender(m, quien)))).filter(Boolean);
    if (!respuestas.length) return new Response(null, { status: 202 });
    const salida = Array.isArray(cuerpo) ? respuestas : respuestas[0];
    const versionNoSoportada = !Array.isArray(salida) && salida.error?.code === -32022;
    return new Response(JSON.stringify(salida), {
      status: versionNoSoportada ? 400 : 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  };
}
