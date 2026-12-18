// Equipo — seguimiento por responsable sin inferir roles que la fuente no declara.
import ModosCarga from '../../components/ModosCarga.jsx';
import { senalar } from '../../app/llegada.js';
import { useIrA } from '../../app/ir-a.jsx';
import { Switch } from '@astryxdesign/core/Switch';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import {
  contar, hoyISO, lunesDe, addDays, matrizCarga, fmtCorto, diasLaborables, feriadosSet, rangoMicro,
  ROL_LABEL, ESTADO_LABEL, factorDeEsfuerzo, correoEnUso, correoValido, normalizarCorreo,
  esfuerzoDeActividadPersona, grupoMedidoId, responsableMedible, responsablesDeActividad, responsablesMedibles,
} from '../../lib/domain.js';
import { horasADias, leerDisponibilidadSemanal } from '../../lib/availability.js';
import { macrosLargasSinEsfuerzo } from '../../lib/macros-largas.js';
import * as mut from '../../lib/mutators.js';
import {
  AppDataTable, Avatar, Cifras, EmptyState, EsfuerzoNivel, IconButton, PageHeader, ViewGrid, ViewRegion, ViewToolbar,
} from '../../components/ui.jsx';
import { AnilloDistribucion, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import MatrizResponsabilidades from '../../components/MatrizResponsabilidades.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { construirMatrizResponsabilidades } from '../../lib/responsibility-governance.js';
import {
  referenciasHistoricasResponsable, referenciasOperativasResponsable, responsablesActivos,
  proyectosDeTrabajo,
} from '../../lib/team-management.js';
import { compromisosPorResponsable } from '../../lib/compromisos.js';
import { miPerfil } from '../../lib/enfoque.js';
import { useToast } from '@astryxdesign/core/Toast';
import {
  IconAgregar, IconPendiente, IconEnCurso, IconHecha, IconEditar, IconEliminar, IconEquipo, IconVolver, IconOrganigrama,
} from '../../lib/icons.js';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import ColumnaOrdenable, { useOrdenTabla } from '../../components/ColumnaOrdenable.jsx';
import AvailabilityPanel from './AvailabilityPanel.jsx';
import EstructuraEquipo from './EstructuraEquipo.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import './equipo.css';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { ISOTIPO_MONO } from '../../lib/marca.js';

const ESTADO_ICON = { pendiente: IconPendiente, en_curso: IconEnCurso, hecha: IconHecha };

// Días de carga con esfuerzo declarado (1 a 10): pueden ser fraccionarios.
// Con coma decimal, como en el resto de la app.
const fmtDias = (valor) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace('.', ','));
const diasDeCarga = (valor) => `${fmtDias(valor)} ${valor === 1 ? 'día' : 'días'} de carga`;

// Días ponderados de una tarea PARA UNA PERSONA: días laborables de su ventana
// × factor del esfuerzo que esa persona declara en la actividad (regla del
// dominio; cada asignado carga el total con su propia intensidad).
const diasPonderados = (tarea, responsableId, feriados = null) => {
  const rango = tarea.kind === 'macro' ? { inicio: tarea.inicio, fin: tarea.fin } : rangoMicro(tarea);
  return diasLaborables(rango.inicio, rango.fin, feriados).length * factorDeEsfuerzo(esfuerzoDeActividadPersona(tarea, responsableId));
};

// Tareas por persona con responsables múltiples: la actividad compartida
// aparece en la fila de CADA asignado (responsablesDeActividad, no el
// responsableId directo). `data` ya viene acotada a proyectos activos.
const tareasDePersona = (data, responsableId) => [
  ...data.macros.map((m) => ({ ...m, kind: 'macro', fechaOrden: m.inicio })),
  ...data.micros.map((m) => ({ ...m, kind: 'micro', fechaOrden: m.fecha })),
].filter((tarea) => responsablesDeActividad(tarea).includes(responsableId))
  .sort((a, b) => (a.fechaOrden < b.fechaOrden ? -1 : 1));

const ROLES = Object.entries(ROL_LABEL).map(([value, label]) => ({ value, label }));
const VISTAS_EQUIPO = new Set(['integrantes', 'carga-actual', 'cobertura', 'disponibilidad']);
const ALIASES_EQUIPO = {
  personas: 'carga-actual',
  'cobertura-roles': 'cobertura',
  responsabilidades: 'cobertura',
  'directorio-grupos': 'integrantes',
  gestion: 'integrantes',
};

