// Compromisos: las líneas con casilla (`- [ ]`) de una entrada de bitácora.
//
// Desde que las notas admiten referencias, un compromiso puede decir de quién
// es y para cuándo sin salir del texto. Esta capa lee eso —no lo guarda aparte—
// para que el calendario, el equipo y el seguimiento muestren lo mismo que está
// escrito en la nota. La nota sigue siendo la única fuente de verdad.
//
// Lectura pura: no muta datos y no conoce el calendario ni la carga.
import { bloquesBitacora, fragmentosInline, grupoDeAccion, leerCierre, referenciaComoTexto, textoPlano } from './bitacora-format.js';
import { fmtLargo } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { fechasDeTexto } from './transcripcion.js';
import { momentoDeTexto } from './momento-dia.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Quién, cuándo y cómo va ya se muestran aparte (responsables, fecha, estado):
// el título es solo la acción, sin esas referencias ni las rayas que las unían.
// Pero si la referencia va dentro de la frase («Para el 30 set a Kamila queda
// pendiente…»), quitarla la rompe: ahí se queda con su etiqueta visible. Lo
// mismo si abre una oración o un paréntesis a media línea («…proyecto. Ulises
// va a…») o si cierra la frase pero la pide la palabra anterior («…, para el
// 30 set.»): sin ella quedaba «para el — .».
const CLASES_APARTE = new Set(['persona', 'fecha', 'plazo', 'responsable', 'estado']);
const TERMINA_EN_PALABRA = /[\p{L}\p{N}]\s*$/u;
const ABRE_FRASE = /(?:[\p{L}\p{N}]|[\p{L}\p{N}][.!?]|[(¿¡])\s*$/u;
const EMPIEZA_EN_PALABRA = /^\s*[\p{L}\p{N}]/u;
const PIDE_COMPLEMENTO = /(?:^|[^\p{L}])(?:a|al|ante|con|de|del|desde|e|el|en|entre|hacia|hasta|la|las|los|o|para|por|según|sin|sobre|tras|u|un|una|y)\s*$/iu;
export function tituloDeCompromiso(texto = '') {
  const fragmentos = fragmentosInline(texto);
  const sinReferencias = fragmentos
    .map((f, i) => {
      if (f.tipo !== 'referencia' || !CLASES_APARTE.has(f.clase)) return f.texto;
      const antes = fragmentos[i - 1];
      const despues = fragmentos[i + 1];
      const textoAntes = antes?.tipo === 'referencia' ? '' : antes?.texto ?? '';
      const dentroDeLaFrase = (ABRE_FRASE.test(textoAntes)
          && despues?.tipo !== 'referencia' && EMPIEZA_EN_PALABRA.test(despues?.texto ?? ''))
        || PIDE_COMPLEMENTO.test(textoAntes);
      return dentroDeLaFrase ? f.texto : ' — ';
    })
    .join('');
  const limpio = textoPlano(sinReferencias, { unaLinea: true })
    .replace(/(\s[—–·|]\s*)+(?=\s[—–·|]\s)/g, '')
    // La raya que ocupaba una referencia quitada no queda colgando antes del
    // punto, y el espacio escrito antes de un signo o tras un paréntesis se va.
    .replace(/\s+[—–]\s*(?=[.,;:!?)])/g, '')
    .replace(/\s+(?=[.,;:!?)])/g, '')
    .replace(/([(¿¡])\s+/g, '$1')
    .replace(/\s*\(\)/g, '')
    .replace(/^[\s—–\-·,:;|]+|[\s—–\-·,:;|]+$/g, '')
    .replace(/\s{2,}/g, ' ');
  if (limpio) return limpio.charAt(0).toUpperCase() + limpio.slice(1);
  return textoPlano(texto, { unaLinea: true });
}

// «Esta semana» dicho en una reunión significa hasta el viernes de la semana
// en que se escribió la nota —no la semana en que alguien la lee después—.
// Se calcula en UTC para que la zona horaria no mueva el día.
// En sábado o domingo, «esta semana» es la semana laboral que viene: el
// viernes ya pasó y el compromiso nacía vencido.
export function viernesDeLaSemana(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return null;
  const dia = new Date(`${iso}T00:00:00.000Z`);
  const diaSemana = dia.getUTCDay();
  if (diaSemana === 6 || diaSemana === 0) {
    dia.setUTCDate(dia.getUTCDate() + (diaSemana === 6 ? 6 : 5));
    return dia.toISOString().slice(0, 10);
  }
  const desdeLunes = (diaSemana + 6) % 7;
  dia.setUTCDate(dia.getUTCDate() - desdeLunes + 4);
  return dia.toISOString().slice(0, 10);
}

