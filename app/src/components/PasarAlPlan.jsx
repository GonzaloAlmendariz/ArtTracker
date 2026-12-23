// «Pasar al plan» para un compromiso de una nota, desde donde se lo vea
// (U11 del loop de ingreso): la Bitácora, Esperas. La propuesta es la misma
// de «Revisar lo acordado»: nombre limpio y editable, macro nueva o micro
// dentro de una macro, y si nace con su entregable; crearla deja Deshacer.
// Sin quién ni cuándo en la línea, no hay propuesta y el botón no aparece.
import { useMemo, useState } from 'react';
import { Switch } from '@astryxdesign/core/Switch';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import { pasarCompromisoAlPlan, propuestaParaCompromiso } from '../lib/acordado.js';
import { IconCronograma } from '../lib/icons.js';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import PanelNombrar from './PanelNombrar.jsx';
import { MenuDestino, ajusteDeDestino } from './DestinoDelPlan.jsx';
import SelectorAvanceDe from './SelectorAvanceDe.jsx';
import './pasar-al-plan.css';

// `alCerrar`: se abre desde un menú, así que empieza con el panel a la vista y
// avisa al terminar.
export default function PasarAlPlan({ data, mutate, compromiso, alCerrar = null }) {
  const toast = useToast();
  const hoy = hoyISO();
  const inicial = useMemo(
    () => propuestaParaCompromiso(data, { entradaId: compromiso.entradaId, linea: compromiso.linea }, hoy),
    [data, compromiso.entradaId, compromiso.linea, hoy],
  );
  const [abierto, setAbierto] = useState(Boolean(alCerrar));
  const [ajustes, setAjustes] = useState({});
  const cerrar = () => { setAbierto(false); setAjustes({}); alCerrar?.(); };
  if (!inicial) return null;
  const propuesta = { ...inicial, ...ajustes };
  const conEntregable = propuesta.conEntregable !== false;
  const persona = (id) => (data.responsables ?? []).find((item) => item.id === id)?.nombre;
  const describir = (actual) => {
    const cuando = actual.tipo === 'micro'
      ? `Para el ${fmtCorto(actual.fin)}`
      : `Del ${fmtCorto(actual.inicio)} al ${fmtCorto(actual.fin)}`;
    return `${cuando}${persona(actual.responsableId) ? `, a cargo de ${persona(actual.responsableId)}` : ''}.`;
  };
  if (!abierto) {
    return (
      <button type="button" className="pasar-al-plan" onClick={() => setAbierto(true)}>
        <IconCronograma aria-hidden="true" /> Pasar al plan
      </button>
    );
  }
  return (
    <PanelNombrar
      etiqueta="Nombre en el plan"
      nombreInicial={inicial.nombre}
      detalle={describir(propuesta)}
      textoConfirmar="Crear en el plan"
      ariaLabel={`Pasar al plan: ${inicial.nombre}`}
      onConfirmar={(nombre) => {
        const final = { ...propuesta, nombre };
        aplicarConDeshacer({
          toast, mutate, cambio: pasarCompromisoAlPlan(data, compromiso, final), colecciones: ['macros', 'micros', 'proyectos'],
          mensaje: `"${final.nombre}" pasó al plan como ${final.tipo}${final.conEntregable !== false ? ', con su entregable' : ''}`,
          uniqueID: 'acuerdo-al-plan',
        });
        cerrar();
      }}
      onCancelar={cerrar}
    >
      <span className="pasar-al-plan-opciones fila-controles">
        <MenuDestino
          data={data}
          propuesta={propuesta}
          onCambiar={(valor) => setAjustes((previos) => ({ ...previos, ...ajusteDeDestino(data, propuesta, valor, hoy) }))}
        />
        <span className="fila-control-interruptor">
          <Switch
            label="Con entregable para tu revisión"
            value={conEntregable}
            onChange={(valor) => setAjustes((previos) => ({ ...previos, conEntregable: valor }))}
          />
        </span>
        {conEntregable && (
          <span className="fila-control-selector">
            <SelectorAvanceDe
              enFila
              proyecto={(data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)}
              valor={propuesta.avanceDe}
              onCambio={(avanceDe) => setAjustes((previos) => ({ ...previos, avanceDe }))}
            />
          </span>
        )}
      </span>
    </PanelNombrar>
  );
}
