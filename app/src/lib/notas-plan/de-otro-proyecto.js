// Con un proyecto abierto, "Revisión de literatura termina el 25" puede hablar
// de una actividad que solo tiene otro. Se pregunta si es de ese; nada se mueve
// hasta confirmarlo.
import { nor } from './palabras.js';
import { sinAclaracion } from './actividades.js';

const VACIAS = new Set('de del la el los las y e en a al con para por un una'.split(' '));
const dicen = (n) => nor(n).split(/[^a-zñ0-9]+/).filter((w) => w && !VACIAS.has(w));
const MUEVE = new Set(['fin', 'mover', 'ini', 'hecho']);

const nombrada = (z, t) => {
  const n = nor(sinAclaracion(t.n)).trim();
  const i = dicen(n).length > 1 ? z.indexOf(n) : -1;
  return i >= 0 && !/[a-zñ]/.test(z[i - 1] ?? '') && !/[a-zñ]/.test(z[i + n.length] ?? '') ? n : null;
};

// `leerEn(pid, frase)`: lo que dice la frase en el plan de otro proyecto.
export function esDeOtro(texto, { ini, fin, pid, taller, leerEn }) {
  const base = taller.de(pid).base;
  return [...texto.slice(ini, fin).matchAll(/[^.;\n]+/g)].flatMap((m) => {
    const z = nor(m[0]);
    if (!z.trim() || base.t.some((t) => nombrada(z, t))) return [];
    const desde = ini + m.index + m[0].search(/\S/);
    const frase = m[0].trim();
    const opciones = taller.proyectos.filter((p) => p.id !== pid).flatMap((p) => {
      const obra = taller.de(p.id);
      const suya = obra?.base.t.find((t) => !t.hecho && nombrada(z, t));
      if (!suya) return [];
      const x = leerEn(p.id, frase).find((y) => {
        const op = y.op.o === 'duda' ? y.op.c : y.op;
        return MUEVE.has(op.o) && op.t === suya.id;
      });
      return x ? [{ o: 'otro', id: p.id, codigo: obra.base.c, c: x.op.o === 'duda' ? x.op.c : x.op, i: desde + (x.v?.i ?? x.ini), l: x.v?.l ?? 1 }] : [];
    }).slice(0, 3);
    return opciones.length ? [{ ini: desde, fin: desde + frase.length, opciones }] : [];
  });
}
