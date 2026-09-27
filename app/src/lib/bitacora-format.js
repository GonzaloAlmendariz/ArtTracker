// Formato ligero de Bitácora. Se persiste como texto legible y se convierte a
// bloques seguros al renderizar; nunca se almacena ni interpreta HTML.

export const PLANTILLA_REUNION = `## Objetivo

Describe brevemente para qué se convocó la reunión.

## Puntos tratados

- Tema principal

## Acuerdos

- **Acuerdo:** decisión adoptada

## Próximos pasos

- [ ] Acción, responsable y fecha`;

// Variante compacta para la reunión semanal: la sesión recorre varios proyectos
// y cada uno necesita un esqueleto que se llene en minutos, no la plantilla larga.
// El placeholder del compromiso se exporta aparte para poder sustituirlo cuando
// los compromisos reales llegan arrastrados de la sesión anterior.
export const PLACEHOLDER_COMPROMISO = '- [ ] Próximo paso, responsable y fecha';
// La redacción anterior (con rayas): un borrador guardado antes todavía la
// puede traer, y tampoco debe llegar a la bitácora.
const PLACEHOLDERS_ANTERIORES = ['- [ ] Próximo paso — responsable — fecha'];
export const esCompromisoDeEjemplo = (linea) => {
  const limpia = String(linea ?? '').trim();
  return limpia === PLACEHOLDER_COMPROMISO || PLACEHOLDERS_ANTERIORES.includes(limpia);
};
// La línea de ejemplo de la plantilla es una casilla real: si nadie la borra,
// se guardaría como un compromiso sin dueño ni fecha que nadie asumió. Se
// retira al guardar, igual que una casilla que quedó vacía.
export function sinCompromisoDeRelleno(texto = '') {
  return String(texto)
    .split('\n')
    .filter((linea) => !esCompromisoDeEjemplo(linea) && !/^[-*]\s+\[ \]$/.test(linea.trim()))
    .join('\n')
    .trimEnd();
}
export const PLANTILLA_REUNION_PROYECTO = `**Estado:**

**Acuerdos:**

${PLACEHOLDER_COMPROMISO}`;

// Invierte el estado del compromiso número `indice` (contando todas las líneas
// de tarea del texto, en orden). Devuelve el texto original si el índice no
// existe, para que una interfaz desincronizada no altere la nota.
export function alternarCompromiso(texto, indice) {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  let encontradas = -1;
  let cambiado = false;
  const salida = lineas.map((linea) => {
    // El texto del compromiso puede estar vacío mientras se escribe; la casilla
    // sigue siendo una casilla y tiene que contar igual que en `bloquesBitacora`,
    // o los índices se desalinean y se marca el compromiso equivocado.
    const tarea = linea.match(/^([-*]\s+)\[([ xX])\](\s*.*)$/);
    if (!tarea) return linea;
    encontradas += 1;
    if (encontradas !== indice) return linea;
    cambiado = true;
    return `${tarea[1]}[${tarea[2].toLowerCase() === 'x' ? ' ' : 'x'}]${tarea[3]}`;
  });
  return cambiado ? salida.join('\n') : texto;
}

// Agrega una pieza al final del compromiso número `indice` (misma cuenta que
// `alternarCompromiso`). Devuelve el texto intacto si el índice no existe.
export function anotarEnCompromiso(texto, indice, pieza) {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  let encontradas = -1;
  let cambiado = false;
  const salida = lineas.map((linea) => {
    if (!/^[-*]\s+\[[ xX]\]/.test(linea)) return linea;
    encontradas += 1;
    if (encontradas !== indice) return linea;
    cambiado = true;
    return `${linea.trimEnd()} ${pieza}`;
  });
  return cambiado ? salida.join('\n') : texto;
}

