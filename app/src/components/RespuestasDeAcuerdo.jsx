// Lo que se responde de un acuerdo que sigue abierto, en su misma línea: en la
// lista de la reunión y en su recorrido.
import { useToast } from '@astryxdesign/core/Toast';
import { respuestaDeAcuerdo } from '../lib/acuerdos-abiertos.js';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { hoyISO } from '../lib/domain.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import SelectorFecha from './SelectorFecha.jsx';

// Lo guarda y deja el aviso con "Deshacer".
export function useResponderAcuerdo({ data, mutate }) {
  const toast = useToast();
  return (punto, como, fecha = null) => {
    const { pedido, dice } = respuestaDeAcuerdo(punto, como, fecha);
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, [pedido], ctx);
    if (!prueba.ok) { toast({ body: prueba.errores?.[0] ?? 'No se pudo guardar', uniqueID: 'acuerdo-no' }); return; }
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, mensaje: dice, uniqueID: 'acuerdo-respondido',
      cambio: (d) => { const r = aplicarLote(d, [pedido], ctx); return r.ok ? r.datos : d; },
    });
  };
}

export default function RespuestasDeAcuerdo({ punto, alResponder }) {
  const de = `: ${punto.texto}`;
  return (
    <div className="lin-respuestas">
      <button type="button" className="lin-accion" aria-label={`Terminado${de}`} onClick={() => alResponder(punto, 'terminado')}>Terminado</button>
      <SelectorFecha className="lin-accion" texto={punto.fecha ? 'Otra fecha' : 'Poner fecha'} etiqueta={punto.texto} valor={null} min={hoyISO()} plazoDe={punto.quienes} onCambio={(fecha) => fecha && alResponder(punto, 'fecha', fecha)} />
      <button type="button" className="lin-accion" aria-label={`Ya no va${de}`} onClick={() => alResponder(punto, 'ya_no_va')}>Ya no va</button>
    </div>
  );
}
