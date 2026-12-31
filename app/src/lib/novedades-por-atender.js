// Novedades por atender y para saber (N2, 25 dic). Por atender está lo que pide
// algo de quien lo lee, y sale cuando se resuelve, no cuando se lee: la
// corrección se envió, la versión se revisó, la pregunta se respondió.
import { estadoDelPedido } from './pedidos-de-plazo.js';
import { preguntaVigente, proyectosDePregunta, respuestaDe } from './pregunta-semanal.js';
import { cicloDe } from './revision.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const entregable = (data, id) => lista(data?.proyectos).flatMap((p) => lista(p.entregables)).find((e) => e.id === id) ?? null;
const actividad = (data, { tipo, id }) => lista(data?.[tipo === 'macro' ? 'macros' : 'micros']).find((a) => a.id === id) ?? null;

const SIGUE = {
  observaciones: (n, data) => {
    if (n.objetivo?.tipo === 'entregable') { const e = entregable(data, n.objetivo.id); return Boolean(e) && cicloDe(e).fase === 'comentarios'; }
    const a = n.objetivo && actividad(data, n.objetivo);
    return Boolean(a?.devuelta?.en) && !a.avisoListo && a.estado !== 'hecha';
  },
  para_revisar: (n, data) => { const e = entregable(data, n.objetivo?.id); return Boolean(e) && ['listo', 'revision'].includes(cicloDe(e).fase); },
  terminada: (n, data) => { const a = n.objetivo && actividad(data, n.objetivo); return Boolean(a?.avisoListo) && a.estado !== 'hecha'; },
  propuesta: (n, data) => lista(data?.propuestas).some((p) => p.id === n.objetivo?.id && estadoDelPedido(data, p).estado === 'pendiente' && !p.retirada),
  // Un recordatorio se confirma; si no se puede, basta con leerlo.
  recordatorio: (n) => (n.objetivo?.tipo === 'mensaje' ? !n.confirmada : !n.leida),
  mencion: (n) => !n.leida,
  pregunta: (n, data, ahora) => {
    const vigente = preguntaVigente(data, ahora);
    if (!vigente || !String(n.id).startsWith(`pregunta-${vigente.semana}-`)) return false;
    return proyectosDePregunta(data, n.para).some((p) => !respuestaDe(data, vigente.semana, p.id, n.para));
  },
};

// { porAtender, paraSaber }, de lo más nuevo a lo más viejo. De lo mismo se
// atiende una vez: la última; las anteriores quedan para saber.
export function repartirNovedades(novedades, data, ahora = new Date()) {
  const vistas = new Set();
  const porAtender = [];
  const paraSaber = [];
  for (const n of [...lista(novedades)].sort((a, b) => String(b.en).localeCompare(String(a.en)))) {
    const clave = `${n.tipo}|${n.objetivo ? `${n.objetivo.tipo}:${n.objetivo.id}` : n.id}`;
    const sigue = !vistas.has(clave) && Boolean(SIGUE[n.tipo]?.(n, data, ahora));
    if (sigue) vistas.add(clave);
    (sigue ? porAtender : paraSaber).push(n);
  }
  return { porAtender, paraSaber };
}
