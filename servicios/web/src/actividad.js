// Registro de actividad: quién hizo qué en el servidor. Uno solo, escrito
// por el Worker (nunca por la app), para la sesión web, la API, el MCP, los
// guardados completos y los cambios de acceso (enlaces y claves).
//
// Clave: actividad/<día de Lima>/<instante UTC>-<aleatorio>.json, con una
// lista de entradas (una escritura por petición). Agrupar por día de Lima
// deja listar un rango sin recorrer todo. El almacén poda lo de más de 365
// días (RETENCION en almacen-do.js).
//
// Entrada: { en (ISO), quien: { correo, personaId, nombre },
//            canal: 'sesion'|'api'|'mcp'|'guardado'|'acceso',
//            accion, objetivo: { tipo, id } | null, resumen }
//
// Lo viejo: antes, la API y el MCP guardaban sus registros en
// operaciones/<día>/…; se siguen leyendo aquí (como canal 'api'/'mcp') hasta
// que la retención los borre. Ya no se escribe ahí.
import { horaLima } from './datos.js';

export const PREFIJO_ACTIVIDAD = 'actividad/';
export const PREFIJO_OPERACIONES_VIEJO = 'operaciones/';
export const CANALES = ['sesion', 'api', 'mcp', 'guardado', 'acceso'];
export const LIMITE_POR_OMISION = 200;
export const LIMITE_MAXIMO = 1000;
export const DIAS_MAXIMOS = 366;

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (valor, largo) => (typeof valor === 'string' && valor.trim() ? valor.trim().slice(0, largo) : null);

export const diaLima = (ms = Date.now()) => horaLima(ms).slice(0, 10);

export function normalizarQuien(quien) {
  return {
    correo: texto(quien?.correo, 120),
    personaId: texto(quien?.personaId, 80),
    nombre: texto(quien?.nombre, 120),
  };
}

export function entrada({ en, quien, canal, accion, objetivo = null, resumen = '' }) {
  return {
    en: en ?? new Date().toISOString(),
    quien: normalizarQuien(quien),
    canal: CANALES.includes(canal) ? canal : 'api',
    accion: texto(accion, 80) ?? 'desconocida',
    objetivo: objetivo && objetivo.id ? { tipo: texto(objetivo.tipo, 40), id: String(objetivo.id).slice(0, 120) } : null,
    resumen: texto(resumen, 300) ?? '',
  };
}

// Escribe las entradas. Nunca lanza: el registro no puede hacer fallar el
// guardado de datos que ya ocurrió. Devuelve la clave o null.
export async function registrarActividad(bucket, entradas, { ahora = Date.now() } = {}) {
  const lista = [].concat(entradas ?? []).filter(Boolean).map(entrada);
  if (!lista.length || !bucket) return null;
  try {
    const clave = `${PREFIJO_ACTIVIDAD}${diaLima(ahora)}/${new Date(ahora).toISOString()}-${crypto.randomUUID().slice(0, 8)}.json`;
    await bucket.put(clave, JSON.stringify(lista), { httpMetadata: { contentType: 'application/json' } });
    return clave;
  } catch (e) {
    console.error('No se pudo escribir el registro de actividad:', e);
    return null;
  }
}

// Registros de la bitácora de operaciones (index.js) → entradas.
export const entradasDeRegistros = (registros = [], quien = null) => registros.map((r) => ({
  en: r.en,
  quien: quien ?? { correo: null, personaId: r.autorId ?? null, nombre: r.autor ?? null },
  canal: r.canal,
  accion: r.op,
  objetivo: r.objetivo ?? null,
  resumen: r.resumen ?? r.motivo ?? r.op,
}));

async function clavesCon(bucket, prefijo) {
  const claves = [];
  let cursor;
  do {
    // eslint-disable-next-line no-await-in-loop
    const pagina = await bucket.list({ prefix: prefijo, cursor });
    for (const objeto of pagina.objects) claves.push(objeto.key);
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  return claves.sort().reverse();
}

async function leerLista(bucket, clave) {
  try {
    const objeto = await bucket.get(clave);
    const lista = objeto ? JSON.parse(await objeto.text()) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

const diaAnterior = (dia) => new Date(Date.parse(`${dia}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

// Rango pedido → { desde, hasta, limite } o { error }. Por omisión, los
// últimos 7 días de Lima.
export function rangoDe(params, { ahora = Date.now() } = {}) {
  const hasta = params.get('hasta') || diaLima(ahora);
  let desde = params.get('desde');
  if (!DIA.test(hasta) || Number.isNaN(Date.parse(hasta))) return { error: 'hasta: usa AAAA-MM-DD.' };
  if (!desde) {
    desde = hasta;
    for (let i = 0; i < 6; i += 1) desde = diaAnterior(desde);
  }
  if (!DIA.test(desde) || Number.isNaN(Date.parse(desde))) return { error: 'desde: usa AAAA-MM-DD.' };
  if (desde > hasta) return { error: '«desde» va antes de «hasta».' };
  const dias = (Date.parse(hasta) - Date.parse(desde)) / 86400000 + 1;
  if (dias > DIAS_MAXIMOS) return { error: `Pide como mucho ${DIAS_MAXIMOS} días.` };
  const pedido = Number.parseInt(params.get('limite') ?? '', 10);
  const limite = Number.isFinite(pedido) && pedido > 0 ? Math.min(pedido, LIMITE_MAXIMO) : LIMITE_POR_OMISION;
  return { desde, hasta, limite };
}

// De la más nueva a la más vieja, recorriendo los días de `hasta` hacia
// `desde` y parando al llegar al límite.
export async function listarActividad(bucket, { desde, hasta, limite = LIMITE_POR_OMISION }) {
  const resultado = [];
  let truncado = false;
  for (let dia = hasta; dia >= desde; dia = diaAnterior(dia)) {
    const delDia = [];
    // eslint-disable-next-line no-await-in-loop
    for (const clave of await clavesCon(bucket, `${PREFIJO_ACTIVIDAD}${dia}/`)) {
      // eslint-disable-next-line no-await-in-loop
      delDia.push(...(await leerLista(bucket, clave)));
    }
    // eslint-disable-next-line no-await-in-loop
    for (const clave of await clavesCon(bucket, `${PREFIJO_OPERACIONES_VIEJO}${dia}/`)) {
      // eslint-disable-next-line no-await-in-loop
      delDia.push(...entradasDeRegistros(await leerLista(bucket, clave)).map(entrada));
    }
    delDia.sort((a, b) => String(b.en).localeCompare(String(a.en)));
    resultado.push(...delDia);
    if (resultado.length >= limite) {
      truncado = resultado.length > limite || dia > desde;
      break;
    }
  }
  return { actividad: resultado.slice(0, limite), truncado };
}
