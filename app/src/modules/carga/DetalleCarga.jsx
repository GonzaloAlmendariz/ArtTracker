// El detalle de una persona en una semana: cuánto tiene, qué días se cargan más
// y qué actividades son, sobre los mismos días. Tocar una la abre en el Plan.
import { useRef, useState } from 'react';
import CarrilSemana, { diasDe, DiasSemana } from '../../components/CarrilSemana.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { Cambio } from '../../components/Piezas.jsx';
import { horasADias, horasEnSemana, leerDisponibilidadSemanal } from '../../lib/availability.js';
import { cargaPorDia, nivelCargaDiaria } from '../../lib/capacity-planning.js';
import { carrilesDeSemana, conEntregas, cruzaSemana } from '../../lib/carriles-semana.js';
import { addDays, feriadosSet, fmtCorto, hoyISO, lunesDe } from '../../lib/domain.js';
import { actividadesAbiertasDe, sinTerminarDe } from '../../lib/equipo-semanas.js';
import { IconAlerta } from '../../lib/icons.js';
import { useRelevo } from '../../lib/use-relevo.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { fmtDias, QuienEs } from '../equipo/piezas-equipo.jsx';
import QuienLaToma, { SobraBoton } from '../equipo/QuienLaToma.jsx';

const NIVEL = { 3: 'Alta', 4: 'Crítica' };

export default function DetalleCarga({ data, persona, celda, ajustes, onNiveles, todo = null, mutate = null }) {
  const { semana, dias, capacidad, deMas, partes } = celda;
  const [tomaDe, setTomaDe] = useState(null);
  const preguntando = tomaDe === `${persona.id}:${semana}`;
  const montada = useMontadoAlSalir(preguntando, 200);
  // Otra semana de la misma persona: solo cambia lo que cambia. Otra persona, un relevo.
  const caja = useRef(null);
  useRelevo(caja, persona.id);
  const [verComo, setVerComo] = useState(false);
  const hoy = hoyISO();
  const libre = Math.round((capacidad - dias) * 10) / 10;
  const feriados = feriadosSet(data);
  // Lo atrasado sin terminar solo se muestra en la semana en curso.
  const actividades = actividadesAbiertasDe(data, persona.id)
    .filter((x) => (semana === lunesDe(hoy) ? x.inicio <= addDays(semana, 6) : cruzaSemana(x, semana)));
  // Desde cuándo un día va cargado de más: los límites de "Definir niveles".
  // Suma igual que la cifra de la semana: medio día de esfuerzo pesa medio día.
  const porDia = cargaPorDia(data, persona.id, semana);
  const porJornada = horasADias(horasEnSemana(data, persona.id, semana)) / 5;
  const columnas = diasDe(semana, hoy, feriados).map((d) => {
    const nivel = nivelCargaDiaria(porDia.get(d.dia) ?? 0, porJornada, ajustes);
    return { ...d, nivel };
  });
  // Si todos los días van igual, ya lo dice la cifra de arriba.
  const parejo = new Set(columnas.filter((d) => !d.feriado).map((d) => d.nivel)).size <= 1;
  const conNivel = parejo ? columnas.map((d) => ({ ...d, nivel: undefined })) : columnas.map((d) => ({ ...d, cuenta: NIVEL[d.nivel] }));
  const sinTerminar = semana === lunesDe(hoy) ? sinTerminarDe(actividades, hoy, feriados).total : 0;
  const grupos = conEntregas(carrilesDeSemana(actividades, { lunes: semana, hoy }), data, persona.id, semana);
  const motivo = leerDisponibilidadSemanal(data.disponibilidades, persona.id, semana)?.motivo;
  return (
    <div className="carga-detalle" ref={caja}>
      <header>
        <QuienEs persona={persona} detalle={`${fmtCorto(semana)} al ${fmtCorto(addDays(semana, 4))}`} />
        <span className="carga-detalle-dias tnum"><strong>{fmtDias(dias)}</strong> de {fmtDias(capacidad)} días</span>
        {deMas > 0 && mutate ? <SobraBoton abierto={preguntando} onClick={() => setTomaDe(preguntando ? null : `${persona.id}:${semana}`)}>{fmtDias(deMas)} de más</SobraBoton>
          : deMas > 0 ? <Cambio tono="danger">{`${fmtDias(deMas)} de más`}</Cambio>
          : sinTerminar > 0 ? <Cambio tono="warn" Icon={IconAlerta}>{`${sinTerminar} sin terminar`}</Cambio>
          : capacidad === 0 ? <Cambio>No trabaja</Cambio>
          : libre > 0 ? <Cambio tono="ok">{`${fmtDias(libre)} ${libre === 1 ? 'libre' : 'libres'}`}</Cambio> : <Cambio>Completa</Cambio>}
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
          {verComo && <p>Cada actividad suma sus días de trabajo según su esfuerzo: 5 de 10 cuenta como un día por día. Los feriados y lo que espera a otra persona no suman. Solo se mide el Equipo cuantitativo.</p>}
        </details>
        <button type="button" className="btn-quiet" onClick={onNiveles}>Definir niveles</button>
      </footer>
    </div>
  );
}
