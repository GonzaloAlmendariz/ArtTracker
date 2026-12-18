// Ramas (dueño, 18 dic): el plan de un proyecto como un árbol que crece hacia
// arriba. El eje vertical es el tiempo (abajo el inicio, arriba el final); las
// fases son el tronco, las macros ramas que se abren como brazos desde el
// tronco el día que empiezan y suben hasta el día que terminan, y las micros
// hojas de su rama. Contrato puro: calcula posiciones; el componente dibuja.
import { addDays, diffDays, hoyISO, rangoMicro, responsablesDeActividad } from './domain.js';

const lista = (v) => (Array.isArray(v) ? v : []);

export const MEDIDAS_RAMAS = Object.freeze({
  arriba: 96, // aire sobre el último día (copa: nombre de la última rama)
  abajo: 88, // aire bajo el primer día (raíz)
  primerAlcance: 120, // distancia del tronco a la punta de la rama más cercana
  alcance: 290, // separación entre ramas paralelas de un mismo lado (cabe una columna de nombres)
  conTronco: 250, // si el tronco lleva hojas propias, ese lado se abre más
  separacion: 28, // aire vertical mínimo entre dos ramas de una misma columna
  margenLateral: 40,
  caracteres: 30, // largo de línea de un nombre antes de partirlo
  troncoBase: 26, // grosor del tronco abajo
  troncoCopa: 12, // grosor del tronco arriba
});

// En una pantalla angosta (teléfono, iPad en vertical) el árbol se recoge:
// brazos cortos, solo el nombre de cada rama y las hojas sin nombre (se tocan
// para ver el detalle). Así cabe sin deslizar de lado.
export const MEDIDAS_ANGOSTO = Object.freeze({
  ...MEDIDAS_RAMAS,
  arriba: 72, primerAlcance: 42, alcance: 78, conTronco: 30, margenLateral: 10,
  caracteres: 14, troncoBase: 20, troncoCopa: 9,
});

// Intermedio (iPad acostado, Mac de 13"): con todos los nombres, pero más juntos.
export const MEDIDAS_MEDIO = Object.freeze({
  ...MEDIDAS_RAMAS,
  primerAlcance: 96, alcance: 236, conTronco: 190, margenLateral: 24, caracteres: 24,
});

// Un nombre largo se parte en líneas (hasta tres) en vez de cortarse.
export function lineas(texto, max = MEDIDAS_RAMAS.caracteres, tope = 3) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean);
  const salida = [];
  for (const palabra of palabras) {
    const ultima = salida[salida.length - 1];
    if (ultima != null && `${ultima} ${palabra}`.length <= max) salida[salida.length - 1] = `${ultima} ${palabra}`;
    else salida.push(palabra);
  }
  if (salida.length > tope) return [...salida.slice(0, tope - 1), salida.slice(tope - 1).join(' ')];
  return salida.length ? salida : [''];
}
// Alto de una etiqueta: sus líneas de título y una de detalle.
export const altoEtiqueta = (titulo) => lineas(titulo).length * 15 + 16;

// Las ramas de un lado que conviven en el tiempo van a distinto alcance; la
// que empieza más tarde va más adentro para que ninguna cruce a otra.
function asignarAlcances(ramas, separacion) {
  const columnas = [];
  return [...ramas].sort((a, b) => a.ys - b.ys).map((rama) => {
    let col = columnas.findIndex((ocupadas) => ocupadas.every((o) => o.ys + separacion <= rama.ye || rama.ys + separacion <= o.ye));
    if (col === -1) { col = columnas.length; columnas.push([]); }
    columnas[col].push(rama);
    return { ...rama, col };
  });
}

