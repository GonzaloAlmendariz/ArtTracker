// Cada cuánto se repite un evento, dicho en corto. Sin React.
import { RECURRENCIA_EVENTO_LABEL, addDays, parseISO } from './domain.js';

export const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const DIAS_DE_LA_SEMANA = [
  { id: 1, corto: 'Lun', nombre: 'Lunes' }, { id: 2, corto: 'Mar', nombre: 'Martes' }, { id: 3, corto: 'Mié', nombre: 'Miércoles' },
  { id: 4, corto: 'Jue', nombre: 'Jueves' }, { id: 5, corto: 'Vie', nombre: 'Viernes' }, { id: 6, corto: 'Sáb', nombre: 'Sábado' }, { id: 0, corto: 'Dom', nombre: 'Domingo' },
];
const PLURAL = ['los domingos', 'los lunes', 'los martes', 'los miércoles', 'los jueves', 'los viernes', 'los sábados'];

export function textoDeRepeticion({ recurrencia, recurrenciaDias = [], fecha = null }) {
  if (recurrencia === 'dias') {
    const dias = DIAS_DE_LA_SEMANA.filter((d) => recurrenciaDias.includes(d.id));
    if (dias.map((d) => d.id).join() === '1,2,3,4,5') return 'De lunes a viernes';
    const nombres = dias.map((d) => d.nombre.toLowerCase());
    const texto = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0] ?? '';
    return texto && `Cada ${texto}`;
  }
  if (recurrencia === 'semanal' && fecha) return `Todos ${PLURAL[parseISO(fecha).getDay()]}`;
  return RECURRENCIA_EVENTO_LABEL[recurrencia] ?? '';
}

// Hasta cuándo se propone repetir si nadie lo dijo.
export const finPropuesto = (recurrencia, fecha) => addDays(fecha, recurrencia === 'mensual' ? 182 : recurrencia === 'diaria' ? 1 : 56);

// Con varios días de la semana, la serie empieza en uno de ellos.
export function primerDiaDeSerie({ recurrencia, recurrenciaDias = [], fecha }) {
  if (recurrencia !== 'dias' || !recurrenciaDias.length || !fecha) return fecha;
  let f = fecha;
  while (!recurrenciaDias.includes(parseISO(f).getDay())) f = addDays(f, 1);
  return f;
}