// Estados en el mismo idioma que las micros (dueño, 1 oct): Pendiente, En
// curso, Hecho y, si espera a alguien o algo lo bloquea, En espera. La nota
// conserva lo que se escribió («Listo», «Verificado», «Esperando»,
// «Bloqueado»); fuera de ella se dice así.
export const ESTADO_COMPROMISO_LABEL = { pendiente: 'Pendiente', en_curso: 'En curso', en_espera: 'En espera', hecha: 'Hecho' };
export function estadoDeCompromiso({ completada = false, cierre = null } = {}) {
  if (completada || cierre?.cierra) return 'hecha';
  if (cierre?.valor === 'en-curso') return 'en_curso';
  if (cierre?.valor === 'esperando' || cierre?.valor === 'bloqueado') return 'en_espera';
  return 'pendiente';
}

// La primera fecha escrita a mano en un texto («30 set», «30sept», «el
// viernes», «fin de mes», «esta semana»), leída desde el día de la nota. Vale
// cuando no se eligió con «$»: quien escribe rápido en una reunión no siempre
// la convierte en ficha, y el compromiso igual tiene su día.
export function fechaEscritaEnTexto(texto, fechaNota) {
  if (!fechaNota || !texto) return null;
  return fechasDeTexto(String(texto), fechaNota).find((f) => f.clase === 'fecha' || f.valor === 'esta-semana') ?? null;
}
// Lo mismo sobre las piezas de una línea: las fichas no cuentan.
export const fechaEscrita = (fragmentos, fechaNota) => fechaEscritaEnTexto(
  lista(fragmentos).map((f) => (f.tipo === 'referencia' ? ' ' : f.texto)).join(''), fechaNota,
);

// El texto de la nota con otra fecha en el compromiso `indice`: cambia la que
// tenía, escrita o elegida, o la agrega al final de su línea.
export function conFechaEnCompromiso(entrada, indice, iso) {
  const ficha = referenciaComoTexto('fecha', iso, fmtLargo(iso));
  let n = -1;
  return String(entrada.texto).replace(/\r\n?/g, '\n').split('\n').map((linea) => {
    const m = linea.match(/^([-*]\s+\[[ xX]\]\s*)(.*)$/);
    if (!m || (n += 1) !== indice) return linea;
    const elegida = m[2].match(/@\[[^\]\n]*\]\((?:fecha|plazo):[^)\n]*\)/);
    // Las otras fichas no cuentan como texto, y su lugar no se corre.
    const suelto = m[2].replace(/@\[[^\]\n]*\]\([^)\n]*\)/g, (t) => ' '.repeat(t.length));
    const escrita = elegida ? null : fechaEscritaEnTexto(suelto, entrada.fecha);
    const [ini, fin] = elegida ? [elegida.index, elegida.index + elegida[0].length] : escrita ? [escrita.inicio, escrita.fin] : [];
    return m[1] + (ini == null ? `${m[2].trimEnd()} ${ficha}` : `${m[2].slice(0, ini)}${ficha}${m[2].slice(fin)}`);
  }).join('\n');
}

