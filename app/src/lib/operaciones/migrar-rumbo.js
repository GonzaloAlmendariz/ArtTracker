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
//
// Opciones (tras el ensayo sobre copias del 12 dic):
//   - excluir: [idRumbo]: proyectos que no se traen (ya migrados a mano con
//     otro nombre o código, o que no interesan);
//   - equivalencias: { idRumbo: idArtTracker }: ese proyecto de Rumbo ya está
//     en ArtTracker; no se trae;
//   - personas: { 'Nombre o id en Rumbo': idPersonaArtTracker }: alias para
//     no duplicar a alguien escrito distinto;
//   - archivado: true (todos) o [idRumbo]: los proyectos traídos llegan
//     finalizados, sin `estadoFuente` (si no, al abrir los datos el estado de
//     la fuente los devolvería a Ejecución) y con `archivadoAlMigrar`
//     { en, estadoAnterior, estadoFuente? } para poder reabrirlos. Al estar
//     finalizados, nada de ellos aparece en Hoy ni en vencidos.
// El informe trae además `posibles`: proyectos y personas que se parecen a
// algo de ArtTracker sin ser iguales, para revisarlos en la vista previa.
import { migrarDatos } from '../domain.js';

const lista = (x) => (Array.isArray(x) ? x : []);
const clave = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const VACIAS = new Set(['estudio', 'proyecto', 'de', 'del', 'la', 'las', 'los', 'el', 'en', 'para', 'por', 'con', 'y', 'a']);
const palabras = (s) => new Set(clave(s).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !VACIAS.has(w)));
const compacto = (s) => clave(s).replace(/[^a-z0-9ñ]+/g, '');

// ¿Se parecen dos proyectos sin ser iguales? Código contenido en el otro,
// nombre contenido en el otro o la mitad de las palabras en común.
function parecido(a, b) {
  const ca = compacto(a.codigo);
  const cb = compacto(b.codigo);
  if (ca.length >= 3 && cb.length >= 3 && (ca.includes(cb) || cb.includes(ca))) return 'código parecido';
  const na = compacto(a.nombre);
  const nb = compacto(b.nombre);
  if (na.length >= 6 && nb.length >= 6 && (na.includes(nb) || nb.includes(na))) return 'un nombre contiene al otro';
  const pa = palabras(a.nombre);
  const pb = palabras(b.nombre);
  const comunes = [...pa].filter((w) => pb.has(w)).length;
  if (comunes >= 2 && comunes / Math.min(pa.size, pb.size) >= 0.5) return `${comunes} palabras en común`;
  return null;
}
const primerNombre = (s) => clave(s).split(' ')[0] ?? '';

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

