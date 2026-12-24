// Un arrastre deja siempre el mismo retorno (U17): un aviso que dice qué
// cambió y ofrece «Deshacer» durante unos segundos, como en el Plan.
import { Button } from '@astryxdesign/core/Button';
import { cambioDeshacible } from '../lib/deshacer.js';
import * as mut from '../lib/mutators.js';
import { ESTADO_LABEL } from '../lib/domain.js';
import { DURACION_AVISO } from '../lib/avisos.js';

// `acciones`: botones extra antes de «Deshacer» ({ label, onClick }); el aviso
// se cierra al usarlos. `alDeshacer`: lo que además se devuelve en pantalla (el
// texto de la nota a medio escribir). `alCerrar`: cuando ya no se puede deshacer
// desde el aviso (también se llama tras deshacer).
export function aplicarConDeshacer({ toast, mutate, cambio, siCambioDespues = null, colecciones, mensaje, uniqueID, acciones = [], alDeshacer = null, alCerrar = null }) {
  const deshacible = cambioDeshacible(cambio, { siCambioDespues, ...(colecciones ? { colecciones } : {}) });
  mutate(deshacible.aplicar);
  const deshacer = () => { mutate(deshacible.deshacer); alDeshacer?.(); cerrar?.(); };
  let cerrar = null;
  cerrar = toast({
    body: mensaje,
    uniqueID,
    autoHideDuration: DURACION_AVISO,
    ...(alCerrar ? { onHide: alCerrar } : {}),
    endContent: acciones.length ? (
      <span className="aviso-acciones">
        {acciones.map((accion) => (
          <Button key={accion.label} label={accion.label} variant="ghost" size="sm" onClick={() => { cerrar?.(); accion.onClick(); }} />
        ))}
        <Button label="Deshacer" variant="ghost" size="sm" onClick={deshacer} />
      </span>
    ) : (
      <Button label="Deshacer" variant="ghost" size="sm" onClick={deshacer} />
    ),
  });
  return deshacible;
}

// "Llegó la respuesta": lo mismo desde el Plan, el Cronograma, el Calendario y
// la lista de esperas.
export function anotarLlegada({ toast, mutate, data, kind, id, fecha }) {
  const actividad = (kind === 'macro' ? data.macros : data.micros).find((item) => item.id === id);
  if (!actividad?.espera) return;
  const { abierta, de } = actividad.espera;
  aplicarConDeshacer({
    toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'espera-llego',
    cambio: mut.llegoLaRespuesta({ kind, id, ...(fecha ? { fecha } : {}) }),
    mensaje: abierta ? `"${actividad.nombre}" ya tiene fecha` : `Llegó la respuesta${de ? ` de ${de}` : ''}: "${actividad.nombre}" sigue su curso`,
  });
}

// Marcar realizada, reabrir o cambiar el estado de una macro o micro (U6):
// cambios de un clic sin confirmación, así que dejan aviso y Deshacer.
export function accionesRealizacion({ toast, mutate, data }) {
  const nombre = ({ kind, id }) => (kind === 'macro' ? data.macros : data.micros).find((item) => item.id === id)?.nombre ?? 'La actividad';
  // El aviso solo dice que cambió lo que de verdad cambia: una regla (un
  // entregable abierto, una aprobación que falta) puede no dejar cerrarla.
  const con = (cambio, mensaje, acciones = []) => (cambio(data) === data
    ? toast({ body: 'No se guardó el cambio. Revisa en su detalle qué falta.', uniqueID: 'realizacion', autoHideDuration: DURACION_AVISO })
    : aplicarConDeshacer({ toast, mutate, cambio, mensaje, acciones, uniqueID: 'realizacion' }));
  return {
    // De un toque queda a nombre de su responsable: el aviso lo dice y deja
    // corregir quién o qué día.
    confirmar: (registro, { aNombreDe = null, alCorregir = null } = {}) => con(
      mut.confirmarActividadRealizada(registro),
      `"${nombre(registro)}" quedó hecha${aNombreDe ? ` por ${aNombreDe}` : ''}`,
      alCorregir ? [{ label: 'Cambiar', onClick: alCorregir }] : [],
    ),
    reabrir: (registro) => con(mut.reabrirActividadRealizada(registro), `"${nombre(registro)}" se reabrió`),
    cambiarEstado: (registro) => con(mut.cambiarEstadoActividadAbierta(registro), `"${nombre(registro)}" pasó a ${(ESTADO_LABEL[registro.estado] ?? registro.estado).toLocaleLowerCase('es')}`),
  };
}
