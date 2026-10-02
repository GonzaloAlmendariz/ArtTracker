// «Revisar lo acordado» para una entrada de la Bitácora ya guardada (U11b del
// loop de ingreso): lo que una nota suelta dejó por hacer (compromisos, «ya se
// terminó #X», «#X pasa al martes») se marca en la nota y pasa al plan con esa
// nota como origen, igual que al registrar una reunión. Se puede deshacer.
import { useMemo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { hoyISO } from '../../lib/domain.js';
import { DURACION_AVISO } from '../../lib/avisos.js';
import RevisarAcordado from '../gestion/RevisarAcordado.jsx';
import { useRevisarAcordado } from '../gestion/useRevisarAcordado.js';

export default function RevisarEntrada({ data, mutate, entrada, onCerrar }) {
  const toast = useToast();
  const hoy = useMemo(() => hoyISO(), []);
  const notas = useMemo(() => [{ proyectoId: entrada.proyectoId, texto: entrada.texto, fecha: entrada.fecha }], [entrada]);
  const acordado = useRevisarAcordado(data, notas, hoy, entrada.fecha ?? hoy);
  const hayAlgo = acordado.porRevisar > 0;
  const confirmar = () => {
    const [marcada] = acordado.marcar(notas);
    const cambio = acordado.cambioSobreEntrada(entrada, marcada.texto);
    mutate(cambio.aplicar);
    let cerrar = null;
    cerrar = toast({
      body: `Nota revisada${acordado.alPlan}`,
      uniqueID: 'revisar-entrada',
      autoHideDuration: DURACION_AVISO,
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { mutate(cambio.deshacer); cerrar?.(); }} />,
    });
    onCerrar();
  };
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader title="Revisar lo acordado" subtitle="Marca lo que va al plan y ajústalo" onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo">
        {hayAlgo ? (
          <RevisarAcordado
            data={data}
            propuestas={acordado.propuestas}
            marcadas={acordado.marcadas}
            onAlternar={acordado.alternar}
            onAjustar={acordado.ajustar}
            lineas={acordado.lineas}
            onDestino={acordado.cambiarDestino}
            onEfecto={acordado.alternarEfecto}
            todasMarcadas={acordado.todasMarcadas}
            onAlternarTodas={acordado.alternarTodas}
            sinTitulo
          />
        ) : (
          <p className="panel-hint">Esta nota no tiene compromisos ni cambios para el plan.</p>
        )}
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={acordado.aCrear.length ? `Guardar y agregar ${acordado.aCrear.length} al plan` : 'Guardar'} variant="primary" isDisabled={!hayAlgo} onClick={confirmar} />
        </div>
      </div>
    </Dialog>
  );
}