function FilaCargaActual({ data, resp, mutate, abrirProyecto }) {
  // Llegada desde la paleta (?persona=…): la fila de esa persona se muestra
  // y recibe el foco.
  const filaRef = useRef(null);
  useEffect(() => {
    const consulta = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    if (consulta.get('persona') !== resp.id || !filaRef.current) return;
    // La señal de llegada de siempre (centra y levita).
    senalar(filaRef.current, { nombre: resp.nombre });
  }, [resp.id]);
  const hoy = hoyISO();
  const semana = lunesDe(hoy);
  const [verHechas, setVerHechas] = useState(false);
  // M12: lo que se acaba de marcar como hecho se queda un momento a la vista
  // con su marca y sale con un fundido, en vez de desaparecer de golpe.
  const [recienHechas, setRecienHechas] = useState(() => new Set());
  const marcarRecien = (clave) => {
    setRecienHechas((actual) => new Set(actual).add(clave));
    const raiz = getComputedStyle(document.documentElement);
    const espera = (parseFloat(raiz.getPropertyValue('--dur-slow')) || 0) * 3;
    setTimeout(() => setRecienHechas((actual) => {
      const siguiente = new Set(actual);
      siguiente.delete(clave);
      return siguiente;
    }), espera);
  };

  // Medición acotada: la carga solo se calcula para el Equipo cuantitativo.
  // Quien no es medible conserva sus tareas visibles y declara la ausencia
  // de métrica en lugar de mostrar un cero falso.
  const medible = responsableMedible(resp, grupoMedidoId(data));
  const todas = tareasDePersona(data, resp.id);
  const tareas = todas.filter((t) => verHechas || t.estado !== 'hecha' || recienHechas.has(`${t.kind}-${t.id}`));
  const carga = medible ? (matrizCarga(data, [semana]).get(semana)?.get(resp.id)?.dias ?? 0) : 0;
  const capacidadDias = horasADias(leerDisponibilidadSemanal(data.disponibilidades, resp.id, semana)?.horasDisponibles);
  const sobrecargado = carga > capacidadDias;
  const capacidadCompleta = carga === capacidadDias;
  // Sobre capacidad por una macro larga que cuenta jornada completa (campo que
  // solo se sigue): se dice cuál es y cómo ajustarla, sin cambiar la regla.
  const largas = sobrecargado ? macrosLargasSinEsfuerzo(data, resp.id, semana) : [];
  const diferenciaCarga = Math.abs(capacidadDias - carga);
  const balanceCarga = sobrecargado
    ? `${fmtDias(diferenciaCarga)} ${diferenciaCarga === 1 ? 'día' : 'días'} sobre capacidad`
    : capacidadCompleta
      ? 'Capacidad semanal completa'
      : `${fmtDias(diferenciaCarga)} ${diferenciaCarga === 1 ? 'día disponible' : 'días disponibles'}`;
  const proyecto = (id) => data.proyectos.find((p) => p.id === id);
  const feriados = feriadosSet(data);
  const conteo = (estado) => todas.filter((t) => t.estado === estado).length;
  const abiertas = todas.length - conteo('hecha');
  const distribucion = [
    { nombre: 'Hechas', valor: conteo('hecha'), color: 'var(--success)' },
    { nombre: 'En curso', valor: conteo('en_curso'), color: 'var(--signal)' },
    { nombre: 'Pendientes', valor: conteo('pendiente'), color: 'var(--dato-resto)' },
  ];

  return (
    <article className="equipo-work-row" ref={filaRef} tabIndex={-1} data-persona-id={resp.id} data-destacable={`persona:${resp.id}`}>
      <header className="equipo-work-row-head">
        <div className="equipo-work-person">
          <Avatar resp={resp} />
          <div className="equipo-work-name">
            <strong>{resp.nombre}</strong>
            <span>{ROL_LABEL[resp.rol]}</span>
          </div>
          <span
            className={`equipo-work-count tnum ${abiertas === 0 ? 'is-zero' : ''}`.trim()}
            aria-label={`${abiertas} ${abiertas === 1 ? 'actividad abierta' : 'actividades abiertas'} de ${resp.nombre}`}
            title={`${abiertas} ${abiertas === 1 ? 'actividad abierta' : 'actividades abiertas'}`}
          >
            {abiertas}
          </span>
        </div>
        <div className="equipo-work-distribution">
          <PillApilada partes={distribucion} size="compact"
            titulo={`Actividades de ${resp.nombre}: ${conteo('hecha')} hechas · ${conteo('en_curso')} en curso · ${conteo('pendiente')} pendientes`} />
          {/* La barra es el estado de sus actividades, no la carga: sin esta
              línea, toda gris se leía como «sobrecarga apagada». */}
          <small className="equipo-work-leyenda tnum" aria-hidden="true">
            {/* Solo las partes que hay (17 dic): «0 hechas · 0 en curso · 8 pendientes». */}
            {[
              conteo('hecha') > 0 && `${conteo('hecha')} ${conteo('hecha') === 1 ? 'hecha' : 'hechas'}`,
              conteo('en_curso') > 0 && `${conteo('en_curso')} en curso`,
              conteo('pendiente') > 0 && `${conteo('pendiente')} ${conteo('pendiente') === 1 ? 'pendiente' : 'pendientes'}`,
            ].filter(Boolean).join(' · ') || 'Sin actividades'}
          </small>
        </div>
        {medible ? (
          <span
            className={`equipo-carga tnum ${sobrecargado ? 'is-over' : capacidadCompleta ? 'is-full' : ''}`}
            title={`Días de carga del ${fmtCorto(semana)} al ${fmtCorto(addDays(semana, 4))}. Capacidad: ${capacidadDias} días; se supera si hay actividades al mismo tiempo.`}
            aria-label={`Carga semanal de ${resp.nombre}: ${fmtDias(carga)} de ${capacidadDias} días. ${balanceCarga}.`}
          >
            <span className="equipo-carga-label">Carga semanal</span>
            <strong>{fmtDias(carga)} de {capacidadDias} días</strong>
            <small>{balanceCarga}</small>
          </span>
        ) : (
          <span
            className="equipo-carga is-unmeasured"
            title="La carga se mide solo en el grupo Equipo cuantitativo. Este integrante ve sus actividades, pero su carga no se mide."
            aria-label={`${resp.nombre}: sin medición, fuera del Equipo cuantitativo.`}
          >
            <span className="equipo-carga-label">Sin medición</span>
            <strong>Fuera del Equipo cuantitativo</strong>
            <small>Su carga no se mide</small>
          </span>
        )}
        <span className="equipo-verhechas">
          <Switch label="Mostrar hechas" value={verHechas} onChange={setVerHechas} />
        </span>
      </header>
      {largas.length > 0 && (
        <p className="equipo-carga-pista">
          {largas.length === 1
            ? <>«{largas[0].nombre}» cuenta como jornada completa cada día. Si solo se sigue, baja su esfuerzo en el Plan.</>
            : <>{largas.map((m) => `«${m.nombre}»`).join(' y ').replace(/ y (?=.* y )/g, ', ')} cuentan como jornada completa cada día. Si solo se siguen, baja su esfuerzo en el Plan.</>}
        </p>
      )}
      <ul className="equipo-tareas">
        {tareas.map((t) => {
          const Icon = ESTADO_ICON[t.estado];
          const p = proyecto(t.proyectoId);
          const siguiente = mut.SIGUIENTE_ESTADO[t.estado];
          return (
            <li key={`${t.kind}-${t.id}`} className={`equipo-tarea estado-${t.estado} ${!verHechas && recienHechas.has(`${t.kind}-${t.id}`) ? 'is-saliendo' : ''}`.trim()}>
              <button
                className={`estado-btn estado-btn--${t.estado}`}
                title={`${ESTADO_LABEL[t.estado]}. Clic para pasar a ${ESTADO_LABEL[siguiente]}`}
                aria-label={`${t.nombre}: ${ESTADO_LABEL[t.estado]}. Cambiar a ${ESTADO_LABEL[siguiente]}`}
                onClick={(event) => {
                  // Marca el botón pulsado: solo su ícono nuevo se anima (M12).
                  event.currentTarget.dataset.cambio = '';
                  if (siguiente === 'hecha') marcarRecien(`${t.kind}-${t.id}`);
                  mutate(
                    t.kind === 'macro'
                      ? mut.updMacro(t.id, { estado: siguiente })
                      : mut.updMicro(t.id, { estado: siguiente })
                  );
                }}
              >
                <Icon aria-hidden="true" />
              </button>
              <div className="equipo-tarea-info">
                <span className="equipo-tarea-nombre">{t.nombre}</span>
                {/* Piezas con espacio real, sin «·» ni «→». */}
                <span className="equipo-tarea-meta tnum">
                  {[
                    t.kind === 'macro' ? 'Macro' : 'Micro',
                    t.kind === 'macro'
                      ? `del ${fmtCorto(t.inicio)} al ${fmtCorto(t.fin)}`
                      : `${fmtCorto(t.fecha)}, ${t.dias} ${t.dias === 1 ? 'día' : 'días'}`,
                    medible && diasDeCarga(diasPonderados(t, resp.id, feriados)),
                  ].filter(Boolean).map((pieza, indice) => (
                    <Fragment key={indice}>{indice > 0 && ' '}<span>{pieza}</span></Fragment>
                  ))}
                </span>
              </div>
              <EsfuerzoNivel esfuerzo={esfuerzoDeActividadPersona(t, resp.id)} />
              {(() => {
                // Abierta con el fin ya pasado: «Pendiente» a secas parece al día.
                const fin = t.kind === 'macro' ? t.fin : rangoMicro(t).fin;
                const vencida = t.estado !== 'hecha' && fin && fin < hoy;
                // «Pendiente» a tiempo es lo normal: no se marca en cada fila
                // (se dice solo al lector de pantalla).
                if (t.estado === 'pendiente' && !vencida) {
                  return <span className="equipo-tarea-estado is-callado"><span className="sr-only">{ESTADO_LABEL.pendiente}</span></span>;
                }
                return (
                  <span className={`equipo-tarea-estado estado-${t.estado} ${vencida ? 'is-vencida' : ''}`}
                    title={vencida ? `Debía terminar el ${fmtCorto(fin)}` : undefined}>
                    {/* «Pendiente, vencida» partía la píldora en dos renglones:
                        sin empezar y vencida se dice «Vencida». */}
                    {vencida && t.estado === 'pendiente' ? 'Vencida' : `${ESTADO_LABEL[t.estado]}${vencida ? ', vencida' : ''}`}
                  </span>
                );
              })()}
              {p && (
                <button
                  className="equipo-tarea-proy"
                  onClick={() => abrirProyecto(p.id)}
                  title={`Abrir ${p.nombre}`}
                >
                  <ProyectoIdentidad size="micro" proyecto={p} mostrarCodigo={false} />
                </button>
              )}
            </li>
          );
        })}
        {tareas.length === 0 && (
          <li className="celda-vacia">{verHechas ? 'Sin actividades registradas.' : 'Sin actividades abiertas. Se le asignan desde el Plan de cada proyecto.'}</li>
        )}
      </ul>
    </article>
  );
}

