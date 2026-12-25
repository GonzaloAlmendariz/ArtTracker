// Lo que coordinación escribe al devolver una entrega (dueño, 22 dic 2026: «por
// un lado, un párrafo introductorio […] y luego la lista», donde cada enunciado
// «también puede tener detalles», opcionales): un mensaje, que no es una
// observación, y la lista. Aquí se reparte un mensaje escrito de corrido y se
// limpia lo escrito antes de guardarlo. Sin React.
export const MAX_ENUNCIADO = 500;
export const MAX_DETALLE = 4000;
export const MAX_MENSAJE = 4000;

export const devolucionVacia = () => ({ mensaje: '', observaciones: [{ texto: '', detalle: '' }] });

// Al devolver otra vez, la lista empieza con lo que no se dio por resuelto en la
// ronda anterior (`observado`: observacionesDeRonda, lib/ciclo-a-la-vista.js).
// Lo guardado sin lista no se puede marcar: no se sabe qué quedó pendiente.
// De una resuelta en parte pasa también lo que falta.
export const empiezaPorFalta = (texto) => /^faltan?\b/i.test(texto);
const conLoQueFalta = (detalle, falta) => [detalle, falta && (empiezaPorFalta(falta) ? falta : `Falta: ${falta}`)].filter(Boolean).join('\n');
const pendienteDe = (punto, ronda) => ({ texto: punto.texto, detalle: conLoQueFalta(punto.detalle, punto.falta), deRonda: ronda, clave: punto.ids[0] });
export function devolucionConPendientes(observado) {
  const pendientes = observado?.marcable ? observado.puntos.filter((p) => !p.resuelta) : [];
  return pendientes.length ? { mensaje: '', observaciones: pendientes.map((p) => pendienteDe(p, observado.ronda)) } : devolucionVacia();
}
// Lo escrito antes de cerrar la lista: lo que se verificó mientras tanto sale.
export function conBorradorDeDevolucion(borrador, observado) {
  const resueltas = new Set((observado?.puntos ?? []).filter((p) => p.resuelta).map((p) => p.ids[0]));
  // Lo que se anotó que falta después de escribir el borrador también entra.
  const enParte = new Map((observado?.puntos ?? []).filter((p) => p.falta).map((p) => [p.ids[0], p]));
  const observaciones = borrador.observaciones.filter((o) => !o.clave || !resueltas.has(o.clave))
    .map((o) => (enParte.has(o.clave) && o.detalle === (enParte.get(o.clave).detalle ?? '') ? { ...o, detalle: conLoQueFalta(o.detalle, enParte.get(o.clave).falta) } : o));
  return { mensaje: borrador.mensaje ?? '', observaciones: observaciones.length ? observaciones : devolucionVacia().observaciones };
}
const loEscrito = ({ mensaje, observaciones }) => JSON.stringify([mensaje, observaciones.filter((o) => o.texto.trim() || o.detalle.trim()).map((o) => [o.texto, o.detalle])]);
export const mismaDevolucion = (a, b) => loEscrito(a) === loEscrito(b);

// Con la lista abierta se puede seguir marcando: lo resuelto sale y lo que se
// desmarca vuelve. `punto` llega como estaba antes de marcarlo.
export function alMarcarEnLaDevolucion(devolucion, punto, ronda) {
  const otras = devolucion.observaciones.filter((o) => o.clave !== punto.ids[0] && (o.texto.trim() || o.detalle.trim()));
  const observaciones = punto.resuelta ? [...otras, pendienteDe(punto, ronda)] : otras;
  return { ...devolucion, observaciones: observaciones.length ? observaciones : devolucionVacia().observaciones };
}

// Lo mismo cuando cambia lo que falta de una. Lo que ya se corrigió a mano queda.
export function alAnotarLoQueFalta(devolucion, punto, falta) {
  const antes = conLoQueFalta(punto.detalle, punto.falta);
  return { ...devolucion, observaciones: devolucion.observaciones.map((o) => (o.clave === punto.ids[0] && o.detalle === antes ? { ...o, detalle: conLoQueFalta(punto.detalle, falta) } : o)) };
}

