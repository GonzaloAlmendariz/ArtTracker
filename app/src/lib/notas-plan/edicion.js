// Mover el plan desde la pantalla escribe la nota: arrastrar una barra redacta
// la frase, y arrastrar una fecha o elegirla en su menú la reemplaza. Cada
// función devuelve qué cambiar en el texto: { i, l, t }, o { agrega } si es
// una frase nueva.
import { corta, MES } from './dias.js';
import { con, larga, may, min, plural } from './palabras.js';

export const duracion = (n, dicho = {}) => {
  const semanas = dicho.sem && Number.isInteger(n);
  const mas = dicho.mas ? ` ${dicho.mas.trim().replace(/\bmas\b/, 'más').replace(/\bdespues\b/, 'después')}` : '';
  return `${n} ${semanas ? 'semana' : 'día'}${n > 1 ? 's' : ''}${mas}`;
};

// La fecha nueva se escribe como estaba: "27 ene" o "el 27 de enero".
const CORTA = new RegExp(`\\d\\s*(?:${MES.join('|')})\\.?$`, 'i');
export const fechaComo = (dicho, dia) => (CORTA.test(dicho) ? corta(dia) : larga(dia));

// Correr una barra hasta `dia`. Si la nota ya dice cuánto se mueve esa
// actividad, se corrige ahí; si no, se agrega la frase.
export function alCorrerBarra({ nota, pid, actividad, dia, hoy, dif }) {
  const tope = Math.max(dia, actividad.hito ? hoy : Math.max(actividad.a, hoy));
  const dichas = nota.lecturas.filter((l) => l.pid === pid && l.op.t === actividad.id && (l.op.o === 'fin' || l.op.o === 'mover'));
  const x = dichas.at(-1);
  const k = dif(actividad.b, tope);
  if (x?.op.o === 'fin' && x.f) return { i: x.ini + x.f.i, l: x.f.l, t: fechaComo(nota.texto.slice(x.ini + x.f.i, x.ini + x.f.i + x.f.l), tope) };
  const n = actividad.c ?? actividad.n;
  const pasa = `${plural(n) ? 'pasan' : 'pasa'} al ${larga(tope)}`;
  if (x?.op.o === 'mover') {
    const suyas = nota.capsulas.filter((q) => q.i >= x.ini && q.i < x.fin);
    const dias = suyas.find((q) => q.k === 'dur');
    if (dias && dichas.length === 1 && k * x.op.k > 0) return { i: dias.i, l: dias.l, t: duracion(Math.abs(k), dias.v) };
    // Vuelve a su fecha o cruza al otro lado: "se atrasa cinco días" pasa a ser la fecha.
    if (dias) {
      const cual = suyas.find((q) => q.k === 'act' && q.v === actividad.id);
      const fin = dias.i + dias.l;
      if (cual && cual.i < dias.i) return { i: cual.i + cual.l, l: fin - cual.i - cual.l, t: ` ${pasa}` };
      return { i: x.ini, l: Math.max(fin, cual ? cual.i + cual.l : 0) - x.ini, t: `${may(con(n))} ${pasa}` };
    }
  }
  if (!k) return null;
  return { agrega: `${may(con(n))} ${pasa}` };
}

// Correr k pasos la fecha o los días de una cápsula. `dicho`: cómo estaba
// escrita al empezar.
export function alCorrerCapsula(capsula, dicho, k, { mas }) {
  if (capsula.k === 'dur') return { i: capsula.i, l: capsula.l, t: duracion(Math.max(1, Math.min(40, capsula.v.n + k)), capsula.v) };
  return { i: capsula.i, l: capsula.l, t: fechaComo(dicho, k ? mas(capsula.v, k) : capsula.v) };
}

// Cambiar una actividad por otra, con su artículo.
export function otraActividad(texto, capsula, nombre) {
  const articulo = texto.slice(0, capsula.i).match(/\b(?:la|el|los|las)\s+$/i)?.[0] ?? '';
  const i = capsula.i - articulo.length;
  const conArticulo = articulo ? con(nombre) : min(nombre);
  const empieza = i === 0 || /[.\n]\s*(?:-\s)?$/.test(texto.slice(0, i));
  return { i, l: capsula.l + articulo.length, t: empieza ? may(conArticulo) : conArticulo };
}

// La fecha se muestra al lado cuando no está escrita con su día y su mes. A "el
// 28" solo le falta el mes.
export function fechaAlLado(texto, capsula, { corta: comoCorta, conDia }) {
  if (capsula.k !== 'fec') return null;
  const dicho = texto.slice(capsula.i, capsula.i + capsula.l).toLowerCase();
  const datos = capsula.f ?? {};
  const conMes = /\d/.test(dicho) && new RegExp(`${MES.join('|')}|/`).test(dicho);
  if (datos.otro != null) return { texto: conDia(capsula.v), ojo: true };
  if (conMes && datos.v === datos.v0) return null;
  const [numero, mes] = comoCorta(capsula.v).split(' ');
  return { texto: dicho.trim() === numero ? mes : comoCorta(capsula.v), ojo: false };
}