function metaDirectorio(responsables) {
  const retirados = responsables.filter((r) => r.estado === 'retirado').length;
  const activos = responsables.length - retirados;
  const partes = [];
  if (activos > 0) partes.push(`${activos} ${activos === 1 ? 'activo' : 'activos'}`);
  if (retirados > 0) partes.push(`${retirados} ${retirados === 1 ? 'retirado' : 'retirados'}`);
  return partes.length ? partes.join(' · ') : null;
}

function GestionGrupos({ data, activos, perfil, onMiEquipo, onNuevo, onEditar, onEliminar, nuevoGrupoRef }) {
  const grupos = data.gruposEquipo ?? [];
  return (
    <ViewRegion
      eyebrow="Grupos"
      title="Grupos del equipo"
      meta={`${grupos.length} ${grupos.length === 1 ? 'grupo' : 'grupos'}`}
      actions={<Button ref={nuevoGrupoRef} label="Nuevo grupo" variant="secondary" size="sm" icon={<IconAgregar aria-hidden="true" />} onClick={onNuevo} />}
      className="equipo-region-grupos"
      center={grupos.length === 0}
      bodyClassName={grupos.length ? 'equipo-grupos-lista' : ''}
      label="Grupos del equipo"
    >
      {grupos.map((grupo) => {
        const integrantes = activos.filter((persona) => persona.grupoId === grupo.id);
        const esMiEquipo = perfil.grupo?.id === grupo.id;
        return (
          <article className="equipo-grupo-config" data-mi-equipo={esMiEquipo ? '' : undefined} key={grupo.id}>
            <div className="equipo-grupo-copy">
              <strong>{grupo.nombre}</strong>
              <span className="equipo-nombre-marca tnum">
                {integrantes.length} {integrantes.length === 1 ? 'integrante' : 'integrantes'}
                <button type="button" className={`equipo-mi-equipo ${esMiEquipo ? 'equipo-marca-tu' : ''}`.trim()}
                  aria-pressed={esMiEquipo}
                  aria-label={esMiEquipo ? `${grupo.nombre} es tu equipo. Quitar la marca` : `Marcar ${grupo.nombre} como mi equipo`}
                  title={esMiEquipo ? 'Tu equipo: se usa en los filtros «Mi equipo». Clic para quitar la marca' : 'Usar este grupo en los filtros «Mi equipo»'}
                  onClick={() => onMiEquipo(esMiEquipo ? null : grupo)}>
                  {esMiEquipo ? 'Tu equipo' : 'Mi equipo'}
                </button>
              </span>
            </div>
            <div className="equipo-grupo-avatares" aria-label={`Integrantes de ${grupo.nombre}`}>
              {integrantes.slice(0, 5).map((persona) => <Avatar key={persona.id} resp={persona} />)}
              {integrantes.length > 5 && <span className="equipo-grupo-overflow tnum">+{integrantes.length - 5}</span>}
            </div>
            <div className="equipo-grupo-actions">
              <IconButton label={`Editar ${grupo.nombre}`} tooltip="Renombrar grupo" Icon={IconEditar} onClick={() => onEditar(grupo)} />
              <IconButton danger label={`Eliminar ${grupo.nombre}`} tooltip="Eliminar grupo" Icon={IconEliminar} className="equipo-remove-btn" onClick={() => onEliminar({ grupo, integrantes })} />
            </div>
          </article>
        );
      })}
      {grupos.length === 0 && (
        <EmptyState
          variant="compact"
          Icon={IconEquipo}
          title="Sin grupos configurados"
          description="Crea un grupo y asígnalo a cada integrante desde su ficha. Mientras tanto, quedan sin grupo."
        />
      )}
    </ViewRegion>
  );
}