// Los compromisos se numeran a lo largo de toda la entrada, en el mismo orden
// que usa `alternarCompromiso`: así el índice sirve para marcarlos como
// cumplidos desde cualquier vista.
export function compromisosDeEntrada(entrada) {
  if (!entrada?.texto) return [];
  const salida = [];
  let indice = -1;
  // Línea del texto de cada casilla, contadas como en `alternarCompromiso`:
  // es la que guarda una actividad creada desde el acta (`origen.linea`).
  const lineasConCasilla = String(entrada.texto).replace(/\r\n?/g, '\n').split('\n')
    .map((linea, i) => (/^[-*]\s+\[[ xX]\]/.test(linea) ? i : -1))
    .filter((i) => i >= 0);
  for (const bloque of bloquesBitacora(entrada.texto)) {
    if (bloque.tipo !== 'tareas') continue;
    for (const item of bloque.items) {
      indice += 1;
      const piezas = fragmentosInline(item.texto);
      const referencias = piezas.filter((f) => f.tipo === 'referencia');
      const de = (clase) => referencias.filter((f) => f.clase === clase).map((f) => f.valor);
      const fechas = de('fecha');
      const plazo = de('plazo')[0] ?? null;
      // Sin ficha de fecha ni de plazo, la fecha escrita a mano también cuenta.
      const escrita = fechas.length || plazo ? null : fechaEscrita(piezas, entrada.fecha);
      const cierre = leerCierre(de('estado')[0]);
      const momento = momentoDeTexto(textoPlano(item.texto, { unaLinea: true }));
      salida.push({
        id: `compromiso:${entrada.id}:${indice}`,
        entradaId: entrada.id,
        indice,
        linea: lineasConCasilla[indice] ?? null,
        proyectoId: entrada.proyectoId ?? null,
        reunionId: entrada.reunionId ?? null,
        fechaEntrada: entrada.fecha ?? null,
        texto: item.texto,
        // Legible: sin tokens ni marcas, que es lo que se muestra fuera de la nota.
        etiqueta: textoPlano(item.texto, { unaLinea: true }),
        // La misma línea sin la marca de estado («Esperando 1 oct»), para las
        // vistas que ya dicen el estado aparte y no lo repiten.
        etiquetaSinEstado: textoPlano(String(item.texto).replace(/@\[[^\]\n]*\]\(estado:[^)\n]*\)/g, ''), { unaLinea: true })
          .replace(/\s{2,}/g, ' ').trim(),
        titulo: tituloDeCompromiso(item.texto),
        // Un cierre anotado en la línea («Listo») cumple el compromiso igual
        // que la casilla marcada; «Esperando» o «Bloqueado» solo lo matizan.
        completada: item.completada || Boolean(cierre?.cierra),
        cierre: cierre ? { valor: cierre.valor, fecha: cierre.fecha } : null,
        estado: estadoDeCompromiso({ completada: item.completada, cierre }),
        // Se pasó a una reunión posterior: ya no está abierto aquí, pero
        // tampoco se cumplió. La copia nueva es la que cuenta.
        arrastrado: cierre?.valor === 'arrastrado',
        // Si alguien escribió dos fechas en la misma línea, la primera manda:
        // es la que se leyó al redactarla. Sin día, «esta semana» se ancla al
        // viernes; los demás plazos sin día no se inventan una fecha.
        fecha: fechas[0]
          ?? ((plazo ?? escrita?.valor) === 'esta-semana' ? viernesDeLaSemana(entrada.fecha) : null)
          ?? (escrita?.clase === 'fecha' ? escrita.valor : null),
        // Lo que se escribió, si la fecha salió del texto y no de una ficha.
        ...(escrita ? { fechaEscrita: escrita.dicho } : {}),
        // «hasta el mediodía», «a primera hora»: a qué hora de ese día vence.
        ...(momento ? { momento } : {}),
        plazo,
        // Una persona nombrada dos veces en la misma línea es un solo
        // responsable: si no, el compromiso le contaba doble.
        responsableIds: [...new Set(de('persona'))],
        responsableColectivo: de('responsable')[0] ?? null,
        // El verbo y lo que cita del plan: deciden qué se propone al cumplirlo.
        accion: de('accion')[0] ? { valor: de('accion')[0], efecto: grupoDeAccion(de('accion')[0]) } : null,
        citas: referencias.filter((f) => ['macro', 'micro', 'entregable'].includes(f.clase)).map((f) => ({ clase: f.clase, valor: f.valor })),
      });
    }
  }
  return salida;
}

// Todos los compromisos de la bitácora. `soloAbiertos` deja fuera los cumplidos,
// y `conFecha` los que no están anclados a un día —útil para el calendario, que
// solo puede mostrar lo que tiene fecha.
// Un acuerdo que se pasó al plan (Revisar lo acordado crea la macro o micro
// con `origen: {entradaId, linea}`) ya vive como actividad: deja de estar
// abierto aquí para no pedirse dos veces.
function actividadesDesdeActas(data) {
  const salida = new Map();
  for (const [kind, lista_] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const actividad of lista(lista_)) {
      const origen = actividad?.origen;
      if (origen?.entradaId && Number.isInteger(origen.linea)) {
        salida.set(`${origen.entradaId}:${origen.linea}`, { kind, id: actividad.id, nombre: actividad.nombre });
      }
    }
  }
  return salida;
}

