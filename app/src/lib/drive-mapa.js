// Mapa de carpetas de Drive de un proyecto (tanda 5). Puro: lo usan el
// Worker (servicios/web/src/drive.js) y la app.
//
// Cada proyecto tiene su carpeta raíz (proyecto.driveUrl). Dentro, las
// carpetas del mapa se reconocen por el número con el que empieza su nombre
// («4. Algo» → 4). La primera vez que se ve una carpeta se guarda su
// identificador de Drive; desde entonces se la reconoce por ese id, así que
// renombrarla no rompe el mapa. El mapa que se configura en
// datos.ajustes.drive.mapa ([{ numero, nombre }]) solo pone etiquetas y dice
// qué carpetas se esperan; sin mapa, vale cualquier carpeta numerada.
// Nada de nombres fijos aquí: los nombres vienen de Drive o de los ajustes.

export const CARPETA = 'application/vnd.google-apps.folder';

// Identificador de carpeta desde un enlace de Drive, o null.
export function carpetaIdDeUrl(url) {
  const texto = String(url ?? '').trim();
  if (!texto) return null;
  let direccion;
  try { direccion = new URL(texto); } catch { return null; }
  if (!/(^|\.)drive\.google\.com$/.test(direccion.hostname)) return null;
  const enRuta = direccion.pathname.match(/\/folders\/([\w-]{10,})/);
  if (enRuta) return enRuta[1];
  const enConsulta = direccion.searchParams.get('id');
  return enConsulta && /^[\w-]{10,}$/.test(enConsulta) ? enConsulta : null;
}

// Número con el que empieza el nombre de una carpeta («4. X», «04 - X»,
// «4) X», «4_X»), o null.
export function numeroDeCarpeta(nombre) {
  const m = String(nombre ?? '').match(/^\s*(\d{1,2})(?:\s*[.\-_)]\s*|\s+)\S/);
  return m ? Number(m[1]) : null;
}

// Mapa configurado: [{ numero, nombre }] limpio y sin repetidos.
export function mapaConfigurado(ajustes) {
  const lista = Array.isArray(ajustes?.drive?.mapa) ? ajustes.drive.mapa : [];
  const vistos = new Set();
  const limpio = [];
  for (const item of lista) {
    const numero = Math.round(Number(item?.numero));
    if (!Number.isFinite(numero) || numero < 0 || numero > 99 || vistos.has(numero)) continue;
    vistos.add(numero);
    limpio.push({ numero, nombre: String(item?.nombre ?? '').trim().slice(0, 80) || null });
  }
  return limpio.sort((a, b) => a.numero - b.numero);
}

// hijos: lo que hay directamente en la carpeta raíz ([{ id, nombre, tipo }]).
// anterior: carpetas de la lectura anterior ([{ numero, id }]).
// Devuelve { carpetas: [{ numero, id, nombre, etiqueta, renombrada }],
//            faltantes: [numero], sueltos: [hijo] }.
export function reconocerCarpetas(hijos, { anterior = [], mapa = [] } = {}) {
  const lista = Array.isArray(hijos) ? hijos : [];
  const carpetasRaiz = lista.filter((h) => h.tipo === CARPETA);
  const porId = new Map(carpetasRaiz.map((c) => [c.id, c]));
  const esperadas = new Map(mapa.map((m) => [m.numero, m]));
  const usadas = new Set();
  const carpetas = new Map();

  // 1) Por identificador: la carpeta que ya se conocía sigue siendo la misma
  //    aunque la hayan renombrado.
  for (const previa of Array.isArray(anterior) ? anterior : []) {
    const actual = porId.get(previa?.id);
    if (!actual || carpetas.has(previa.numero) || usadas.has(actual.id)) continue;
    if (esperadas.size && !esperadas.has(previa.numero)) continue;
    carpetas.set(previa.numero, { numero: previa.numero, id: actual.id, nombre: actual.nombre, renombrada: numeroDeCarpeta(actual.nombre) !== previa.numero });
    usadas.add(actual.id);
  }
  // 2) Por número al inicio del nombre, para las que faltan.
  for (const c of carpetasRaiz) {
    if (usadas.has(c.id)) continue;
    const numero = numeroDeCarpeta(c.nombre);
    if (numero == null || carpetas.has(numero)) continue;
    if (esperadas.size && !esperadas.has(numero)) continue;
    carpetas.set(numero, { numero, id: c.id, nombre: c.nombre, renombrada: false });
    usadas.add(c.id);
  }
  const ordenadas = [...carpetas.values()]
    .sort((a, b) => a.numero - b.numero)
    .map((c) => ({ ...c, etiqueta: esperadas.get(c.numero)?.nombre ?? c.nombre }));
  return {
    carpetas: ordenadas,
    faltantes: mapa.map((m) => m.numero).filter((n) => !carpetas.has(n)),
    sueltos: lista.filter((h) => !usadas.has(h.id)),
  };
}
