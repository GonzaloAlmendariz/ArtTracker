// Cambios pequeños entre dos versiones de los datos de ArtTracker.
//
// La app web ya no guarda el archivo entero: compara lo que el servidor
// confirmó (la base) con lo que hay en pantalla y envía solo lo que cambió.
// El servidor aplica esos cambios sobre su versión vigente aunque otra persona
// haya guardado en medio (fusión).
//
// Forma de un cambio:
//   { op: 'poner',    ruta, valor }            fija un valor (escalar, objeto o lista sin id)
//   { op: 'quitar',   ruta }                   borra una clave o un elemento de una lista con id
//   { op: 'insertar', ruta, valor, despuesDe } agrega un elemento a una lista con id
//   { op: 'mover',    ruta, despuesDe }        reordena un elemento de una lista con id
//
// La ruta es una lista de pasos: un texto es una clave de objeto y { id } es
// el elemento de una lista con ese id, p. ej.
//   ['proyectos', { id: 'p1' }, 'entregables', { id: 'e3' }, 'estado'].
// despuesDe es el id del elemento anterior (null: al principio).
//
// Las listas cuyos elementos son todos objetos con id (único) se comparan por
// id; cualquier otra lista se reemplaza entera. Gana el último en llegar a
// nivel de hoja: dos personas que cambian campos distintos del mismo elemento
// conservan ambos cambios.

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const idValido = (id) => (typeof id === 'string' && id !== '') || (typeof id === 'number' && Number.isFinite(id));
const CLAVES_PROHIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);

// Una lista se compara por id si todos sus elementos son objetos con id único.
export function esListaConId(lista) {
  if (!Array.isArray(lista)) return false;
  const vistos = new Set();
  for (const x of lista) {
    if (!esObjeto(x) || !idValido(x.id) || vistos.has(x.id)) return false;
    vistos.add(x.id);
  }
  return true;
}

function iguales(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (!iguales(a[i], b[i])) return false;
    return true;
  }
  if (esObjeto(a)) {
    if (!esObjeto(b)) return false;
    const ka = Object.keys(a).filter((k) => a[k] !== undefined);
    const kb = Object.keys(b).filter((k) => b[k] !== undefined);
    if (ka.length !== kb.length) return false;
    for (const k of ka) if (!Object.hasOwn(b, k) || !iguales(a[k], b[k])) return false;
    return true;
  }
  // NaN no viaja en JSON; se trata como igual a sí mismo para no generar cambios eternos.
  return Number.isNaN(a) && Number.isNaN(b);
}

// Índices (en `secuencia`) de una subsecuencia creciente más larga.
function subsecuenciaCreciente(secuencia) {
  const colas = [];
  const previo = new Array(secuencia.length).fill(-1);
  for (let i = 0; i < secuencia.length; i += 1) {
    let lo = 0;
    let hi = colas.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (secuencia[colas[m]] < secuencia[i]) lo = m + 1; else hi = m;
    }
    if (lo > 0) previo[i] = colas[lo - 1];
    colas[lo] = i;
  }
  const quedan = new Set();
  let k = colas.length ? colas[colas.length - 1] : -1;
  while (k !== -1) {
    quedan.add(k);
    k = previo[k];
  }
  return quedan;
}

function compararListas(base, actual, ruta, cambios) {
  const idsActual = new Set(actual.map((x) => x.id));
  const porIdBase = new Map(base.map((x, i) => [x.id, { x, i }]));
  for (const x of base) if (!idsActual.has(x.id)) cambios.push({ op: 'quitar', ruta: [...ruta, { id: x.id }] });
  // Los que siguen: los que forman la subsecuencia creciente más larga (en
  // posiciones de la base) se quedan; el resto se mueve tras su anterior.
  const siguen = actual.filter((x) => porIdBase.has(x.id));
  const fijos = subsecuenciaCreciente(siguen.map((x) => porIdBase.get(x.id).i));
  const fijosIds = new Set([...fijos].map((i) => siguen[i].id));
  let anterior = null;
  for (const x of actual) {
    const enBase = porIdBase.get(x.id);
    if (!enBase) {
      cambios.push({ op: 'insertar', ruta: [...ruta, { id: x.id }], valor: x, despuesDe: anterior });
    } else {
      if (!fijosIds.has(x.id)) cambios.push({ op: 'mover', ruta: [...ruta, { id: x.id }], despuesDe: anterior });
      comparar(enBase.x, x, [...ruta, { id: x.id }], cambios);
    }
    anterior = x.id;
  }
}