export function arbolDelProyecto(data, proyectoId, { pxDia = 10, hoy = hoyISO(), angosto = false, medio = false, visible = 0 } = {}) {
  // angosto: true o el ancho disponible en px.
  const M = angosto ? MEDIDAS_ANGOSTO : medio ? MEDIDAS_MEDIO : MEDIDAS_RAMAS;
  const proyecto = lista(data?.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto) return null;
  const nombre = new Map(lista(data.responsables).map((r) => [r.id, String(r.nombre ?? '').trim().split(/\s+/)[0]]));
  const quienes = (a) => responsablesDeActividad(a).map((id) => nombre.get(id)).filter(Boolean);
  const macros = lista(data.macros).filter((m) => m.proyectoId === proyectoId && m.inicio && m.fin)
    .sort((a, b) => (a.inicio === b.inicio ? (a.fin < b.fin ? -1 : 1) : (a.inicio < b.inicio ? -1 : 1)));
  const idsMacro = new Set(macros.map((m) => m.id));
  const micros = lista(data.micros).filter((m) => m.proyectoId === proyectoId && m.fecha);
  const etapas = lista(proyecto.etapas).filter((e) => e.inicio && e.fin).sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  const macroDeMicro = new Map(lista(data.micros).map((m) => [m.id, m.macroId]));
  // Un entregable de una micro cuelga de la rama de esa micro.
  const idsMicro = new Set(micros.map((m) => m.id));
  const todosEntregables = lista(proyecto.entregables).filter((e) => e.fecha)
    .map((e) => (!e.macroId && e.microId && macroDeMicro.get(e.microId) ? { ...e, macroId: macroDeMicro.get(e.microId) } : e));
  // La entrega de una micro es el fruto de su hoja: no lleva nombre aparte.
  const frutoDeMicro = new Map();
  for (const e of todosEntregables) if (e.microId && idsMicro.has(e.microId) && !frutoDeMicro.has(e.microId)) frutoDeMicro.set(e.microId, e);
  const enHoja = new Set([...frutoDeMicro.values()].map((e) => e.id));
  const entregables = todosEntregables.filter((e) => !enHoja.has(e.id));

  const fechas = [
    ...etapas.flatMap((e) => [e.inicio, e.fin]),
    ...macros.flatMap((m) => [m.inicio, m.fin]),
    ...micros.flatMap((m) => { const r = rangoMicro(m); return [r.inicio, r.fin]; }),
    ...todosEntregables.map((e) => e.fecha),
    proyecto.deadline,
  ].filter(Boolean).sort();
  if (!fechas.length) return { proyecto, vacio: true };
  const desde = addDays(fechas[0], -3);
  const hasta = addDays(fechas[fechas.length - 1], 4);
  // El tiempo sube: el último día arriba, el primero abajo.
  const y = (fecha) => M.arriba + diffDays(fecha, hasta) * pxDia;
  const alto = M.arriba + (diffDays(desde, hasta) + 1) * pxDia + M.abajo;

  // Tronco: un tramo por fase. Sin fases, un solo tramo con el nombre del proyecto.
  const tramos = (etapas.length ? etapas : [{ id: 'tronco', nombre: proyecto.nombre, inicio: fechas[0], fin: fechas[fechas.length - 1] }])
    .map((e, i) => ({ id: e.id, nombre: e.nombre, inicio: e.inicio, fin: e.fin, indice: i, yBase: y(e.inicio) + pxDia, yCopa: y(e.fin) }));
  // Sin huecos: si una fase empieza después de que termina la anterior, su
  // tramo baja hasta tocarla (el tronco es uno solo).
  for (let i = 1; i < tramos.length; i += 1) tramos[i].yBase = Math.max(tramos[i].yBase, tramos[i - 1].yCopa);
  // El último tramo llega hasta la fecha final, donde está la copa.
  if (proyecto.deadline) {
    const ultimo = tramos[tramos.length - 1];
    ultimo.yCopa = Math.min(ultimo.yCopa, y(proyecto.deadline));
  }
  const raiz = Math.max(...tramos.map((t) => t.yBase));
  const copa = Math.min(...tramos.map((t) => t.yCopa), proyecto.deadline ? y(proyecto.deadline) : Infinity);

  const microsSueltas = micros.filter((m) => !m.macroId || !idsMacro.has(m.macroId));
  const entregablesSueltos = entregables.filter((e) => !e.macroId || !idsMacro.has(e.macroId));
  const troncoConHojas = microsSueltas.length + entregablesSueltos.length > 0;

  // Ramas: alternan derecha e izquierda; nacen en su inicio y su punta llega
  // a la altura de su fin (al menos un brazo de largo).
  // Cada rama va al lado donde cabe sin abrir una columna nueva; si en ninguno
  // cabe, al lado con menos columnas. Así el árbol queda parejo.
  const ocupa = { 1: [], [-1]: [] };
  const libreEn = (lado, r) => ocupa[lado].some((col) => col.every((o) => o.ys + M.separacion <= r.ye || r.ys + M.separacion <= o.ye));
  let turno = 1;
  const base = macros.map((m) => {
    const ys = y(m.inicio) + pxDia / 2;
    // Para repartir columnas se cuenta también lo que el brazo sube como
    // mínimo y el nombre que corona su punta.
    const r = { macro: m, ys, ye: Math.min(y(m.fin) + pxDia / 2, ys - M.primerAlcance * 0.7) - 24, yeFecha: y(m.fin) + pxDia / 2 };
    const caben = [turno, -turno].filter((lado) => libreEn(lado, r));
    const menos = Math.sign(ocupa[-1].length - ocupa[1].length);
    const lado = caben[0] ?? (menos || turno);
    const col = ocupa[lado].find((c) => c.every((o) => o.ys + M.separacion <= r.ye || r.ys + M.separacion <= o.ye));
    if (col) col.push(r); else ocupa[lado].push([r]);
    turno = -lado;
    return { ...r, lado };
  });
  // Las hojas del tronco van al lado donde menos brazos nacen cerca de ellas
  // (el nombre no se cruza con un brazo); a igualdad, al lado con menos ramas.
  const alturasTronco = [
    ...microsSueltas.map((m) => y(rangoMicro(m).inicio)),
    ...entregablesSueltos.map((e) => y(e.fecha)),
  ];
  // Cercanía: suma de lo que cada brazo de ese lado invade a cada hoja (0 si está a 60 px o más).
  const cruces = (lado) => base.filter((r) => r.lado === lado)
    .reduce((n, r) => n + alturasTronco.reduce((m, yy) => m + Math.max(0, 60 - Math.abs(yy - r.ys)), 0), 0);
  const menosRamas = base.filter((r) => r.lado === 1).length <= base.filter((r) => r.lado === -1).length ? 1 : -1;
  const ladoTronco = cruces(1) === cruces(-1) ? menosRamas : (cruces(1) < cruces(-1) ? 1 : -1);
  const colocadas = [1, -1].flatMap((lado) => asignarAlcances(base.filter((r) => r.lado === lado), M.separacion));
  // Las hojas del tronco abren ese lado solo lo que mide su nombre más largo.
  // Cuenta el título y la línea de detalle («Nombre · 28 dic al 29 dic · con entrega»).
  const anchoTitulo = (t) => Math.max(...lineas(t, M.caracteres).map((l) => l.length)) * 6.8;
  const anchoNombresTronco = Math.max(0,
    ...microsSueltas.map((m) => Math.max(anchoTitulo(m.nombre),
      (quienes(m).join(' y ').length + 20 + (frutoDeMicro.has(m.id) ? 14 : 0)) * 6.2)),
    ...entregablesSueltos.map((e) => Math.max(anchoTitulo(`Entrega: ${e.nombre}`), 8 * 6.2)));
  const conTronco = angosto ? M.conTronco : Math.min(M.conTronco, Math.max(0, anchoNombresTronco + 64 + 24 - M.primerAlcance));
  const primerAlcance = (lado) => M.primerAlcance + (troncoConHojas && lado === ladoTronco ? conTronco : 0);
  // Recogido, los brazos se estiran para llenar el ancho que hay (iPad en vertical).
  const columnasMax = Math.max(1, ...colocadas.map((r) => r.col + 1));
  // A la izquierda va la regla de fechas (día a día); el árbol empieza después.
  const regla = angosto ? 44 : 88;
  const disponible = typeof angosto === 'number' ? angosto - regla : 0;
  const alcance = disponible
    ? Math.max(M.alcance, Math.min(170, (disponible / 2 - M.margenLateral - Math.max(primerAlcance(1), primerAlcance(-1))) / columnasMax))
    : M.alcance;
  const anchoLado = (lado) => {
    const cols = colocadas.filter((r) => r.lado === lado).map((r) => r.col);
    if (cols.length) return primerAlcance(lado) + Math.max(...cols) * alcance + alcance;
    return troncoConHojas && lado === ladoTronco ? conTronco + M.primerAlcance + 40 : 120;
  };
  // Recogido, los dos lados miden lo mismo: el tronco queda al centro.
  const parejo = Math.max(anchoLado(-1), anchoLado(1));
  // Si sobra ancho, el lado corto se estira y el tronco queda al centro.
  const paraCentrar = disponible || (visible ? visible - regla : 0);
  const ladoAncho = paraCentrar && 2 * (parejo + M.margenLateral) <= paraCentrar ? parejo : 0;
  const troncoX = regla + M.margenLateral + (ladoAncho || anchoLado(-1));
  const ancho = troncoX + (ladoAncho || anchoLado(1)) + M.margenLateral;
  const grosorEn = (yy) => {
    const t = Math.min(1, Math.max(0, (raiz - yy) / Math.max(1, raiz - copa)));
    return M.troncoBase + (M.troncoCopa - M.troncoBase) * t;
  };

  const microsPorMacro = new Map();
  for (const micro of micros) {
    if (!micro.macroId || !idsMacro.has(micro.macroId)) continue;
    const grupo = microsPorMacro.get(micro.macroId) ?? [];
    grupo.push(micro);
    microsPorMacro.set(micro.macroId, grupo);
  }

  // Hojas (micros) y frutos (entregables): la hoja va en su fecha sobre la
  // rama; su nombre se alinea en una columna al lado de la rama y sube lo
  // necesario para no pisar el de abajo.
  const hojasDe = ({ grupo, frutos, punto, xEtiqueta, lado, techo = Infinity }) => {
    const piezas = [
      ...grupo.map((micro) => ({ micro, fecha: rangoMicro(micro).inicio })),
      ...frutos.map((fruto) => ({ fruto, fecha: fruto.fecha })),
    ].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.fruto ? 1 : -1)));
    let topeDeArriba = Infinity; // borde superior de la etiqueta anterior (la de más abajo)
    let hojaAnterior = Infinity; // altura de la hoja anterior en la rama
    const SEPARACION_HOJAS = 18; // dos hojas del mismo día no se tapan: cada una se toca sola
    return piezas.map(({ micro, fruto }) => {
      const r = micro ? rangoMicro(micro) : { inicio: fruto.fecha, fin: fruto.fecha };
      const titulo = micro ? micro.nombre : `Entrega: ${fruto.nombre}`;
      const entrega = micro ? frutoDeMicro.get(micro.id) : null;
      const p = punto(Math.min(y(r.inicio) + pxDia / 2, hojaAnterior - SEPARACION_HOJAS));
      hojaAnterior = p.y;
      const alto = lineas(titulo, M.caracteres).length * 15 + 16;
      // La línea base del título; la etiqueta ocupa de base−12 a base−12+alto.
      const base = Math.min(p.y - 18, topeDeArriba - alto - 4 + 12, techo);
      topeDeArriba = base - 12;
      const comun = { id: micro?.id ?? fruto.id, nombre: micro?.nombre ?? fruto.nombre, titulo, inicio: r.inicio, fin: r.fin, x: p.x, y: p.y, xEtiqueta, yEtiqueta: base, lado };
      if (fruto) return { ...comun, kind: 'entregable', estado: fruto.estado ?? 'pendiente' };
      return {
        ...comun, kind: 'micro',
        estado: micro.estado ?? 'pendiente', atrasada: micro.estado !== 'hecha' && r.fin < hoy,
        quienes: quienes(micro), nota: micro.nota ?? '',
        entrega: entrega ? { id: entrega.id, nombre: entrega.nombre, fecha: entrega.fecha, estado: entrega.estado ?? 'pendiente' } : null,
      };
    });
  };

  const ramas = colocadas.map((r) => {
    const m = r.macro;
    const xe = troncoX + r.lado * (primerAlcance(r.lado) + r.col * alcance);
    const x0 = troncoX + r.lado * (grosorEn(r.ys) / 2 - 2);
    // Un brazo siempre sube en diagonal: aunque la macro sea corta, su punta
    // queda al menos a 0,7 veces su alcance por encima de donde nace.
    const ye = Math.min(r.yeFecha, r.ys - M.primerAlcance * 0.7);
    const alzada = r.ys - ye;
    // Un brazo geométrico: sale de lado, gira 90° con un codo redondo y sube
    // vertical hasta el día que termina.
    const codo = Math.min(28, alzada * 0.4, Math.abs(xe - x0) * 0.5);
    const d = `M ${x0} ${r.ys} H ${xe - r.lado * codo} Q ${xe} ${r.ys} ${xe} ${r.ys - codo} V ${ye}`;
    const control = [{ x: x0, y: r.ys }, { x: xe, y: r.ys }, { x: xe, y: r.ys - codo }, { x: xe, y: ye }];
    const etiquetaRama = lineas(m.nombre, M.caracteres).length * 15 + 18;
    const hojas = hojasDe({
      grupo: microsPorMacro.get(m.id) ?? [],
      frutos: entregables.filter((e) => e.macroId === m.id),
      punto: (yy) => ({ x: xe, y: Math.min(Math.max(yy, ye + 8), r.ys - codo - 4) }),
      xEtiqueta: xe + r.lado * 48, lado: r.lado,
    });
    // El nombre de la rama corona su punta, por encima de sus hojas.
    const masAlta = angosto ? ye - 4 : Math.min(ye, ...hojas.map((h) => h.yEtiqueta - 12));
    return {
      id: m.id, kind: 'macro', nombre: m.nombre, inicio: m.inicio, fin: m.fin,
      estado: m.estado ?? 'pendiente', atrasada: m.estado !== 'hecha' && m.fin < hoy,
      quienes: quienes(m), nota: m.nota ?? '', lado: r.lado,
      control, d, punta: { x: xe, y: ye }, yBase: r.ys,
      hojas,
      // En angosto el nombre se centra sobre la punta y no se sale del lienzo.
      etiqueta: angosto
        ? (() => {
          // Centrado sobre la punta, pero sin cruzar al otro lado del tronco ni salir del lienzo.
          const mitad = Math.max(...lineas(m.nombre, M.caracteres).map((l) => l.length), 8) * 3.8;
          const lejos = r.lado > 0 ? Math.max(xe, troncoX + M.troncoBase / 2 + 6 + mitad) : Math.min(xe, troncoX - M.troncoBase / 2 - 6 - mitad);
          return { x: Math.min(Math.max(lejos, regla + M.margenLateral + mitad), ancho - M.margenLateral - mitad), y: masAlta - etiquetaRama + 10, centrada: true, mitad, alto: etiquetaRama };
        })()
        : { x: xe + r.lado * 4, y: masAlta - etiquetaRama + 10 },
    };
  });
  // Recogido, dos nombres de rama no se pisan: el que choca sube.
  if (angosto) {
    // Las píldoras de fase del tronco cuentan como ocupadas.
    const puestas = tramos.map((t) => {
      const yN = Math.max(t.yCopa + 14, t.yBase - 30);
      const medio = Math.min(230, String(t.nombre).length * 6.6) / 2 + 11;
      return { x0: troncoX - medio, x1: troncoX + medio, y0: yN, y1: yN + 20 };
    });
    // Y los brazos: su tramo de lado y su tramo vertical.
    for (const rama of ramas) {
      const [ini, , , punta] = rama.control;
      puestas.push({ x0: Math.min(ini.x, punta.x), x1: Math.max(ini.x, punta.x), y0: ini.y - 4, y1: ini.y + 4 });
      puestas.push({ x0: punta.x - 4, x1: punta.x + 4, y0: punta.y, y1: ini.y });
    }
    for (const rama of [...ramas].sort((a, b) => b.etiqueta.y - a.etiqueta.y)) {
      const e = rama.etiqueta;
      const caja = () => ({ x0: e.x - e.mitad, x1: e.x + e.mitad, y0: e.y - 14, y1: e.y - 14 + e.alto });
      const choca = () => {
        const c = caja();
        return puestas.some((o) => c.x0 < o.x1 + 6 && o.x0 < c.x1 + 6 && c.y0 < o.y1 && o.y0 < c.y1);
      };
      // Primero se corre hacia afuera (hasta 90 px); luego al costado de la punta; si tampoco cabe, sube.
      if (choca()) {
        const x0 = e.x;
        for (let paso = 8; paso <= 90 && choca(); paso += 8) e.x = x0 + rama.lado * paso;
        if (choca() || e.x - e.mitad < regla + M.margenLateral || e.x + e.mitad > ancho - M.margenLateral) e.x = x0;
      }
      if (choca()) {
        const antes = { x: e.x, y: e.y };
        e.x = rama.punta.x + rama.lado * (e.mitad + 10);
        e.y = rama.punta.y - e.alto + 24;
        if (choca() || e.x - e.mitad < M.margenLateral || e.x + e.mitad > ancho - M.margenLateral) Object.assign(e, antes);
      }
      let choque = true;
      while (choque) {
        const c = caja();
        const otra = puestas.find((o) => c.x0 < o.x1 + 6 && o.x0 < c.x1 + 6 && c.y0 < o.y1 && o.y0 < c.y1);
        if (otra) e.y = otra.y0 - e.alto + 14 - 4; else choque = false;
      }
      puestas.push(caja());
      // Si el nombre quedó lejos de su punta, una guía fina los une.
      e.guia = rama.punta.y - (e.y - 14 + e.alto) > 14;
    }
  }
  // Micros y entregas sin macro: hojas en el mismo tronco.
  const hojasDelTronco = hojasDe({
    grupo: microsSueltas, frutos: entregablesSueltos,
    punto: (yy) => ({ x: troncoX + ladoTronco * (grosorEn(yy) / 2), y: Math.min(Math.max(yy, copa), raiz) }),
    xEtiqueta: troncoX + ladoTronco * 64, lado: ladoTronco,
  });

  // Regla de fechas: cada día con su número; el lunes dice «lun»; sábado y
  // domingo llevan un tono tenue.
  const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const dias = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    const dow = new Date(`${f}T12:00:00`).getDay();
    dias.push({ fecha: f, y: y(f), numero: Number(f.slice(8, 10)), corto: DIAS_CORTOS[dow], lunes: dow === 1, finde: dow === 0 || dow === 6, hoy: f === hoy });
  }
  const meses = [];
  const lunes = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    if (f.endsWith('-01')) meses.push({ fecha: f, y: y(f) + pxDia });
    if (new Date(`${f}T12:00:00`).getDay() === 1) lunes.push({ fecha: f, y: y(f) + pxDia });
  }
  // Silueta del tronco: más grueso abajo, se afina hacia la copa.
  const silueta = (y0, y1) => {
    const g0 = grosorEn(y0) / 2; const g1 = grosorEn(y1) / 2;
    return `M ${troncoX - g0} ${y0} L ${troncoX - g1} ${y1} L ${troncoX + g1} ${y1} L ${troncoX + g0} ${y0} Z`;
  };
  // Lo que sube por encima del lienzo (nombres de ramas apiladas) amplía el aire de arriba.
  const minimo = Math.min(0, ...ramas.map((r) => r.etiqueta.y - 16), ...hojasDelTronco.map((h) => h.yEtiqueta - 16));
  return {
    desplazamiento: -minimo,
    angosto, caracteres: M.caracteres,
    proyecto, vacio: false, desde, hasta, pxDia, alto: alto - minimo, ancho, troncoX, raiz, copa,
    // Entre fase y fase queda una junta de 3 px: cada tramo se lee solo.
    tramos: tramos.map((t, i) => ({ ...t, silueta: silueta(t.yBase, i < tramos.length - 1 ? t.yCopa + 3 : t.yCopa) })),
    ramas, hojasDelTronco, meses, lunes, dias, regla, ladoTronco,
    hoy: hoy >= desde && hoy <= hasta ? { fecha: hoy, y: y(hoy) + pxDia / 2 } : null,
    final: proyecto.deadline ? { fecha: proyecto.deadline, y: y(proyecto.deadline) } : null,
    y,
  };
}

// Proyectos que tienen algo que dibujar, el de trabajo más próximo primero.
export function proyectosConArbol(data, hoy = hoyISO()) {
  const conMacros = new Set(lista(data?.macros).map((m) => m.proyectoId));
  return lista(data?.proyectos)
    .filter((p) => conMacros.has(p.id) && p.estado !== 'cerrado' && p.estado !== 'finalizado')
    .map((p) => {
      const proximas = lista(data.macros).filter((m) => m.proyectoId === p.id && m.fin >= hoy).map((m) => m.inicio).sort();
      return { proyecto: p, proxima: proximas[0] ?? '9999' };
    })
    .sort((a, b) => (a.proxima < b.proxima ? -1 : 1))
    .map((x) => x.proyecto);
}
