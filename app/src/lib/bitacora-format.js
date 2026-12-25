import { conservarDesconocidos } from './campos-desconocidos.js';
import { sinAsteriscos } from './contexto-de-nota.js';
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

// Las casillas de una nota, en orden: la misma cuenta que `alternarCompromiso`.
export function casillasDe(texto) {
  return String(texto ?? '').split(/\r\n?|\n/)
    .map((linea) => linea.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/))
    .filter(Boolean).map((m) => ({ hecha: m[1] !== ' ', texto: m[2].trim() }));
}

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

// El compromiso número `indice` con otra fecha: la nueva ocupa el lugar de la que
// tenía, o de su plazo ("esta semana"), y si no tenía ninguna va al final.
// `escrita`: la fecha dicha a mano en la línea ("30 set"), si no es una ficha.
export function cambiarFechaDeCompromiso(texto, indice, pieza, escrita = null) {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  let encontradas = -1;
  const lugar = lineas.findIndex((linea) => /^[-*]\s+\[[ xX]\]/.test(linea) && (encontradas += 1) === indice);
  if (lugar < 0) return texto;
  const suya = escrita && lineas[lugar].includes(escrita) ? escrita : [/@\[[^\]\n]*\]\(fecha:[^)\n]*\)/, /@\[[^\]\n]*\]\(plazo:[^)\n]*\)/].find((patron) => patron.test(lineas[lugar]));
  lineas[lugar] = suya ? lineas[lugar].replace(suya, () => pieza) : `${lineas[lugar].trimEnd()} ${pieza}`;
  return lineas.join('\n');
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

// Verbos de acción (dueño, 29 sep: «cada uno debe significar algo»). Cada verbo
// tiene un efecto que le dice a la app qué es la línea y qué proponer; nada
// se aplica solo: lo que toca el plan o un entregable se confirma. La lista se
// puede editar (`ajustes.accionesNota`); esta es la de partida, armada con sus
// notas. Las etiquetas van en minúscula («@Ulises finalizar el PPT…»).
// El campo se llama `grupo` por compatibilidad con la primera versión.
export const GRUPOS_DE_ACCION = [
  { id: 'iniciar', etiqueta: 'Empieza a hacer', detalle: 'Compromiso. Si cita algo del plan o un entregable, propone pasarlo a En curso' },
  { id: 'revisar', etiqueta: 'Revisa algo ya hecho', detalle: 'Compromiso de quien revisa. Si cita un entregable, propone pasarlo a En revisión' },
  { id: 'cerrar', etiqueta: 'Pide el cierre', detalle: 'Compromiso. Al cumplirlo propone marcar lo citado como Hecho o Entregado' },
  { id: 'coordinar', etiqueta: 'Está a cargo del proceso', detalle: 'Función. Propone dejar a la persona a cargo de lo citado' },
  { id: 'hacer', etiqueta: 'Tarea concreta', detalle: 'Compromiso con dueño y fecha' },
  { id: 'enviar', etiqueta: 'Manda algo afuera', detalle: 'Compromiso. Al cumplirlo queda como Enviado y esperando respuesta' },
  { id: 'evaluar', etiqueta: 'Analiza antes de decidir', detalle: 'Compromiso. Al cumplirlo pide anotar la decisión' },
  { id: 'conversar', etiqueta: 'Tema para otra reunión', detalle: 'Se conversa en la próxima reunión' },
  { id: 'esperar', etiqueta: 'Se espera de otros', detalle: 'Esperando respuesta, con fecha límite' },
];
export const ACCIONES_POR_DEFECTO = [
  // `preparar` es el valor guardado en las notas de antes: se muestra como «elaborar».
  { valor: 'preparar', etiqueta: 'elaborar', grupo: 'iniciar', detalle: 'Empezar algo nuevo' },
  { valor: 'revisar', etiqueta: 'revisar', grupo: 'revisar', detalle: 'Revisar algo ya hecho' },
  { valor: 'finalizar', etiqueta: 'finalizar', grupo: 'cerrar', detalle: 'Cerrar una actividad o entrega' },
  { valor: 'coordinar', etiqueta: 'coordinar', grupo: 'coordinar', detalle: 'Dar seguimiento a todo el proceso' },
  { valor: 'encargarse', etiqueta: 'encargarse', grupo: 'hacer', detalle: 'Asumir una tarea concreta' },
  { valor: 'enviar', etiqueta: 'enviar', grupo: 'enviar', detalle: 'Mandar algo al cliente o a alguien de fuera' },
  { valor: 'evaluar', etiqueta: 'evaluar', grupo: 'evaluar', detalle: 'Analizar un riesgo o una opción antes de decidir' },
  { valor: 'codificar', etiqueta: 'codificar', grupo: 'hacer', detalle: 'Codificar una base o respuestas abiertas' },
  { valor: 'procesar', etiqueta: 'procesar', grupo: 'hacer', detalle: 'Procesar datos' },
  { valor: 'proponer', etiqueta: 'proponer', grupo: 'conversar', detalle: 'Llevar una propuesta a alguien' },
  { valor: 'preguntar', etiqueta: 'preguntar', grupo: 'conversar', detalle: 'Consultar a alguien en la próxima reunión' },
  { valor: 'mencionar', etiqueta: 'mencionar', grupo: 'conversar', detalle: 'Llevar un tema a otra reunión' },
  { valor: 'plantear', etiqueta: 'plantear', grupo: 'conversar', detalle: 'Presentar un asunto para conversarlo' },
  { valor: 'aclarar', etiqueta: 'aclarar', grupo: 'conversar', detalle: 'Resolver una duda con alguien' },
  { valor: 'confirmar', etiqueta: 'confirmar', grupo: 'esperar', detalle: 'Se espera que alguien confirme' },
  { valor: 'aprobar', etiqueta: 'aprobar', grupo: 'esperar', detalle: 'Se espera el visto bueno' },
  { valor: 'responder', etiqueta: 'responder', grupo: 'esperar', detalle: 'Se espera una respuesta' },
];
// Compatibilidad: el nombre de siempre sigue siendo la lista de partida.
export const ACCIONES_EN_LINEA = ACCIONES_POR_DEFECTO;

