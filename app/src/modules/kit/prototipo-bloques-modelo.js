// Prototipo de bloques para actas (ruta dev `/prototipo-bloques`).
//
// La hipótesis que se evalúa: escribir el acta como hoy, pero con piezas que
// tienen tipo —Estado, Enviado, Pendiente, Acuerdo…— y huecos a la vista para
// lo que falta. Nada de esto inventa un formato nuevo: un Pendiente se guarda
// como el compromiso de siempre (`- [ ] …`) y los demás bloques como la
// etiqueta en negrita que ya usa la plantilla (`**Estado:** …`). Así una nota
// escrita antes del prototipo se lee como bloques sin migrar nada.
//
// Lectura pura sobre el JSON de TipTap y sobre el texto ligero; sin React.

export const TIPOS_BLOQUE = [
  { tipo: 'estado', etiqueta: 'Estado', detalle: 'En qué punto está el proyecto, en una línea' },
  { tipo: 'enviado', etiqueta: 'Enviado', detalle: 'Qué se entregó y cuándo' },
  { tipo: 'pendiente', etiqueta: 'Pendiente', detalle: 'Tarea con responsable y plazo' },
  { tipo: 'acuerdo', etiqueta: 'Acuerdo', detalle: 'Decisión de forma de trabajo' },
  { tipo: 'reunion', etiqueta: 'Reunión acordada', detalle: 'Otra reunión que sale de esta' },
  { tipo: 'coordinacion', etiqueta: 'Coordinación', detalle: 'Con alguien de fuera del equipo' },
  { tipo: 'dependencia', etiqueta: 'Dependencia', detalle: 'Algo que condiciona una fecha' },
  { tipo: 'rol', etiqueta: 'Rol', detalle: 'Quién se hace cargo de qué' },
  { tipo: 'hito', etiqueta: 'Hito', detalle: 'Fecha clave del cronograma' },
];

export const TIPO_POR_ID = Object.fromEntries(TIPOS_BLOQUE.map((tipo) => [tipo.tipo, tipo]));
const TIPO_POR_ETIQUETA = Object.fromEntries(TIPOS_BLOQUE.map((tipo) => [tipo.etiqueta.toLowerCase(), tipo.tipo]));

// Cierres en línea: su costumbre de anotar «(Listo hoy 25 Agosto)» al lado de
// la tarea. Los dos primeros cierran el pendiente; los otros sólo lo matizan.
export const ESTADOS_CIERRE = [
  { valor: 'listo', etiqueta: 'Listo', cierra: true },
  { valor: 'verificado', etiqueta: 'Verificado', cierra: true },
  { valor: 'en-curso', etiqueta: 'En curso', cierra: false },
  { valor: 'esperando', etiqueta: 'Esperando', cierra: false },
  { valor: 'bloqueado', etiqueta: 'Bloqueado', cierra: false },
];

// Plazos que no son un día: la mitad de sus actas se escriben así.
export const PLAZOS_DIFUSOS = [
  { valor: 'esta-semana', etiqueta: 'Esta semana' },
  { valor: 'tras-reunion', etiqueta: 'Tras la reunión' },
  { valor: 'sin-fecha', etiqueta: 'Sin fecha' },
];

// Responsables que no son una persona.
export const RESPONSABLES_ESPECIALES = [
  { valor: 'equipo', etiqueta: 'Equipo' },
  { valor: 'sin-asignar', etiqueta: 'Sin asignar' },
];

// A qué hueco va cada clase de referencia cuando cae dentro de un Pendiente.
export const ROL_DE_CLASE = { persona: 'responsable', responsable: 'responsable', fecha: 'plazo', plazo: 'plazo' };

const token = (clase, valor, etiqueta) => `@[${String(etiqueta).replace(/[\]\n]/g, ' ').trim()}](${clase}:${valor})`;

