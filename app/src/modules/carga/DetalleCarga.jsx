// El detalle de una persona en una semana: cuánto tiene, qué días se cargan más
// y qué actividades son, sobre los mismos días. Tocar una la abre en el Plan.
import { useRef, useState } from 'react';
import CarrilSemana, { conAusencias, diasDe, DiasSemana } from '../../components/CarrilSemana.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { Cambio } from '../../components/Piezas.jsx';
import { diasSinVenir, horasADias, horasPorDia, leerDisponibilidadSemanal } from '../../lib/availability.js';
import { capacidadDisponibleDias, cargaPorDia, nivelCargaDiaria } from '../../lib/capacity-planning.js';
import { carrilesDeSemana, conEntregas, cruzaSemana } from '../../lib/carriles-semana.js';
import { addDays, feriadosSet, fmtCorto, hoyISO, lunesDe, matrizCarga } from '../../lib/domain.js';
import { actividadesAbiertasDe, sinAtrasosRepetidos, sinTerminarDe } from '../../lib/equipo-semanas.js';
import { IconAlerta } from '../../lib/icons.js';
import { useRelevo } from '../../lib/use-relevo.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { enDias, fmtDias, QuienEs } from '../equipo/piezas-equipo.jsx';
import Ausencia from './Ausencia.jsx';
import QuienLaToma, { SobraBoton } from '../equipo/QuienLaToma.jsx';

const NIVEL = { 3: 'Alta', 4: 'Crítica' };

// Quien no está esa semana no tiene días que repartir: se ve qué pasa con lo suyo.
export default function DetalleCarga(props) {
  const { persona, celda, todo, mutate } = props;
  return celda.ausencia && todo ? <Ausencia key={`${persona.id}:${celda.ausencia.inicio}`} data={todo} persona={persona} semana={celda.semana} mutate={mutate} /> : <SemanaDePersona {...props} />;
}

function SemanaDePersona({ data, persona, celda, ajustes, onNiveles, todo = null, mutate = null }) {
  const { semana, dias, capacidad, deMas, partes, queda = false } = celda;
  const [tomaDe, setTomaDe] = useState(null);
  const preguntando = tomaDe === `${persona.id}:${semana}`;
  const montada = useMontadoAlSalir(preguntando, 200);
  // Otra semana de la misma persona: solo cambia lo que cambia. Otra persona, un relevo.
  const caja = useRef(null);
  useRelevo(caja, persona.id);
  const [verComo, setVerComo] = useState(false);
  const hoy = hoyISO();
  // La semana completa, contando los días que ya pasaron.
  const entera = queda && { dias: matrizCarga(data, [semana]).get(semana)?.get(persona.id)?.dias ?? 0, capacidad: capacidadDisponibleDias(data, persona.id, semana) };
  const libre = Math.round((capacidad - dias) * 10) / 10;
  const feriados = feriadosSet(data);
  // Lo atrasado sin terminar solo se muestra en la semana en curso.
  const actividades = sinAtrasosRepetidos(actividadesAbiertasDe(data, persona.id), hoy)
    .filter((x) => (semana === lunesDe(hoy) ? x.inicio <= addDays(semana, 6) : cruzaSemana(x, semana)));
  // Desde cuándo un día va cargado de más: los límites de "Definir niveles".
  // Suma igual que la cifra de la semana: medio día de esfuerzo pesa medio día.
  const porDia = cargaPorDia(data, persona.id, semana);
  const jornada = horasPorDia(data, persona.id, semana, feriados);
  const columnas = conAusencias(diasDe(semana, hoy, feriados), diasSinVenir(data, persona.id, semana)).map((d) => {
    const nivel = nivelCargaDiaria(porDia.get(d.dia) ?? 0, horasADias(jornada.get(d.dia)), ajustes);
    return { ...d, nivel };
  });
  // Si todos los días van igual, ya lo dice la cifra de arriba.
  const parejo = new Set(columnas.filter((d) => !d.feriado && !d.ausente).map((d) => d.nivel)).size <= 1;
  const conNivel = parejo ? columnas.map((d) => ({ ...d, nivel: undefined })) : columnas.map((d) => ({ ...d, cuenta: NIVEL[d.nivel] }));
  const sinTerminar = semana === lunesDe(hoy) ? sinTerminarDe(actividades, hoy, feriados).total : 0;
  const grupos = conEntregas(carrilesDeSemana(actividades, { lunes: semana, hoy }), data, persona.id, semana);
  const motivo = leerDisponibilidadSemanal(data.disponibilidades, persona.id, semana)?.motivo;
  return (
    <div className="carga-detalle" ref={caja}>
      <header>
        <QuienEs persona={persona} detalle={`${fmtCorto(semana)} al ${fmtCorto(addDays(semana, 4))}`} />
        <span className="carga-detalle-dias tnum">{queda && (dias === 1 ? 'Queda ' : 'Quedan ')}<strong>{fmtDias(dias)}</strong> {enDias(capacidad, queda)}</span>
        {deMas > 0 && mutate ? <SobraBoton abierto={preguntando} onClick={() => setTomaDe(preguntando ? null : `${persona.id}:${semana}`)}>{fmtDias(deMas)} de más</SobraBoton>
          : deMas > 0 ? <Cambio tono="danger">{`${fmtDias(deMas)} de más`}</Cambio>
          : sinTerminar > 0 ? <Cambio tono="warn" Icon={IconAlerta}>{`${sinTerminar} sin terminar`}</Cambio>
          : capacidad === 0 ? <Cambio>{queda ? 'Semana terminada' : 'No trabaja'}</Cambio>
          : libre > 0 ? <Cambio tono="ok">{`${fmtDias(libre)} ${libre === 1 ? 'libre' : 'libres'}`}</Cambio> : <Cambio>Completa</Cambio>}
        {queda && <span className="carga-detalle-dias carga-detalle-entera tnum">Toda la semana: {fmtDias(entera.dias)} de {fmtDias(entera.capacidad)} días</span>}
        {motivo && <span className="carga-detalle-motivo">{motivo}</span>}
        <MedidorCarga partes={partes} dias={dias} capacidad={capacidad} />
      </header>
      {montada && <QuienLaToma key={`${persona.id}:${semana}`} data={todo} persona={persona} semana={semana} mutate={mutate} onCerrar={() => setTomaDe(null)} sale={!preguntando} />}
      {grupos.length > 0 ? (
        <div className="carga-detalle-semana">
          <DiasSemana dias={conNivel} />
          <CarrilSemana key={persona.id} grupos={grupos} persona={persona} dias={columnas} />
        </div>
      ) : <p className="carga-detalle-vacio">Sin actividades esta semana</p>}
      <footer>
        <details onToggle={(e) => setVerComo(e.currentTarget.open)}>
          <summary>Método de cálculo</summary>
          {verComo && <p>Cada actividad suma sus días de trabajo según su esfuerzo: 5 de 10 cuenta como un día por día. Desde el martes se cuentan solo los días que quedan. Los feriados, los días que no trabaja y lo que espera a otra persona no suman. Solo se mide el Equipo cuantitativo.</p>}
        </details>
        <button type="button" className="btn-quiet" onClick={onNiveles}>Definir niveles</button>
      </footer>
    </div>
  );
}