const esInicioBloque = (linea) => /^(#{1,3}\s+|>\s?|[-*]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+|---\s*$)/.test(linea);

// Referencias: una persona del equipo o una fecha, escritas como pieza y no
// como palabra suelta. El token lleva la etiqueta visible y el valor estable
// —`@[Kamila Ruiz](persona:r-3)`, `@[14 ago 2026](fecha:2026-08-14)`— para que
// la nota siga siendo legible abriendo el archivo a mano y para que renombrar a
// alguien no rompa el vínculo. La etiqueta no admite `]` ni saltos de línea; el
// valor tampoco admite `)`, así que el token nunca se traga texto vecino.
//
// Un acta real también dice cosas que no son una persona ni un día, y hay que
// poder escribirlas sin mentir: el dueño es «Equipo» o todavía nadie, el plazo
// es «esta semana» o «tras la reunión», y el cierre se anota en la misma línea
// («Listo · 25 ago»). Son clases propias con vocabulario cerrado, no texto.
// Un entregable del proyecto también se nombra como pieza, para que lo dicho
// en la reunión («Enviado: la base codificada») llegue a su ficha.
// Y una macro o micro del cronograma, para que un hito o una dependencia
// dichos en la reunión se comparen con el plan.
// Una acción («Revisar», «Enviar»…) es lo que alguien se compromete a hacer:
// con persona y fecha en la misma línea, al cerrar la reunión puede
// proponerse como macro o micro del plan (nunca sin confirmación).
export const CLASES_REFERENCIA = ['persona', 'fecha', 'responsable', 'plazo', 'estado', 'entregable', 'macro', 'micro', 'accion'];

export const ACCIONES_EN_LINEA = [
  { valor: 'revisar', etiqueta: 'Revisar', detalle: 'Revisar un documento, una base o un avance' },
  { valor: 'preparar', etiqueta: 'Preparar', detalle: 'Elaborar algo nuevo' },
  { valor: 'enviar', etiqueta: 'Enviar', detalle: 'Mandar algo al cliente o al equipo' },
  { valor: 'aprobar', etiqueta: 'Aprobar', detalle: 'Dar el visto bueno' },
  { valor: 'coordinar', etiqueta: 'Coordinar', detalle: 'Ponerse de acuerdo con alguien' },
  { valor: 'finalizar', etiqueta: 'Finalizar', detalle: 'Cerrar una actividad o entrega' },
];

export const RESPONSABLES_COLECTIVOS = [
  { valor: 'equipo', etiqueta: 'Equipo', detalle: 'Lo asume el equipo del proyecto' },
  { valor: 'sin-asignar', etiqueta: 'Sin asignar', detalle: 'Falta decidir quién' },
];
export const PLAZOS_SIN_DIA = [
  { valor: 'esta-semana', etiqueta: 'Esta semana', detalle: 'Hasta el viernes de esta semana' },
  { valor: 'tras-reunion', etiqueta: 'Tras la reunión', detalle: 'Depende de otra reunión' },
  { valor: 'sin-fecha', etiqueta: 'Sin fecha', detalle: 'Falta decidir cuándo' },
];
// `cierra`: el compromiso queda cumplido aunque nadie marque la casilla, que es
// como se cierra hoy en las actas escritas a mano.
export const CIERRES_EN_LINEA = [
  { valor: 'listo', etiqueta: 'Listo', cierra: true },
  { valor: 'verificado', etiqueta: 'Verificado', cierra: true },
  { valor: 'en-curso', etiqueta: 'En curso', cierra: false },
  { valor: 'esperando', etiqueta: 'Esperando', cierra: false },
  { valor: 'bloqueado', etiqueta: 'Bloqueado', cierra: false },
  // Se pasó a otra reunión: no se hizo, pero ya no vive aquí. Lo escribe la
  // app al arrastrar un pendiente, no se ofrece para teclear.
  { valor: 'arrastrado', etiqueta: 'Arrastrado', cierra: false },
];

// Tipos de línea que el acta entiende. Cada uno se escribe como su etiqueta en
// negrita al inicio («**Estado:** …»), que es lo que leen la ficha y la
// reunión; Pendiente es la casilla de siempre. El «/» del editor los ofrece.
// «Decisión» es lo que junta el Registro de decisiones (lib/decisiones.js).
export const TIPOS_DE_LINEA = [
  { tipo: 'estado', etiqueta: 'Estado', detalle: 'En qué punto está el proyecto' },
  { tipo: 'pendiente', etiqueta: 'Pendiente', detalle: 'Casilla con responsable y plazo' },
  { tipo: 'enviado', etiqueta: 'Enviado', detalle: 'Qué se entregó; cita el entregable con #' },
  { tipo: 'decision', etiqueta: 'Decisión', detalle: 'Qué se decidió; @ para quién la lleva y $ para la fecha' },
  { tipo: 'acuerdo', etiqueta: 'Acuerdo', detalle: 'Cómo se trabajará de ahora en adelante' },
  { tipo: 'reunion', etiqueta: 'Reunión acordada', detalle: 'Otra reunión que sale de esta' },
  { tipo: 'coordinacion', etiqueta: 'Coordinación', detalle: 'Con alguien de fuera del equipo' },
  { tipo: 'dependencia', etiqueta: 'Dependencia', detalle: 'Algo externo que condiciona una fecha' },
  { tipo: 'rol', etiqueta: 'Rol', detalle: 'Quién se hace cargo de qué' },
  { tipo: 'hito', etiqueta: 'Hito', detalle: 'Fecha clave del cronograma' },
];

// Secciones de la nota: «/decisiones» escribe un encabezado y debajo una lista;
// cada ítem cuenta como una línea de ese tipo sin repetir la etiqueta. Se
// guarda como `### Decisiones` seguido de `- …`, que la bitácora ya muestra.
export const SECCIONES_DE_NOTA = [
  { tipo: 'estado', titulo: 'Estado', detalle: 'Cada línea, un punto del avance' },
  { tipo: 'decision', titulo: 'Decisiones', detalle: 'Cada línea, una decisión' },
  { tipo: 'acuerdo', titulo: 'Acuerdos', detalle: 'Cada línea, un acuerdo de trabajo' },
  { tipo: 'pendiente', titulo: 'Pendientes', detalle: 'Cada línea, una casilla con responsable y plazo' },
];
const sinTildesMinus = (texto) => String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const SECCION_POR_TITULO = new Map(SECCIONES_DE_NOTA.flatMap((seccion) => {
  const etiqueta = TIPOS_DE_LINEA.find((tipo) => tipo.tipo === seccion.tipo)?.etiqueta ?? seccion.titulo;
  return [[sinTildesMinus(seccion.titulo), seccion.tipo], [sinTildesMinus(etiqueta), seccion.tipo]];
}));
const ETIQUETA_POR_TIPO = new Map(TIPOS_DE_LINEA.map((tipo) => [tipo.tipo, tipo.etiqueta]));

// Tipo de la sección que abre esta línea de encabezado, o null.
export function seccionDeEncabezado(linea = '') {
  const titulo = String(linea).match(/^#{1,3}\s+(.+?)\s*:?\s*$/)?.[1];
  return titulo ? SECCION_POR_TITULO.get(sinTildesMinus(titulo)) ?? null : null;
}

// Escribe cada ítem de una sección como la línea tipada equivalente
// («- x» bajo «### Decisiones» → «- **Decisión:** x»; bajo «Pendientes», una
// casilla), para que quien lee línea por línea (registro de decisiones, lo
// acordado) no tenga que conocer las secciones. La sección es la lista que
// sigue al encabezado: termina en la primera línea que no es un ítem. Conserva
// el número de líneas, así los índices siguen apuntando a la nota original.
export function expandirSecciones(texto = '') {
  let tipo = null;
  let enLista = false;
  return String(texto ?? '').replace(/\r\n?/g, '\n').split('\n').map((linea) => {
    if (/^#{1,3}\s/.test(linea)) {
      tipo = seccionDeEncabezado(linea);
      enLista = false;
      return linea;
    }
    if (!tipo) return linea;
    if (!linea.trim()) {
      if (enLista) tipo = null;
      return linea;
    }
    const item = linea.match(/^(\s*)([-*]|\d+[.)])\s+(\[[ xX]\]\s*)?(.*)$/);
    if (!item) {
      tipo = null;
      return linea;
    }
    enLista = true;
    const [, sangria, marca, casilla, contenido] = item;
    if (tipo === 'pendiente') return casilla ? linea : `${sangria}- [ ] ${contenido}`;
    if (casilla || /^\*\*[^*\n]+?:\*\*/.test(contenido)) return linea;
    return `${sangria}${marca} **${ETIQUETA_POR_TIPO.get(tipo)}:** ${contenido}`;
  }).join('\n');
}

// Un cierre se guarda como `estado:<valor>@<fecha>`: qué pasó y cuándo se dijo.
export function leerCierre(valor = '') {
  const [estado, fecha = null] = String(valor).split('@');
  const conocido = CIERRES_EN_LINEA.find((item) => item.valor === estado);
  return conocido ? { valor: conocido.valor, fecha, cierra: conocido.cierra } : null;
}

const REFERENCIA = String.raw`@\[[^\]\n]*\]\((?:${CLASES_REFERENCIA.join('|')}):[^)\n]*\)`;
const PATRON_INLINE = new RegExp(`(${REFERENCIA}|\\*\\*[^*\\n]+\\*\\*|==[^=\\n]+==)`, 'g');
const PARTES_REFERENCIA = new RegExp(String.raw`^@\[([^\]\n]*)\]\((${CLASES_REFERENCIA.join('|')}):([^)\n]*)\)$`);

export const referenciaComoTexto = (clase, valor, etiqueta) => `@[${
  String(etiqueta).replace(/[\]\n]/g, ' ').trim()
}](${clase}:${String(valor).replace(/[)\n]/g, '').trim()})`;

export function fragmentosInline(texto = '') {
  const cadena = String(texto);
  const fragmentos = [];
  let indice = 0;
  for (const coincidencia of cadena.matchAll(PATRON_INLINE)) {
    if (coincidencia.index > indice) {
      fragmentos.push({ tipo: 'texto', texto: cadena.slice(indice, coincidencia.index) });
    }
    const valor = coincidencia[0];
    const referencia = valor.match(PARTES_REFERENCIA);
    if (referencia) {
      // `texto` es la etiqueta visible: así toda proyección a texto legible
      // (acta, tarjetas, lectores de pantalla) la obtiene sin saber de tokens.
      fragmentos.push({
        tipo: 'referencia', clase: referencia[2], valor: referencia[3], texto: referencia[1],
      });
    } else {
      fragmentos.push({
        tipo: valor.startsWith('**') ? 'negrita' : 'resaltado',
        texto: valor.slice(2, -2),
      });
    }
    indice = coincidencia.index + valor.length;
  }
  if (indice < cadena.length) fragmentos.push({ tipo: 'texto', texto: cadena.slice(indice) });
  return fragmentos.length ? fragmentos : [{ tipo: 'texto', texto: cadena }];
}

// Todas las referencias de una nota, en orden. Es lo que permitirá más adelante
// que un compromiso con responsable y fecha llegue al calendario y a la carga.
export function referenciasDeTexto(texto = '') {
  return fragmentosInline(texto).filter((fragmento) => fragmento.tipo === 'referencia');
}

export function bloquesBitacora(texto = '') {
  const lineas = String(texto).replace(/\r\n?/g, '\n').split('\n');
  const bloques = [];
  let indice = 0;

  while (indice < lineas.length) {
    const linea = lineas[indice];
    if (!linea.trim()) {
      indice += 1;
      continue;
    }

    const titulo = linea.match(/^(#{1,3})\s+(.+)$/);
    if (titulo) {
      bloques.push({ tipo: 'titulo', nivel: titulo[1].length, texto: titulo[2] });
      indice += 1;
      continue;
    }

    if (/^---\s*$/.test(linea)) {
      bloques.push({ tipo: 'separador' });
      indice += 1;
      continue;
    }

    if (/^>\s?/.test(linea)) {
      const citas = [];
      while (indice < lineas.length && /^>\s?/.test(lineas[indice])) {
        citas.push(lineas[indice].replace(/^>\s?/, ''));
        indice += 1;
      }
      bloques.push({ tipo: 'cita', texto: citas.join('\n') });
      continue;
    }

    // Los items admiten texto vacío a propósito. Una casilla o una viñeta recién
    // creada todavía no tiene contenido, y exigirlo dejaba el bucle sin avanzar:
    // `- [ ] ` colgaba el render en un bucle infinito.
    const tarea = linea.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (tarea) {
      const items = [];
      while (indice < lineas.length) {
        const item = lineas[indice].match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
        if (!item) break;
        items.push({ completada: item[1].toLowerCase() === 'x', texto: item[2] });
        indice += 1;
      }
      bloques.push({ tipo: 'tareas', items });
      continue;
    }

    if (/^[-*]\s+/.test(linea)) {
      const items = [];
      while (indice < lineas.length) {
        const item = lineas[indice].match(/^[-*]\s+(.*)$/);
        if (!item || /^\[[ xX]\]/.test(item[1])) break;
        items.push(item[1]);
        indice += 1;
      }
      bloques.push({ tipo: 'lista', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(linea)) {
      const items = [];
      while (indice < lineas.length) {
        const item = lineas[indice].match(/^\d+[.)]\s+(.*)$/);
        if (!item) break;
        items.push(item[1]);
        indice += 1;
      }
      bloques.push({ tipo: 'lista-ordenada', items });
      continue;
    }

    const parrafo = [linea];
    indice += 1;
    while (indice < lineas.length && lineas[indice].trim() && !esInicioBloque(lineas[indice])) {
      parrafo.push(lineas[indice]);
      indice += 1;
    }
    bloques.push({ tipo: 'parrafo', texto: parrafo.join('\n') });
  }

  return bloques;
}

// Proyección legible del formato, para los sitios que no pueden pintar bloques:
// una tarjeta compacta, una etiqueta de accesibilidad, un acta que se pega en un
// correo. Nadie debería leer nunca `**` ni `- [ ]` en pantalla.
const sinMarcas = (texto) => fragmentosInline(texto).map((fragmento) => fragmento.texto).join('');

export function textoPlano(texto = '', { unaLinea = false } = {}) {
  const lineas = [];
  for (const bloque of bloquesBitacora(texto)) {
    if (bloque.tipo === 'separador') continue;
    if (bloque.tipo === 'lista') bloque.items.forEach((item) => lineas.push(`• ${sinMarcas(item)}`));
    else if (bloque.tipo === 'lista-ordenada') bloque.items.forEach((item, indice) => lineas.push(`${indice + 1}. ${sinMarcas(item)}`));
    else if (bloque.tipo === 'tareas') bloque.items.forEach((item) => lineas.push(`${item.completada ? '☑' : '☐'} ${sinMarcas(item.texto)}`));
    else lineas.push(sinMarcas(bloque.texto));
  }
  const utiles = lineas.map((linea) => linea.trim()).filter(Boolean);
  // En una línea los bloques se separan con punto medio: en una tarjeta compacta
  // un salto de línea se perdería y las frases quedarían pegadas.
  return unaLinea ? utiles.join(' · ').replace(/\s*\n\s*/g, ' ') : utiles.join('\n');
}
