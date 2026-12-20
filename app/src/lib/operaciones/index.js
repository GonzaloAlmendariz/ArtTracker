// Puerta única para cambiar datos: validar → previsualizar (diff) → aplicar.
// La usan la interfaz, la API (/api/v1), el MCP y el anotador. Funciones puras:
// reciben el documento y devuelven otro; quien guarda es el anfitrión (store
// de la app, Durable Object del Worker). Cada aplicación devuelve además un
// registro {op, args, autor, autorId?, canal, en, resumen, objetivo} para el
// registro de actividad del servidor.
//
// Pedido: { op: 'nota.registrar', args: {...}, motivo?: '...' }
// Contexto: { canal: 'interfaz'|'anotador'|'sesion'|'api'|'mcp', autor, autorId, hoy, ahora }
// «Mi perfil» solo firma en la app local ('interfaz', 'anotador'); ver yo() en catalogo.js.
import { CATALOGO, ErrorOperacion, esPublica } from './catalogo.js';
import { conDefectos, validarEsquema } from './esquema.js';
import { creadosDe, diferencia, lineasDeCambios } from './diff.js';
import { contextoCompleto } from './reloj.js';

export { CATALOGO, ErrorOperacion, esPublica } from './catalogo.js';
export { diferencia, lineasDeCambios } from './diff.js';
export { diaEnZona, ZONA_NEGOCIO } from './reloj.js';

// Canales que solo pueden pedir operaciones públicas.
const CANALES_EXTERNOS = new Set(['api', 'mcp', 'anotador', 'agente']);
// Lo que una operación pública puede tocar. Cualquier otra colección o campo
// en el diff hace fallar la operación: segunda barrera, por si un mutador
// hiciera algo más de lo que dice.
// Las fases (etapas) entran desde el 20 dic: fase.definir, fase.quitar y macro.cambiar_fase.
const COLECCIONES_PUBLICAS = new Set(['macros', 'micros', 'bitacora', 'eventos', 'entregables', 'insumos', 'propuestas', 'campoRegistros', 'etapas', 'periodos']);

const respuestaError = (codigo, errores) => ({ ok: false, codigo, errores: [].concat(errores) });

export function listarOperaciones({ soloPublicas = true } = {}) {
  return Object.values(CATALOGO)
    .filter((def) => !soloPublicas || esPublica(def))
    .map(({ nombre, grupo, titulo, descripcion, esquema, publica, destructiva }) => ({
      nombre, grupo, titulo, descripcion, esquema, publica: esPublica({ publica, destructiva }), destructiva,
    }));
}

export const operacionPublica = (nombre) => esPublica(CATALOGO[nombre]);

function invadeLoPrivado(diff, retira = null, camposProyecto = null) {
  for (const [coleccion, cambios] of Object.entries(diff.colecciones)) {
    // Una operación puede declarar campos del proyecto que le toca cambiar
    // (fecha de cierre, etapa); nada más del proyecto, ni crear ni borrar.
    if (coleccion === 'proyectos' && camposProyecto) {
      const permitidos = new Set(camposProyecto);
      if (cambios.creados.length || cambios.eliminados.length) return 'crea o elimina proyectos';
      const fuera = cambios.modificados.flatMap((m) => m.campos.map((c) => c.campo)).find((campo) => !permitidos.has(campo));
      if (fuera) return `toca proyectos.${fuera}`;
      continue;
    }
    if (!COLECCIONES_PUBLICAS.has(coleccion)) return `toca ${coleccion}`;
    if (cambios.eliminados.length && !(retira ?? []).includes(coleccion)) return `elimina en ${coleccion}`;
  }
  if (diff.otros.length) return `toca ${diff.otros.join(', ')}`;
  return null;
}

function ejecutar(datos, pedido, ctxEntrada) {
  const ctx = contextoCompleto(ctxEntrada);
  const def = CATALOGO[pedido?.op];
  if (!def) return { error: respuestaError('desconocida', `No existe la operación «${pedido?.op}»`) };
  if (CANALES_EXTERNOS.has(ctx.canal) && !esPublica(def)) {
    return { error: respuestaError('no_permitida', `«${def.nombre}» solo se puede hacer desde la app`) };
  }
  const args = conDefectos(def.esquema, pedido.args ?? {});
  const errores = validarEsquema(def.esquema, args);
  if (errores.length) return { error: respuestaError('invalida', errores) };
  let producer;
  let resumen;
  let detalle;
  try {
    producer = def.construir(args, datos, ctx);
    resumen = def.resumen?.(args, datos, ctx) ?? def.titulo;
    detalle = def.detalle?.(args, datos, ctx);
  } catch (error) {
    if (error instanceof ErrorOperacion) return { error: respuestaError(error.codigo, error.message) };
    throw error;
  }
  const siguiente = producer(datos);
  const diff = diferencia(datos, siguiente);
  if (diff.vacio) {
    return { error: respuestaError('sin_efecto', 'Las reglas del plan no permiten este cambio (fechas fuera de su fase, proyecto cerrado, actividad con micros u otra regla)') };
  }
  if (CANALES_EXTERNOS.has(ctx.canal)) {
    const invasion = invadeLoPrivado(diff, def.retira ?? null, def.camposProyecto ?? null);
    if (invasion) return { error: respuestaError('no_permitida', `La operación ${invasion}, fuera de lo permitido a agentes`) };
  }
  return { def, args, ctx, siguiente, diff, resumen, detalle };
}