function inlineATexto(nodos = []) {
  let salida = '';
  let previoEraPieza = false;
  for (const nodo of nodos) {
    let parte = '';
    let esPieza = false;
    if (nodo.type === 'text') {
      parte = nodo.marks?.some((marca) => marca.type === 'bold') ? `**${nodo.text}**` : nodo.text;
    } else if (nodo.type === 'referencia' || (nodo.type === 'hueco' && nodo.attrs.valor)) {
      // Un hueco vacío no se guarda: que falte la referencia ya dice que falta.
      parte = token(nodo.attrs.clase, nodo.attrs.valor, nodo.attrs.etiqueta);
      esPieza = true;
    } else if (nodo.type === 'hardBreak') {
      parte = ' ';
    }
    if (!parte) continue;
    // Dos piezas pegadas en pantalla (los huecos van juntos) se separan al
    // guardar; si no, el texto quedaría `@[Renzo](…)@[Hoy](…)`.
    salida += (esPieza && previoEraPieza ? ' ' : '') + parte;
    previoEraPieza = esPieza;
  }
  return salida.replace(/[ \t]+/g, ' ').trim();
}

export function documentoATextoLigero(documento) {
  const lineas = [];
  let anteriorEraPendiente = false;
  for (const nodo of documento?.content ?? []) {
    const esPendiente = nodo.type === 'bloque' && nodo.attrs?.tipo === 'pendiente';
    // Los pendientes seguidos forman una lista; todo lo demás va separado por
    // una línea en blanco, como en el formato de siempre.
    if (lineas.length && !(esPendiente && anteriorEraPendiente)) lineas.push('');
    if (nodo.type === 'heading') lineas.push(`${'#'.repeat(nodo.attrs?.level ?? 2)} ${inlineATexto(nodo.content)}`);
    else if (esPendiente) lineas.push(`- [ ] ${inlineATexto(nodo.content)}`.trimEnd());
    else if (nodo.type === 'bloque') lineas.push(`**${TIPO_POR_ID[nodo.attrs.tipo]?.etiqueta ?? 'Nota'}:** ${inlineATexto(nodo.content)}`.trimEnd());
    else lineas.push(inlineATexto(nodo.content));
    anteriorEraPendiente = esPendiente;
  }
  // Sin líneas vacías al final ni dobles.
  return lineas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// --- Del texto ligero al documento ---------------------------------------

const PATRON = /@\[([^\]\n]*)\]\(([a-z-]+):([^)\n]*)\)|\*\*([^*\n]+)\*\*/g;

function textoAInline(texto) {
  const salida = [];
  let indice = 0;
  for (const coincidencia of texto.matchAll(PATRON)) {
    if (coincidencia.index > indice) salida.push({ type: 'text', text: texto.slice(indice, coincidencia.index) });
    if (coincidencia[4]) salida.push({ type: 'text', text: coincidencia[4], marks: [{ type: 'bold' }] });
    else salida.push({ type: 'referencia', attrs: { clase: coincidencia[2], valor: coincidencia[3], etiqueta: coincidencia[1] } });
    indice = coincidencia.index + coincidencia[0].length;
  }
  if (indice < texto.length) salida.push({ type: 'text', text: texto.slice(indice) });
  return salida.filter((nodo) => nodo.type !== 'text' || nodo.text);
}

// Un pendiente con «Listo» o «Verificado» ya no espera nada.
export function estaCerrado(inline = []) {
  return inline.some((nodo) => nodo.type === 'referencia' && nodo.attrs.clase === 'estado'
    && ESTADOS_CIERRE.find((estado) => nodo.attrs.valor.startsWith(estado.valor))?.cierra);
}

export const huecoVacio = (rol) => ({
  type: 'hueco',
  attrs: { rol, clase: '', valor: '', etiqueta: '' },
});

// Un Pendiente vuelve a mostrar sus huecos: la primera persona o responsable
// llena el de responsable y la primera fecha o plazo, el de plazo. Lo que no
// esté se ve como hueco vacío.
function pendienteDesdeInline(inline) {
  const huecos = { responsable: null, plazo: null };
  const resto = [];
  for (const nodo of inline) {
    const rol = nodo.type === 'referencia' ? ROL_DE_CLASE[nodo.attrs.clase] : null;
    if (rol && !huecos[rol]) huecos[rol] = { type: 'hueco', attrs: { rol, ...nodo.attrs } };
    else resto.push(nodo);
  }
  const limpio = resto.map((nodo, posicion) => (
    nodo.type === 'text' && posicion === resto.length - 1 ? { ...nodo, text: nodo.text.replace(/\s+$/, ' ') } : nodo
  ));
  return [...limpio, huecos.responsable ?? huecoVacio('responsable'), huecos.plazo ?? huecoVacio('plazo')];
}

