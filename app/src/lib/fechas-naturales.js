// Fechas escritas como se hablan. En una reunión nadie dice «2026-08-14»: dice
// «el viernes», «mañana», «fin de mes». Esta capa traduce esa manera de hablar
// a una fecha real para que el compromiso quede anclado a algo verificable.
//
// Lectura pura y sin `Date.now()` implícito: `hoy` siempre entra como
// argumento, para que las pruebas fijen el calendario en vez de depender del
// día en que se ejecuten.
import { addDays, fmtCorto, fmtLargo, hoyISO } from './domain.js';
// Ciclo a propósito: transcripcion.js lee frases enteras («el martes pasado»,
// «a mediados de enero») y aquí solo se usa al escribir, nunca al cargar.
import { fechasDeTexto } from './transcripcion.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// Los meses como se escriben, enteros o abreviados («set», «sept», «oct»). Es
// la misma tabla para el menú «$» y para leer transcripciones.
export const MESES = [
  ['enero', 'ene'], ['febrero', 'feb'], ['marzo', 'mar'], ['abril', 'abr'], ['mayo', 'may'], ['junio', 'jun'],
  ['julio', 'jul'], ['agosto', 'ago'], ['septiembre', 'setiembre', 'sept', 'set', 'sep'], ['octubre', 'oct'],
  ['noviembre', 'nov'], ['diciembre', 'dic'],
];
export const MES_DE = new Map(MESES.flatMap((nombres, indice) => nombres.map((nombre) => [nombre, indice + 1])));
export const MES_PATRON = [...MES_DE.keys()].sort((a, b) => b.length - a.length).join('|');

// Sin tildes ni mayúsculas: se escribe «miercoles» tan seguido como «miércoles»
// y el menú no puede castigar eso.
const normalizar = (texto) => String(texto).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim();

// Fecha local a mediodía no hace falta: al construir con componentes separados
// no hay corrimiento por zona horaria, que es el error clásico de `new Date(iso)`.
const aFecha = (iso) => {
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  return new Date(anio, mes - 1, dia);
};

const diaSemana = (iso) => aFecha(iso).getDay();
const distancia = (hoy, iso) => Math.round((aFecha(iso) - aFecha(hoy)) / 86400000);

// Cómo queda de lejos, dicho como lo diría una persona.
function detalleDe(hoy, iso) {
  const dias = distancia(hoy, iso);
  const nombre = DIAS[diaSemana(iso)];
  if (dias === 0) return `${nombre}, hoy`;
  if (dias === 1) return `${nombre}, mañana`;
  if (dias === -1) return `${nombre}, ayer`;
  if (dias < 0) return `${nombre}, hace ${Math.abs(dias)} días`;
  if (dias < 7) return `${nombre}, en ${dias} días`;
  if (dias < 14) return `${nombre}, en una semana`;
  return `${nombre}, en ${Math.round(dias / 7)} semanas`;
}

// El año solo cuando no es el que corre: en una nota de reunión «2 oct» se lee
// sin dudas y la pieza queda corta.
const candidato = (hoy, iso) => ({
  valor: iso,
  etiqueta: iso.slice(0, 4) === hoy.slice(0, 4) ? fmtCorto(iso) : fmtLargo(iso),
  detalle: detalleDe(hoy, iso),
});

// Próxima vez que cae ese día de la semana, contando hoy como válido: si es
// viernes y alguien dice «viernes», lo más probable es que hable de hoy. La
// duda se resuelve mostrando también el de la semana siguiente.
function proximoDia(hoy, objetivo) {
  const avance = (objetivo - diaSemana(hoy) + 7) % 7;
  return addDays(hoy, avance);
}

const finDeMes = (hoy) => {
  const [anio, mes] = String(hoy).split('-').map(Number);
  const ultimo = new Date(anio, mes, 0).getDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
};

// Fechas escritas en cifras: 14/8, 14-08, 14.8.2026. El día va primero, que es
// como se escribe acá; el año es opcional y por defecto es el que corre.
function fechaEnCifras(escrita, hoy) {
  // «2027/01/05» es lo mismo con el año delante.
  const consulta = escrita.replace(/^(20\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})$/, '$3/$2/$1');
  const cifras = consulta.match(/^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?$/);
  if (!cifras) return null;
  const dia = Number(cifras[1]);
  const mes = Number(cifras[2]);
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null;
  // Sin año, "15/1" es el mismo día que "15 ene": el más cercano.
  if (!cifras[3]) return conAnioCercano(hoy, mes, dia);
  let anio = Number(hoy.slice(0, 4));
  if (cifras[3]) anio = cifras[3].length === 2 ? 2000 + Number(cifras[3]) : Number(cifras[3]);
  // Un 31 de febrero no existe: se descarta en vez de correrse solo a marzo.
  if (new Date(anio, mes - 1, dia).getDate() !== dia) return null;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

