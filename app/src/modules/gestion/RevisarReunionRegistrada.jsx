// «Revisar lo acordado» para una reunión ya registrada (U3 del plan de notas):
// las notas escritas en prosa antes de esta función (o sin pasar por el paso
// de revisión) también pueden dejar sus compromisos a la vista. Mismo lector y
// mismas marcas que al registrar; aquí no se agrega nada al plan. Se puede
// deshacer.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { accionesDeNota } from '../../lib/bitacora-format.js';
import { lineasParaSeguir, notasConMarcas } from '../../lib/marcas-de-nota.js';
import { DURACION_AVISO } from '../../lib/avisos.js';
import { hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { ParaSeguir } from './RevisarAcordado.jsx';

// Las notas de una sesión con el id de su proyecto como clave de fila.
const comoNotas = (sesion) => sesion.notas.map((nota) => ({ proyectoId: nota.proyectoId, texto: nota.texto, id: nota.id }));

export function lineasDeSesion(data, sesion) {
  return lineasParaSeguir(comoNotas(sesion), { acciones: accionesDeNota(data) })
    .map((linea) => (linea.destino === 'plan' ? { ...linea, destino: 'compromiso' } : linea));
}

export default function RevisarReunionRegistrada({ data, mutate, sesion, onCerrar }) {
  const toast = useToast();
  const [elegidos, setElegidos] = useState({});
  const lineas = useMemo(
    () => lineasDeSesion(data, sesion).map((linea) => ({ ...linea, destino: elegidos[linea.id] ?? linea.destino })),
    [data, sesion, elegidos],
  );
  const aMarcar = lineas.filter((linea) => linea.destino !== 'nada');
  const confirmar = () => {
    const notas = comoNotas(sesion);
    const marcadas = notasConMarcas(notas, new Map(aMarcar.map((linea) => [linea.id, linea.destino])), { hoy: hoyISO() });
    const cambios = marcadas.filter((nota, i) => nota.texto !== notas[i].texto);
    const antes = new Map(notas.map((nota) => [nota.id, nota.texto]));
    mutate((d) => cambios.reduce((acc, nota) => mut.updEntrada(nota.id, { texto: nota.texto })(acc), d));
    let cerrar = null;
    cerrar = toast({
      body: `${aMarcar.length} ${aMarcar.length === 1 ? 'línea marcada' : 'líneas marcadas'} en la reunión del ${sesion.fecha.split('-').reverse().slice(0, 2).join('/')}`,
      uniqueID: 'revisar-registrada',
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate((d) => cambios.reduce((acc, nota) => mut.updEntrada(nota.id, { texto: antes.get(nota.id) })(acc), d));
          cerrar?.();
        }} />
      ),
    });
    onCerrar();
  };
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title="Revisar lo acordado"
        subtitle="Confirma qué es cada línea de esta reunión; el texto de las notas no cambia, solo se marca."
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo">
        <ParaSeguir data={data} lineas={lineas} onDestino={(id, destino) => setElegidos((actual) => ({ ...actual, [id]: destino }))} sinPlan />
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={aMarcar.length ? `Marcar ${aMarcar.length} ${aMarcar.length === 1 ? 'línea' : 'líneas'}` : 'Nada que marcar'} variant="primary" isDisabled={!aMarcar.length} onClick={confirmar} />
        </div>
      </div>
    </Dialog>
  );
}