export function textoLigeroADocumento(texto = '') {
  const content = [];
  for (const linea of String(texto).replace(/\r\n?/g, '\n').split('\n')) {
    if (!linea.trim()) continue;
    const titulo = linea.match(/^(#{1,3})\s+(.*)$/);
    if (titulo) {
      content.push({ type: 'heading', attrs: { level: titulo[1].length }, content: textoAInline(titulo[2]) });
      continue;
    }
    const tarea = linea.match(/^[-*]\s+\[[ xX]\]\s*(.*)$/);
    if (tarea) {
      content.push({ type: 'bloque', attrs: { tipo: 'pendiente' }, content: pendienteDesdeInline(textoAInline(tarea[1])) });
      continue;
    }
    const etiquetado = linea.match(/^\*\*([^*:\n]+):\*\*\s*(.*)$/);
    const tipo = etiquetado ? TIPO_POR_ETIQUETA[etiquetado[1].trim().toLowerCase()] : null;
    if (tipo) {
      content.push({ type: 'bloque', attrs: { tipo }, content: textoAInline(etiquetado[2]) });
      continue;
    }
    content.push({ type: 'paragraph', content: textoAInline(linea) });
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}

// --- Cosas sueltas --------------------------------------------------------

const textoVisible = (nodos = []) => nodos.map((nodo) => {
  if (nodo.type === 'text') return nodo.text;
  if (nodo.type === 'referencia' && nodo.attrs.clase !== 'estado') return nodo.attrs.etiqueta;
  return '';
}).join('').replace(/\s+/g, ' ').trim();

// Lee el acta y devuelve lo que ella misma escribía a mano al final: lo que
// quedó sin dueño o sin plazo. Un pendiente con cierre «Listo»/«Verificado» no
// cuenta. «Sin asignar» y «Sin fecha» se aceptan al escribir, pero siguen
// sueltos: son una forma honesta de decir que falta.
export function cosasSueltas(documento) {
  const sueltas = [];
  const resumen = { pendientes: 0, cerrados: 0, sueltas: 0 };
  let proyecto = null;
  (documento?.content ?? []).forEach((nodo, indice) => {
    if (nodo.type === 'heading') proyecto = textoVisible(nodo.content) || proyecto;
    if (nodo.type !== 'bloque') return;
    const inline = nodo.content ?? [];
    const refs = inline
      .filter((hijo) => (hijo.type === 'referencia' || hijo.type === 'hueco') && hijo.attrs.valor)
      .map((hijo) => hijo.attrs);
    const tiene = (rol, descartados) => refs.some((ref) => ROL_DE_CLASE[ref.clase] === rol && !descartados.includes(ref.valor));
    const texto = textoVisible(inline) || '(sin texto)';
    if (nodo.attrs.tipo === 'pendiente') {
      resumen.pendientes += 1;
      if (estaCerrado(inline)) {
        resumen.cerrados += 1;
        return;
      }
      const faltas = [];
      if (!tiene('responsable', ['sin-asignar'])) faltas.push('sin responsable');
      if (!tiene('plazo', ['sin-fecha'])) faltas.push('sin plazo');
      if (faltas.length) sueltas.push({ indice, proyecto, tipo: 'pendiente', texto, faltas });
    }
    if (nodo.attrs.tipo === 'reunion' && !tiene('plazo', ['sin-fecha'])) {
      sueltas.push({ indice, proyecto, tipo: 'reunion', texto, faltas: ['sin cuándo'] });
    }
    if (nodo.attrs.tipo === 'hito' && !tiene('plazo', ['sin-fecha'])) {
      sueltas.push({ indice, proyecto, tipo: 'hito', texto, faltas: ['sin fecha'] });
    }
  });
  resumen.sueltas = sueltas.length;
  return { sueltas, resumen };
}