// Un día con mes dicho por su nombre: «30 set», «30sept», «30 de setiembre»,
// «2 oct 2026».
const DIA_CON_MES = new RegExp(`^(\\d{1,2})\\s*(?:de\\s+)?(${MES_PATRON})\\.?(?:\\s*(?:de(?:l)?\\s+)?(\\d{4}))?$`);
// Sin año, el más cercano: «10 ene» en noviembre es del que viene y «28 dic» en
// enero, del que pasó. Lo de hace más de mes y medio cuenta como más lejos,
// porque se habla sobre todo de lo que falta: «30 jul» en enero es el próximo.
export function anioCercano(hoy, mes, dia) {
  const anio = Number(hoy.slice(0, 4));
  const lejos = (a) => {
    const dias = Math.round((new Date(a, mes - 1, dia) - aFecha(hoy)) / 86400000);
    return Math.abs(dias) + (dias < -45 ? 130 : 0);
  };
  return [anio, anio - 1, anio + 1].filter((a) => new Date(a, mes - 1, dia).getDate() === dia)
    .reduce((a, b) => (a === null || lejos(b) < lejos(a) ? b : a), null);
}
function conAnioCercano(hoy, mes, dia, anioDicho) {
  const anio = anioDicho ? Number(anioDicho) : anioCercano(hoy, mes, dia);
  if (!anio || dia < 1 || new Date(anio, mes - 1, dia).getDate() !== dia) return null;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
function fechaConMes(consulta, hoy) {
  const m = consulta.match(DIA_CON_MES);
  return m ? conAnioCercano(hoy, MES_DE.get(m[2]), Number(m[1]), m[3]) : null;
}
// Mientras se escribe el mes («30 s», «2 oc»): los meses que empiezan así.
function fechasConMesEmpezado(consulta, hoy) {
  const m = consulta.match(/^(\d{1,2})\s*(?:de\s+)?([a-z]+)$/);
  if (!m) return [];
  const meses = [...new Set([...MES_DE.entries()].filter(([nombre]) => nombre.startsWith(m[2])).map(([, mes]) => mes))];
  return meses.map((mes) => conAnioCercano(hoy, mes, Number(m[1]))).filter(Boolean);
}

// Atajos con nombre. El orden importa: es el que verá el menú.
const atajosDe = (hoy) => [
  { claves: ['hoy'], iso: hoy },
  { claves: ['manana'], iso: addDays(hoy, 1) },
  { claves: ['pasado manana', 'pasado'], iso: addDays(hoy, 2) },
  { claves: ['proxima semana', 'semana que viene', 'la otra semana'], iso: proximoDia(addDays(hoy, 1), 1) },
  { claves: ['fin de mes', 'fin del mes'], iso: finDeMes(hoy) },
  { claves: ['ayer'], iso: addDays(hoy, -1) },
];
// Se arma la primera vez que se usa, no al cargar: domain.js llega aquí por
// compromisos.js (fechas escritas a mano) y aún no terminó de cargar.
let palabrasCompletas = null;
const palabrasCompletasDe = () => (palabrasCompletas ??= [
  ...atajosDe('2000-01-01').flatMap((atajo) => atajo.claves),
  ...DIAS.map(normalizar),
]);

// ¿Lo escrito tras «$» ya es una fecha entera? Sirve para escribir de corrido
// en una reunión: «$viernes» y un espacio dejan la fecha puesta sin detenerse a
// elegir. Solo cuando no hay nada más largo que se esté empezando a escribir:
// «pasado» espera, porque puede venir «pasado mañana»; «30» espera, porque
// puede venir «30 set»; «30 set» ya es una fecha entera. Devuelve la primera
// fecha que ofrecería el menú.
export function fechaCompleta(consulta = '', hoy = hoyISO()) {
  const texto = normalizar(consulta).replace(/\s+/g, ' ');
  if (!texto) return null;
  const entera = /^\d{1,2}[/\-.]\d{1,2}(?:[/\-.]\d{2,4})?$|^20\d{2}[/\-.]\d{2}[/\-.]\d{2}$/.test(texto)
    || DIA_CON_MES.test(texto)
    || /^en \d{1,3} ?(d|dia|dias|semana|semanas)$/.test(texto)
    || (palabrasCompletasDe().includes(texto) && !palabrasCompletasDe().some((palabra) => palabra.startsWith(`${texto} `)));
  if (!entera) return null;
  return sugerenciasDeFecha(texto, hoy)[0] ?? null;
}

let leyendoFrase = false;
export function sugerenciasDeFecha(consulta = '', hoy = hoyISO()) {
  const texto = normalizar(consulta);
  const encontradas = [];
  const sumar = (iso) => {
    // A medio escribir, "15/1/180" daba un mes que no existe.
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '') && !encontradas.includes(iso)) encontradas.push(iso);
  };

  const cifras = fechaEnCifras(texto, hoy) ?? fechaConMes(texto, hoy);
  if (cifras) {
    sumar(cifras);
    // En enero, "28 dic" puede ser el que pasó o el próximo.
    const conAnio = /^\d{4}|\d{4}$|[/\-.]\d{1,2}[/\-.]\d{2}$/.test(texto);
    if (!conAnio && cifras.slice(0, 4) < hoy.slice(0, 4)) sumar(`${hoy.slice(0, 4)}${cifras.slice(4)}`);
    return encontradas.map((iso) => candidato(hoy, iso));
  }
  for (const iso of fechasConMesEmpezado(texto, hoy)) sumar(iso);
  if (encontradas.length) return encontradas.map((iso) => candidato(hoy, iso));

  const enDias = texto.match(/^en\s+(\d{1,3})\s*(d|dia|dias|s|semana|semanas)?$/);
  if (enDias) {
    const cantidad = Number(enDias[1]);
    const enSemanas = /^s/.test(enDias[2] ?? '');
    sumar(addDays(hoy, enSemanas ? cantidad * 7 : cantidad));
    return encontradas.map((iso) => candidato(hoy, iso));
  }

  for (const atajo of atajosDe(hoy)) {
    if (texto && atajo.claves.some((clave) => clave.startsWith(texto) || texto.startsWith(clave))) sumar(atajo.iso);
  }

  for (let indice = 0; indice < DIAS.length; indice += 1) {
    const nombre = normalizar(DIAS[indice]);
    if (texto && nombre.startsWith(texto)) {
      const proximo = proximoDia(hoy, indice);
      sumar(proximo);
      // La semana siguiente también, para deshacer la ambigüedad de decir el
      // nombre del día en que uno ya está.
      sumar(addDays(proximo, 7));
    }
  }

  // Solo el número del día («22», «el 22», «el día 5»): el próximo día con
  // ese número y el del mes siguiente.
  const soloDia = texto.match(/^(?:el\s+)?(?:dia\s+)?(\d{1,2})$/);
  if (soloDia && !encontradas.length) {
    const numero = Number(soloDia[1]);
    const [anio, mes] = hoy.split('-').map(Number);
    for (let salto = 0; salto < 3 && encontradas.length < 2; salto += 1) {
      const a = anio + Math.floor((mes - 1 + salto) / 12);
      const m = ((mes - 1 + salto) % 12) + 1;
      const iso = `${a}-${String(m).padStart(2, '0')}-${String(numero).padStart(2, '0')}`;
      if (numero >= 1 && new Date(a, m - 1, numero).getDate() === numero && iso >= hoy) sumar(iso);
    }
  }

  // Una frase entera, como se diría en una nota: «lunes 22», «el martes
  // pasado», «a mediados de enero», «dentro de 2 semanas». La misma lectura
  // que Pegar correo y el reporte del día.
  if (texto && !encontradas.length && !leyendoFrase) {
    leyendoFrase = true;
    try {
      for (const f of fechasDeTexto(texto, hoy)) if (f.clase === 'fecha') sumar(f.valor);
    } finally {
      leyendoFrase = false;
    }
  }

  // Sin nada escrito, el menú ofrece lo que se usa casi siempre.
  if (!texto) {
    sumar(hoy);
    sumar(addDays(hoy, 1));
    sumar(addDays(hoy, 2));
    sumar(proximoDia(addDays(hoy, 1), 5));
    sumar(finDeMes(hoy));
  }

  return encontradas.map((iso) => candidato(hoy, iso));
}