export function migrarRumbo(destino, rumbo, {
  ahora = new Date().toISOString(), crearId, excluir = [], equivalencias = {}, personas: alias = {}, archivado = false,
} = {}) {
  const d = migrarDatos(destino);
  const r = migrarDatos(rumbo);
  let n = 0;
  const nuevoId = crearId ?? ((prefijo) => `${prefijo}-rumbo-${Date.parse(ahora).toString(36)}-${(n += 1)}`);
  const informe = {
    proyectos: { traidos: [], repetidos: [], excluidos: [], archivados: [], posibles: [] },
    personas: { emparejadas: 0, agregadas: [], porAlias: [], posibles: [] },
    errores: [],
    categorias: { agregadas: 0 },
    macros: 0, micros: 0, notas: 0, eventos: 0, lecciones: 0, idsCambiados: 0,
  };

  // Personas: por id, luego por nombre.
  const personas = new Map();
  const responsables = [...d.responsables];
  const aliasPor = new Map(Object.entries(alias ?? {}).map(([k, v]) => [clave(k), v]));
  for (const p of r.responsables) {
    const porAlias = aliasPor.get(clave(p.id)) ?? aliasPor.get(clave(p.nombre));
    if (porAlias) {
      const destinoAlias = d.responsables.find((x) => x.id === porAlias);
      if (destinoAlias) {
        personas.set(p.id, destinoAlias.id);
        informe.personas.emparejadas += 1;
        informe.personas.porAlias.push({ nombre: p.nombre, como: destinoAlias.nombre });
        continue;
      }
      informe.errores.push(`Alias de «${p.nombre}»: no existe la persona ${porAlias} en ArtTracker`);
    }
    const igual = responsables.find((x) => x.id === p.id) ?? responsables.find((x) => clave(x.nombre) === clave(p.nombre));
    if (igual) { personas.set(p.id, igual.id); informe.personas.emparejadas += 1; continue; }
    // Mismo primer nombre o mismas iniciales: se agrega, pero se avisa.
    const parecida = d.responsables.find((x) => (primerNombre(x.nombre) && primerNombre(x.nombre) === primerNombre(p.nombre))
      || (x.iniciales && p.iniciales && clave(x.iniciales) === clave(p.iniciales)));
    if (parecida) informe.personas.posibles.push({ nombre: p.nombre, idRumbo: p.id, pareceA: parecida.nombre, id: parecida.id });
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
  const fuera = new Set(lista(excluir));
  for (const [idRumbo, idDestino] of Object.entries(equivalencias ?? {})) {
    if (!r.proyectos.some((p) => p.id === idRumbo)) informe.errores.push(`Equivalencia: no existe el proyecto ${idRumbo} en Rumbo`);
    if (!d.proyectos.some((p) => p.id === idDestino)) informe.errores.push(`Equivalencia: no existe el proyecto ${idDestino} en ArtTracker`);
  }
  for (const idRumbo of fuera) {
    if (!r.proyectos.some((p) => p.id === idRumbo)) informe.errores.push(`Excluir: no existe el proyecto ${idRumbo} en Rumbo`);
  }
  for (const p of r.proyectos) {
    if (fuera.has(p.id)) { informe.proyectos.excluidos.push({ idRumbo: p.id, nombre: p.nombre }); continue; }
    const equivalente = equivalencias?.[p.id] ? d.proyectos.find((x) => x.id === equivalencias[p.id]) : null;
    const repetido = equivalente ?? d.proyectos.find((x) => x.id === p.id || clave(x.nombre) === clave(p.nombre)
      || (clave(p.codigo) && clave(x.codigo) === clave(p.codigo)));
    if (repetido) {
      informe.proyectos.repetidos.push({ idRumbo: p.id, nombre: p.nombre, yaEstaComo: repetido.nombre, id: repetido.id, por: equivalente ? 'equivalencia' : 'igual' });
      continue;
    }
    traidos.add(p.id);
    informe.proyectos.traidos.push(p.nombre);
    for (const x of d.proyectos) {
      const razon = parecido(p, x);
      if (razon) informe.proyectos.posibles.push({ idRumbo: p.id, nombre: p.nombre, pareceA: x.nombre, id: x.id, razon });
    }
  }
  const aArchivar = archivado === true ? traidos : new Set(lista(archivado).filter((id) => traidos.has(id)));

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

  // Los proyectos de Rumbo se leen de los datos originales (antes de
  // migrarDatos) para conocer su estado de fuente tal cual venía.
  const originales = new Map(lista(rumbo?.proyectos).map((p) => [p.id, p]));
  const proyectos = r.proyectos.filter((p) => traidos.has(p.id)).map((p) => {
    const base = {
      ...cambiarIds(p, mapas),
      ...(p.categoriaId ? { categoriaId: categoriasMapa.get(p.categoriaId) ?? p.categoriaId } : {}),
    };
    if (!aArchivar.has(p.id)) return base;
    const { estadoFuente, ...sinFuente } = base;
    const fuenteOriginal = originales.get(p.id)?.estadoFuente ?? estadoFuente;
    informe.proyectos.archivados.push(p.nombre);
    return {
      ...sinFuente,
      estado: 'finalizado',
      estadoOrigen: 'captura',
      condicionOperativa: 'operativo',
      archivadoAlMigrar: { en: ahora, estadoAnterior: originales.get(p.id)?.estado ?? p.estado, ...(fuenteOriginal ? { estadoFuente: fuenteOriginal } : {}) },
    };
  });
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
