// Equipo › Personas: cada persona con sus próximas cuatro semanas. En la misma
// línea se ve quién es, cuánto tiene esta semana y en qué proyectos está y
// cuándo; tocar una barra abre esa actividad en el plan. Los grupos son el
// título de su gente y sus acciones van en "Más".
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../app/ir-a.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Avatar, EmptyState, IconButton, ViewRegion } from '../../components/ui.jsx';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { compromisosPorResponsable } from '../../lib/compromisos.js';
import {
  addDays, contar, diasLaborables, feriadosSet, fmtCorto, hoyISO, lunesDe, ROL_LABEL,
} from '../../lib/domain.js';
import { columnaDe, semanasDePersona } from '../../lib/equipo-semanas.js';
import { IconAgregar, IconChat, IconEditar, IconEliminar, IconEquipo, IconMas, IconPendiente, IconActual, IconVolver } from '../../lib/icons.js';
import { rutaActividad, rutaProducto } from '../../lib/que-te-toca.js';
import { referenciasOperativasResponsable, referenciasHistoricasResponsable } from '../../lib/team-management.js';
import { useChat } from '../chat/chat-contexto.jsx';
import './personas.css';

const SEMANAS = 4;
const COLUMNAS = SEMANAS * 5;
const pct = (n) => `${(n / COLUMNAS) * 100}%`;
const fmtDias = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

const menu = (label, items) => (
  <DropdownMenu
    className="app-dropdown-menu"
    button={{ label, isLabelHidden: true, isIconOnly: true, tooltip: 'Más acciones', variant: 'ghost', size: 'sm', icon: <IconMas aria-hidden="true" /> }}
    hasChevron={false}
    menuWidth="var(--popover-menu-width)"
    items={items}
  />
);

// Una fila de la línea: el proyecto en su color, de cuándo a cuándo, y un rombo
// por cada entrega. El nombre va dentro de la barra; si es corta, al lado.
function FilaProyecto({ fila, hoy, irA, ancho }) {
  const { proyecto, tramos, entregas, actividades } = fila;
  const primero = tramos[0] ?? { desde: entregas[0].columna, hasta: entregas[0].columna };
  const ultimo = tramos.at(-1)?.hasta ?? primero.hasta;
  const largo = primero.hasta - primero.desde + 1;
  const fin = ultimo + 1;
  // El nombre va donde entra completo: en la barra, a un lado o encima.
  const ocupa = proyecto.nombre.length * 6.9 + 34;
  const cabe = (columnas) => (columnas / COLUMNAS) * ancho >= ocupa;
  const lugar = cabe(largo) ? 'dentro' : cabe(COLUMNAS - fin) ? 'despues' : cabe(primero.desde) ? 'antes' : 'arriba';
  const actual = actividades.find((a) => a.inicio <= hoy && a.fin >= hoy) ?? actividades[0];
  const detalle = [
    ...actividades.map((a) => `${a.nombre}, ${fmtCorto(a.inicio)} al ${fmtCorto(a.fin)}`),
    ...entregas.map((e) => `Entrega: ${e.nombre}, ${cuandoCorto(e.fecha, hoy)}`),
  ];
  const abrir = () => irA(actual ? rutaActividad(proyecto.id, actual.kind, actual.id) : rutaProducto(proyecto.id, entregas[0].id));
  return (
    <button
      type="button"
      className="per-proyecto"
      style={{ '--p-color': colorPintado(proyecto.color) }}
      data-nombre={lugar}
      data-entregas={entregas.length ? '' : undefined}
      title={[proyecto.nombre, ...detalle].join('\n')}
      aria-label={`${proyecto.nombre}. ${detalle.join('. ')}`}
      onClick={abrir}
    >
      {tramos.map((t) => (
        <span key={t.desde} className="per-barra" data-viene={t.viene ? '' : undefined} data-sigue={t.sigue ? '' : undefined} style={{ left: pct(t.desde), width: pct(t.hasta - t.desde + 1) }} />
      ))}
      <span
        className="per-nombre"
        style={lugar === 'dentro' ? { left: pct(primero.desde), width: pct(largo) } : lugar === 'despues' ? { left: pct(fin) } : lugar === 'arriba' ? { left: 0 } : { right: pct(COLUMNAS - primero.desde) }}
      >
        <IconoProyecto proyecto={proyecto} size="micro" /><span>{proyecto.nombre}</span>
      </span>
      {entregas.map((e) => <i key={e.id} className="per-entrega" style={{ left: pct(e.columna + 0.5) }} />)}
    </button>
  );
}

// Los días que no se trabajan dentro de la ventana, para sombrearlos.
const feriadosDe = (inicio, feriados) => Array.from({ length: SEMANAS }, (_, s) => s)
  .flatMap((s) => Array.from({ length: 5 }, (_, d) => ({ col: s * 5 + d, dia: addDays(inicio, s * 7 + d) })))
  .filter(({ dia }) => diasLaborables(dia, dia, feriados).length === 0);

