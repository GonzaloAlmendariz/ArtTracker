import test from 'node:test';
import assert from 'node:assert/strict';
import { crearServicio } from './servicio.js';

// Tanda 7: lo del equipo se autoriza con los datos de cada intento. Si entre
// la primera lectura y el guardado alguien cambió los datos (conflicto), el
// reintento vuelve a preguntar y puede negarse.
test('autorizar se vuelve a llamar en el reintento tras un conflicto', async () => {
  const v1 = { proyectos: [{ id: 'p1', nombre: 'P', estado: 'en_curso', entregables: [] }], bitacora: [], dueno: 'a' };
  const v2 = { ...v1, dueno: 'b' };
  let lecturas = 0;
  const almacen = {
    async leer() { lecturas += 1; return lecturas === 1 ? { datos: v1, version: '1' } : { datos: v2, version: '2' }; },
    async escribir({ versionAnterior }) {
      if (versionAnterior === '1') { const e = new Error('conflicto'); e.codigo = 'conflicto_version'; throw e; }
      return { version: '3' };
    },
  };
  const vistos = [];
  const autorizar = (datos) => { vistos.push(datos.dueno); return datos.dueno === 'a' ? null : 'Ya no lo tienes a cargo.'; };
  const servicio = crearServicio({ almacen });
  await assert.rejects(
    servicio.ejecutar([{ op: 'nota.registrar', args: { proyectoId: 'p1', texto: 'hola' } }], { canal: 'sesion', autorizar }),
    (e) => e.codigo === 'no_permitida' && /a cargo/.test(e.message),
  );
  assert.deepEqual(vistos, ['a', 'b']);
});
