// Carga › Próximas semanas: el equipo y cada persona, semana por semana, y al
// lado el detalle de lo que se toque o los cambios para reducir la sobrecarga.
import { useEffect, useMemo, useRef, useState } from 'react';
import ModosCarga from '../../components/ModosCarga.jsx';
import { Cifras, PageHeader, ViewSwitch } from '../../components/ui.jsx';
import {
  analizarPlanCapacidad, capacidadDisponibleDias, capacidadEfectivaPorSemana,
} from '../../lib/capacity-planning.js';
import { ausenciaDeSemana } from '../../lib/carga-en-ausencia.js';
import { celdaPorMirar, filasDeCarga, medidaDeFila, porCarga, semanasDeCarga } from '../../lib/carga-semanas.js';
import {
  desdeCuandoCuenta, addDays, AJUSTES_CARGA_DEFAULT, feriadosSet, hoyISO, lunesDe, responsablesDeActividad, responsablesMedibles,
} from '../../lib/domain.js';
import { actividadesAbiertasDe, sinTerminarDe } from '../../lib/equipo-semanas.js';
import { IconOrdenar } from '../../lib/icons.js';
import { ISOTIPO_MONO } from '../../lib/marca.js';
import * as mut from '../../lib/mutators.js';
import { useStore } from '../../lib/store.jsx';
import { responsablesActivos } from '../../lib/team-management.js';
import AjustesSugeridos from './AjustesSugeridos.jsx';
import CargaPorSemana from './CargaPorSemana.jsx';
import DetalleCarga from './DetalleCarga.jsx';
import NivelesCarga from './NivelesCarga.jsx';
import './carga.css';

const HORIZONTES = [4, 8, 12];
const MODOS = [
  { id: 'carga', label: 'Detalle' },
  { id: 'aliviar', label: 'Reducir sobrecarga' },
];
const modoDesdeSeccion = (seccion) => ['ajustes', 'ajustes-propuestos', 'aliviar'].includes(seccion) ? 'aliviar' : 'carga';
// En el teléfono caben cuatro semanas sin deslizar.
const horizonteInicial = () => (window.matchMedia('(max-width: 767px)').matches ? 4 : 8);

