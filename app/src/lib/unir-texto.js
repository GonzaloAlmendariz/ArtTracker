// Dos personas corrigen el mismo texto a la vez: se une línea por línea, a partir
// de cómo estaba al abrirlo (25 dic 2026). Lo que cambió una sola persona vale; si
// las dos cambiaron la misma línea, quedan las dos versiones para elegir.
const lineas = (texto) => String(texto ?? '').split('\n');

// Qué línea de `b` corresponde a cada línea de `a` (la secuencia común más larga).
function parejas(a, b) {
  const largo = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) largo[i][j] = a[i] === b[j] ? largo[i + 1][j + 1] + 1 : Math.max(largo[i + 1][j], largo[i][j + 1]);
  }
  const suya = new Map();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { suya.set(i, j); i += 1; j += 1; } else if (largo[i + 1][j] >= largo[i][j + 1]) i += 1; else j += 1;
  }
  return suya;
}

// Las mismas líneas en el mismo orden, algunas con otro texto.
const enSuLugar = (eran, son) => eran.length > 0 && eran.length === son.length
  && son.every((linea, n) => linea === eran[n] || !eran.includes(linea));

export function unirTexto(antes, mio, suyo) {
  if (mio === suyo || suyo === antes) return mio;
  if (mio === antes) return suyo;
  const [base, a, b] = [lineas(antes), lineas(mio), lineas(suyo)];
  const [enA, enB] = [parejas(base, a), parejas(base, b)];
  const salida = [];
  let [i, j, k] = [0, 0, 0];
  const tramo = (hasta, finA, finB) => {
    const [era, deA, deB] = [base.slice(i, hasta), a.slice(j, finA), b.slice(k, finB)].map((x) => x.join('\n'));
    const [listaA, listaB] = [a.slice(j, finA), b.slice(k, finB)];
    if (deA === era && listaA.length === hasta - i) salida.push(...listaB);
    else if ((deB === era && listaB.length === hasta - i) || deA === deB) salida.push(...listaA);
    else if (enSuLugar(base.slice(i, hasta), listaA) && enSuLugar(base.slice(i, hasta), listaB)) {
      // Cada una corrigió líneas en su sitio: se decide línea por línea, y dos
      // líneas distintas que terminan diciendo lo mismo siguen siendo dos.
      base.slice(i, hasta).forEach((linea, n) => {
        if (listaA[n] === linea) salida.push(listaB[n]);
        else if (listaB[n] === linea || listaA[n] === listaB[n]) salida.push(listaA[n]);
        else salida.push(listaA[n], listaB[n]);
      });
    } else {
      // Seguidas y sin una línea igual en medio: cada una pone lo que cambió, y una
      // línea que la otra persona cambió o quitó no vuelve con su texto anterior.
      const eran = base.slice(i, hasta);
      salida.push(
        ...listaA.filter((linea) => !eran.includes(linea) || listaB.includes(linea)),
        ...listaB.filter((linea) => !eran.includes(linea) && !listaA.includes(linea)),
      );
    }
  };
  // Las líneas que nadie tocó separan los tramos cambiados.
  for (let x = 0; x < base.length; x += 1) {
    if (!enA.has(x) || !enB.has(x)) continue;
    tramo(x, enA.get(x), enB.get(x));
    salida.push(base[x]);
    [i, j, k] = [x + 1, enA.get(x) + 1, enB.get(x) + 1];
  }
  tramo(base.length, a.length, b.length);
  return salida.join('\n');
}