export function compromisosDeCartera(data, { soloAbiertos = false, conFecha = false } = {}) {
  const enPlan = actividadesDesdeActas(data);
  return lista(data?.bitacora)
    .flatMap((entrada) => compromisosDeEntrada(entrada))
    .map((compromiso) => {
      const actividad = compromiso.linea != null ? enPlan.get(`${compromiso.entradaId}:${compromiso.linea}`) : null;
      return actividad ? { ...compromiso, enPlan: actividad } : compromiso;
    })
    .filter((compromiso) => (!soloAbiertos || (!compromiso.completada && !compromiso.arrastrado && !compromiso.enPlan))
      && (!conFecha || Boolean(compromiso.fecha)));
}

// Lo que el acta dejó por resolver: un compromiso abierto sin dueño o sin
// cuándo. Es lo que antes se escribía a mano al cierre del acta («quedan dos
// cosas sueltas…»). «Equipo» cuenta como dueño y «Tras la reunión» como
// cuándo; «Sin asignar» y «Sin fecha» se aceptan al escribir, pero son una
// forma honesta de decir que falta, así que siguen sueltos.
export function faltasDeCompromiso(compromiso) {
  if (!compromiso || compromiso.completada || compromiso.arrastrado) return [];
  const faltas = [];
  const conDueno = compromiso.responsableIds.length > 0 || compromiso.responsableColectivo === 'equipo';
  if (!conDueno) faltas.push('sin responsable');
  const conCuando = Boolean(compromiso.fecha) || (compromiso.plazo && compromiso.plazo !== 'sin-fecha');
  if (!conCuando) faltas.push('sin plazo');
  return faltas;
}

// Compromisos sueltos de un conjunto de notas (por ejemplo, las del acta que
// se está escribiendo), en el orden en que aparecen.
export function compromisosSueltos(entradas = []) {
  return lista(entradas)
    .flatMap((entrada) => compromisosDeEntrada(entrada))
    .map((compromiso) => ({ ...compromiso, faltas: faltasDeCompromiso(compromiso) }))
    .filter((compromiso) => compromiso.faltas.length);
}

// Lo que cada persona tiene comprometido, ordenado por fecha y con los que no
// tienen día al final. Es responsabilidad asumida, no capacidad ocupada: no
// entra en el cálculo de días-persona porque un compromiso no declara esfuerzo
// ni duración, y sumarlo ahí distorsionaría la planificación.
// Con `soloAbiertos`, el mismo criterio que el área: un proyecto finalizado ya
// no le pide nada a nadie.
export function compromisosPorResponsable(data, { soloAbiertos = true } = {}) {
  const porPersona = new Map();
  const finalizados = new Set(soloAbiertos
    ? lista(data?.proyectos).filter(proyectoFinalizado).map((proyecto) => proyecto.id)
    : []);
  for (const compromiso of compromisosDeCartera(data, { soloAbiertos })) {
    if (finalizados.has(compromiso.proyectoId)) continue;
    for (const responsableId of compromiso.responsableIds) {
      if (!porPersona.has(responsableId)) porPersona.set(responsableId, []);
      porPersona.get(responsableId).push(compromiso);
    }
  }
  for (const items of porPersona.values()) {
    items.sort((a, b) => {
      if (a.fecha && b.fecha) return a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id);
      if (a.fecha) return -1;
      if (b.fecha) return 1;
      return a.id.localeCompare(b.id);
    });
  }
  return porPersona;
}

// Compromisos vencidos: con fecha pasada y todavía sin marcar. Es la señal que
// justifica interrumpir a alguien.
// Los compromisos del área con un solo criterio: abiertos (sin cumplir ni
// arrastrados) de toda la bitácora de los proyectos en curso, y entre ellos los
// vencidos. Reuniones y Alertas cuentan lo mismo.
export function compromisosDelArea(data, hoyIso) {
  const finalizados = new Set(lista(data?.proyectos)
    .filter(proyectoFinalizado)
    .map((proyecto) => proyecto.id));
  const abiertos = compromisosDeCartera(data, { soloAbiertos: true })
    .filter((compromiso) => !finalizados.has(compromiso.proyectoId));
  const vencidos = abiertos
    .filter((compromiso) => compromiso.fecha && compromiso.fecha < hoyIso)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  return { abiertos, vencidos };
}

export function compromisosVencidos(data, hoyIso) {
  return compromisosDeCartera(data, { soloAbiertos: true, conFecha: true })
    .filter((compromiso) => compromiso.fecha < hoyIso)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
}
