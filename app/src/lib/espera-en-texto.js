// Una espera dicha en palabras (U3 del loop de ingreso): «Esperar la respuesta
// de Lucía», «a la espera de las decisiones que el equipo investigador tome»,
// «para su aprobación por parte del equipo investigador», «Marta (Oficina)
// compartirá la tabla». Devuelve de quién se espera, o null si la frase no es
// una espera. «Se espera que lleguen 6 encuestas» es una expectativa, no una
// espera de alguien. Sin importaciones: lo usan el lector de texto pegado
// (transcripcion.js) y la lista de Esperas (esperas.js).
const plano = (texto) => String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ESPERAR = /\b(?:esperar|esperamos|esperando|esperan|a la espera de|en espera de|aguardar|aguardamos|aguardando)\b/;
const SE_ESPERA_RESPUESTA = /\bse espera (?:su |la |el |sus )?(?:respuesta|confirmacion|aprobacion|visto bueno|autorizacion|decision)/;
const POR_PARTE_DE = /\b(?:aprobacion|respuesta|confirmacion|visto bueno|autorizacion|decision(?:es)?) por parte de/;
// Alguien de fuera que hará algo por el equipo: «Marta (Oficina) compartirá…».
const ALGUIEN_HARA = /^(\p{Lu}\p{L}+(?:\s*\([^)]{1,40}\))?)\s+(?:nos\s+)?(?:compartirá|compartiran|compartirán|enviará|enviarán|mandará|mandarán|entregará|entregarán|confirmará|confirmarán|responderá|responderán|aprobará|aprobarán|pasará|pasarán)(?!\p{L})/u;
// De quién: un nombre propio o un colectivo de fuera, después de «de»,
// «por parte de» o «que».
const QUIEN = /(?:\bde(?:l)?|\bpor parte de(?:l)?|\bque)\s+(?:la |el |los |las )?((?:equipo|oficina|cliente|contraparte|comite|coordinacion|direccion|facultad|universidad|ministerio|municipalidad|institucion|decanato|rectorado)(?: \p{L}{4,})?|\p{Lu}\p{L}+(?:\s*\([^)]{1,40}\))?)/gu;
const NO_ES_QUIEN = new Set(['se', 'la', 'el', 'los', 'las', 'con', 'para', 'pero', 'hoy', 'otros', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes']);

export function esperaEnTexto(texto, { equipo = [] } = {}) {
  const original = String(texto ?? '').trim();
  const n = plano(original);
  const delEquipo = new Set(equipo.map((nombre) => plano(nombre).split(/\s+/)[0]));
  const esDeFuera = (nombre) => {
    const primera = plano(nombre).split(/[\s(]+/)[0];
    return primera && !delEquipo.has(primera) && !NO_ES_QUIEN.has(primera);
  };
  const hara = original.match(ALGUIEN_HARA);
  if (hara && esDeFuera(hara[1])) return { de: hara[1].trim(), que: original };

  const disparo = n.search(ESPERAR) >= 0 ? n.search(ESPERAR)
    : n.search(SE_ESPERA_RESPUESTA) >= 0 ? n.search(SE_ESPERA_RESPUESTA)
      : n.search(POR_PARTE_DE);
  if (disparo < 0) return null;
  // El texto normalizado y el original tienen el mismo largo (solo cambian
  // tildes y mayúsculas): se busca de quién en el original desde el disparo.
  const resto = original.slice(disparo);
  for (const m of resto.matchAll(QUIEN)) {
    const nombre = m[1].trim();
    if (/^\p{Lu}/u.test(nombre) ? esDeFuera(nombre) : true) {
      return { de: nombre.charAt(0).toLocaleUpperCase('es') + nombre.slice(1), que: original };
    }
  }
  return { de: null, que: original };
}