// «Esto voy a hacer»: valida y calcula el cambio sin devolver datos nuevos.
export function previsualizar(datos, pedido, ctx = {}) {
  const r = ejecutar(datos, pedido, ctx);
  if (r.error) return r.error;
  return {
    ok: true,
    op: r.def.nombre,
    args: r.args,
    resumen: r.resumen,
    ...(r.detalle ? { detalle: r.detalle } : {}),
    lineas: lineasDeCambios(r.diff),
    cambios: r.diff.colecciones,
    creados: creadosDe(r.diff),
  };
}

// Sobre qué cayó la operación, para el registro de actividad: lo creado, o
// lo que nombran sus argumentos (id con su tipo, o el proyecto).
function objetivoDe(args = {}, creados = []) {
  if (creados[0]) return { tipo: creados[0].coleccion, id: creados[0].id };
  if (typeof args.id === 'string' && args.id) return { tipo: typeof args.tipo === 'string' ? args.tipo : null, id: args.id };
  if (typeof args.proyectoId === 'string' && args.proyectoId) return { tipo: 'proyecto', id: args.proyectoId };
  return null;
}

// Aplica: devuelve los datos nuevos, el diff y el registro de la operación.
export function aplicar(datos, pedido, ctx = {}) {
  const r = ejecutar(datos, pedido, ctx);
  if (r.error) return r.error;
  const creados = creadosDe(r.diff);
  return {
    ok: true,
    datos: r.siguiente,
    op: r.def.nombre,
    resumen: r.resumen,
    ...(r.detalle ? { detalle: r.detalle } : {}),
    lineas: lineasDeCambios(r.diff),
    cambios: r.diff.colecciones,
    creados,
    id: creados[0]?.id ?? null,
    registro: {
      op: r.def.nombre,
      args: r.args,
      ...(pedido.motivo ? { motivo: String(pedido.motivo).slice(0, 300) } : {}),
      autor: r.ctx.autor ?? null,
      ...(r.ctx.autorId ? { autorId: r.ctx.autorId } : {}),
      canal: r.ctx.canal,
      en: r.ctx.ahora,
      resumen: r.resumen,
      objetivo: objetivoDe(r.args, creados),
    },
  };
}

// Referencia a lo creado por una operación anterior del mismo lote:
// { "$creado": 0 } es el primer id creado por la operación 0; con
// "coleccion" y "proyectoId" se elige entre varios (una reunión crea una nota
// por proyecto). Así un agente crea una micro y su entregable en un solo lote.
function resolverReferencias(valor, resultados) {
  if (Array.isArray(valor)) return valor.map((v) => resolverReferencias(v, resultados));
  if (!valor || typeof valor !== 'object') return valor;
  if (Number.isInteger(valor.$creado)) {
    const previo = resultados[valor.$creado];
    const hallado = previo?.creados?.find((c) => (!valor.coleccion || c.coleccion === valor.coleccion)
      && (!valor.proyectoId || c.proyectoId === valor.proyectoId));
    if (!hallado) throw new ErrorOperacion(`La referencia a la operación ${valor.$creado} no creó lo pedido`, 'referencia');
    return hallado.id;
  }
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, resolverReferencias(v, resultados)]));
}

// Varias operaciones en una sola transición (todo o nada): la vista previa
// del anotador y «aplicar lo marcado». Cada una ve el resultado de la anterior.
export function aplicarLote(datos, pedidos = [], ctx = {}) {
  let actual = datos;
  const resultados = [];
  for (const [indice, pedido] of pedidos.entries()) {
    let resuelto;
    try {
      resuelto = { ...pedido, args: resolverReferencias(pedido?.args ?? {}, resultados) };
    } catch (error) {
      if (!(error instanceof ErrorOperacion)) throw error;
      return { ...respuestaError(error.codigo, error.message), indice, op: pedido?.op };
    }
    const r = aplicar(actual, resuelto, ctx);
    if (!r.ok) return { ...r, indice, op: pedido?.op };
    resultados.push(r);
    actual = r.datos;
  }
  return {
    ok: true,
    datos: actual,
    resultados: resultados.map(({ datos: _d, ...resto }) => resto),
    registros: resultados.map((r) => r.registro),
  };
}

export function previsualizarLote(datos, pedidos = [], ctx = {}) {
  const r = aplicarLote(datos, pedidos, ctx);
  if (!r.ok) return r;
  const diff = diferencia(datos, r.datos);
  return { ok: true, resultados: r.resultados, lineas: lineasDeCambios(diff), cambios: diff.colecciones };
}