function comparar(base, actual, ruta, cambios) {
  if (base === actual) return;
  if (esObjeto(base) && esObjeto(actual)) {
    for (const k of Object.keys(base)) {
      if (base[k] !== undefined && (!Object.hasOwn(actual, k) || actual[k] === undefined)) {
        cambios.push({ op: 'quitar', ruta: [...ruta, k] });
      }
    }
    for (const k of Object.keys(actual)) {
      if (actual[k] === undefined) continue;
      if (!Object.hasOwn(base, k) || base[k] === undefined) cambios.push({ op: 'poner', ruta: [...ruta, k], valor: actual[k] });
      else comparar(base[k], actual[k], [...ruta, k], cambios);
    }
    return;
  }
  if (Array.isArray(base) && Array.isArray(actual) && esListaConId(base) && esListaConId(actual)
    && (base.length || actual.length) && ruta.length) {
    compararListas(base, actual, ruta, cambios);
    return;
  }
  if (!iguales(base, actual)) cambios.push({ op: 'poner', ruta, valor: actual });
}

// Lista de cambios que llevan de `base` a `actual`. Ambos deben ser objetos.
export function calcularCambios(base, actual) {
  const cambios = [];
  comparar(base ?? {}, actual ?? {}, [], cambios);
  return cambios;
}

// ── Aplicar ──────────────────────────────────────────────────────────────
const DESCARTADO = Symbol('descartado');

const pasoValido = (p) => (typeof p === 'string' ? !CLAVES_PROHIBIDAS.has(p) : esObjeto(p) && idValido(p.id));

// Valida la forma de una lista de cambios llegada de fuera. Devuelve un texto
// con el problema o null.
export function validarCambios(cambios) {
  if (!Array.isArray(cambios)) return 'Los cambios deben ser una lista.';
  for (let i = 0; i < cambios.length; i += 1) {
    const c = cambios[i];
    if (!esObjeto(c)) return `Cambio ${i}: no es un objeto.`;
    if (!['poner', 'quitar', 'insertar', 'mover'].includes(c.op)) return `Cambio ${i}: operación desconocida.`;
    if (!Array.isArray(c.ruta) || !c.ruta.length || !c.ruta.every(pasoValido)) return `Cambio ${i}: ruta no válida.`;
    const ultimo = c.ruta[c.ruta.length - 1];
    if ((c.op === 'insertar' || c.op === 'mover') && typeof ultimo === 'string') return `Cambio ${i}: ${c.op} necesita un elemento con id.`;
    if (c.op === 'poner' && typeof ultimo !== 'string') return `Cambio ${i}: poner necesita una clave.`;
    if (c.op === 'insertar' && (!esObjeto(c.valor) || c.valor.id !== ultimo.id)) return `Cambio ${i}: el elemento no lleva el mismo id.`;
    if ((c.op === 'insertar' || c.op === 'mover') && c.despuesDe != null && !idValido(c.despuesDe)) return `Cambio ${i}: despuesDe no válido.`;
  }
  return null;
}

function colocar(lista, elemento, despuesDe) {
  if (despuesDe == null) return [elemento, ...lista];
  const i = lista.findIndex((x) => esObjeto(x) && x.id === despuesDe);
  if (i === -1) return [...lista, elemento];
  return [...lista.slice(0, i + 1), elemento, ...lista.slice(i + 1)];
}