// `parametros`: { persona, semana, semanas } de la URL, para volver o recargar en
// lo mismo; `onParametros` los guarda. Sin anfitrión, viven aquí.
export default function Carga({
  capacidadSeccion = 'proyeccion-carga', modo: modoControlado = null, onCambiarModo = null, parametros = null, onParametros = null,
}) {
  const { data, mutate } = useStore();
  const [local, setLocal] = useState({});
  const elegido = parametros ?? local;
  const guardar = (cambios) => (onParametros ? onParametros(cambios) : setLocal((x) => ({ ...x, ...cambios })));
  const [porDefecto] = useState(horizonteInicial);
  const horizonte = HORIZONTES.includes(Number(elegido.semanas)) ? Number(elegido.semanas) : porDefecto;
  const [ordenado, setOrdenado] = useState(false);
  const [editandoNiveles, setEditandoNiveles] = useState(false);
  const [previaId, setPreviaId] = useState(null);
  const elegida = elegido.persona ? { personaId: elegido.persona, semana: elegido.semana } : null;
  const lateral = useRef(null);
  // El modo es una pestaña del panel y vive en la URL (?modo=aliviar)
  // cuando el anfitrión lo controla; aislado, se guarda en estado local.
  const [modoLocal, setModoLocal] = useState(() => modoDesdeSeccion(capacidadSeccion));
  const modo = modoControlado ?? modoLocal;
  const setModo = onCambiarModo ?? setModoLocal;
  const hoy = hoyISO();

  useEffect(() => {
    setModoLocal(modoDesdeSeccion(capacidadSeccion));
  }, [capacidadSeccion]);

  // De esta semana se mide lo que queda; el total va en el detalle.
  const desde = desdeCuandoCuenta(hoy);
  const semanas = useMemo(() => {
    const inicio = lunesDe(hoy);
    return Array.from({ length: horizonte }, (_, i) => addDays(inicio, i * 7));
  }, [hoy, horizonte]);

  const datosOperativos = useMemo(() => {
    const proyectos = data.proyectos.filter((proyecto) => !['cerrado', 'finalizado'].includes(proyecto.estado));
    const proyectosActivos = new Set(proyectos.map((proyecto) => proyecto.id));
    return {
      ...data,
      proyectos,
      responsables: responsablesActivos(data),
      macros: data.macros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
      micros: data.micros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
    };
  }, [data]);
  // Medición acotada: la proyección solo mide al Equipo cuantitativo. El
  // roster son los responsables medibles y cada actividad conserva únicamente
  // sus asignados medibles (una actividad multi-persona carga a cada uno).
  // Los demás integrantes no reciben métricas: no aparecen en esta proyección.
  const datosFiltrados = useMemo(() => {
    const medibles = responsablesMedibles(datosOperativos);
    const idsMedibles = new Set(medibles.map((persona) => persona.id));
    const acotarActividad = (actividad) => {
      const asignados = responsablesDeActividad(actividad).filter((id) => idsMedibles.has(id));
      if (!asignados.length) return [];
      // Con un solo asignado medible la actividad vuelve a la forma simple
      // (`responsableId`): así los simuladores de reasignación de
      // capacity-planning siguen operando; con varios, la lista manda.
      return [{
        ...actividad,
        responsableIds: asignados.length > 1 ? asignados : [],
        responsableId: asignados[0],
      }];
    };
    return {
      ...datosOperativos,
      responsables: medibles,
      macros: datosOperativos.macros.flatMap(acotarActividad),
      micros: datosOperativos.micros.flatMap(acotarActividad),
    };
  }, [datosOperativos]);
  const responsablesFiltrados = datosFiltrados.responsables;
  const planCapacidad = useMemo(
    () => analizarPlanCapacidad(datosFiltrados, semanas, { desde }),
    [datosFiltrados, semanas, desde]
  );
  // Al tocar un cambio sugerido, el gráfico muestra cómo quedaría.
  const previa = modo === 'aliviar' ? planCapacidad.sugerencias.find((s) => s.id === previaId) ?? null : null;
    const capacidadPorSemana = useMemo(
    () => capacidadEfectivaPorSemana(datosFiltrados, responsablesFiltrados, semanas, { desde }),
    [datosFiltrados, responsablesFiltrados, semanas, desde]
  );

  const capacidadDe = (id, semana) => capacidadDisponibleDias(datosFiltrados, id, semana, { desde });
  const feriados = feriadosSet(datosFiltrados);
  const vencidasDe = new Map(responsablesFiltrados.map((p) => [p.id, sinTerminarDe(actividadesAbiertasDe(datosFiltrados, p.id), hoy, feriados).total]));
  const equipoEn = (m, ordenDe = null) => semanasDeCarga({
    semanas, matriz: m, responsables: responsablesFiltrados, proyectos: datosFiltrados.proyectos, capacidad: capacidadPorSemana, capacidadDe,
    sinTerminarDe: (id) => vencidasDe.get(id), ordenDe,
  });
  const equipoHoy = equipoEn(planCapacidad.matriz);
  const equipo = previa ? equipoEn(previa.matriz, equipoHoy.proyectos) : equipoHoy;
  const enMatriz = (m) => filasDeCarga({ semanas, matriz: m, responsables: responsablesFiltrados, proyectos: equipo.proyectos, capacidadDe });
  const deHoy = enMatriz(planCapacidad.matriz);
  const filas = (previa ? enMatriz(previa.matriz) : deHoy).map((f, n) => {
    const abiertas = actividadesAbiertasDe(datosFiltrados, f.persona.id);
    return {
      ...f,
      celdas: f.celdas.map((c, i) => {
        const queda = i === 0 && Boolean(desde);
        const ausencia = c.capacidad === 0 && !queda ? ausenciaDeSemana(datosFiltrados, f.persona.id, c.semana) : null;
        const antes = deHoy[n].celdas[i].dias;
        return {
          ...c, queda, ausencia,
          ...(ausencia ? { actividades: abiertas.filter((x) => x.inicio <= addDays(c.semana, 4) && x.fin >= c.semana).length } : {}),
          ...(i === 0 ? { sinTerminar: vencidasDe.get(f.persona.id) } : {}),
          ...(antes === c.dias ? {} : { antes }),
        };
      }),
    };
  });
  // El orden por carga es el de hoy: con la vista previa nadie cambia de sitio.
  const enOrden = ordenado ? porCarga(filas, (f) => medidaDeFila(deHoy.find((x) => x.persona.id === f.persona.id))) : filas;
  // Sin nada elegido, se abre en lo que más conviene mirar.
  const vigente = elegida && semanas.includes(elegida.semana) && filas.some((f) => f.persona.id === elegida.personaId);
  const seleccion = vigente ? elegida : celdaPorMirar(filas);
  const fila = filas.find((f) => f.persona.id === seleccion?.personaId);
  const elegir = (siguiente) => {
    // Un solo cambio de dirección: dos seguidos se pisan.
    guardar({ persona: siguiente.personaId, semana: siguiente.semana, ...(onCambiarModo ? { modo: null } : {}) });
    if (!onCambiarModo && modo !== 'carga') setModo('carga');
    // Con el detalle debajo, se lleva hasta él.
    requestAnimationFrame(() => {
      const caja = lateral.current;
      if (!caja || caja.getBoundingClientRect().top < window.innerHeight * 0.7) return;
      const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      caja.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' });
    });
  };
  const estaSemana = equipo.columnas[0];
  const ocupacion = estaSemana.capacidad > 0 ? Math.round((estaSemana.total / estaSemana.capacidad) * 100) : 0;
  const pasados = filas.filter((f) => f.celdas.some((c) => c.deMas > 0)).length;
  const sinCarga = equipo.columnas.every((c) => c.total === 0);
  const vacio = responsablesFiltrados.length > 0 ? null : datosOperativos.responsables.length > 0
    ? { titulo: 'Nadie en el Equipo cuantitativo', texto: 'La carga se calcula solo para ese grupo. Se asigna en Equipo, Personas.' }
    : { titulo: 'Sin integrantes activos', texto: 'Agrega o reactiva integrantes en Equipo, Personas.' };

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow="Equipo"
        title="Carga"
        modes={<ModosCarga actual="proyeccion-carga" />}
        meta={<Cifras items={vacio ? [] : [
          estaSemana.capacidad > 0 && { valor: `${ocupacion}%`, etiqueta: desde ? 'ocupado de hoy al viernes' : 'ocupado esta semana' },
          pasados > 0 && { valor: pasados, etiqueta: `con carga de más en ${horizonte} semanas`, tono: 'alerta' },
        ]} />}
      />
      <div className="page-frame-body carga-body es-workbench">
        {vacio ? (
          <div className="empty-state empty-brand">
            <img className="empty-mark" src={ISOTIPO_MONO} alt="" />
            <h3>{vacio.titulo}</h3>
            <p>{vacio.texto}</p>
          </div>
        ) : (
          <div className="carga-tablero">
            <CargaPorSemana
              queda={Boolean(desde)} columnas={equipo.columnas} proyectos={equipo.proyectos} tope={equipo.tope} filas={enOrden} previendo={Boolean(previa)} orden={String(ordenado)}
              seleccion={seleccion} onElegir={elegir}
              onElegirSemana={(semana) => elegir(celdaPorMirar(filas, semana))}
              acciones={(<>
                <button type="button" className="btn-quiet" aria-pressed={ordenado} aria-label="Ordenar por carga" onClick={() => setOrdenado((v) => !v)}><IconOrdenar aria-hidden="true" /> Por carga</button>
                <div className="seg-switch" role="group" aria-label="Cuántas semanas">
                  {HORIZONTES.map((h) => (
                    <button key={h} type="button" className={h === horizonte ? 'is-active' : ''} aria-pressed={h === horizonte} onClick={() => guardar({ semanas: String(h) })}>
                      {h} semanas
                    </button>
                  ))}
                </div>
              </>)}
            />
            <section className="carga-lateral" ref={lateral} aria-label={modo === 'aliviar' ? 'Reducir sobrecarga' : 'Detalle'}>
              <ViewSwitch value={modo} onChange={setModo} options={MODOS} label="Detalle o cambios sugeridos" />
              {modo === 'aliviar'
                ? <AjustesSugeridos plan={planCapacidad} datos={datosFiltrados} previa={previa} filas={filas} onPrever={setPreviaId} sinCarga={sinCarga} mutate={mutate} />
                : fila && (
                  <DetalleCarga data={datosFiltrados} persona={fila.persona} celda={fila.celdas.find((c) => c.semana === seleccion.semana)}
                    ajustes={datosFiltrados.ajustesCarga ?? AJUSTES_CARGA_DEFAULT} onNiveles={() => setEditandoNiveles(true)} todo={data} mutate={mutate} />
                )}
            </section>
          </div>
        )}
      </div>
      {editandoNiveles && (
        <NivelesCarga
          ajustes={datosFiltrados.ajustesCarga ?? AJUSTES_CARGA_DEFAULT}
          semanas={semanas}
          capacidad={capacidadEfectivaPorSemana(datosFiltrados, responsablesFiltrados, semanas)}
          onChange={(parcial) => mutate(mut.actualizarAjustesCarga(parcial))}
          onClose={() => setEditandoNiveles(false)}
        />
      )}
    </div>
  );
}
