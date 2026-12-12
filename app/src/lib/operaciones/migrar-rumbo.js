// Migración Rumbo → ArtTracker. Función pura: no lee ni escribe archivos.
//
// Rumbo es la misma app antes de cambiar de nombre (25 sep 2026). Sus datos
// (Application Support/Rumbo/rumbo-data.json) tienen el mismo formato, en una
// versión anterior, y nunca se migraron: la cartera de ArtTracker arrancó
// desde cero. Esta función suma esa cartera a la de ArtTracker sin pisar nada:
//   - un proyecto que ya existe (mismo id, mismo nombre o mismo código) no se
//     vuelve a traer y se informa como repetido;
//   - las personas y categorías se emparejan por id o por nombre; las que no
//     están se agregan;
//   - las macros, micros, notas, eventos y lecciones de los proyectos traídos
//     vienen con ellos, con las personas ya emparejadas;
//   - si un id choca con uno de ArtTracker, se le da otro y se corrigen sus
//     referencias.
// Nunca se corre sola: quien la use debe mostrar el informe y pedir
// confirmación, y guardar un respaldo antes.
import { migrarDatos } from '../domain.js';

const lista = (x) => (Array.isArray(x) ? x : []);
const clave = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Campos que guardan el id de una persona, en cualquier nivel.
const CAMPOS_PERSONA = new Set(['responsableId', 'autorId', 'encargadoEntregaId', 'creadoPorId']);
const LISTAS_PERSONA = new Set(['responsableIds', 'personaIds']);

function cambiarIds(valor, { personas, macros, micros }) {
  if (Array.isArray(valor)) return valor.map((v) => cambiarIds(v, { personas, macros, micros }));
  if (!valor || typeof valor !== 'object') return valor;
  const fuera = {};
  for (const [k, v] of Object.entries(valor)) {
    if (CAMPOS_PERSONA.has(k) && typeof v === 'string') fuera[k] = personas.get(v) ?? v;
    else if (LISTAS_PERSONA.has(k) && Array.isArray(v)) fuera[k] = [...new Set(v.map((id) => personas.get(id) ?? id))];
    else if (k === 'macroId' && typeof v === 'string') fuera[k] = macros.get(v) ?? v;
    else if (k === 'microId' && typeof v === 'string') fuera[k] = micros.get(v) ?? v;
    else fuera[k] = cambiarIds(v, { personas, macros, micros });
  }
  return fuera;
}

export function migrarRumbo(destino, rumbo, { ahora = new Date().toISOString(), crearId } = {}) {
  const d = migrarDatos(destino);
  const r = migrarDatos(rumbo);
  let n = 0;
  const nuevoId = crearId ?? ((prefijo) => `${prefijo}-rumbo-${Date.parse(ahora).toString(36)}-${(n += 1)}`);
  const informe = {
    proyectos: { traidos: [], repetidos: [] },
    personas: { emparejadas: 0, agregadas: [] },
    categorias: { agregadas: 0 },
    macros: 0, micros: 0, notas: 0, eventos: 0, lecciones: 0, idsCambiados: 0,
  };

  // Personas: por id, luego por nombre.
  const personas = new Map();
  const responsables = [...d.responsables];
  for (const p of r.responsables) {
    const igual = responsables.find((x) => x.id === p.id) ?? responsables.find((x) => clave(x.nombre) === clave(p.nombre));
    if (igual) { personas.set(p.id, igual.id); informe.personas.emparejadas += 1; continue; }
    responsables.push(p);
    personas.set(p.id, p.id);
    informe.personas.agregadas.push(p.nombre);
  }

  // Categorías: por id, luego por nombre.
  const categoriasMapa = new Map();
  const categorias = [...lista(d.catalogos?.categorias)];
  for (const c of lista(r.catalogos?.categorias)) {
    const igual = categorias.find((x) => x.id === c.id) ?? categorias.find((x) => clave(x.nombre) === clave(c.nombre));
    if (igual) { categoriasMapa.set(c.id, igual.id); continue; }
    categorias.push(c);
    categoriasMapa.set(c.id, c.id);
    informe.categorias.agregadas += 1;
  }

  // Proyectos: lo que ya está no se vuelve a traer.
  const traidos = new Set();
  for (const p of r.proyectos) {
    const repetido = d.proyectos.find((x) => x.id === p.id || clave(x.nombre) === clave(p.nombre)
      || (clave(p.codigo) && clave(x.codigo) === clave(p.codigo)));
    if (repetido) { informe.proyectos.repetidos.push({ nombre: p.nombre, yaEstaComo: repetido.nombre }); continue; }
    traidos.add(p.id);
    informe.proyectos.traidos.push(p.nombre);
  }

  // Ids de actividades que chocan con los de ArtTracker.
  const usados = (col) => new Set(lista(d[col]).map((x) => x.id));
  const renombrar = (col, prefijo) => {
    const ocupados = usados(col);
    const mapa = new Map();
    for (const x of lista(r[col]).filter((a) => traidos.has(a.proyectoId))) {
      if (ocupados.has(x.id)) { mapa.set(x.id, nuevoId(prefijo)); informe.idsCambiados += 1; }
    }
    return mapa;
  };
  const macrosMapa = renombrar('macros', 'm');
  const microsMapa = renombrar('micros', 'mi');
  const mapas = { personas, macros: macrosMapa, micros: microsMapa };
  const traer = (col, mapaPropio = null, prefijo = 'x') => {
    const ocupados = usados(col);
    return lista(r[col]).filter((x) => traidos.has(x.proyectoId)).map((x) => {
      let id = mapaPropio?.get(x.id) ?? x.id;
      if (!mapaPropio && ocupados.has(id)) { id = nuevoId(prefijo); informe.idsCambiados += 1; }
      return { ...cambiarIds(x, mapas), id };
    });
  };

  const proyectos = r.proyectos.filter((p) => traidos.has(p.id)).map((p) => ({
    ...cambiarIds(p, mapas),
    ...(p.categoriaId ? { categoriaId: categoriasMapa.get(p.categoriaId) ?? p.categoriaId } : {}),
  }));
  const macros = traer('macros', macrosMapa);
  const micros = traer('micros', microsMapa);
  const bitacora = traer('bitacora', null, 'b');
  const eventos = traer('eventos', null, 'ev');
  const lecciones = traer('lecciones', null, 'l');
  Object.assign(informe, { macros: macros.length, micros: micros.length, notas: bitacora.length, eventos: eventos.length, lecciones: lecciones.length });

  const datos = migrarDatos({
    ...d,
    responsables,
    catalogos: { ...d.catalogos, categorias },
    proyectos: [...d.proyectos, ...proyectos],
    macros: [...d.macros, ...macros],
    micros: [...d.micros, ...micros],
    bitacora: [...d.bitacora, ...bitacora],
    eventos: [...d.eventos, ...eventos],
    lecciones: [...d.lecciones, ...lecciones],
  });
  return { datos, informe };
}
