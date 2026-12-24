// Buscar en lo que se escribió en el chat: sin tildes ni mayúsculas y por
// palabras, en cualquier orden. Lo usan el servidor, que busca, y la lista, que
// muestra el pedazo donde está lo buscado.
import { textoLegible } from './chat-piezas.js';

export const MINIMO_PARA_BUSCAR = 3;
export const MAX_HALLADOS = 20;
const LARGO_DEL_PEDAZO = 90;

// Letra por letra, para que cada lugar del texto plano sea el mismo del original.
const plano = (t) => Array.from(String(t ?? ''), (c) => {
  const limpia = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return limpia.length === c.length ? limpia : c;
}).join('');
const enUnaLinea = (texto) => textoLegible(texto).normalize('NFC').replace(/\s+/g, ' ').trim();

export const palabrasBuscadas = (consulta) => {
  const limpia = plano(String(consulta ?? '').normalize('NFC')).slice(0, 100).trim();
  return limpia.length < MINIMO_PARA_BUSCAR ? [] : limpia.split(/\s+/);
};
export function dice(texto, palabras) {
  const donde = plano(enUnaLinea(texto));
  return palabras.length > 0 && palabras.every((p) => donde.includes(p));
}

// El pedazo del mensaje donde está lo buscado: [{ t, si }], con `si` en lo que
// coincide. Un mensaje largo se corta entre palabras.
export function pedazoHallado(texto, consulta, largo = LARGO_DEL_PEDAZO) {
  const linea = enUnaLinea(texto);
  const donde = plano(linea);
  const palabras = palabrasBuscadas(consulta);
  const primera = Math.min(...palabras.map((p) => donde.indexOf(p)).filter((i) => i >= 0));
  if (!Number.isFinite(primera)) return [{ t: linea.slice(0, largo), si: false }];
  let desde = Math.max(0, Math.min(primera - Math.round(largo / 3), linea.length - largo));
  if (desde > 0) desde = Math.min(primera, linea.indexOf(' ', desde) + 1 || primera);
  let hasta = Math.min(linea.length, Math.max(desde + largo, primera + 1));
  if (hasta < linea.length) hasta = Math.max(linea.lastIndexOf(' ', hasta), Math.min(linea.length, primera + palabras[0].length));
  const marcas = palabras.flatMap((p) => {
    const lugares = [];
    for (let i = donde.indexOf(p, desde); i >= 0 && i < hasta; i = donde.indexOf(p, i + p.length)) lugares.push([i, Math.min(hasta, i + p.length)]);
    return lugares;
  }).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const partes = [];
  const pon = (t, si) => { if (t) partes.push({ t, si }); };
  let u = desde;
  for (const [a, b] of marcas) {
    if (a < u) continue;
    pon(linea.slice(u, a), false);
    pon(linea.slice(a, b), true);
    u = b;
  }
  pon(linea.slice(u, hasta), false);
  if (desde > 0) partes.unshift({ t: '…', si: false });
  if (hasta < linea.length) partes.push({ t: '…', si: false });
  return partes;
}