const VINETA = /^\s*(?:[-*•–]|\d+[.)])\s+/;
const SALUDO = /^[¡¿]?\s*(hola|buen[oa]s?\s+(d[ií]as|tardes|noches)|buenas\b|estimad[oa]|querid[oa]|qu[eé] tal|(muy )?buen trabajo|gracias por|(est[oa]s|aqu[ií]|ah[ií]) (son|van|est[aá]n) mis (comentarios|observaciones)|te (dejo|paso|comparto|mando|env[ií]o) (mis|los|las|unos|algunos|algunas) (comentarios|observaciones))/i;
// «Carla, gracias por el avance»: el nombre va antes del saludo.
const CON_NOMBRE = /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+,\s+/;
const esSaludo = (texto) => SALUDO.test(texto) || SALUDO.test(texto.replace(CON_NOMBRE, ''));
const DESPEDIDA = /^[¡¿]?\s*((muchos |un )?saludos?\b|(muchas |mil )?gracias\b|(un )?abrazos?\b|atentamente|quedo (atent|pendiente|a la espera)|cualquier (duda|cosa|consulta)|si (tienes|tuvieras|hay|hubiera) (alguna |cualquier )?(duda|consulta|pregunta)|me avisas|cuando termines|ser[ií]a bueno tenerl[oa]s? (hoy|mañana|el |para |antes |a m[aá]s tardar))/i;

