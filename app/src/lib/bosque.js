// Fechas › Vista de árbol › Bosque (dueño, 20 dic): todos los proyectos en
// marcha, cada uno como un árbol angosto, uno al lado del otro sobre la misma
// regla de días. Sirve para ver de un vistazo qué pasa en un mismo día en toda
// todos los proyectos. El tronco es el proyecto (sus fases en dos tonos), cada macro una
// rama que sale del tronco el día que empieza y sube hasta el día que termina,
// y cada micro un punto en su día sobre esa rama.
import { addDays, diffDays, hoyISO } from './domain.js';
import { arbolDelProyecto, proyectosConArbol } from './ramas.js';

export const MEDIDAS_BOSQUE = {
  regla: 76, // la misma regla del árbol
  cabeza: 0, // la cabecera de cada árbol va aparte, fija arriba
  arriba: 24, abajo: 24,
  carril: 168, // ancho de un carril de ramas (rama + su nombre)
  salida: 22, // del tronco al primer carril
  margen: 28, // entre un árbol y el siguiente
  etiqueta: 44, // alto reservado al nombre (hasta tres líneas de 13 px)
  caracteres: 25, // caracteres por línea del nombre
};

const partir = (texto, max) => {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean);
  const salida = [];
  for (const p of palabras) {
    const u = salida[salida.length - 1];
    if (u != null && `${u} ${p}`.length <= max) salida[salida.length - 1] = `${u} ${p}`;
    else salida.push(p);
  }
  if (salida.length <= 3) return salida;
  const tercera = salida.slice(2).join(' ');
  return [salida[0], salida[1], `${tercera.slice(0, max - 1).trimEnd()}…`];
};

// Carriles sin choques: un carril guarda los tramos de alto que ocupa (la
// rama y su nombre, y los brazos de las ramas de más afuera que lo cruzan).
const libre = (ocupado, a, b) => ocupado.every(([x, y]) => b <= x || a >= y);

