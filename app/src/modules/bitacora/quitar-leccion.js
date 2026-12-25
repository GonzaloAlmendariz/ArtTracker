// "No aplica": la lección deja de proponerse en ese proyecto, con Deshacer.
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { aplicarLote } from '../../lib/operaciones/index.js';

export function quitarLeccionDe({ data, mutate, toast, leccion, proyecto }) {
  const pedidos = [{ op: 'leccion.no_aplica', args: { proyectoId: proyecto.id, leccionId: leccion.id } }];
  const ctx = { canal: 'interfaz' };
  const prueba = aplicarLote(data, pedidos, ctx);
  if (!prueba.ok) { toast({ body: prueba.errores?.[0] ?? 'No se pudo guardar', uniqueID: 'leccion-no' }); return; }
  aplicarConDeshacer({
    toast, mutate, colecciones: ['proyectos'], uniqueID: 'leccion-no-aplica',
    cambio: (d) => { const r = aplicarLote(d, pedidos, ctx); return r.ok ? r.datos : d; },
    mensaje: `La lección no aplica a ${proyecto.codigo || proyecto.nombre}`,
  });
}
