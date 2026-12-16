// Borrador del reporte de avance al cliente (tanda 7): coordinación lo abre
// desde «Lo que entregamos», lo revisa, lo edita y lo copia a su correo. La
// app nunca le escribe al cliente y el borrador no se guarda: se arma de
// nuevo cada vez con lo registrado (lib/reporte-cliente.js).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { addDays, hoyISO } from '../../lib/domain.js';
import { reporteCliente, semanaDelReporte, semanaEnPalabras } from '../../lib/reporte-cliente.js';
import './reporte-cliente.css';

export default function ReporteCliente({ data, proyecto, onCerrar }) {
  const toast = useToast();
  const base = useMemo(() => semanaDelReporte(data, hoyISO()), [data]);
  const [semanas, setSemanas] = useState(0); // 0 = la del próximo reporte; -1 = la anterior
  const semana = useMemo(() => {
    const hasta = addDays(base.hasta, semanas * 7);
    return { ...base, fecha: hasta, hasta, desde: addDays(hasta, -6) };
  }, [base, semanas]);
  const borrador = useMemo(() => reporteCliente(data, proyecto.id, { semana }), [data, proyecto.id, semana]);
  const [editado, setEditado] = useState(null); // { clave, texto }
  const clave = `${semana.hasta}`;
  const texto = editado?.clave === clave ? editado.texto : borrador?.texto ?? '';

  const copiar = async (valor, que) => {
    try {
      await navigator.clipboard.writeText(valor);
      toast({ body: `${que} copiado. Pégalo en tu correo.`, uniqueID: 'reporte-cliente' });
    } catch {
      toast({ body: 'No se pudo copiar. Selecciona el texto y cópialo a mano.', uniqueID: 'reporte-cliente' });
    }
  };

  if (!borrador) return null;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader
        title="Reporte de avance al cliente"
        subtitle={`${proyecto.nombre}: borrador para copiar a tu correo`}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack reporte-cliente">
        <span className="reporte-cliente-semana" role="group" aria-label="Semana del reporte">
          <Button label="Semana anterior" variant="ghost" size="sm" onClick={() => setSemanas((n) => n - 1)} />
          <strong>{`Semana ${semanaEnPalabras(semana.desde, semana.hasta)}`}</strong>
          <Button label="Semana siguiente" variant="ghost" size="sm" isDisabled={semanas >= 0} onClick={() => setSemanas((n) => Math.min(0, n + 1))} />
        </span>
        <span className="reporte-cliente-asunto">
          <span>
            <small>Asunto</small>
            <span>{borrador.asunto}</span>
          </span>
          <Button label="Copiar asunto" variant="ghost" size="sm" onClick={() => copiar(borrador.asunto, 'Asunto')} />
        </span>
        <TextArea
          label="Borrador"
          description="Lleva lo que el cliente puede leer: campo, entregas con su fecha comprometida, cambios acordados y lo que necesitamos de su parte. El tono y el cierre se cambian en Ajustes del espacio."
          value={texto}
          rows={16}
          onChange={(valor) => setEditado({ clave, texto: valor })}
        />
        <div className="dialog-actions">
          {editado?.clave === clave && <Button label="Volver al borrador original" variant="ghost" onClick={() => setEditado(null)} />}
          <Button label="Cerrar" variant="ghost" onClick={onCerrar} />
          <Button label="Copiar" variant="primary" onClick={() => copiar(texto, 'Borrador')} />
        </div>
      </div>
    </Dialog>
  );
}