function Persona({ data, persona, hoy, sombras, carga, comprometidos, perfil, canal, acciones, ancho }) {
  const irA = useIrA();
  const toast = useToast();
  const linea = useMemo(() => semanasDePersona(data, persona.id, { hoy, semanas: SEMANAS }), [data, persona.id, hoy]);
  const esYo = perfil.yo?.id === persona.id;
  const verEspacio = () => irA(`/equipo/tu-espacio?persona=${encodeURIComponent(persona.id)}`, { destacar: false });
  const retirar = () => {
    const operativas = referenciasOperativasResponsable(data, persona.id);
    if (operativas.total > 0) {
      const tiene = [
        operativas.proyectos && contar(operativas.proyectos, 'proyecto', 'proyectos'),
        operativas.actividades && contar(operativas.actividades, 'actividad', 'actividades'),
        operativas.agenda && contar(operativas.agenda, 'evento de agenda', 'eventos de agenda'),
        operativas.oportunidades && contar(operativas.oportunidades, 'oportunidad', 'oportunidades'),
        operativas.bitacora && contar(operativas.bitacora, 'seguimiento', 'seguimientos'),
        operativas.compromisos && contar(operativas.compromisos, 'pendiente', 'pendientes'),
      ].filter(Boolean).join(', ');
      toast({ body: `Antes de retirar a ${persona.nombre} hay que reasignar: ${tiene}.`, uniqueID: 'retirar-persona' });
      return;
    }
    acciones.onRetirar({ persona, operativas, historicas: referenciasHistoricasResponsable(data, persona.id) });
  };
  const vencidos = comprometidos.filter((c) => c.fecha && c.fecha < hoy).length;
  return (
    <li className="per-fila" data-destacable={`persona:${persona.id}`} data-yo={esYo ? '' : undefined}>
      <button type="button" className="per-quien" onClick={verEspacio} title={`Ver todo lo de ${persona.nombre}`}>
        <Avatar resp={persona} title="" />
        <span>
          <strong>{persona.nombre}{esYo && <em className="equipo-marca-tu">Tú</em>}</strong>
          {persona.rol !== 'sin_definir' && <small>{ROL_LABEL[persona.rol]}</small>}
        </span>
      </button>
      <div className="per-carga tnum" data-sobre={carga && carga.dias > carga.capacidad ? '' : undefined}>
        {carga && (
          <span title={`Días de trabajo del ${fmtCorto(lunesDe(hoy))} al ${fmtCorto(addDays(lunesDe(hoy), 4))}`}>
            <strong>{fmtDias(carga.dias)}</strong> de {fmtDias(carga.capacidad)} días
          </span>
        )}
        {carga && <i className="per-medidor" aria-hidden="true"><b style={{ width: `${Math.min(100, carga.capacidad ? (carga.dias / carga.capacidad) * 100 : 0)}%` }} /></i>}
        {(linea.atrasadas > 0 || comprometidos.length > 0) && (
          <small>
            {linea.atrasadas > 0 && <span data-tono="warn">{linea.atrasadas} con atraso</span>}
            {comprometidos.length > 0 && (
              <span data-tono={vencidos ? 'warn' : undefined} title={comprometidos.map((c) => `${c.fecha ? `${fmtCorto(c.fecha)}, ` : ''}${c.etiqueta}`).join('\n')}>
                {contar(comprometidos.length, 'pendiente', 'pendientes')}
              </span>
            )}
          </small>
        )}
      </div>
      <div className="per-linea" role="group" aria-label={`Próximas semanas de ${persona.nombre}`}>
        {sombras.map((s) => <span key={s.dia} className="per-feriado" style={{ left: pct(s.col), width: pct(1) }} />)}
        <span className="per-hoy" style={{ left: pct(columnaDe(hoy, lunesDe(hoy)) + 0.5) }} />
        {linea.filas.map((f) => <FilaProyecto key={f.proyecto.id} fila={f} hoy={hoy} irA={irA} ancho={ancho} />)}
        {!linea.filas.length && <span className="per-libre">{linea.despues > 0 ? `Libre, ${contar(linea.despues, 'actividad', 'actividades')} más adelante` : 'Libre'}</span>}
      </div>
      <div className="per-acciones">
        {canal && !esYo && <IconButton label={`Escribir a ${persona.nombre}`} tooltip="Escribir" Icon={IconChat} onClick={() => irA(`/equipo/chat?canal=${encodeURIComponent(canal)}`)} />}
        {menu(`Más acciones de ${persona.nombre}`, [
          { label: 'Editar', icon: <IconEditar aria-hidden="true" />, onClick: () => acciones.onEditar(persona) },
          { label: esYo ? 'No soy yo' : 'Soy yo', icon: esYo ? <IconPendiente aria-hidden="true" /> : <IconActual aria-hidden="true" />, onClick: () => acciones.onSoyYo(esYo ? null : persona) },
          { type: 'divider' },
          { label: 'Retirar del equipo', icon: <IconEliminar aria-hidden="true" />, onClick: retirar },
        ])}
      </div>
    </li>
  );
}

