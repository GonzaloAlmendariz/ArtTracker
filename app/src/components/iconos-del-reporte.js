// El icono de cada estado del reporte, el mismo al escribirlo y al recibirlo.
import { IconActual, IconEnCurso, IconEstadoEspera, IconEstadoPendiente, IconMoverFecha } from '../lib/icons.js';

export const ICONO_DEL_AVANCE = Object.freeze({ nada: IconEstadoPendiente, avance: IconEnCurso, terminada: IconActual, trabada: IconEstadoEspera, reprogramada: IconMoverFecha });