const GRUPO_VALIDO = new Set(GRUPOS_DE_ACCION.map((grupo) => grupo.id));
const valorDeEtiqueta = (etiqueta) => String(etiqueta ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Lista guardada → lista válida: etiqueta obligatoria, valor estable (si no
// viene, sale de la etiqueta), sin valores repetidos y grupo conocido.
// Sin lista guardada (o vacía) se usa la de partida.
export function normalizarAccionesNota(lista) {
  if (!Array.isArray(lista)) return ACCIONES_POR_DEFECTO;
  const vistas = new Set();
  const salida = [];
  for (const item of lista) {
    const etiqueta = String(item?.etiqueta ?? '').trim().toLocaleLowerCase('es').slice(0, 40);
    const valor = valorDeEtiqueta(item?.valor || etiqueta);
    if (!etiqueta || !valor || vistas.has(valor)) continue;
    vistas.add(valor);
    // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js).
    salida.push(conservarDesconocidos(item, ['valor', 'etiqueta', 'grupo', 'detalle'], {
      valor, etiqueta,
      grupo: GRUPO_VALIDO.has(item?.grupo) ? item.grupo : 'hacer',
      detalle: String(item?.detalle ?? '').trim().slice(0, 120),
    }));
  }
  return salida.length ? salida : ACCIONES_POR_DEFECTO;
}

// Cómo se lee un chip de acción: en minúscula y, si es un verbo de partida, con
// su nombre de hoy (`preparar` → «elaborar»).
export function etiquetaDeAccion(valor, etiqueta = '') {
  return ACCIONES_POR_DEFECTO.find((accion) => accion.valor === valor)?.etiqueta
    ?? String(etiqueta).toLocaleLowerCase('es');
}

export const accionesDeNota = (data) => normalizarAccionesNota(data?.ajustes?.accionesNota);

// Grupo de un chip de acción. Un chip de un verbo que ya no está en la lista
// (quitado o de antes) cuenta como «hacer»: quitar un verbo no cambia las
// notas que lo usan.
export function grupoDeAccion(valor, acciones = ACCIONES_POR_DEFECTO) {
  return acciones.find((accion) => accion.valor === valor)?.grupo
    ?? ACCIONES_POR_DEFECTO.find((accion) => accion.valor === valor)?.grupo
    ?? 'hacer';
}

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
  // Se decidió no hacerlo: no se cumplió, pero deja de estar pendiente. Lo
  // escribe la app al responder el acuerdo en la reunión.
  { valor: 'descartado', etiqueta: 'Ya no va', cierra: false },
];
// Los que pone la app: no se ofrecen al teclear y sacan la línea de lo pendiente.
export const CIERRES_DE_LA_APP = new Set(['arrastrado', 'descartado']);

// Tipos de línea que el acta entiende. Cada uno se escribe como su etiqueta en
// negrita al inicio («**Estado:** …»), que es lo que leen la ficha y la
// reunión; Pendiente es la casilla de siempre. El «/» del editor los ofrece.
// «Decisión» es lo que junta el Decisiones (lib/decisiones.js).
export const TIPOS_DE_LINEA = [
  { tipo: 'estado', etiqueta: 'Estado', detalle: 'Situación actual del proyecto' },
  { tipo: 'pendiente', etiqueta: 'Pendiente', detalle: 'Casilla con responsable y plazo' },
  { tipo: 'enviado', etiqueta: 'Enviado', detalle: 'Entrega realizada. # para citar el entregable' },
  { tipo: 'decision', etiqueta: 'Decisión', detalle: 'Decisión tomada. @ para el responsable y $ para la fecha' },
  { tipo: 'acuerdo', etiqueta: 'Acuerdo', detalle: 'Forma de trabajo acordada' },
  { tipo: 'reunion', etiqueta: 'Reunión acordada', detalle: 'Otra reunión que sale de esta' },
  { tipo: 'coordinacion', etiqueta: 'Coordinación', detalle: 'Con alguien de fuera del equipo' },
  { tipo: 'dependencia', etiqueta: 'Dependencia', detalle: 'Algo externo que condiciona una fecha' },
  { tipo: 'rol', etiqueta: 'Rol', detalle: 'Función y persona a cargo' },
  { tipo: 'hito', etiqueta: 'Hito', detalle: 'Fecha clave del cronograma' },
  { tipo: 'tema', etiqueta: 'Tema para reunión', detalle: 'Tema para otra reunión. $ para la fecha' },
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
        tipo: 'referencia', clase: referencia[2], valor: referencia[3],
        texto: referencia[2] === 'accion' ? etiquetaDeAccion(referencia[3], referencia[1]) : referencia[1],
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
      // Con un párrafo en medio, la lista sigue en su número: "2. …" no vuelve a 1.
      const desde = Number.parseInt(linea, 10);
      while (indice < lineas.length) {
        const item = lineas[indice].match(/^\d+[.)]\s+(.*)$/);
        if (!item) break;
        items.push(item[1]);
        indice += 1;
      }
      bloques.push({ tipo: 'lista-ordenada', items, ...(desde > 1 ? { desde } : {}) });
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
// correo. Nadie debería leer nunca `**` ni `- [ ]` en pantalla. El cierre que
// pone la reunión al arrastrar un pendiente se guardó como «Arrastrado · 24 ago»;
// en texto se lee como los que se escriben a mano, «Listo 25 ago», sin punto medio.
const sinMarcas = (texto) => fragmentosInline(sinAsteriscos(texto))
  .map((fragmento) => (fragmento.clase === 'estado' ? fragmento.texto.replace(/\s*·\s*/g, ' ') : fragmento.texto))
  .join('');

// Una frase ya cerrada: punto, pregunta, exclamación, puntos suspensivos, dos
// puntos o punto y coma, aunque detrás venga una comilla o un paréntesis.
const CIERRA_FRASE = /[.!?…:;][»"'”’)\]]*$/u;
const EMPIEZA_FRASE = /^[¿¡«"“(]*\p{Lu}/u;

// Dentro de un párrafo, un renglón nuevo que empieza con mayúscula es otra
// frase; si empieza en minúscula, es la misma frase partida en dos renglones.
const renglonesEnUnaLinea = (texto) => texto.split('\n')
  .map((renglon) => renglon.trim())
  .filter(Boolean)
  .reduce((frase, renglon) => {
    if (!frase) return renglon;
    const otraFrase = !CIERRA_FRASE.test(frase) && EMPIEZA_FRASE.test(renglon);
    return `${frase}${otraFrase ? '.' : ''} ${renglon}`;
  }, '');

// En una línea (una tarjeta compacta, una fila, una etiqueta) no hay saltos que
// separen los bloques: cada uno cierra con punto y el siguiente sigue tras un
// espacio, como un párrafo corrido. Un título presenta lo suyo con dos puntos.
// Las viñetas y las casillas no se dibujan: en un resumen no se pueden marcar
// y el compromiso ya tiene su propia fila con su interruptor.
function enUnaLinea(texto) {
  const piezas = [];
  for (const bloque of bloquesBitacora(texto)) {
    if (bloque.tipo === 'separador') continue;
    if (bloque.tipo === 'lista' || bloque.tipo === 'lista-ordenada') bloque.items.forEach((item) => piezas.push({ texto: item }));
    else if (bloque.tipo === 'tareas') bloque.items.forEach((item) => piezas.push({ texto: item.texto }));
    else piezas.push({ texto: bloque.texto, titulo: bloque.tipo === 'titulo' });
  }
  const utiles = piezas
    .map((pieza) => ({ ...pieza, texto: renglonesEnUnaLinea(sinMarcas(pieza.texto)) }))
    .filter((pieza) => pieza.texto);
  return utiles.map((pieza, indice) => {
    const siguiente = utiles[indice + 1];
    if (!siguiente || CIERRA_FRASE.test(pieza.texto)) return pieza.texto;
    return `${pieza.texto}${pieza.titulo && !siguiente.titulo ? ':' : '.'}`;
  }).join(' ');
}

export function textoPlano(texto = '', { unaLinea = false } = {}) {
  if (unaLinea) return enUnaLinea(texto);
  const lineas = [];
  for (const bloque of bloquesBitacora(texto)) {
    if (bloque.tipo === 'separador') continue;
    if (bloque.tipo === 'lista') bloque.items.forEach((item) => lineas.push(`• ${sinMarcas(item)}`));
    else if (bloque.tipo === 'lista-ordenada') bloque.items.forEach((item, indice) => lineas.push(`${(bloque.desde ?? 1) + indice}. ${sinMarcas(item)}`));
    else if (bloque.tipo === 'tareas') bloque.items.forEach((item) => lineas.push(`${item.completada ? '☑' : '☐'} ${sinMarcas(item.texto)}`));
    else lineas.push(sinMarcas(bloque.texto));
  }
  return lineas.map((linea) => linea.trim()).filter(Boolean).join('\n');
}
