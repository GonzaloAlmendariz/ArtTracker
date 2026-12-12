// R2 en memoria con lo que usa el Worker: get/head/put (con onlyIf como
// Headers: if-match / if-none-match: *) y list por prefijo.
export function r2Falso() {
  const objetos = new Map();
  let version = 0;
  const objeto = (clave) => {
    const o = objetos.get(clave);
    if (!o) return null;
    return { key: clave, size: o.texto.length, httpEtag: `"${o.etag}"`, text: async () => o.texto };
  };
  return {
    objetos,
    async get(clave) { return objeto(clave); },
    async head(clave) { return objeto(clave); },
    async put(clave, texto, { onlyIf } = {}) {
      const actual = objetos.get(clave);
      if (onlyIf) {
        const siCoincide = onlyIf.get('if-match');
        const siNoExiste = onlyIf.get('if-none-match');
        if (siNoExiste === '*' && actual) return null;
        if (siCoincide && (!actual || siCoincide !== `"${actual.etag}"`)) return null;
      }
      version += 1;
      objetos.set(clave, { texto, etag: `v${version}` });
      return { key: clave, httpEtag: `"v${version}"` };
    },
    async list({ prefix = '' } = {}) {
      return {
        objects: [...objetos.keys()].filter((k) => k.startsWith(prefix)).map((k) => objeto(k)),
        truncated: false,
      };
    },
  };
}
