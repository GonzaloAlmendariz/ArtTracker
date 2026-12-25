// La próxima entrega y la fecha final, arriba en el Resumen: quién tiene la
// entrega y en qué paso va, cuántos días de trabajo faltan y si cae en feriado.
// Mientras se escribe una nota o se miran fechas nuevas, `ensayo` las muestra.
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, Progress } from '../../components/ui.jsx';
import { CambioDeDias, Destacado } from '../../components/Piezas.jsx';
import { contar, diffDays, entregableCerrado, fmtCorto } from '../../lib/domain.js';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { IconAusencia } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { entregableVencido, faseSinAtraso } from '../../lib/revision.js';
import { diaSinTrabajo, plazoEnDiasDeTrabajo, turnoDeEntrega } from '../../lib/turno-de-entrega.js';

const CTX = { canal: 'interfaz' };

function ProximaEntrega({ data, proyecto, ensayo, hoy, puedeMover, mutate, onNavegar }) {
  const toast = useToast();
  const entrega = [...proyecto.entregables].sort((a, b) => a.fecha.localeCompare(b.fecha))
    .find((e) => !entregableCerrado(e) && !e.noAplica && !e.porDefinir);
  if (!entrega) return null;
  const ahora = ensayo?.proyectos.find((p) => p.id === proyecto.id)?.entregables.find((e) => e.id === entrega.id) ?? entrega;
  const feriado = diaSinTrabajo(data, ahora.fecha, hoy);
  const turno = turnoDeEntrega(data, proyecto, entrega);
  const pedidos = feriado && [{ op: 'entregable.mover_fecha', args: { proyectoId: proyecto.id, entregableId: entrega.id, fecha: feriado.pasarA, motivo: `El ${fmtCorto(ahora.fecha)} no se trabaja` } }];
  const sePuede = puedeMover && !ensayo && feriado && aplicarLote(data, pedidos, CTX).ok;
  const pasar = () => aplicarConDeshacer({
    toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'entrega-en-feriado', mensaje: `"${entrega.nombre}" pasó al ${fmtCorto(feriado.pasarA)}`,
    cambio: (d) => { const lote = aplicarLote(d, pedidos, CTX); return lote.ok ? lote.datos : d; },
  });
  return (
    <Destacado etiqueta="Próxima entrega" valor={conDia(deIso(ahora.fecha))} tono={entregableVencido(entrega, hoy) ? 'danger' : undefined} className="ficha-dato-entrega">
      <small className="tnum">{faseSinAtraso(entrega, hoy) ?? plazoEnDiasDeTrabajo(data, hoy, ahora.fecha)}</small>
      {ahora.fecha !== entrega.fecha && <CambioDeDias dias={diffDays(entrega.fecha, ahora.fecha)} />}
      {feriado && (
        <span className="ficha-dato-feriado">
          <span className="chip chip--warn"><IconAusencia aria-hidden="true" />{feriado.nombre}</span>
          {sePuede && <button type="button" className="btn-ghost tnum" onClick={pasar}>Pasar al {conDia(deIso(feriado.pasarA))}</button>}
        </span>
      )}
      <button type="button" className="ficha-dato-nombre" onClick={() => onNavegar(`insumos-entregables?entregable=${encodeURIComponent(entrega.id)}`)}>{entrega.nombre}</button>
      {turno.length > 0 && (
        <ul className="ficha-dato-turno" aria-label="Responsable actual">
          {turno.map((t) => (
            <li key={t.id}>{t.persona && <Avatar resp={t.persona} title={t.persona.nombre} />}
              <span>{t.que}{t.fecha && <span className="tnum">, {t.fecha === hoy ? 'hoy' : fmtCorto(t.fecha)}</span>}</span></li>
          ))}
        </ul>
      )}
    </Destacado>
  );
}

// `union`: lo que devuelve fechaFinalConEntrega. `delEquipo`: solo la fecha
// final; la próxima entrega suele ser de otra persona y lo suyo ya va en "Tu parte".
export default function FechasDeCabecera({ data, proyecto, ensayo, hoy, finalizado, esLectura, delEquipo, avance, union, alMoverFinal, mutate, onNavegar }) {
  const coordina = !esLectura && !delEquipo;
  return (
    <>
      {!finalizado && !delEquipo && <ProximaEntrega data={data} proyecto={proyecto} ensayo={ensayo} hoy={hoy} puedeMover={coordina} mutate={mutate} onNavegar={onNavegar} />}
      {proyecto.deadline && (
        <Destacado etiqueta={proyecto.confianzaFin === 'confirmada' ? 'Fecha final' : 'Fecha final estimada'} valor={conDia(deIso(proyecto.deadline))}
          tono={!finalizado && proyecto.deadline < hoy ? 'danger' : undefined}>
          {!finalizado && <small className="tnum">{plazoEnDiasDeTrabajo(data, hoy, proyecto.deadline)}</small>}
          {union && (
            <span className="ficha-dato-union" data-tono={union.relacion === 'despues' ? 'aviso' : undefined}>
              {union.relacion === 'junto' ? 'Con la última entrega'
                : union.relacion === 'antes' ? `${contar(union.dias, 'día de trabajo', 'días de trabajo')} después de la última entrega`
                  : `La última entrega es el ${fmtCorto(union.fecha)}`}
              {union.relacion === 'despues' && coordina && <button type="button" className="btn-ghost" onClick={alMoverFinal}>Mover al {fmtCorto(union.fecha)}</button>}
            </span>
          )}
          {avance > 0 && <span className="ficha-dato-avance"><Progress pct={avance} /><span className="tnum">{avance} % de avance</span></span>}
        </Destacado>
      )}
    </>
  );
}
