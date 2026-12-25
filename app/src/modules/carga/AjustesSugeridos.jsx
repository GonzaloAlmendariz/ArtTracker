// Reducir sobrecarga: cambios posibles con el plan de hoy. Tocar uno lo muestra
// en el gráfico de al lado, con "Dejar" y "Mover" en la misma tarjeta; donde el
// gráfico queda lejos, la tarjeta trae sus semanas. Nada cambia hasta "Mover".
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { AntesAhora, Cambio } from '../../components/Piezas.jsx';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { IconCronograma, IconEquipo, IconHistorial } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { fmtDias } from '../equipo/piezas-equipo.jsx';

const enLista = (nombres) => (nombres.length > 3 ? `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más` : nombres.join(', ').replace(/, ([^,]*)$/, ' y $1'));
const rango = ({ inicio, fin }) => `${fmtCorto(inicio)} al ${fmtCorto(fin)}`;

// Los días de cada semana que cambia, por persona.
function SemanasQueCambian({ filas }) {
  const cambian = filas.flatMap((f) => {
    const celdas = f.celdas.filter((c) => c.antes !== undefined);
    return celdas.length ? [{ persona: f.persona, celdas }] : [];
  });
  return (
    <div className="carga-ajuste-semanas">
      {cambian.map(({ persona, celdas }) => (
        <dl key={persona.id} className="tnum">
          <dt>Días de {persona.nombre}</dt>
          {celdas.map((c) => (
            <dd key={c.semana} data-sobre={c.deMas > 0 ? '' : undefined}><span>{c.queda ? 'Desde hoy' : fmtCorto(c.semana)}</span><AntesAhora antes={fmtDias(c.antes)} ahora={`${fmtDias(c.dias)} de ${fmtDias(c.capacidad)}`} /></dd>
          ))}
        </dl>
      ))}
    </div>
  );
}

function Pie({ s, abierta, filas, onPrever, onAplicar }) {
  const montada = useMontadoAlSalir(abierta, 260);
  return montada && (
    <div className="carga-ajuste-previa" data-sale={abierta ? undefined : ''} inert={!abierta}>
      <div>
        {abierta && <SemanasQueCambian filas={filas} />}
        <div className="carga-ajuste-botones">
          <button type="button" className="btn-ghost" onClick={() => onPrever(null)}>Dejar</button>
          <button type="button" className="btn-cta" onClick={() => onAplicar(s)}>{s.tipoAjuste === 'reasignar' ? `Pasar a ${s.responsableDestinoNombre}` : 'Mover'}</button>
        </div>
      </div>
    </div>
  );
}

// `previa`: la sugerencia que el gráfico muestra; `filas`: las suyas, con `antes`
// en las semanas que cambian.
export default function AjustesSugeridos({ plan, datos, previa, filas, onPrever, sinCarga, mutate }) {
  const toast = useToast();
  const personaDe = (id) => datos.responsables.find((item) => item.id === id);
  const proyectoDe = (id) => datos.proyectos.find((item) => item.id === id);
  const aplicar = (s) => {
    aplicarConDeshacer({
      toast, mutate, cambio: mut.aplicarReprogramacionCarga(s, hoyISO()), uniqueID: 'capacity-reschedule',
      colecciones: ['macros', 'micros', 'proyectos', 'bitacora'],
      mensaje: s.tipoAjuste === 'reasignar'
        ? `"${s.tareaNombre}" pasó a ${s.responsableDestinoNombre}`
        : `"${s.tareaNombre}" pasó al ${rango(s.propuesta)}`,
    });
    onPrever(null);
  };
  if (!plan.sugerencias.length) {
    return (
      <p className="carga-detalle-vacio">{plan.excesoTotal
        ? 'Ningún cambio alivia sin cargar otra semana. Hay que cambiar el alcance o acordar otra fecha con el cliente.'
        : sinCarga ? 'Sin actividades en este periodo' : 'Nadie tiene carga de más'}</p>
    );
  }
  return (
    <ul className="carga-ajustes" onKeyDown={(e) => { if (e.key === 'Escape' && previa) { e.stopPropagation(); onPrever(null); } }}>
      {plan.sugerencias.map((s) => {
        const proyecto = proyectoDe(s.proyectoId);
        const persona = personaDe(s.responsableId)?.nombre ?? 'Responsable';
        const abierta = previa?.id === s.id;
        return (
          <li key={s.id} data-abierta={abierta ? '' : undefined}>
            <button type="button" className="carga-ajuste" aria-expanded={abierta} title={abierta ? undefined : 'Ver el cambio en el gráfico'} onClick={() => onPrever(abierta ? null : s.id)}>
              <small className="carga-ajuste-proyecto">{proyecto && <IconoProyecto proyecto={proyecto} size="micro" />}{proyecto?.nombre ?? s.proyectoCodigo}</small>
              <strong>{s.tareaNombre}</strong>
              {s.tipoAjuste === 'reasignar'
                ? <AntesAhora Icon={IconEquipo} antes={persona} ahora={s.responsableDestinoNombre} />
                : <><AntesAhora Icon={IconCronograma} antes={rango(s.original)} ahora={rango(s.propuesta)} /><small>{persona}</small></>}
              {s.tambien?.length > 0 && <small>Con {s.tambien.length === 1 ? 'su micro' : `sus ${s.tambien.length} micros`}: {enLista(s.tambien.map((x) => x.nombre))}</small>}
              {s.lineaBaseAfectada && <small className="carga-ajuste-base"><IconHistorial aria-hidden="true" /> Cambia fechas del plan aprobado</small>}
              <Cambio tono="ok">{`${fmtDias(s.beneficio)} ${s.beneficio === 1 ? 'día' : 'días'} menos`}</Cambio>
            </button>
            <Pie s={s} abierta={abierta} filas={filas} onPrever={onPrever} onAplicar={aplicar} />
          </li>
        );
      })}
    </ul>
  );
}
