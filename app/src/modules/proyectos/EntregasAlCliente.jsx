// Aviso del Resumen: la entrega al cliente que ya no llega, por qué y cómo
// quedaría el plan. Antes pide marcar, una vez por proyecto, cuáles van al
// cliente (dueño, 24 dic 2026: "Marcarlas una vez por proyecto").
import { useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { fechaDeEntrega, fmtCorto } from '../../lib/domain.js';
import { entregasPorMarcar } from '../../lib/entregas-al-cliente.js';
import { IconEntregable, IconRiesgo } from '../../lib/icons.js';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import './entregas-al-cliente.css';

const CTX = { canal: 'interfaz' };
const conLote = (pedidos) => (d) => { const lote = aplicarLote(d, pedidos, CTX); return lote.ok ? lote.datos : d; };

export function PedirMarca({ proyecto, mutate }) {
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const [elegidas, setElegidas] = useState([]);
  const entregas = entregasPorMarcar(proyecto);
  const alternar = (id) => setElegidas((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const guardar = () => {
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'entregas-al-cliente',
      cambio: conLote([{ op: 'entregable.marcar_al_cliente', args: { proyectoId: proyecto.id, entregableIds: elegidas } }]),
      mensaje: elegidas.length === 0 ? 'Ninguna entrega va al cliente' : elegidas.length === 1 ? '1 entrega va al cliente' : `${elegidas.length} entregas van al cliente`,
    });
    setAbierto(false);
  };
  return (
    <div className="entrega-aviso">
      <IconEntregable aria-hidden="true" />
      <p><strong>Entregas que van al cliente</strong><span>Al marcarlas, se avisa aquí si una se va a atrasar</span></p>
      <span className="entrega-aviso-acciones">
        <button type="button" className="btn-ghost" aria-haspopup="dialog" onClick={() => { setElegidas([]); setAbierto(true); }}>Marcar</button>
      </span>
      {abierto && (
        <Dialog isOpen purpose="form" width="var(--dialog-width-form)" onOpenChange={(si) => !si && setAbierto(false)}>
          <AppDialogHeader title="Entregas que van al cliente" subtitle="Las demás quedan como internas" onClose={() => setAbierto(false)} />
          <div className="astryx-dialog-cuerpo entrega-marcar">
            <ul>
              {entregas.map((e) => (
                <li key={e.id}><label className="fila-tinte">
                  <input type="checkbox" checked={elegidas.includes(e.id)} onChange={() => alternar(e.id)} />
                  <span>{e.nombre}</span>
                  {fechaDeEntrega(e) && <span className="tnum">{fmtCorto(e.fecha)}</span>}
                </label></li>
              ))}
            </ul>
            <footer>
              <button type="button" className="btn-ghost" onClick={() => setAbierto(false)}>Cancelar</button>
              <button type="button" className="btn-cta" onClick={guardar}>{elegidas.length ? 'Guardar' : 'Ninguna va al cliente'}</button>
            </footer>
          </div>
        </Dialog>
      )}
    </div>
  );
}

const porQue = ({ causa }) => (causa.motivo === 'espera'
  ? `Por "${causa.nombre}", que espera una respuesta`
  : `Por "${causa.nombre}", que venció el ${fmtCorto(causa.fin)}`);

// `nuevas`: lo que devuelve fechasNuevas(), o null si no se puede mover desde aquí.
export function EntregaEnRiesgo({ riesgo, nuevas, viendo, alVer, alCancelar, alAbrir, mutate }) {
  const toast = useToast();
  const guardar = () => {
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'entregas-al-cliente',
      cambio: conLote(nuevas.pedidos), mensaje: 'Fechas nuevas guardadas',
    });
    alCancelar();
  };
  const mueve = nuevas?.pedidos.length ?? 0;
  return (
    <div className="entrega-aviso" data-riesgo="" role="status">
      <IconRiesgo aria-hidden="true" />
      <p>
        <strong>{riesgo.nombre}</strong>
        <span className="entrega-aviso-fecha tnum">Entrega al cliente <s>{fmtCorto(riesgo.fecha)}</s> <b>{fmtCorto(riesgo.probable)}</b>, {riesgo.tarde} {riesgo.tarde === 1 ? 'día hábil' : 'días hábiles'} después</span>
        <span>{viendo
          ? `${mueve === 1 ? 'Se mueve 1 actividad' : `Se mueven ${mueve} actividades`}${nuevas.acordadas ? '. Lo acordado con el cliente no se mueve' : ''}`
          : `${porQue(riesgo)}${riesgo.cuantas > 1 ? `. ${riesgo.cuantas === 2 ? 'Otra entrega también se atrasa' : `Otras ${riesgo.cuantas - 1} entregas también se atrasan`}` : ''}`}</span>
      </p>
      <span className="entrega-aviso-acciones">
        {viendo ? <>
          <button type="button" className="btn-ghost" onClick={alCancelar}>Cancelar</button>
          <button type="button" className="btn-cta" onClick={guardar}>Guardar fechas</button>
        </> : nuevas ? <button type="button" className="btn-ghost" onClick={alVer}>Ver las fechas nuevas</button>
          : <button type="button" className="btn-ghost" onClick={alAbrir}>Ver en el cronograma</button>}
      </span>
    </div>
  );
}
