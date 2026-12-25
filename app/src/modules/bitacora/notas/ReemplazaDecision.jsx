// "Antes": la decisión que esta deja sin efecto. Se elige entre las vigentes del
// proyecto y se puede separar; la anterior sigue en su día.
import { useMemo } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../../components/avisoDeshacer.jsx';
import { comoFrase, decisionesPorReemplazar } from '../../../lib/decisiones.js';
import { conDia, corta, deIso } from '../../../lib/notas-plan/dias.js';
import { aplicarLote } from '../../../lib/operaciones/index.js';

const CTX = { canal: 'interfaz' };
const otrasDe = (data, item) => decisionesPorReemplazar(data, { proyectoId: item.proyectoId, fecha: item.fecha, entradaId: item.entradaId });
export const sePuedeReemplazar = (data, item, nota) => Boolean(nota && item.proyectoId && item.origen !== 'acta' && otrasDe(data, item).length);

// Unir o separar, con Deshacer. Separar se pide desde el menú de la decisión.
export function useReemplazo({ data, mutate, item }) {
  const toast = useToast();
  const pedir = (op, args, mensaje) => {
    const pedidos = [{ op, args: { entradaId: item.entradaId, ...args } }];
    const prueba = aplicarLote(data, pedidos, CTX);
    if (!prueba.ok) { toast({ body: prueba.errores?.[0] ?? 'No se pudo guardar', uniqueID: 'decision-no' }); return; }
    aplicarConDeshacer({ toast, mutate, cambio: (d) => { const r = aplicarLote(d, pedidos, CTX); return r.ok ? r.datos : d; }, colecciones: ['bitacora'], mensaje, uniqueID: 'decision-reemplazada' });
  };
  return {
    reemplazar: (anteriorId) => pedir('decision.reemplazar', { decision: item.texto, anteriorId }, 'Decisión reemplazada'),
    separar: () => pedir('decision.separar', { decision: item.antes.decision }, 'Decisiones separadas'),
  };
}

export default function ReemplazaDecision({ data, item, eligiendo, alElegir, alListo }) {
  const otras = useMemo(() => (eligiendo ? otrasDe(data, item) : []), [eligiendo, data, item]);
  if (item.antes) {
    return (
      <div className="nt-antes">
        <span>Antes</span><s>{comoFrase(item.antes.texto)}</s><time dateTime={item.antes.fecha}>{conDia(deIso(item.antes.fecha))}</time>
      </div>
    );
  }
  if (!eligiendo) return null;
  return (
    <span className="nt-cambia">
      <span className="nt-cambia-rotulo">Reemplaza a</span>
      <label className="nt-ligar">
        <span className="sr-only">Decisión anterior</span>
        <select value="" autoFocus onChange={(e) => { alElegir(e.target.value); alListo(); }}>
          <option value="">Elegir la anterior</option>
          {otras.map((x) => <option key={x.id} value={x.id}>{`${corta(deIso(x.fecha))}: ${comoFrase(x.texto.length > 90 ? `${x.texto.slice(0, 90)}…` : x.texto)}`}</option>)}
        </select>
      </label>
      <button type="button" className="lin-accion" onClick={alListo}>Cancelar</button>
    </span>
  );
}
