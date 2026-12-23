// Lo que un reporte registra además de sus notas (U8 del loop de ingreso):
// cada línea "Lección: …" (en negrita o no) crea la lección del proyecto y cada
// "Insumo: …" el insumo por recibir, con la fecha esperada si la línea la trae. Las
// notas guardan lo escrito tal cual; esto es su efecto en Lecciones e Insumos.
import { fragmentosInline, textoPlano } from './bitacora-format.js';
import { addLeccion, LINEA_DE_LECCION, tipoDeLeccionDicha } from './lecciones.js';
import { addInsumo } from './mutators.js';
import { nombreComparable, nombreLimpio } from './reuniones.js';

const INSUMO = /^\s*(?:[-*]\s+)?(?:\*\*)?Insumo:(?:\*\*)?\s*(.+)$/i;

// Lo que traen las notas, por proyecto: { lecciones: [...], insumos: [...] }.
export function extrasDeNotas(notas = []) {
  const lecciones = [];
  const insumos = [];
  const enLimpio = (linea) => textoPlano(linea, { unaLinea: true }).trim();
  for (const nota of notas) {
    // Lo que se eligió dejar solo como texto (lib/notas-plan/nota.js).
    const soloTexto = new Set((nota.soloTexto ?? []).map(enLimpio));
    for (const linea of String(nota.texto ?? '').split('\n')) {
      if (soloTexto.has(enLimpio(linea))) continue;
      const leccion = linea.match(LINEA_DE_LECCION);
      if (leccion) {
        const texto = textoPlano(leccion[2], { unaLinea: true }).trim();
        if (texto) lecciones.push({ proyectoId: nota.proyectoId, texto, tipo: tipoDeLeccionDicha(leccion[1], texto) });
        continue;
      }
      const insumo = linea.match(INSUMO);
      if (insumo) {
        const fecha = fragmentosInline(insumo[1]).find((f) => f.tipo === 'referencia' && f.clase === 'fecha')?.valor ?? null;
        const nombre = nombreLimpio(textoPlano(insumo[1], { unaLinea: true }), { fechaNota: fecha });
        if (nombre) insumos.push({ proyectoId: nota.proyectoId, nombre, esperadoPara: fecha });
      }
    }
  }
  return { lecciones, insumos };
}

// "1 lección", "2 insumos por recibir": lo que se dice al guardar.
export function extrasEnTexto(notas) {
  const { lecciones, insumos } = extrasDeNotas(notas);
  return [
    lecciones.length > 0 && `${lecciones.length} ${lecciones.length === 1 ? 'lección' : 'lecciones'}`,
    insumos.length > 0 && `${insumos.length} ${insumos.length === 1 ? 'insumo' : 'insumos'} por recibir`,
  ].filter(Boolean);
}

// El cambio que los crea. Una lección toma la etapa en que va el estudio; un
// insumo que ya está pendiente con ese nombre no se repite.
export const registrarExtras = (notas, { fecha, autorId }) => (d) => {
  const { lecciones, insumos } = extrasDeNotas(notas);
  let siguiente = d;
  for (const leccion of lecciones) {
    const proyecto = siguiente.proyectos.find((item) => item.id === leccion.proyectoId);
    const corto = leccion.texto.split(/(?<=[.:;])\s/)[0].replace(/[.:;]$/, '').slice(0, 140);
    const titulo = corto.charAt(0).toLocaleUpperCase('es') + corto.slice(1);
    siguiente = addLeccion({
      proyectoId: leccion.proyectoId, etapa: proyecto?.etapaEstudio ?? 'campo', tipo: leccion.tipo,
      titulo, quepaso: '', aprendizaje: leccion.texto, autorId, fecha,
    })(siguiente);
  }
  for (const insumo of insumos) {
    const proyecto = siguiente.proyectos.find((item) => item.id === insumo.proyectoId);
    const yaEsta = (proyecto?.insumos ?? []).some((item) => item.estado === 'pendiente'
      && nombreComparable(item.nombre) === nombreComparable(insumo.nombre));
    if (yaEsta) continue;
    siguiente = addInsumo(insumo.proyectoId, insumo.nombre, { esperadoPara: insumo.esperadoPara })(siguiente);
  }
  return siguiente;
};
