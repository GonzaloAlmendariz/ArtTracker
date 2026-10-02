// Lo que un reporte registra además de sus notas (U8 del loop de ingreso):
// cada línea «**Lección:** …» crea la lección del proyecto y cada «**Insumo:**
// …» el insumo por recibir, con la fecha esperada si la línea la trae. Las
// notas guardan lo escrito tal cual; esto es su efecto en Lecciones e Insumos.
import { fragmentosInline, textoPlano } from './bitacora-format.js';
import { addLeccion } from './lecciones.js';
import { addInsumo } from './mutators.js';
import { nombreComparable, nombreLimpio } from './reuniones.js';

const LECCION = /^\s*(?:[-*]\s+)?\*\*Lecci[oó]n:\*\*\s*(.+)$/;
const INSUMO = /^\s*(?:[-*]\s+)?\*\*Insumo:\*\*\s*(.+)$/;

// Lo que traen las notas, por proyecto: { lecciones: [...], insumos: [...] }.
export function extrasDeNotas(notas = []) {
  const lecciones = [];
  const insumos = [];
  for (const nota of notas) {
    for (const linea of String(nota.texto ?? '').split('\n')) {
      const leccion = linea.match(LECCION);
      if (leccion) {
        const texto = textoPlano(leccion[1], { unaLinea: true }).trim();
        if (texto) lecciones.push({ proyectoId: nota.proyectoId, texto });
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
      proyectoId: leccion.proyectoId, etapa: proyecto?.etapaEstudio ?? 'campo', tipo: 'mejorar',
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
