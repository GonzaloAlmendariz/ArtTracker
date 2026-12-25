// De una respuesta del equipo a la espera (S7, 25 dic): "Esperamos la base del
// cliente desde el lunes" ofrece "Registrar espera", que escribe en la nota la
// frase que la registra. Se corrige ahí mismo y nada se guarda sin la nota.
import { leerNota, loLeido } from './notas-plan/nota.js';
import { min, nor } from './notas-plan/palabras.js';
import { conArticulo } from './notas-plan/completar.js';

const DESDE = /\s+desde\s+(?:el|la|hace|ayer|antes|principios?|inicios?|fines?)\b.*$/i;
const esperaEn = (taller, pid, texto) => leerNota(taller, texto, { base: pid }).lecturas.map(loLeido).find((op) => op.o === 'espera' && op.q) ?? null;

export function fraseDeEspera(taller, pid, respuesta) {
  const texto = String(respuesta ?? '').trim();
  const op = texto && esperaEn(taller, pid, `${texto.replace(/[.\s]+$/, '')}.`);
  if (!op) return null;
  const que = op.q.replace(DESDE, '').trim();
  if (!que) return null;
  // Lo que ya está en espera no se registra otra vez.
  const plan = taller.de(pid).base;
  const clave = nor(que);
  if (plan.e.some((e) => nor(e.n).includes(clave) || clave.includes(nor(e.n)))) return null;
  const verbo = /^\s*esper/i.test(texto) ? 'Falta' : 'Esperamos';
  const frase = `${verbo} ${conArticulo(min(que))}${!op.de ? '' : op.de === plan.cliente ? ' del cliente' : ` de ${op.de}`}.`;
  const leida = esperaEn(taller, pid, frase);
  return leida && nor(leida.q) === clave ? frase : null;
}