function DirectorioEquipo({ data, perfil, onSoyYo, onEditar, onRetirar, onReactivar, onVerEspacio }) {
  const grupoPorId = new Map((data.gruposEquipo ?? []).map((grupo) => [grupo.id, grupo]));
  // Lo que cada persona asumió en reuniones. Es responsabilidad, no capacidad:
  // no entra en la métrica de carga, que mide días-persona con esfuerzo declarado.
  const compromisosPorPersona = useMemo(() => compromisosPorResponsable(data), [data]);
  const hoy = hoyISO();
  const vencidosDe = (items) => items.filter((item) => item.fecha && item.fecha < hoy);
  // Orden por columna (U24): nombre, cargo, grupo, proyectos y actividades abiertas.
  const accesoresOrden = useMemo(() => {
    const grupos = new Map((data.gruposEquipo ?? []).map((grupo) => [grupo.id, grupo.nombre]));
    return {
      nombre: (persona) => persona.nombre,
      cargo: (persona) => ROL_LABEL[persona.rol] ?? null,
      grupo: (persona) => grupos.get(persona.grupoId) ?? null,
      proyectos: (persona) => proyectosDeTrabajo(data, persona.id).length,
      actividades: (persona) => [...data.macros, ...data.micros]
        .filter((item) => responsablesDeActividad(item).includes(persona.id) && item.estado !== 'hecha').length,
    };
  }, [data]);
  const ordenIntegrantes = useOrdenTabla(data.responsables, accesoresOrden);
  // «Carga medida» distingue a quien se mide de quien no: si todos están en el
  // mismo caso, la etiqueta se repetía en cada fila sin decir nada.
  const grupoMedido = grupoMedidoId(data);
  const medicionMixta = new Set(data.responsables.filter((r) => r.estado !== 'retirado').map((r) => responsableMedible(r, grupoMedido))).size > 1;
  return (
    <ViewRegion
      eyebrow="Integrantes"
      title="Directorio del equipo"
      // La cuenta vive aquí y no en la cabecera de la página (18 dic): una sola vez.
      meta={metaDirectorio(data.responsables)}
      className="equipo-region-directorio"
      flush
      label="Directorio del equipo"
    >
      {data.responsables.length === 0 ? (
        <EmptyState
          variant="compact"
          Icon={IconEquipo}
          title="Sin integrantes registrados"
          description="Agrega al primer integrante para asignarle proyectos, actividades y seguimientos."
        />
      ) : (
      <AppDataTable density="standard" caption="Integrantes del equipo" className="equipo-gestion-table">
        <thead>
          <tr>
            <ColumnaOrdenable clave="nombre" orden={ordenIntegrantes.orden} onOrdenar={ordenIntegrantes.alternar} className="equipo-col-persona">Integrante</ColumnaOrdenable>
            <ColumnaOrdenable clave="cargo" orden={ordenIntegrantes.orden} onOrdenar={ordenIntegrantes.alternar} className="equipo-col-rol">Cargo</ColumnaOrdenable>
            <ColumnaOrdenable clave="grupo" orden={ordenIntegrantes.orden} onOrdenar={ordenIntegrantes.alternar} className="equipo-col-grupo">Grupo</ColumnaOrdenable>
            <ColumnaOrdenable clave="proyectos" orden={ordenIntegrantes.orden} onOrdenar={ordenIntegrantes.alternar} className="equipo-col-proyectos">Proyectos</ColumnaOrdenable>
            <ColumnaOrdenable clave="actividades" orden={ordenIntegrantes.orden} onOrdenar={ordenIntegrantes.alternar} className="equipo-col-metrica equipo-col-trabajo">Actividades</ColumnaOrdenable>
            <th scope="col" className="equipo-col-acciones"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
        {ordenIntegrantes.ordenadas.map((persona) => {
          const operativas = referenciasOperativasResponsable(data, persona.id);
          const trabajo = proyectosDeTrabajo(data, persona.id);
          const historicas = referenciasHistoricasResponsable(data, persona.id);
          const retirada = persona.estado === 'retirado';
          // Responsables múltiples: la actividad compartida cuenta para cada
          // asignado, no solo para el responsableId directo.
          const abiertas = [...data.macros, ...data.micros]
            .filter((item) => responsablesDeActividad(item).includes(persona.id) && item.estado !== 'hecha').length;
          const detalle = [
            operativas.proyectos && contar(operativas.proyectos, 'proyecto', 'proyectos'),
            operativas.actividades && contar(operativas.actividades, 'actividad', 'actividades'),
            // «agenda» son eventos del calendario; «compromisos» son las
            // casillas de bitácora donde se mencionó a la persona. Llamar a
            // ambos igual hacía imposible saber qué había que reasignar.
            operativas.agenda && contar(operativas.agenda, 'evento de agenda', 'eventos de agenda'),
            operativas.oportunidades && contar(operativas.oportunidades, 'oportunidad', 'oportunidades'),
            operativas.bitacora && contar(operativas.bitacora, 'seguimiento', 'seguimientos'),
            operativas.compromisos && contar(operativas.compromisos, 'compromiso de bitácora', 'compromisos de bitácora'),
          ].filter(Boolean).join(' · ');
          const sePuedeRetirar = operativas.total === 0;
          const comprometidos = compromisosPorPersona.get(persona.id) ?? [];
          const esYo = perfil.yo?.id === persona.id;
          return (
            <tr className="equipo-gestion-row" data-estado={retirada ? 'retirado' : 'activo'} data-yo={esYo ? '' : undefined} key={persona.id}>
              <th scope="row" className="equipo-gestion-persona-cell">
                <div className="equipo-gestion-persona">
                  <Avatar resp={persona} />
                  <div className="equipo-nombre-marca">
                    {/* Vistas por rol (16 dic, A1): el espacio de cada persona
                        ya no es pestaña de coordinación; se abre con su nombre. */}
                    {!retirada && onVerEspacio ? (
                      <button type="button" className="equipo-nombre-espacio" onClick={() => onVerEspacio(persona)}
                        title={`Ver el espacio de ${persona.nombre}`}>
                        <strong>{persona.nombre}</strong>
                      </button>
                    ) : <strong>{persona.nombre}</strong>}
                    {esYo && <em className="equipo-marca-tu" title="Eres tú: se usa en los filtros «Yo» y «Mi equipo»">Tú</em>}
                    {/* Retiro (U28): ya no es una columna; el estado va junto al
                        nombre y el motivo para no retirar, en el botón Retirar. */}
                    {retirada && <em className="equipo-marca-retirado" title={`${historicas.total} ${historicas.total === 1 ? 'registro' : 'registros'} en su historial`}>Retirado</em>}
                    {/* En un directorio angosto cargo y grupo bajan bajo el
                        nombre y sus columnas se ocultan (equipo.css). */}
                    <small className="equipo-cargo-bajo">{ROL_LABEL[persona.rol]}, {grupoPorId.get(persona.grupoId)?.nombre ?? 'sin grupo'}</small>
                  </div>
                </div>
              </th>
              <td className="equipo-gestion-rol">{ROL_LABEL[persona.rol]}</td>
              <td className={`equipo-gestion-grupo ${persona.grupoId ? '' : 'is-empty'}`}>
                {grupoPorId.get(persona.grupoId)?.nombre ?? 'Sin grupo'}
                {medicionMixta && responsableMedible(persona, grupoMedido) && (
                  <em className="equipo-badge-medible" title="Integrante del grupo Equipo cuantitativo: su carga se mide.">
                    Carga medida
                  </em>
                )}
              </td>
              <td className="equipo-gestion-proyectos-cell">
                {/* Dónde trabaja: sus proyectos abiertos (función asignada o
                    macros y micros sin terminar), con su chip y código. */}
                {trabajo.length === 0 ? <span className="equipo-gestion-sin">Sin proyectos abiertos</span> : (
                  <ul className="equipo-gestion-proyectos" aria-label={`Proyectos de ${persona.nombre}`}>
                    {/* Tres lugares fijos: con más de tres (raro), dos chips y
                        «+N más» con los nombres restantes al pasar el mouse. */}
                    {trabajo.slice(0, trabajo.length > 3 ? 2 : 3).map(({ proyecto, actividades }) => (
                      <li key={proyecto.id} title={`${proyecto.nombre}: ${actividades} ${actividades === 1 ? 'actividad abierta' : 'actividades abiertas'}`}>
                        <IconoProyecto proyecto={proyecto} size="micro" />
                        <span className="tnum">{proyecto.codigo}</span>
                      </li>
                    ))}
                    {trabajo.length > 3 && <li className="equipo-gestion-mas" title={trabajo.slice(2).map(({ proyecto }) => proyecto.nombre).join('\n')}>+{trabajo.length - 2} más</li>}
                  </ul>
                )}
              </td>
              <td className="equipo-col-metrica">
                <div className="equipo-gestion-metric tnum">
                {/* Sin actividades no se dice con un 0 grande (18 dic). */}
                {abiertas > 0
                  ? <><strong>{abiertas}</strong><small>{abiertas === 1 ? 'abierta' : 'abiertas'}</small></>
                  : <span className="equipo-gestion-sin">Sin abiertas</span>}
                {/* Compromisos asumidos en reuniones: responsabilidad, no
                    capacidad. Por eso van junto a las tareas y no dentro de la
                    métrica de carga, que mide días-persona. */}
                {comprometidos.length > 0 && (
                  <em
                    className={vencidosDe(comprometidos).length ? 'equipo-badge-vencido' : 'equipo-badge-compromiso'}
                    title={comprometidos.map((item) => `${item.fecha ? `${fmtCorto(item.fecha)} · ` : 'sin fecha · '}${item.etiqueta}`).join('\n')}
                  >
                    {comprometidos.length} {comprometidos.length === 1 ? 'compromiso' : 'compromisos'}
                    {vencidosDe(comprometidos).length > 0 && ` · ${vencidosDe(comprometidos).length} vencido${vencidosDe(comprometidos).length === 1 ? '' : 's'}`}
                  </em>
                )}
                </div>
              </td>
              <td className="equipo-gestion-actions-cell">
                <div className="equipo-gestion-actions">
                {!retirada && (
                  <button type="button" className="equipo-perfil-btn"
                    aria-label={esYo ? `${persona.nombre} deja de estar marcado como tú` : `Marcar a ${persona.nombre} como tú`}
                    title={esYo ? 'Quitar la marca «Tú»' : 'Eres tú: se usa en los filtros «Yo» y como quien registra reuniones y entradas'}
                    onClick={() => onSoyYo(esYo ? null : persona)}>
                    {esYo ? 'No soy yo' : 'Soy yo'}
                  </button>
                )}
                {!retirada && <IconButton
                  label={`Editar a ${persona.nombre}`}
                  tooltip="Editar integrante"
                  Icon={IconEditar}
                  onClick={() => onEditar(persona)}
                />}
                {retirada ? <IconButton
                  label={`Reactivar a ${persona.nombre}`}
                  tooltip="Reactivar integrante"
                  Icon={IconVolver}
                  onClick={() => onReactivar(persona)}
                /> : <IconButton
                  danger
                  label={`Retirar a ${persona.nombre}`}
                  tooltip="Retirar del equipo"
                  Icon={IconEliminar}
                  className="equipo-remove-btn"
                  disabled={!sePuedeRetirar}
                  disabledReason={!sePuedeRetirar ? `Tiene ${detalle}: reasígnalas antes de retirar` : undefined}
                  onClick={() => onRetirar({ persona, operativas, historicas })}
                />}
                </div>
              </td>
            </tr>
          );
        })}
        </tbody>
      </AppDataTable>
      )}
    </ViewRegion>
  );
}

