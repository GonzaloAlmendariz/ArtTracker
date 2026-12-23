// El detalle de una persona en una semana: cuánto tiene, qué días se cargan más
// y qué actividades son, sobre los mismos días. Tocar una la abre en el Plan.
import { useState } from 'react';
import CarrilSemana, { diasDe, DiasSemana } from '../../components/CarrilSemana.jsx';
import MedidorCarga from '../../components/MedidorCarga.jsx';
import { Cambio } from '../../components/Piezas.jsx';
import { leerDisponibilidadSemanal } from '../../lib/availability.js';
import { nivelCargaDiaria } from '../../lib/capacity-planning.js';
import { carrilesDeSemana, cruzaSemana } from '../../lib/carriles-semana.js';
import { addDays, feriadosSet, fmtCorto, hoyISO, lunesDe } from '../../lib/domain.js';
import { actividadesAbiertasDe } from '../../lib/equipo-semanas.js';
import { fmtDias, QuienEs } from '../equipo/piezas-equipo.jsx';

const NIVEL = { 3: 'Alta', 4: 'Crítica' };

export default function DetalleCarga({ data, persona, celda, ajustes, onNiveles }) {
  const [verComo, setVerComo] = useState(false);
  const hoy = hoyISO();
  const { semana, dias, capacidad, deMas, partes } = celda;
  const libre = Math.round((capacidad - dias) * 10) / 10;
  const feriados = feriadosSet(data);
  // Lo atrasado sin terminar solo se muestra en la semana en curso.
  const actividades = actividadesAbiertasDe(data, persona.id)
    .filter((x) => (semana === lunesDe(hoy) ? x.inicio <= addDays(semana, 6) : cruzaSemana(x, semana)));
  // Desde cuándo un día va cargado de más: los límites de "Definir niveles".
  const columnas = diasDe(semana, hoy, feriados).map((d) => {
    const cuantas = d.feriado ? 0 : actividades.filter((x) => x.inicio <= d.dia && x.fin >= d.dia).length;
    const nivel = nivelCargaDiaria(cuantas, capacidad / 5, ajustes);
    return { ...d, nivel };
  });
  // Si todos los días van igual, ya lo dice la cifra de arriba.
  const parejo = new Set(columnas.filter((d) => !d.feriado).map((d) => d.nivel)).size <= 1;
  const conNivel = parejo ? columnas.map((d) => ({ ...d, nivel: undefined })) : columnas.map((d) => ({ ...d, cuenta: NIVEL[d.nivel] }));
  const motivo = leerDisponibilidadSemanal(data.disponibilidades, persona.id, semana)?.motivo;
  return (
    <div className="carga-detalle">
      <header>
        <QuienEs persona={persona} detalle={`${fmtCorto(semana)} al ${fmtCorto(addDays(semana, 4))}`} />
        <span className="carga-detalle-dias tnum"><strong>{fmtDias(dias)}</strong> de {fmtDias(capacidad)} días</span>
        {deMas > 0 ? <Cambio tono="danger">{`${fmtDias(deMas)} de más`}</Cambio>
          : libre > 0 ? <Cambio tono="ok">{`${fmtDias(libre)} ${libre === 1 ? 'libre' : 'libres'}`}</Cambio> : <Cambio>Completa</Cambio>}
        {motivo && <span className="carga-detalle-motivo">{motivo}</span>}
        <MedidorCarga partes={partes} dias={dias} capacidad={capacidad} />
      </header>
      {actividades.length > 0 ? (
        <div className="carga-detalle-semana">
          <DiasSemana dias={conNivel} />
          <CarrilSemana key={`${persona.id}:${semana}`} grupos={carrilesDeSemana(actividades, { lunes: semana, hoy })} persona={persona} dias={columnas} />
        </div>
      ) : <p className="carga-detalle-vacio">Sin actividades esta semana</p>}
      <footer>
        <details onToggle={(e) => setVerComo(e.currentTarget.open)}>
          <summary>Método de cálculo</summary>
          {verComo && <p>Cada actividad suma sus días de trabajo según su esfuerzo: 5 de 10 cuenta como un día por día. Los feriados no suman. Solo se mide el Equipo cuantitativo.</p>}
        </details>
        <button type="button" className="btn-quiet" onClick={onNiveles}>Definir niveles</button>
      </footer>
    </div>
  );
}