export default function Personas({ data, cargas, activos, retirados, perfil, onSoyYo, onEditar, onRetirar, onReactivar, onMiEquipo, nuevoGrupoRef, onNuevoGrupo, onEditarGrupo, onEliminarGrupo }) {
  const hoy = hoyISO();
  const inicio = lunesDe(hoy);
  const estadoChat = useChat()?.estado;
  const comprometidos = useMemo(() => compromisosPorResponsable(data), [data]);
  const sombras = useMemo(() => feriadosDe(inicio, feriadosSet(data)), [data, inicio]);
  const grupos = [
    ...(data.gruposEquipo ?? []).map((g) => ({ grupo: g, id: g.id, nombre: g.nombre, personas: activos.filter((p) => p.grupoId === g.id) })),
    { id: 'sin-grupo', nombre: 'Sin grupo', personas: activos.filter((p) => !p.grupoId || !(data.gruposEquipo ?? []).some((g) => g.id === p.grupoId)) },
  ].filter((g) => g.grupo || g.personas.length);
  const acciones = { onSoyYo, onEditar, onRetirar };
  // Cuánto mide la línea, para saber dónde entra cada nombre.
  const lineaRef = useRef(null);
  const [ancho, setAncho] = useState(640);
  useLayoutEffect(() => {
    const nodo = lineaRef.current;
    if (!nodo) return undefined;
    const medir = () => nodo.clientWidth && setAncho(nodo.clientWidth);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [activos.length === 0]);
  const semanas = Array.from({ length: SEMANAS }, (_, i) => addDays(inicio, i * 7));

  return (
    <ViewRegion className="per-region" flush label="Personas del equipo">
      {activos.length === 0 && <EmptyState variant="compact" Icon={IconEquipo} title="Sin integrantes activos" />}
      {activos.length > 0 && (
        <div className="per-semanas tnum" aria-hidden="true">
          <span className="per-semanas-linea" ref={lineaRef}>
            {semanas.map((s, i) => <span key={s} style={{ left: pct(i * 5) }}>{i === 0 ? 'Esta semana' : fmtCorto(s)}</span>)}
          </span>
        </div>
      )}
      {grupos.map(({ grupo, id, nombre, personas }) => {
        const esMio = perfil.grupo?.id === id;
        return (
          <section key={id} className="per-grupo" aria-label={nombre}>
            <header>
              <h2>{nombre}</h2>
              <span className="tnum">{personas.length}</span>
              {esMio && <em className="equipo-marca-tu">Tu equipo</em>}
              {grupo && menu(`Más acciones de ${nombre}`, [
                { label: esMio ? 'Ya no es mi equipo' : 'Es mi equipo', icon: esMio ? <IconPendiente aria-hidden="true" /> : <IconActual aria-hidden="true" />, onClick: () => onMiEquipo(esMio ? null : grupo) },
                { label: 'Cambiar nombre', icon: <IconEditar aria-hidden="true" />, onClick: () => onEditarGrupo(grupo) },
                { type: 'divider' },
                { label: 'Eliminar grupo', icon: <IconEliminar aria-hidden="true" />, onClick: () => onEliminarGrupo({ grupo, integrantes: personas }) },
              ])}
            </header>
            {personas.length === 0 ? <p className="per-grupo-vacio">Sin integrantes</p> : (
              <ul className="se-arma">
                {personas.map((p) => (
                  <Persona key={p.id} data={data} persona={p} hoy={hoy} sombras={sombras} carga={cargas.get(p.id)} comprometidos={comprometidos.get(p.id) ?? []}
                    perfil={perfil} canal={estadoChat?.personas?.find((x) => x.id === p.id)?.canal} acciones={acciones} ancho={ancho} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <div className="per-nuevo-grupo"><button ref={nuevoGrupoRef} type="button" className="btn-quiet" onClick={onNuevoGrupo}><IconAgregar aria-hidden="true" /> Nuevo grupo</button></div>
      {retirados.length > 0 && (
        <details className="per-retirados">
          <summary>Retirados <span className="tnum">{retirados.length}</span></summary>
          <ul>
            {retirados.map((p) => (
              <li key={p.id}>
                <Avatar resp={p} title="" /><strong>{p.nombre}</strong>
                <IconButton label={`Reactivar a ${p.nombre}`} tooltip="Reactivar" Icon={IconVolver} onClick={() => onReactivar(p)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </ViewRegion>
  );
}