function aplicarEn(nodo, ruta, n, cambio) {
  const paso = ruta[n];
  const ultimo = n === ruta.length - 1;
  if (typeof paso === 'string') {
    if (!esObjeto(nodo)) return DESCARTADO;
    if (ultimo) {
      if (cambio.op === 'poner') return { ...nodo, [paso]: cambio.valor };
      if (cambio.op === 'quitar') {
        if (!Object.hasOwn(nodo, paso)) return nodo;
        const { [paso]: _fuera, ...resto } = nodo;
        return resto;
      }
      return DESCARTADO;
    }
    if (!Object.hasOwn(nodo, paso)) return DESCARTADO;
    const hijo = aplicarEn(nodo[paso], ruta, n + 1, cambio);
    if (hijo === DESCARTADO) return DESCARTADO;
    return hijo === nodo[paso] ? nodo : { ...nodo, [paso]: hijo };
  }
  if (!Array.isArray(nodo)) return DESCARTADO;
  const i = nodo.findIndex((x) => esObjeto(x) && x.id === paso.id);
  if (ultimo) {
    if (cambio.op === 'quitar') return i === -1 ? nodo : [...nodo.slice(0, i), ...nodo.slice(i + 1)];
    if (cambio.op === 'insertar') {
      if (i !== -1) return [...nodo.slice(0, i), cambio.valor, ...nodo.slice(i + 1)]; // ya existe: reemplazo
      return colocar(nodo, cambio.valor, cambio.despuesDe);
    }
    if (cambio.op === 'mover') {
      if (i === -1) return DESCARTADO;
      const sin = [...nodo.slice(0, i), ...nodo.slice(i + 1)];
      return colocar(sin, nodo[i], cambio.despuesDe);
    }
    return DESCARTADO;
  }
  if (i === -1) return DESCARTADO;
  const hijo = aplicarEn(nodo[i], ruta, n + 1, cambio);
  if (hijo === DESCARTADO) return DESCARTADO;
  if (hijo === nodo[i]) return nodo;
  const copia = nodo.slice();
  copia[i] = hijo;
  return copia;
}

// Aplica los cambios en orden sobre `doc` sin modificarlo. Un cambio cuya ruta
// ya no existe (otra persona borró el elemento) se descarta y se informa.
export function aplicarCambios(doc, cambios = []) {
  let datos = doc ?? {};
  const descartados = [];
  for (const cambio of cambios) {
    const r = Array.isArray(cambio?.ruta) && cambio.ruta.length ? aplicarEn(datos, cambio.ruta, 0, cambio) : DESCARTADO;
    if (r === DESCARTADO) {
      descartados.push({ op: cambio?.op, ruta: cambio?.ruta, motivo: 'Lo que cambiaba ya no existe.' });
    } else {
      datos = r;
    }
  }
  return { datos, descartados };
}

// Resumen legible: «3 cambios en proyectos, 1 en bitacora».
export function resumirCambios(cambios = []) {
  const porRaiz = new Map();
  for (const c of cambios) {
    const raiz = typeof c?.ruta?.[0] === 'string' ? c.ruta[0] : '?';
    porRaiz.set(raiz, (porRaiz.get(raiz) ?? 0) + 1);
  }
  return [...porRaiz].map(([raiz, n], i) => (i === 0 ? `${n} ${n === 1 ? 'cambio' : 'cambios'} en ${raiz}` : `${n} en ${raiz}`)).join(', ');
}

// El primer elemento con id que tocan los cambios: { tipo, id } o null.
export function objetivoDeCambios(cambios = []) {
  for (const c of cambios) {
    const ruta = Array.isArray(c?.ruta) ? c.ruta : [];
    for (let i = 0; i < ruta.length; i += 1) {
      if (esObjeto(ruta[i]) && idValido(ruta[i].id)) {
        const coleccion = typeof ruta[i - 1] === 'string' ? ruta[i - 1] : 'elemento';
        return { tipo: coleccion, id: String(ruta[i].id) };
      }
    }
  }
  return null;
}
