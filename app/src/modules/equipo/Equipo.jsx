// Equipo — seguimiento por responsable sin inferir roles que la fuente no declara.
import { useMemo, useRef, useState } from 'react';
import { avisarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { useFormularioConBorrador } from '../../components/useBorrador.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import ModosCarga from '../../components/ModosCarga.jsx';
import { Avatar, Cifras, PageHeader } from '../../components/ui.jsx';
import { partesDe } from '../../lib/carga-semanas.js';
import { capacidadDisponibleDias } from '../../lib/capacity-planning.js';
import {
  desdeCuandoCuenta, correoEnUso, correoValido, feriadosSet, hoyISO, lunesDe, matrizCarga, normalizarCorreo, responsablesMedibles, ROL_LABEL,
} from '../../lib/domain.js';
import { miPerfil } from '../../lib/enfoque.js';
import { conEseNombre } from '../../lib/ficha-persona.js';
import { useEnTelefono } from '../../lib/use-en-telefono.js';
import { actividadesAbiertasDe, ausenciasDe, resumenCarga, sinTerminarDe } from '../../lib/equipo-semanas.js';
import { tableroFunciones } from '../../lib/funciones-equipo.js';
import { IconActual, IconAgregar, IconChat, IconEditar, IconEliminar, IconOrganigrama, IconPendiente } from '../../lib/icons.js';
import { ISOTIPO_MONO } from '../../lib/marca.js';
import * as mut from '../../lib/mutators.js';
import { useStore } from '../../lib/store.jsx';
import { referenciasHistoricasResponsable, referenciasOperativasResponsable, responsablesActivos } from '../../lib/team-management.js';
import { useIrA } from '../../app/ir-a.jsx';
import { rutaPersona } from '../../lib/que-te-toca.js';
import { cargoDe } from './piezas-equipo.jsx';
import { useChat } from '../chat/chat-contexto.jsx';
import AvailabilityPanel from './AvailabilityPanel.jsx';
import CargaSemana from './CargaSemana.jsx';
import EstructuraEquipo from './EstructuraEquipo.jsx';
import FichaPersona from './FichaPersona.jsx';
import Funciones from './Funciones.jsx';
import MenuEquipo from './MenuEquipo.jsx';
import Personas from './Personas.jsx';
import RetirarPersona from './RetirarPersona.jsx';
import './piezas-equipo.css';
import './equipo.css';

const ROLES = Object.entries(ROL_LABEL).map(([value, label]) => ({ value, label }));
const VISTAS_EQUIPO = new Set(['integrantes', 'carga-actual', 'cobertura', 'disponibilidad']);
const ALIASES_EQUIPO = {
  personas: 'carga-actual',
  'cobertura-roles': 'cobertura',
  responsabilidades: 'cobertura',
  'directorio-grupos': 'integrantes',
  gestion: 'integrantes',
};

export default function Equipo({ abrirProyecto, equipoSeccion = 'integrantes', setEquipoSeccion, personaId = null }) {
  const { data, mutate, soloLectura = false } = useStore();
  const toast = useToast();
  const [formPersona, setFormPersona, borradorPersona] = useFormularioConBorrador((persona) => (persona.id ? null : 'arttracker:borrador-integrante'), { campos: ['nombre', 'correo'] });
  const [personaEliminar, setPersonaEliminar] = useState(null);
  const [porRetirar, setPorRetirar] = useState(null);
  const [formGrupo, setFormGrupo] = useState(null);
  const [grupoEliminar, setGrupoEliminar] = useState(null);
  const [estructuraAbierta, setEstructuraAbierta] = useState(false);
  const enTelefono = useEnTelefono();
  const agregarIntegranteRef = useRef(null);
  const nuevoGrupoRef = useRef(null);
  const seccionNormalizada = ALIASES_EQUIPO[equipoSeccion] ?? equipoSeccion;
  const vista = VISTAS_EQUIPO.has(seccionNormalizada) ? seccionNormalizada : 'integrantes';
  const activos = useMemo(() => responsablesActivos(data), [data]);
  // Con ?persona= se ve su ficha; sin ella, todo el equipo.
  const ficha = vista === 'integrantes' ? activos.find((persona) => persona.id === personaId) ?? null : null;
  const irA = useIrA();
  const canalDeFicha = useChat()?.estado?.personas?.find((x) => x.id === ficha?.id)?.canal;
  const elegirFicha = (id) => irA(id ? rutaPersona(id) : '/equipo/integrantes', { destacar: false });
  // Quien tiene trabajo a su nombre no se retira sin reasignarlo antes.
  const retirar = (persona) => {
    const operativas = referenciasOperativasResponsable(data, persona.id);
    if (operativas.total > 0) {
      setPorRetirar(persona.id);
      return;
    }
    setPersonaEliminar({ persona, operativas, historicas: referenciasHistoricasResponsable(data, persona.id) });
  };
  // «Mi perfil» (F5): se aplica directo y el aviso ofrece deshacer.
  const perfil = useMemo(() => miPerfil(data), [data]);
  const cambiarPerfil = (patch, mensaje) => {
    const anterior = { responsableId: perfil.yo?.id ?? '', grupoId: perfil.grupo?.id ?? '' };
    mutate(mut.actualizarMiPerfil(patch));
    avisarConDeshacer({ toast, mensaje, nombre: null, uniqueID: 'mi-perfil', deshacer: () => mutate(mut.actualizarMiPerfil(anterior)) });
  };
  const elegirYo = (persona) => cambiarPerfil(
    { responsableId: persona?.id ?? '' },
    persona ? `Marcaste a ${persona.nombre} como tú. "Yo" ya filtra lo suyo.` : 'Ningún integrante está marcado como tú.',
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

  // La semana en curso de quien se mide: la usan Personas y Esta semana.
  const cargas = useMemo(() => {
    const hoy = hoyISO();
    const semana = lunesDe(hoy);
    const feriados = feriadosSet(data);
    const desde = desdeCuandoCuenta(hoy);
    const dias = matrizCarga(datosOperativos, [semana], { desde }).get(semana);
    return new Map(responsablesMedibles(datosOperativos).map((persona) => [persona.id, {
      dias: dias?.get(persona.id)?.dias ?? 0,
      capacidad: capacidadDisponibleDias(data, persona.id, semana, { desde, feriados }),
      queda: Boolean(desde),
      partes: partesDe(dias?.get(persona.id)?.porProyecto, data.proyectos).sort((a, b) => b.dias - a.dias),
      sinTerminar: sinTerminarDe(actividadesAbiertasDe(datosOperativos, persona.id), hoy, feriados).total,
      ausencia: ausenciasDe(data, persona.id, { hoy, semanas: 1 })[0] ?? null,
    }]));
  }, [datosOperativos, data]);
  const semanal = useMemo(() => resumenCarga(
    [...cargas.values()], activos.flatMap((persona) => actividadesAbiertasDe(datosOperativos, persona.id)), hoyISO(),
  ), [cargas, activos, datosOperativos]);
  const tablero = useMemo(() => tableroFunciones(datosOperativos), [datosOperativos]);
  const sinGrupo = activos.filter((item) => !item.grupoId).length;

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
  const abrirEdicion = (persona) => {
    const antes = { id: persona.id, nombre: persona.nombre, rol: persona.rol, grupoId: persona.grupoId ?? null, correo: persona.correo ?? '' };
    setFormPersona({ ...antes, antes });
  };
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
  // Dos personas con el mismo nombre se confunden en las notas y en el chat.
  const mismoNombre = formPersona ? conEseNombre(data, formPersona.nombre, formPersona.id) : null;
  const personaEliminada = Boolean(formPersona?.id) && !data.responsables.some((persona) => persona.id === formPersona.id);
  const faltantesPersona = formPersona ? [
    !formPersona.nombre.trim() && 'nombre y apellido',
    correoPersonaInvalido && 'un correo válido',
    correoPersonaRepetido && 'un correo que no use otra persona',
  ] : [];
  const nombreGrupoDuplicado = formGrupo && (data.gruposEquipo ?? []).some((grupo) =>
    grupo.id !== formGrupo.id
    && grupo.nombre.localeCompare(formGrupo.nombre.trim(), 'es', { sensitivity: 'base' }) === 0);

  const escribirle = canalDeFicha && perfil.yo?.id !== ficha.id ? () => irA(`/equipo/chat?canal=${encodeURIComponent(canalDeFicha)}`) : null;
  // En el teléfono todo va en este menú, dentro de la ficha.
  const menuDeFicha = ficha && (
    <MenuEquipo label={`Más acciones de ${ficha.nombre}`} items={[
      ...(enTelefono && escribirle ? [{ label: 'Escribir', icon: <IconChat aria-hidden="true" />, onClick: escribirle }] : []),
      ...(enTelefono ? [{ label: 'Editar', icon: <IconEditar aria-hidden="true" />, onClick: () => abrirEdicion(ficha) }] : []),
      perfil.yo?.id === ficha.id
        ? { label: 'No soy yo', icon: <IconPendiente aria-hidden="true" />, onClick: () => elegirYo(null) }
        : { label: 'Soy yo', icon: <IconActual aria-hidden="true" />, onClick: () => elegirYo(ficha) },
      { type: 'divider' },
      { label: 'Retirar del equipo', icon: <IconEliminar aria-hidden="true" />, onClick: () => retirar(ficha) },
    ]} />
  );

  return (
    <div className="page-frame">
      {/* Nivel 4: dónde estoy. Los conteos son una línea de estado; el detalle
          vive en la superficie (Distribución de estados, matriz, resumen). */}
      <PageHeader
        eyebrow="Equipo"
        title={vista === 'carga-actual' || vista === 'disponibilidad' ? 'Carga' : vista === 'cobertura' ? 'Funciones' : 'Personas'}
        modes={vista === 'carga-actual' || vista === 'disponibilidad' ? <ModosCarga actual={vista} /> : null}
        meta={<Cifras items={vista === 'carga-actual'
          ? [
            semanal.sobre > 0 && { valor: semanal.sobre, etiqueta: 'con carga de más', tono: 'alerta' },
            semanal.conEspacio > 0 && { valor: semanal.conEspacio, etiqueta: 'con espacio' },
            semanal.vencidas > 0 && { valor: semanal.vencidas, etiqueta: semanal.vencidas === 1 ? 'actividad vencida' : 'actividades vencidas', tono: 'alerta' },
          ]
          : vista === 'cobertura'
            ? [
              tablero.sinCoordinador > 0 && { valor: tablero.sinCoordinador, etiqueta: tablero.sinCoordinador === 1 ? 'proyecto sin coordinador' : 'proyectos sin coordinador', tono: 'alerta' },
            ]
            : vista === 'disponibilidad' ? [] : [
                // Personas y grupos ya se cuentan en la cabecera de su región
                // (18 dic): aquí queda solo el aviso.
                sinGrupo > 0 && { valor: sinGrupo, etiqueta: 'sin grupo', tono: 'alerta' },
              ]} />}
        action={ficha ? !enTelefono && (
          <span className="equipo-acciones-cabecera equipo-acciones-ficha">
            {escribirle && <button type="button" className="btn-ghost" onClick={escribirle}><IconChat aria-hidden="true" /> Escribir</button>}
            <button type="button" className="btn-ghost" onClick={() => abrirEdicion(ficha)}><IconEditar aria-hidden="true" /> Editar</button>
            {menuDeFicha}
          </span>
        ) : vista === 'integrantes' && !(enTelefono && activos.length > 0) ? (
          <span className="equipo-acciones-cabecera">
            {/* Jerarquía (U33): ventana interactiva, no una sección propia. */}
            <button type="button" className="btn-ghost equipo-boton-estructura" onClick={() => setEstructuraAbierta(true)}
              aria-label="Estructura del equipo"
              title="Jefaturas de personas y grupos">
              <IconOrganigrama aria-hidden="true" /> <span className="equipo-boton-estructura-texto">Estructura del equipo</span>
            </button>
            <button ref={agregarIntegranteRef} className="btn-cta" onClick={abrirNuevo}>
              <IconAgregar aria-hidden="true" /> Agregar integrante
            </button>
          </span>
        ) : null}
      />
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
          <CargaSemana data={datosOperativos} secciones={seccionesPersonas} cargas={cargas} mutate={mutate} />
        ) : vista === 'cobertura' ? (
          <Funciones data={data} tablero={tablero} mutate={mutate} lectura={soloLectura} abrirProyecto={(proyectoId) => abrirProyecto?.(proyectoId, 'equipo-roles')} />
        ) : vista === 'disponibilidad' ? (
          <AvailabilityPanel data={data} mutate={mutate} responsables={activos} />
        ) : ficha ? (
          <FichaPersona data={data} persona={ficha} activos={activos} carga={cargas.get(ficha.id)} perfil={perfil} elegir={elegirFicha} onEditar={abrirEdicion} mutate={soloLectura ? null : mutate} acciones={enTelefono ? menuDeFicha : null} />
        ) : (
          <Personas
            data={data}
            enTelefono={enTelefono}
            agregarRef={agregarIntegranteRef}
            onAgregar={abrirNuevo}
            onEstructura={() => setEstructuraAbierta(true)}
            cargas={cargas}
            activos={activos}
            retirados={retirados}
            perfil={perfil}
            onReactivar={(persona) => mutate(mut.reactivarResponsable(persona.id))}
            onMiEquipo={elegirMiEquipo}
            nuevoGrupoRef={nuevoGrupoRef}
            onNuevoGrupo={() => setFormGrupo({ id: null, nombre: '' })}
            onEditarGrupo={(grupo) => setFormGrupo({ id: grupo.id, nombre: grupo.nombre })}
            onEliminarGrupo={setGrupoEliminar}
          />
        )}
      </div>
      {formPersona && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormPersona(null)} purpose="form" width="var(--dialog-width-person)">
          <AppDialogHeader
            title={formPersona.id ? 'Editar integrante' : 'Agregar integrante'}
            subtitle="Personas"
            onClose={() => setFormPersona(null)}
          />
          <div className="astryx-dialog-cuerpo form-stack">
            <AvisoBorrador borrador={borradorPersona.borrador} onDescartar={borradorPersona.descartar} />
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
            {mismoNombre && (
              <div className="equipo-mismo-nombre" role="status">
                <Avatar resp={mismoNombre} title="" />
                <span><strong>{mismoNombre.nombre}</strong><small>{mismoNombre.estado === 'retirado' ? 'Ya estuvo en el equipo' : ['Ya está en el equipo', cargoDe(mismoNombre)].filter(Boolean).join(', ')}</small></span>
                {mismoNombre.estado === 'retirado' && !formPersona.id && <Button label="Reactivar" variant="secondary" size="sm" onClick={() => { mutate(mut.reactivarResponsable(mismoNombre.id)); setFormPersona(null); }} />}
              </div>
            )}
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
              <AvisoFaltante id="faltante-persona" accion={formPersona.id ? 'guardar' : 'agregarla'} faltantes={faltantesPersona} yaNoEsta={personaEliminada && 'a esta persona'} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormPersona(null)} />
              <Button label={formPersona.id ? 'Guardar cambios' : 'Agregar al equipo'} variant="primary"
                isDisabled={personaEliminada || faltantesPersona.some(Boolean)}
                {...motivoFaltante('faltante-persona', faltantesPersona)}
                onClick={() => {
                  mutate(formPersona.id
                    ? mut.updResponsable(formPersona.id, cambiosDelFormulario(formPersona))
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
            title={formGrupo.id ? 'Cambiar nombre del grupo' : 'Crear grupo'}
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
          note="Los integrantes conservan sus asignaciones y quedan sin grupo."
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
      {porRetirar && activos.some((p) => p.id === porRetirar) && (
        <RetirarPersona data={data} persona={activos.find((p) => p.id === porRetirar)} yoId={perfil.yo?.id} mutate={mutate} irA={irA}
          onCerrar={() => setPorRetirar(null)}
          onRetirar={() => { mutate(mut.retirarResponsable(porRetirar, new Date().toISOString())); setPorRetirar(null); }} />
      )}
      {personaEliminar && (
        <ConfirmActionDialog
          title={`Retirar a ${personaEliminar.persona.nombre}`}
          subtitle="Personas"
          eyebrow="Se puede deshacer"
          tone="destructive"
          confirmLabel="Retirar del equipo"
          details={[
            { label: 'Integrante', value: personaEliminar.persona.nombre },
            { label: 'Cargo', value: ROL_LABEL[personaEliminar.persona.rol] },
            personaEliminar.operativas.total > 0 && { label: 'Asignaciones activas', value: personaEliminar.operativas.total },
            personaEliminar.historicas.total > 0 && { label: 'Historial', value: `${personaEliminar.historicas.total} ${personaEliminar.historicas.total === 1 ? 'registro' : 'registros'}` },
          ].filter(Boolean)}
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