export default function Equipo({ abrirProyecto, equipoSeccion = 'integrantes', setEquipoSeccion }) {
  const { data, mutate } = useStore();
  const irA = useIrA();
  const toast = useToast();
  const [formPersona, setFormPersona] = useState(null);
  const [personaEliminar, setPersonaEliminar] = useState(null);
  const [formGrupo, setFormGrupo] = useState(null);
  const [grupoEliminar, setGrupoEliminar] = useState(null);
  const [estructuraAbierta, setEstructuraAbierta] = useState(false);
  const [semanaDisponibilidad, setSemanaDisponibilidad] = useState(() => lunesDe(hoyISO()));
  const agregarIntegranteRef = useRef(null);
  const nuevoGrupoRef = useRef(null);
  const seccionNormalizada = ALIASES_EQUIPO[equipoSeccion] ?? equipoSeccion;
  const vista = VISTAS_EQUIPO.has(seccionNormalizada) ? seccionNormalizada : 'integrantes';
  const activos = useMemo(() => responsablesActivos(data), [data]);
  // «Mi perfil» (F5): se aplica directo y el aviso ofrece deshacer.
  const perfil = useMemo(() => miPerfil(data), [data]);
  const cambiarPerfil = (patch, mensaje) => {
    const anterior = { responsableId: perfil.yo?.id ?? '', grupoId: perfil.grupo?.id ?? '' };
    mutate(mut.actualizarMiPerfil(patch));
    let cerrar = null;
    cerrar = toast({
      body: mensaje,
      uniqueID: 'mi-perfil',
      endContent: (
        <Button label="Deshacer" variant="ghost" size="sm" onClick={() => {
          mutate(mut.actualizarMiPerfil(anterior));
          cerrar?.();
        }} />
      ),
    });
  };
  const elegirYo = (persona) => cambiarPerfil(
    { responsableId: persona?.id ?? '' },
    persona ? `Marcaste a ${persona.nombre} como tú. «Yo» ya filtra lo suyo.` : 'Ningún integrante está marcado como tú.',
  );
  const elegirMiEquipo = (grupo) => cambiarPerfil(
    { grupoId: grupo?.id ?? '' },
    grupo ? `${grupo.nombre} es ahora tu equipo.` : 'Ningún grupo está marcado como tu equipo.',
  );
  const retirados = useMemo(() => data.responsables.filter((persona) => persona.estado === 'retirado'), [data.responsables]);
  const datosOperativos = useMemo(() => {
    const proyectos = data.proyectos.filter((proyecto) => !['cerrado', 'finalizado'].includes(proyecto.estado));
    const proyectosActivos = new Set(proyectos.map((proyecto) => proyecto.id));
    return {
      ...data,
      proyectos,
      responsables: activos,
      macros: data.macros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
      micros: data.micros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
    };
  }, [data, activos]);

  // La sobrecarga agregada vive en Puerto (mando) y Carga (planificación);
  // aquí los KPIs son de personas y sus tareas — sin repeticiones.
  const stats = useMemo(() => {
    const todas = [...datosOperativos.macros, ...datosOperativos.micros];
    const abiertas = todas.filter((a) => a.estado !== 'hecha');
    const enCurso = abiertas.filter((a) => a.estado === 'en_curso').length;
    const pendientes = abiertas.length - enCurso;
    const hechas = todas.length - abiertas.length;
    return {
      total: activos.length, retirados: retirados.length,
      abiertas: abiertas.length, enCurso, pendientes, hechas, totalTareas: todas.length,
    };
  }, [datosOperativos.macros, datosOperativos.micros, activos.length, retirados.length]);
  const matriz = useMemo(() => construirMatrizResponsabilidades(datosOperativos), [datosOperativos]);
  // Medición acotada al Equipo cuantitativo: el anillo de distribución solo
  // agrega actividades con al menos un asignado medible (responsablesDeActividad
  // cubre las actividades multi-persona).
  const statsMedibles = useMemo(() => {
    const ids = new Set(responsablesMedibles(datosOperativos).map((persona) => persona.id));
    const todas = [...datosOperativos.macros, ...datosOperativos.micros]
      .filter((actividad) => responsablesDeActividad(actividad).some((id) => ids.has(id)));
    const enCurso = todas.filter((actividad) => actividad.estado === 'en_curso').length;
    const hechas = todas.filter((actividad) => actividad.estado === 'hecha').length;
    return { total: todas.length, enCurso, hechas, pendientes: todas.length - enCurso - hechas };
  }, [datosOperativos]);
  const gestion = useMemo(() => ({
    grupos: (data.gruposEquipo ?? []).length,
    conGrupo: activos.filter((item) => item.grupoId).length,
    sinGrupo: activos.filter((item) => !item.grupoId).length,
  }), [data.gruposEquipo, activos]);
  const resumenDisponibilidad = useMemo(() => ({
    dias: activos.reduce((total, persona) => total + horasADias(
      leerDisponibilidadSemanal(data.disponibilidades, persona.id, semanaDisponibilidad)?.horasDisponibles
    ), 0),
    excepciones: (data.disponibilidades ?? []).filter((item) => item.semana === semanaDisponibilidad).length,
  }), [data.disponibilidades, activos, semanaDisponibilidad]);

  const seccionesPersonas = useMemo(() => [
    ...(data.gruposEquipo ?? []).map((grupo) => ({
      id: grupo.id,
      nombre: grupo.nombre,
      personas: activos.filter((persona) => persona.grupoId === grupo.id),
    })),
    {
      id: 'sin-grupo',
      nombre: 'Sin grupo',
      personas: activos.filter((persona) => !persona.grupoId),
    },
  ].filter((seccion) => seccion.personas.length > 0), [data.gruposEquipo, activos]);
  // Con un solo grupo, la persona nueva entra en él: dejarla «Sin grupo» la
  // sacaba de la carga medida sin que nadie lo decidiera.
  const abrirNuevo = () => setFormPersona({
    id: null, nombre: '', rol: 'sin_definir', correo: '',
    grupoId: (data.gruposEquipo ?? []).length === 1 ? data.gruposEquipo[0].id : null,
  });
  const abrirEdicion = (persona) => setFormPersona({
    id: persona.id, nombre: persona.nombre, rol: persona.rol, grupoId: persona.grupoId ?? null,
    correo: persona.correo ?? '',
  });
  const opcionesGrupo = [
    { value: '', label: 'Sin grupo' },
    ...(data.gruposEquipo ?? []).map((grupo) => ({ value: grupo.id, label: grupo.nombre })),
  ];
  // Correo opcional de la persona: vacío se acepta; si viene, debe tener
  // forma de correo y no estar ya en otra ficha (activa o retirada).
  const correoPersona = formPersona ? normalizarCorreo(formPersona.correo) : null;
  const correoPersonaInvalido = Boolean(correoPersona) && !correoValido(correoPersona);
  const correoPersonaRepetido = Boolean(correoPersona) && !correoPersonaInvalido
    && correoEnUso(data, correoPersona, formPersona?.id ?? null);
  const faltantesPersona = formPersona ? [
    !formPersona.nombre.trim() && 'nombre y apellido',
    correoPersonaInvalido && 'un correo válido',
    correoPersonaRepetido && 'un correo que no use otra persona',
  ] : [];
  const nombreGrupoDuplicado = formGrupo && (data.gruposEquipo ?? []).some((grupo) =>
    grupo.id !== formGrupo.id
    && grupo.nombre.localeCompare(formGrupo.nombre.trim(), 'es', { sensitivity: 'base' }) === 0);

  // Conteo real de macros y micros del universo medible (QA §4: los ceros
  // se muestran como dato, no se fabrican tendencias).
  const distribucionEquipo = [
    { nombre: 'Hechas', valor: statsMedibles.hechas, color: 'var(--success)' },
    { nombre: 'En curso', valor: statsMedibles.enCurso, color: 'var(--signal)' },
    { nombre: 'Pendientes', valor: statsMedibles.pendientes, color: 'var(--dato-resto)' },
  ];

  return (
    <div className={`page-frame ${vista === 'disponibilidad' ? 'has-toolbar' : ''}`.trim()}>
      {/* Nivel 4: dónde estoy. Los conteos son una línea de estado; el detalle
          vive en la superficie (Distribución de estados, matriz, resumen). */}
      <PageHeader
        eyebrow="Equipo"
        title={vista === 'carga-actual' || vista === 'disponibilidad' ? 'Carga' : vista === 'cobertura' ? 'Funciones' : 'Personas'}
        modes={vista === 'carga-actual' || vista === 'disponibilidad' ? <ModosCarga actual={vista} /> : null}
        meta={<Cifras items={vista === 'carga-actual'
          ? [
            // Equipo vacío (17 dic): sin «0 integrantes 0 actividades 0 en curso».
            stats.total > 0 && { valor: stats.total, etiqueta: stats.total === 1 ? 'integrante' : 'integrantes' },
            stats.abiertas > 0 && { valor: stats.abiertas, etiqueta: stats.abiertas === 1 ? 'actividad abierta' : 'actividades abiertas' },
            stats.enCurso > 0 && { valor: stats.enCurso, etiqueta: 'en curso' },
          ]
          : vista === 'cobertura'
            ? [
              matriz.funciones > 0 && { valor: matriz.funciones, etiqueta: matriz.funciones === 1 ? 'función asignada' : 'funciones asignadas' },
              // Avisos solo cuando hay algo que avisar (17 dic): «0 participaron sin función».
              matriz.historicas > 0 && { valor: matriz.historicas, etiqueta: matriz.historicas === 1 ? 'participó sin función' : 'participaron sin función' },
              matriz.proyectosSinCoordinacion > 0 && { valor: matriz.proyectosSinCoordinacion, etiqueta: matriz.proyectosSinCoordinacion === 1 ? 'proyecto sin coordinador' : 'proyectos sin coordinador', tono: 'alerta' },
            ]
            : vista === 'disponibilidad'
              ? [
                { valor: resumenDisponibilidad.dias, etiqueta: resumenDisponibilidad.dias === 1 ? 'día de capacidad' : 'días de capacidad' },
                resumenDisponibilidad.excepciones > 0 && { valor: resumenDisponibilidad.excepciones, etiqueta: resumenDisponibilidad.excepciones === 1 ? 'cambio de horario' : 'cambios de horario' },
              ]
              : [
                // Personas y grupos ya se cuentan en la cabecera de su región
                // (18 dic): aquí queda solo el aviso.
                gestion.sinGrupo > 0 && { valor: gestion.sinGrupo, etiqueta: 'sin grupo', tono: 'alerta' },
              ]} />}
        action={vista === 'integrantes' ? (
          <span className="equipo-acciones-cabecera">
            {/* Jerarquía (U33): ventana interactiva, no una sección propia. */}
            <button type="button" className="btn-ghost equipo-boton-estructura" onClick={() => setEstructuraAbierta(true)}
              aria-label="Estructura del equipo"
              title="Quién responde a quién: arrastra personas y grupos para armar la estructura">
              <IconOrganigrama aria-hidden="true" /> <span className="equipo-boton-estructura-texto">Estructura del equipo</span>
            </button>
            <button ref={agregarIntegranteRef} className="btn-cta" onClick={abrirNuevo}>
              <IconAgregar aria-hidden="true" /> Agregar integrante
            </button>
          </span>
        ) : null}
      />
      {vista === 'disponibilidad' && (
        <div className="page-frame-toolbar">
          <ViewToolbar label="Semana de disponibilidad" className="view-bar equipo-availability-toolbar">
            <div className="equipo-availability-period" role="group" aria-label="Cambiar semana">
              <Button label="Anterior" variant="ghost" size="sm" onClick={() => setSemanaDisponibilidad((actual) => addDays(actual, -7))} />
              <SelectorFecha etiqueta="Semana" valor={semanaDisponibilidad} onCambio={(v) => v && setSemanaDisponibilidad(lunesDe(v))} />
              <Button label="Siguiente" variant="ghost" size="sm" onClick={() => setSemanaDisponibilidad((actual) => addDays(actual, 7))} />
            </div>
            <span className="equipo-availability-note">Estas horas se usan en Esta semana y Próximas semanas</span>
          </ViewToolbar>
        </div>
      )}
      <div className="page-frame-body equipo-body es-workbench">
        {activos.length === 0 && vista !== 'integrantes' ? (
        <div className="empty-state empty-brand">
          <img className="empty-mark" src={ISOTIPO_MONO} alt="" />
          <h3>No hay integrantes activos</h3>
          <p>Reactiva o agrega integrantes para ver esta sección.</p>
          <div className="empty-actions">
            <button className="btn-cta" onClick={() => setEquipoSeccion?.('integrantes')}>
              <IconAgregar aria-hidden="true" /> Ir a Integrantes
            </button>
          </div>
        </div>
        ) : activos.length === 0 && retirados.length === 0 ? (
        <div className="empty-state empty-brand">
          <img className="empty-mark" src={ISOTIPO_MONO} alt="" />
          <h3>Aún no hay integrantes</h3>
          <p>Registra integrantes y confirma sus cargos para repartir actividades y seguir su carga.</p>
          <div className="empty-actions">
            <button className="btn-cta" onClick={vista === 'integrantes' ? abrirNuevo : () => setEquipoSeccion?.('integrantes')}>
              <IconAgregar aria-hidden="true" /> {vista === 'integrantes' ? 'Agregar integrante' : 'Ir a Integrantes'}
            </button>
          </div>
        </div>
        ) : vista === 'carga-actual' ? (
        <ViewGrid template="cols-main-context" className="equipo-grid-carga">
          <ViewRegion
            eyebrow="Semana en curso"
            title="Resumen por integrante"
            // Con un solo grupo su cabecera ya cuenta a las personas: no repetirlo.
            meta={seccionesPersonas.length > 1 ? `${stats.total} ${stats.total === 1 ? 'integrante activo' : 'integrantes activos'}` : undefined}
            className="equipo-region-personas"
            flush
            label="Resumen de carga por integrante"
          >
            {seccionesPersonas.map((seccion) => (
              <section className="equipo-work-group" aria-label={seccion.nombre} key={seccion.id}>
                <header className="equipo-work-group-head">
                  <span className="micro-label">Grupo</span>
                  <h3 className="section-title">{seccion.nombre}</h3>
                  <span className="tnum">{seccion.personas.length} {seccion.personas.length === 1 ? 'integrante' : 'integrantes'}</span>
                </header>
                <div className="equipo-work-list">
                  {seccion.personas.map((persona) => (
                    <FilaCargaActual key={persona.id} data={datosOperativos} resp={persona} mutate={mutate} abrirProyecto={abrirProyecto} />
                  ))}
                </div>
              </section>
            ))}
            <footer className="equipo-carga-pie">
              Cada día cuenta según el esfuerzo de la actividad, del 1 al 10: con 5 cuenta como un día; con 8, como 1,6; con 3, como 0,6. Solo se mide la carga del Equipo cuantitativo.
            </footer>
          </ViewRegion>
          <ViewRegion
            eyebrow="Equipo cuantitativo"
            title="Distribución de estados"
            className="equipo-region-distribucion"
            bodyClassName="equipo-distribucion-body"
            label="Actividades del Equipo cuantitativo por estado"
          >
            <AnilloDistribucion
              partes={distribucionEquipo}
              centro={statsMedibles.total}
              centroEtiqueta={statsMedibles.total === 1 ? 'actividad' : 'actividades'}
              titulo="Actividades del Equipo cuantitativo por estado"
            />
            <LeyendaDistribucion
              label="Actividades del Equipo cuantitativo por estado"
              items={distribucionEquipo.map((parte) => ({ nombre: parte.nombre, valor: parte.valor, color: parte.color }))}
            />
            <p className="equipo-distribucion-nota">
              <span>Actividades en proyectos activos</span>
              <span>Las semanas futuras están en Próximas semanas</span>
            </p>
          </ViewRegion>
        </ViewGrid>
        ) : vista === 'cobertura' ? (
        <ViewGrid className="equipo-grid-cobertura">
          <ViewRegion
            eyebrow="Proyectos activos"
            title="Funciones por persona"
            meta="Se edita en Funciones del proyecto"
            className="equipo-region-cobertura"
            flush
            bodyClassName="equipo-cobertura-body"
            label="Funciones asignadas en cada proyecto activo"
          >
            <MatrizResponsabilidades
              matriz={matriz}
              abrirProyecto={(proyectoId) => abrirProyecto?.(proyectoId, 'equipo-roles')}
              mostrarResumen={false}
            />
          </ViewRegion>
        </ViewGrid>
        ) : vista === 'disponibilidad' ? (
          <AvailabilityPanel
            responsables={activos}
            disponibilidades={data.disponibilidades}
            semana={semanaDisponibilidad}
            onDisponibilidadChange={(registro) => mutate(mut.setDisponibilidadSemanal(registro))}
            onDisponibilidadReset={(registro) => mutate(mut.clearDisponibilidadSemanal(registro))}
          />
        ) : (
        <ViewGrid template="cols-main-context" className="equipo-grid-integrantes">
          <DirectorioEquipo data={data} perfil={perfil} onSoyYo={elegirYo} onEditar={abrirEdicion} onRetirar={setPersonaEliminar}
            // Su espacio entero es el destino: no hay fila que señalar.
            onVerEspacio={(persona) => irA(`/equipo/tu-espacio?persona=${encodeURIComponent(persona.id)}`, { destacar: false })}
            onReactivar={(persona) => mutate(mut.reactivarResponsable(persona.id))} />
          <GestionGrupos
            data={data}
            activos={activos}
            perfil={perfil}
            onMiEquipo={elegirMiEquipo}
            onNuevo={() => setFormGrupo({ id: null, nombre: '' })}
            onEditar={(grupo) => setFormGrupo({ id: grupo.id, nombre: grupo.nombre })}
            onEliminar={setGrupoEliminar}
            nuevoGrupoRef={nuevoGrupoRef}
          />
        </ViewGrid>
        )}
      </div>
      {formPersona && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormPersona(null)} purpose="form" width="var(--dialog-width-person)">
          <AppDialogHeader
            title={formPersona.id ? 'Editar integrante' : 'Agregar integrante'}
            subtitle="Directorio y grupos"
            onClose={() => setFormPersona(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            <div className="form-inline">
              <div style={{ flex: 1, minWidth: 'var(--field-min-wide)' }}>
                <TextInput label="Nombre" value={formPersona.nombre} placeholder="Nombre y apellido"
                  onChange={(v) => setFormPersona({ ...formPersona, nombre: v })} />
              </div>
              <Selector label="Cargo"
                options={ROLES}
                value={formPersona.rol}
                onChange={(v) => setFormPersona({ ...formPersona, rol: v })} />
            </div>
            <Selector
              label="Grupo"
              description="El grupo ordena el directorio. Solo se mide la carga del Equipo cuantitativo."
              options={opcionesGrupo}
              value={formPersona.grupoId ?? ''}
              onChange={(v) => setFormPersona({ ...formPersona, grupoId: v || null })}
            />
            <TextInput
              type="email"
              label="Correo"
              description="Opcional. Con este correo entra a la versión web."
              value={formPersona.correo ?? ''}
              placeholder="nombre@ejemplo.com"
              status={correoPersonaInvalido
                ? { type: 'error', message: 'Escribe un correo completo, como nombre@ejemplo.com.' }
                : correoPersonaRepetido
                  ? { type: 'error', message: 'Otra persona del equipo ya usa este correo.' }
                  : undefined}
              onChange={(v) => setFormPersona({ ...formPersona, correo: v })}
            />
            <div className="dialog-actions">
              <AvisoFaltante id="faltante-persona" accion={formPersona.id ? 'guardar' : 'agregarla'} faltantes={faltantesPersona} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormPersona(null)} />
              <Button label={formPersona.id ? 'Guardar cambios' : 'Agregar al equipo'} variant="primary"
                isDisabled={faltantesPersona.some(Boolean)}
                {...motivoFaltante('faltante-persona', faltantesPersona)}
                onClick={() => {
                  mutate(formPersona.id
                    ? mut.updResponsable(formPersona.id, formPersona)
                    : mut.addResponsable(formPersona));
                  setFormPersona(null);
                }} />
            </div>
          </div>
        </Dialog>
      )}
      {estructuraAbierta && (
        <EstructuraEquipo data={data} mutate={mutate} activos={activos} onCerrar={() => setEstructuraAbierta(false)} />
      )}
      {formGrupo && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormGrupo(null)} purpose="form" width="var(--dialog-width-compact)">
          <AppDialogHeader
            title={formGrupo.id ? 'Renombrar grupo' : 'Crear grupo'}
            subtitle="Grupos del equipo"
            onClose={() => setFormGrupo(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            <TextInput
              label="Nombre del grupo"
              value={formGrupo.nombre}
              placeholder="Ej. Equipo cualitativo"
              status={nombreGrupoDuplicado ? { type: 'error', message: 'Ya existe un grupo con este nombre.' } : undefined}
              onChange={(v) => setFormGrupo({ ...formGrupo, nombre: v })}
            />
            <div className="dialog-actions">
              <AvisoFaltante id="faltante-grupo" accion={formGrupo.id ? 'guardar' : 'crear el grupo'} faltantes={[!formGrupo.nombre.trim() && 'nombre del grupo', nombreGrupoDuplicado && 'un nombre que no exista ya']} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormGrupo(null)} />
              <Button
                label={formGrupo.id ? 'Guardar nombre' : 'Crear grupo'}
                variant="primary"
                {...motivoFaltante('faltante-grupo', [!formGrupo.nombre.trim() && 'nombre del grupo', nombreGrupoDuplicado && 'un nombre que no exista ya'])}
                isDisabled={!formGrupo.nombre.trim() || nombreGrupoDuplicado}
                onClick={() => {
                  mutate(formGrupo.id
                    ? mut.updGrupoEquipo(formGrupo.id, formGrupo)
                    : mut.addGrupoEquipo(formGrupo));
                  setFormGrupo(null);
                }}
              />
            </div>
          </div>
        </Dialog>
      )}
      {grupoEliminar && (
        <ConfirmActionDialog
          title={`Eliminar ${grupoEliminar.grupo.nombre}`}
          subtitle="Grupos del equipo"
          eyebrow="No se puede deshacer"
          tone="destructive"
          confirmLabel="Eliminar grupo"
          details={[
            { label: 'Grupo', value: grupoEliminar.grupo.nombre },
            { label: 'Integrantes', value: grupoEliminar.integrantes.length },
          ]}
          note="Los integrantes y sus asignaciones se conservan; quedan sin grupo."
          fallbackFocusRef={nuevoGrupoRef}
          onClose={() => setGrupoEliminar(null)}
          onConfirm={() => {
            mutate(mut.delGrupoEquipo(grupoEliminar.grupo.id));
            setGrupoEliminar(null);
          }}
        >
          Elimina este grupo solo si ya no refleja cómo organizas el trabajo.
        </ConfirmActionDialog>
      )}
      {personaEliminar && (
        <ConfirmActionDialog
          title={`Retirar a ${personaEliminar.persona.nombre}`}
          subtitle="Directorio y grupos"
          eyebrow="Se puede deshacer"
          tone="destructive"
          confirmLabel="Retirar del equipo"
          details={[
            { label: 'Integrante', value: personaEliminar.persona.nombre },
            { label: 'Cargo', value: ROL_LABEL[personaEliminar.persona.rol] },
            { label: 'Asignaciones activas', value: personaEliminar.operativas.total },
            { label: 'Historial', value: `${personaEliminar.historicas.total} ${personaEliminar.historicas.total === 1 ? 'registro' : 'registros'}` },
          ]}
          note="Dejará de aparecer en las listas para asignar, en la capacidad y en la carga. Su historial se conserva y se puede reactivar."
          fallbackFocusRef={agregarIntegranteRef}
          onClose={() => setPersonaEliminar(null)}
          onConfirm={() => {
            mutate(mut.retirarResponsable(personaEliminar.persona.id, new Date().toISOString()));
            setPersonaEliminar(null);
          }}
        >
          No tiene asignaciones activas. Confirma que debe pasar al historial del equipo.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
