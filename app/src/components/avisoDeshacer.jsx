// Un arrastre deja siempre el mismo retorno (U17): un aviso que dice qué
// cambió y ofrece «Deshacer» durante unos segundos, como en el Plan.
import { isValidElement, useEffect } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { cambioDeshacible } from '../lib/deshacer.js';
import * as mut from '../lib/mutators.js';
import { ESTADO_LABEL } from '../lib/domain.js';
import { DURACION_AVISO } from '../lib/avisos.js';
import { IconDeshacer, IconHecha } from '../lib/icons.js';
import { deshacerUltimo, nombreEn, pideDeshacer, recordarCambio } from '../lib/ultimo-cambio.js';

// `acciones`: botones extra antes de «Deshacer» ({ label, onClick }); el aviso
// se cierra al usarlos. `alDeshacer`: lo que además se devuelve en pantalla (el
// texto de la nota a medio escribir). `alCerrar`: cuando ya no se puede deshacer
// desde el aviso (también se llama tras deshacer).
export function aplicarConDeshacer({ toast, mutate, cambio, siCambioDespues = null, colecciones, mensaje, nombre, uniqueID, acciones = [], alDeshacer = null, alCerrar = null }) {
  const deshacible = cambioDeshacible(cambio, { siCambioDespues, ...(colecciones ? { colecciones } : {}) });
  mutate(deshacible.aplicar);
  avisarConDeshacer({ toast, mensaje, nombre, uniqueID, acciones, alCerrar, deshacer: () => { mutate(deshacible.deshacer); alDeshacer?.(); } });
  return deshacible;
}

// El aviso de un cambio ya hecho. "Deshacer" y ⌘Z hacen lo mismo; con ⌘Z se
// puede también después de que el aviso se cierra, salvo que al cerrarse salga
// algo que ya no vuelve, como un correo (`alCerrar`). `mensaje`: un texto, con
// lo que cambió entre comillas, o { titulo, detalle }.
export function avisarConDeshacer({ toast, deshacer, mensaje, nombre = nombreEn(mensaje), uniqueID, acciones = [], alCerrar = null }) {
  let cerrar = null;
  let olvidar = null;
  const volver = () => { olvidar(); deshacer(); cerrar?.(); };
  olvidar = recordarCambio({ deshacer: volver, nombre, grupo: alCerrar ? uniqueID : null });
  cerrar = toast({
    body: <CuerpoDeAviso Icon={IconHecha} mensaje={mensaje} />,
    uniqueID,
    autoHideDuration: DURACION_AVISO,
    ...(alCerrar ? { onHide: () => { olvidar(); alCerrar(); } } : {}),
    endContent: (
      <span className="aviso-acciones">
        {acciones.map((accion) => (
          <Button key={accion.label} label={accion.label} variant="ghost" size="sm" onClick={() => { cerrar?.(); accion.onClick(); }} />
        ))}
        <Button label="Deshacer" variant="ghost" size="sm" onClick={volver} />
      </span>
    ),
  });
  return cerrar;
}

// Lo que cambió se lee primero, en negrita y sin comillas.
function CuerpoDeAviso({ Icon, mensaje }) {
  if (isValidElement(mensaje)) return mensaje;
  const { titulo, detalle } = typeof mensaje === 'string' ? { titulo: null, detalle: null } : mensaje;
  return (
    <span className="aviso-cuerpo">
      <Icon aria-hidden="true" />
      {titulo
        ? <span><b>{titulo}</b>{detalle && <small>{detalle}</small>}</span>
        : <span>{mensaje.split(/"([^"]+)"/).map((parte, i) => (i % 2 ? <b key={i}>{parte}</b> : parte))}</span>}
    </span>
  );
}

// ⌘Z (Ctrl+Z) en cualquier pantalla. Va una vez, en App.jsx.
export function useDeshacerConTeclado(toast) {
  useEffect(() => {
    const alTeclear = (event) => {
      if (!pideDeshacer(event)) return;
      const cambio = deshacerUltimo();
      if (!cambio) return;
      event.preventDefault();
      if (cambio.callado) return;
      toast({
        body: <CuerpoDeAviso Icon={IconDeshacer} mensaje={cambio.nombre ? { titulo: cambio.nombre, detalle: 'Se deshizo el cambio' } : 'Se deshizo el último cambio'} />,
        uniqueID: 'se-deshizo',
        autoHideDuration: DURACION_AVISO,
      });
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [toast]);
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
