// Los puntos que alguien anota para conversar en la siguiente reunión. Quedan
// en la bitácora del proyecto como "Tema para reunión" (reunion-estatus.js los
// lee); aquí se agregan y se quitan desde el insumo.
import { hoyISO } from './domain.js';
import { addEntrada, delEntrada, updEntrada } from './mutators.js';

const INICIO = '**Tema para reunión:** ';
const ES_TEMA = /^\s*(?:[-*]\s+)?\*\*Tema para reuni[oó]n:\*\*/;
// Una nota que solo tiene puntos: ya se ven en su lista.
export const soloTemas = (texto) => {
  const lineas = String(texto ?? '').split('\n').filter((l) => l.trim());
  return lineas.length > 0 && lineas.every((l) => ES_TEMA.test(l));
};

// Los puntos del mismo día van en una sola nota: la bitácora no se llena de
// notas de una línea.
export const agregarPunto = ({ proyectoId, texto, autorId = null, fecha = hoyISO() }) => (d) => {
  const limpio = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (!limpio) return d;
  const linea = `${INICIO}${limpio}`;
  const suya = (d.bitacora ?? []).find((n) => n.proyectoId === proyectoId && n.fecha === fecha && !n.reunionId && n.autorId === autorId && soloTemas(n.texto));
  if (suya) return updEntrada(suya.id, { texto: `${suya.texto}\n${linea}` })(d);
  return addEntrada({ proyectoId, tipo: 'observacion', texto: linea, autorId, fecha })(d);
};

// `linea`: la del texto donde está el punto.
// Sin ella, salió de una frase confirmada en la nota ("vemos el presupuesto en la
// siguiente reunión"): la nota queda como se escribió.
export const quitarPunto = ({ entradaId, linea, texto: dicho }) => (d) => {
  const nota = (d.bitacora ?? []).find((n) => n.id === entradaId);
  if (nota && linea == null) return { ...d, bitacora: d.bitacora.map((n) => (n === nota ? { ...n, plan: (n.plan ?? []).filter((c) => c.que !== 'tema' || c.nombre !== dicho) } : n)) };
  const lineas = String(nota?.texto ?? '').split('\n');
  if (!ES_TEMA.test(lineas[linea] ?? '')) return d;
  const texto = lineas.filter((_, i) => i !== linea).join('\n').trim();
  return (texto ? updEntrada(entradaId, { texto }) : delEntrada(entradaId))(d);
};
