// "Primer avance del informe final" es un avance del informe final: el vínculo
// se propone por el nombre y se acepta o se ignora.
import { entregableNoAplica } from './domain.js';
import { esEntregableFormal } from './revision.js';

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'a', 'al', 'y', 'con', 'para', 'en', 'un', 'una', 'final']);
const llano = (v) => String(v ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
const palabras = (v) => llano(v).split(/[^a-z0-9ñ]+/).filter((p) => p && !VACIAS.has(p));

const ORDINAL = '(?:primer|segundo|tercer|cuarto|quinto|ultimo)';
// "Primer avance del informe", "Avance 2 de la presentación", "Adelanto de…".
const DELANTE = new RegExp(`^(?:${ORDINAL}\\s+)?(?:avance|adelanto|version preliminar|preliminar)(?:\\s+\\d+)?\\s+(?:del?|de la|de los|de las)\\s+(.+)$`);
// "Informe, primer avance", "Informe final (avance 1)".
const DETRAS = new RegExp(`^(.+?)[\\s,(:-]+(?:${ORDINAL}\\s+)?(?:avance|adelanto)(?:\\s+\\d+)?\\)?$`);
// El avance del campo no adelanta ningún producto.
const DE_CAMPO = /\bcampo\b|\bsemana\b|\bsemanal|\breporte\b/;

export function avancePropuesto(proyecto, nombre, propioId = null) {
  const texto = llano(nombre).replace(/\s+/g, ' ').trim();
  if (!texto || DE_CAMPO.test(texto)) return null;
  const dicho = (DELANTE.exec(texto) ?? DETRAS.exec(texto))?.[1];
  if (!dicho) return null;
  const claves = palabras(dicho.split(/[,:]/)[0]);
  if (!claves.length) return null;
  const candidatos = (proyecto?.entregables ?? [])
    .filter((e) => e.id !== propioId && !e.avanceDe && esEntregableFormal(e) && !entregableNoAplica(e))
    .filter((e) => { const suyas = palabras(e.nombre); return claves.every((c) => suyas.includes(c)); });
  if (candidatos.length < 2) return candidatos[0] ?? null;
  // Con dos parecidos, solo si uno empieza igual.
  const iguales = candidatos.filter((e) => llano(e.nombre).startsWith(dicho));
  return iguales.length === 1 ? iguales[0] : null;
}

// "del primer avance", para rotular lo que se observó en él.
export function rotuloDeAvance(avances, id) {
  const i = avances.findIndex((a) => a.id === id);
  if (avances.length === 1) return 'Del avance';
  return `Del ${['primer', 'segundo', 'tercer', 'cuarto', 'quinto'][i] ?? `${i + 1}.º`} avance`;
}
