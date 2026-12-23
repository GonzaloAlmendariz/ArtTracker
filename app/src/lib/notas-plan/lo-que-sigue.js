// Cuando una macro cambia de fecha o termina antes o después de lo previsto,
// lo que viene detrás suele correrse lo mismo, "aunque no es una regla general"
// (dueño, 22 dic). El plan hace lo más probable y aquí se ofrece lo otro con un
// toque, que se escribe en la nota como cualquier frase.

const MUEVE = new Set(['mover', 'fin', 'ini', 'hecho']);

// Cuánto y a quiénes corre la lectura `n`, sin contar la propia actividad.
function arrastra(s, n, id, dif) {
  const movidas = s.t.filter((t) => t.id !== id && !t.madre && t.h.some((h) => h.n === n && h.de));
  return { ids: movidas.map((t) => t.id).join(), dias: movidas.length ? dif(movidas[0].a0, movidas[0].a) : 0, nombres: movidas.map((t) => t.n) };
}

// Dónde termina la oración de `x`, antes de su punto.
function finDeOracion(texto, x) {
  const resto = texto.slice(x.ini);
  const corte = resto.search(/[.;!?](?=\s|$)|\n/);
  const tramo = corte < 0 ? resto : resto.slice(0, corte);
  return x.ini + tramo.trimEnd().length;
}

// Las opciones para la última macro movida: [{ clave, texto, poner }], con
// `poner` como { i, l, t } para reemplazar en la nota. Vacío si la nota ya lo
// dice o si no cambiaría nada.
export function opcionesDeLoQueSigue({ taller, base, lecturas, texto, cerca = null }) {
  const macro = (x) => MUEVE.has(x.op.o) && base.t.find((t) => t.id === x.op.t && !t.madre && !t.hecho);
  const n = cerca && macro(cerca) ? lecturas.indexOf(cerca) : lecturas.findLastIndex((x) => macro(x));
  if (n < 0) return [];
  const { op } = lecturas[n];
  if (lecturas.slice(n + 1).some((x) => x.op.o === 'siguen' && x.op.t === op.t)) return [];
  const con = (v, todo) => {
    const cambios = lecturas.map((x) => ({ op: x.op }));
    if (v) cambios.splice(n + 1, 0, { op: { o: 'siguen', t: op.t, v, todo } });
    return arrastra(taller.conCambios(base, cambios), n, op.t, taller.dif);
  };
  const ahora = con(null);
  // Primero lo que depende de ella; si eso ya se corre, también lo demás.
  const suyas = con('igual', false);
  const conTodo = suyas.ids === ahora.ids;
  const todo = conTodo ? con('igual', true) : suyas;
  const fin = finDeOracion(texto, lecturas[n]);
  // Con su punto, para seguir con otra frase.
  const l = /[.;]/.test(texto[fin] ?? '') ? 1 : 0;
  const opcion = (clave, rotulo, frase, nombres) => ({ clave, texto: rotulo, nombres, poner: { i: fin, l, t: `${frase}.` } });
  const salida = [];
  if (todo.dias && todo.ids !== ahora.ids) {
    const k = Math.abs(todo.dias);
    const verbo = todo.dias > 0 ? 'atrasa' : 'adelanta';
    salida.push(opcion('igual', `${ahora.ids ? 'Todo lo que sigue' : 'Lo que sigue también'} se ${verbo} ${k} ${k === 1 ? 'día' : 'días'}`, `, y ${conTodo ? 'todo ' : ''}lo que sigue se ${verbo} igual`, todo.nombres));
  }
  if (ahora.ids) salida.push(opcion('quedan', 'Lo que sigue se mantiene', ', pero lo que sigue se mantiene', ahora.nombres));
  return salida;
}