// La primera oración es el enunciado; lo que sigue, su detalle. Un salto de
// línea también los separa.
export function enunciadoYDetalle(valor) {
  const limpio = String(valor ?? '').replace(/\r\n?/g, '\n').trim();
  const [linea, ...resto] = limpio.split('\n');
  const oracion = /^(.{12,}?[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"])/.exec(linea);
  let texto = (oracion ? oracion[1] : linea).trim();
  let sobra = oracion ? linea.slice(oracion[0].length) : '';
  if (texto.length > MAX_ENUNCIADO) {
    const espacio = texto.lastIndexOf(' ', MAX_ENUNCIADO);
    const corte = espacio > 0 ? espacio : MAX_ENUNCIADO;
    sobra = [texto.slice(corte).trim(), sobra].filter(Boolean).join(' ');
    texto = texto.slice(0, corte);
  }
  return { texto, detalle: [sobra, ...resto].join('\n').trim() };
}

// Nada se corta: lo que pasa del tope del detalle sigue en otra observación.
function enPuntos(valor) {
  const { texto, detalle } = enunciadoYDetalle(valor);
  if (detalle.length <= MAX_DETALLE) return [{ texto, detalle }];
  const corte = Math.max(detalle.lastIndexOf('\n', MAX_DETALLE), detalle.lastIndexOf(' ', MAX_DETALLE));
  const fin = corte > 0 ? corte : MAX_DETALLE;
  return [{ texto, detalle: detalle.slice(0, fin).trim() }, ...enPuntos(detalle.slice(fin))];
}

// Un mensaje escrito de corrido → { mensaje, observaciones: [{ texto, detalle }] }.
// El saludo del inicio y la despedida del final van al mensaje. Las viñetas que
// siguen a un párrafo o a un número son su detalle; sin él, cada una es una
// observación.
export function repartirDevolucion(valor) {
  const lineas = String(valor ?? '').split(/\r\n?|\n/).filter((l) => l.trim())
    .map((l) => ({ texto: l.replace(VINETA, '').trim(), vineta: VINETA.test(l), numerada: /^\s*\d+[.)]/.test(l), sangria: /^\s*/.exec(l)[0].length }))
    .filter((l) => l.texto);
  let desde = 0;
  while (desde < lineas.length && !lineas[desde].vineta && esSaludo(lineas[desde].texto)) desde += 1;
  // La despedida empieza en la primera línea que lo parece, entre los últimos
  // párrafos: lo que sigue (la firma) también es despedida.
  let hasta = lineas.length;
  for (let i = lineas.length - 1; i >= desde && i >= lineas.length - 4 && !lineas[i].vineta; i -= 1) {
    if (DESPEDIDA.test(lineas[i].texto)) hasta = i;
  }
  const puntos = [];
  let padre = null;
  for (const linea of lineas.slice(desde, hasta)) {
    if (linea.vineta && padre && (!padre.vineta || linea.sangria > padre.sangria || (padre.numerada && !linea.numerada))) padre.hijas.push(`- ${linea.texto}`);
    else { padre = { ...linea, hijas: [] }; puntos.push(padre); }
  }
  return {
    mensaje: [...lineas.slice(0, desde), ...lineas.slice(hasta)].map((l) => l.texto).join('\n'),
    observaciones: puntos.flatMap((p) => enPuntos([p.texto, ...p.hijas].join('\n'))),
  };
}

const enUnaLinea = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const enParrafos = (v) => String(v ?? '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[^\S\n]+/g, ' ').trimEnd()).join('\n').trim();
export const limpiarMensaje = (v) => enParrafos(v).slice(0, MAX_MENSAJE);

// Las observaciones escritas, listas para guardar: sin las vacías. Un texto
// suelto (API) trae el enunciado en su primera línea y el detalle debajo.
export const observacionesEscritas = (valor) => (Array.isArray(valor) ? valor : [])
  .map((o) => {
    if (o && typeof o === 'object') return String(o.texto ?? '').trim() ? o : enunciadoYDetalle(o.detalle);
    const [texto, ...detalle] = String(o ?? '').trim().split(/\r\n?|\n/);
    return { texto, detalle: detalle.join('\n') };
  })
  .map((o) => ({ texto: enUnaLinea(o.texto), detalle: enParrafos(o.detalle) }))
  .filter((o) => o.texto)
  .map(({ texto, detalle }) => (detalle ? { texto, detalle } : { texto }));

// ── Lectura ─────────────────────────────────────────────────────────────────
// Un texto con saltos de línea, en párrafos y viñetas.
export const parrafosDe = (valor) => String(valor ?? '').split(/\r\n?|\n/).filter((l) => l.trim())
  .map((l) => ({ texto: l.replace(/^\s*[-*•–]\s+/, '').trim(), vineta: /^\s*[-*•–]\s+/.test(l) }));

// Una línea que abre otra idea: cierra la lista que venía de un subtítulo.
const OTRA_IDEA = /^(y\s+(hay|adem[aá]s|tambi[eé]n|por)|tambi[eé]n|adem[aá]s|por (otro lado|[uú]ltimo)|finalmente|en general)\b/i;

// Lo escrito en una devolución, como se lee: el mensaje que abre, los puntos
// numerados y lo que cierra. Las devoluciones guardadas antes de separar el
// mensaje traen el saludo, los subtítulos y la despedida como observaciones:
// aquí se reconocen sin tocar lo guardado. Cada punto conserva los `ids` de
// las observaciones que reúne, para marcarlas juntas.
export function leerDevolucion({ mensaje = '', observaciones = [] } = {}) {
  const punto = (o, texto, detalle) => ({ ids: [o.id], texto, detalle, partes: [o] });
  const conMensaje = Boolean(String(mensaje).trim());
  let apertura = parrafosDe(mensaje);
  let cierre = [];
  let puntos;
  // Solo se reparte lo que se guardó de corrido, que empieza por el saludo. Una
  // lista escrita punto por punto se respeta, aunque no lleve mensaje.
  const deCorrido = !conMensaje && !observaciones.some((o) => o.detalle) && SALUDO.test(observaciones[0]?.texto ?? '');
  if (!deCorrido) {
    let hasta = apertura.length;
    while (hasta > 0 && DESPEDIDA.test(apertura[hasta - 1].texto)) hasta -= 1;
    cierre = apertura.slice(hasta);
    apertura = apertura.slice(0, hasta);
    puntos = observaciones.map((o) => punto(o, o.texto, o.detalle ?? ''));
  } else {
    let desde = 0;
    let hasta = observaciones.length;
    while (desde < hasta && SALUDO.test(observaciones[desde].texto)) desde += 1;
    while (hasta > desde && DESPEDIDA.test(observaciones[hasta - 1].texto)) hasta -= 1;
    // Un texto que es todo saludo se lee como observación: nada se pierde.
    if (desde === hasta) { desde = 0; hasta = observaciones.length; }
    apertura = observaciones.slice(0, desde).map((o) => ({ texto: o.texto, vineta: false }));
    cierre = observaciones.slice(hasta).map((o) => ({ texto: o.texto, vineta: false }));
    puntos = [];
    let padre = null;
    for (const o of observaciones.slice(desde, hasta)) {
      const subtitulo = /:$/.test(o.texto);
      if (padre && !subtitulo && !OTRA_IDEA.test(o.texto)) {
        padre.ids.push(o.id);
        padre.partes.push(o);
        padre.detalle = [padre.detalle, `- ${o.texto}`].filter(Boolean).join('\n');
        continue;
      }
      const { texto, detalle } = subtitulo ? { texto: o.texto, detalle: '' } : enunciadoYDetalle(o.texto);
      const nuevo = punto(o, texto, detalle);
      puntos.push(nuevo);
      padre = subtitulo ? nuevo : null;
    }
  }
  return {
    apertura,
    cierre,
    puntos: puntos.map(({ partes, ...p }) => {
      const resuelta = partes.every((o) => o.estado === 'resuelta');
      const atendida = !resuelta && partes.every((o) => o.estado === 'resuelta' || o.atendidaEn);
      const dicho = (campo) => partes.map((o) => o[campo]).filter(Boolean).join('\n');
      // `marcada`: el equipo la dio por corregida, esté o no confirmada.
      const marcada = partes.every((o) => o.atendidaEn);
      return {
        ...p, resuelta, atendida, marcada,
        atendidaPor: atendida ? partes.find((o) => o.atendidaEn)?.atendidaPor ?? null : null,
        respuesta: marcada ? dicho('respuesta') : '',
        falta: resuelta ? '' : dicho('falta'),
      };
    }),
  };
}