export function bosqueDeProyectos(data, { pxDia = 12, hoy = hoyISO(), ids = null, compacto = false } = {}) {
  // Compacto: sin nombres, cada carril mide 16 px y todos los proyectos caben en
  // la pantalla; tocar un día o una rama dice qué es.
  const M = compacto ? { ...MEDIDAS_BOSQUE, salida: 14, margen: 18 } : MEDIDAS_BOSQUE;
  const proyectos = proyectosConArbol(data, hoy).filter((p) => !ids || ids.includes(p.id));
  const arboles = proyectos
    .map((p) => arbolDelProyecto(data, p.id, { pxDia: 10, hoy }))
    .filter((a) => a && !a.vacio);
  if (!arboles.length) return { vacio: true };
  const desde = arboles.map((a) => a.desde).sort()[0];
  const hasta = arboles.map((a) => a.hasta).sort().at(-1);
  const y = (fecha) => M.arriba + diffDays(fecha, hasta) * pxDia;
  const alto = M.arriba + (diffDays(desde, hasta) + 1) * pxDia + M.abajo;

  let x = M.regla + M.margen;
  const columnas = arboles.map((a) => {
    const ramas = [...a.ramas].sort((r, s) => (r.inicio < s.inicio ? -1 : r.inicio > s.inicio ? 1 : r.fin < s.fin ? -1 : 1));
    const lados = { 1: [], [-1]: [] }; // carriles por lado, de adentro hacia afuera
    const nombres = { 1: [], [-1]: [] }; // en cada carril, el alto que ocupan los nombres
    const puestas = [];
    for (const r of ramas) {
      // El nombre va junto a la rama, desde su último día hacia abajo: su
      // borde de arriba es el día en que termina.
      const altoNombre = compacto ? 0 : partir(r.nombre, M.caracteres).length * 13 + 4;
      const arribaR = y(r.fin);
      const abajoR = Math.max(y(r.inicio) + pxDia, y(r.fin) + altoNombre);
      const brazo = y(r.inicio) + pxDia / 2;
      let elegido = null;
      // Se prueba el carril más cercano al tronco, alternando lados. Primero
      // sin que el brazo cruce un nombre; si no hay, se acepta cruzarlo (el
      // nombre lleva un halo y se dibuja encima).
      for (const respetarNombres of [true, false]) for (let j = 0; j < 8 && !elegido; j += 1) {
        for (const lado of (puestas.length % 2 ? [-1, 1] : [1, -1])) {
          const carriles = lados[lado];
          while (carriles.length <= j) { carriles.push([]); nombres[lado].push([]); }
          // Un brazo puede cruzar la rama de un carril de adentro, nunca su nombre.
          const cabe = libre(carriles[j], arribaR - 4, abajoR + 4)
            && (!respetarNombres || nombres[lado].slice(0, j).every((c) => libre(c, brazo - 3, brazo + 3)));
          if (cabe) { elegido = { lado, j }; break; }
        }
      }
      if (!elegido) elegido = { lado: 1, j: lados[1].length };
      const { lado, j } = elegido;
      while (lados[lado].length <= j) { lados[lado].push([]); nombres[lado].push([]); }
      lados[lado][j].push([arribaR - 4, abajoR + 4]);
      nombres[lado][j].push([arribaR - 2, arribaR + altoNombre]);
      // El brazo cruza los carriles de adentro: ahí ya no cabe un nombre.
      for (let i = 0; i < j; i += 1) lados[lado][i].push([brazo - 1, brazo + 1]);
      puestas.push({ r, lado, j });
    }
    // Cada carril mide lo que pide su nombre más largo: sin aire de más.
    const anchoNombre = (r) => (compacto ? 16 : Math.max(...partir(r.nombre, M.caracteres).map((l) => l.length)) * 6.5 + 16);
    const anchos = { 1: [], [-1]: [] };
    for (const { r, lado, j } of puestas) anchos[lado][j] = Math.max(anchos[lado][j] ?? 0, anchoNombre(r), compacto ? 16 : 72);
    const suma = (lado, n) => anchos[lado].slice(0, n).reduce((a, w) => a + (w ?? 0), 0);
    const izq = suma(-1, anchos[-1].length);
    const der = suma(1, anchos[1].length);
    // Un árbol nunca es más angosto que su cabecera (nombre y fechas).
    const interior = izq + der + 2 * M.salida;
    const ancho = Math.max(interior, compacto ? 178 : 200);
    const troncoX = x + (ancho - interior) / 2 + M.salida + izq;
    const ramasB = puestas.map(({ r, lado, j }) => {
      // La rama: brazo recto del tronco al carril y luego sube por sus días.
      // A la derecha el nombre va a la derecha de la rama; a la izquierda, a su
      // izquierda: así el brazo propio nunca cruza su nombre.
      const xr = lado > 0 ? troncoX + M.salida + suma(1, j) : troncoX - M.salida - suma(-1, j);
      const ys = y(r.inicio) + pxDia / 2;
      const ye = y(r.fin);
      const puntos = r.hojas
        .filter((h) => h.inicio)
        .map((h) => ({ id: h.id, kind: h.kind, nombre: h.kind === 'entregable' ? h.titulo : h.nombre, inicio: h.inicio, fin: h.fin ?? h.inicio, entrega: Boolean(h.entrega || h.kind === 'entregable'), estado: h.estado, quienes: h.quienes, y: y(h.fin ?? h.inicio) + pxDia / 2 }));
      return {
        id: r.id, kind: 'macro', nombre: r.nombre, inicio: r.inicio, fin: r.fin, estado: r.estado, atrasada: r.atrasada,
        quienes: r.quienes, quienesIds: r.quienesIds, hojas: r.hojas, lado, x: xr, ys, ye,
        d: `M ${troncoX} ${ys} H ${xr} V ${ye}`,
        nombreLineas: compacto ? [] : partir(r.nombre, M.caracteres),
        etiqueta: { x: xr + 7 * lado, y: ye + 10, ancla: lado > 0 ? 'start' : 'end' },
        puntos,
      };
    });
    const tramos = a.tramos.map((t) => ({ id: t.id, nombre: t.nombre, inicio: t.inicio, fin: t.fin, indice: t.indice, yCopa: y(t.fin), yBase: y(t.inicio) + pxDia }));
    const inicioP = ramas.map((r) => r.inicio).concat(a.tramos.map((t) => t.inicio)).sort()[0];
    const finP = [a.proyecto.deadline, ...ramas.map((r) => r.fin), ...a.tramos.map((t) => t.fin)].filter(Boolean).sort().at(-1);
    // Micros y entregas sin macro: puntos sobre el propio tronco.
    const sueltas = (a.hojasDelTronco ?? []).filter((h) => h.inicio).map((h) => ({
      id: h.id, kind: h.kind, nombre: h.kind === 'entregable' ? h.titulo : h.nombre, inicio: h.inicio, fin: h.fin ?? h.inicio,
      entrega: Boolean(h.entrega || h.kind === 'entregable'), estado: h.estado, quienes: h.quienes, y: y(h.fin ?? h.inicio) + pxDia / 2,
    }));
    const columna = {
      proyecto: a.proyecto, x, ancho, troncoX, ramas: ramasB, tramos, sueltas,
      tronco: { y0: y(finP), y1: y(inicioP) + pxDia },
      inicio: inicioP, fin: finP,
      final: a.proyecto.deadline ? { fecha: a.proyecto.deadline, y: y(a.proyecto.deadline) } : null,
    };
    x += ancho + M.margen;
    return columna;
  });

  const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const dias = [];
  const meses = [];
  const lunes = [];
  for (let f = desde; f <= hasta; f = addDays(f, 1)) {
    const dow = new Date(`${f}T12:00:00`).getDay();
    dias.push({ fecha: f, y: y(f), numero: Number(f.slice(8, 10)), corto: DIAS_CORTOS[dow], lunes: dow === 1, finde: dow === 0 || dow === 6 });
    if (f.endsWith('-01')) meses.push({ fecha: f, y: y(f) + pxDia });
    if (dow === 1) lunes.push({ fecha: f, y: y(f) + pxDia });
  }
  return {
    vacio: false, desde, hasta, pxDia, y, alto, ancho: x, regla: M.regla, columnas, dias, meses, lunes,
    hoy: hoy >= desde && hoy <= hasta ? { fecha: hoy, y: y(hoy) + pxDia / 2 } : null,
  };
}

// Lo que cae en un día, proyecto por proyecto: las macros en curso y las micros de ese día.
export function enElDia(bosque, fecha) {
  const cae = (x) => x.inicio && x.inicio <= fecha && (x.fin ?? x.inicio) >= fecha;
  return bosque.columnas.map((c) => ({
    proyecto: c.proyecto,
    piezas: [
      ...c.ramas.filter((r) => cae(r) || r.puntos.some(cae)).map((r) => ({ macro: r, puntos: r.puntos.filter(cae) })),
      ...(c.sueltas.some(cae) ? [{ macro: null, puntos: c.sueltas.filter(cae) }] : []),
    ],
  })).filter((g) => g.piezas.length);
}
