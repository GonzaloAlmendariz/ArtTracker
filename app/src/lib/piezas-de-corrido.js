// Escribir de corrido en una reunión: «@Diana», «$viernes» o «#Trabajo de
// campo» seguidos de un espacio dejan la pieza puesta sin detenerse a elegir en
// el menú. Solo cuando lo escrito ya nombra una sola cosa entera; si hay dudas
// («@Ana» con dos Anas, «$pasado» que puede seguir en «mañana») no se adivina y
// el menú sigue abierto para elegir.
import { fechaCompleta } from './fechas-naturales.js';

export const normalizar = (texto) => String(texto ?? '').toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// «diana» nombra a «Diana Rivas»; «rivas» también; «dia» todavía no.
const nombraEntera = (etiqueta, consulta) => {
  const nombre = normalizar(etiqueta);
  return nombre === consulta || ` ${nombre} `.includes(` ${consulta} `);
};

// Para «@» (personas) y «#» (plan): la única opción del menú que lo escrito
// nombra con palabras enteras. Si alguna coincide exacta, esa gana.
export function piezaPorNombre(consulta, opciones = []) {
  const aguja = normalizar(consulta);
  if (!aguja) return null;
  const exacta = opciones.filter((opcion) => normalizar(opcion.etiqueta) === aguja);
  if (exacta.length === 1) return exacta[0];
  const enteras = opciones.filter((opcion) => nombraEntera(opcion.etiqueta, aguja));
  return enteras.length === 1 ? enteras[0] : null;
}

// Para «$»: un plazo dicho entero («sin fecha») o una fecha entera
// («viernes», «30/9», «fin de mes»). La fecha es la primera que ofrece el menú.
export function piezaDeFecha(consulta, opciones = [], hoy) {
  const aguja = normalizar(consulta);
  if (!aguja) return null;
  const plazo = opciones.find((opcion) => opcion.clase === 'plazo' && normalizar(opcion.etiqueta) === aguja);
  if (plazo) return plazo;
  const fecha = fechaCompleta(aguja, hoy);
  if (!fecha) return null;
  return opciones.find((opcion) => opcion.clase === 'fecha' && opcion.valor === fecha.valor) ?? null;
}

// Lo que falta de la etiqueta después de lo escrito, para que quien sigue
// tecleando el nombre completo («@Diana» y luego «Rivas») no lo duplique:
// «Diana» + «Diana Rivas» → «rivas». Vacío si lo escrito no es el comienzo.
export function restoDeEtiqueta(consulta, etiqueta) {
  const aguja = normalizar(consulta);
  const nombre = normalizar(etiqueta);
  if (!aguja || !nombre.startsWith(`${aguja} `)) return '';
  return nombre.slice(aguja.length + 1);
}
