// Cierre del día — Panorama. Al final de la jornada el dueño pregunta a cada
// persona cómo va con lo que tiene entre manos (macros y micros en curso,
// compromisos de la bitácora) aunque venza en varios días, y deja constancia:
// «Va bien» o «No va bien» con el porqué. Una tarjeta por persona, cada una
// con su propio scroll (arquetipo Workbench).
import { useEffect, useMemo, useState } from 'react';
import { ESTADO_ENTREGABLE_LABEL, fmtCorto } from '../../lib/domain.js';
import {
  ESTADO_CIERRE_LABEL, ajustesCierreDia, esDiaDeCierre, historialDeTarea, indiceDeCierres,
  registroDe, resumenDelCierre, tareasDelCierre, textoDiasFija, ultimoRegistroPrevio,
} from '../../lib/cierre-dia.js';
import TareasFijasDialog from './TareasFijasDialog.jsx';
import ReporteEquipoDialog from './ReporteEquipoDialog.jsx';
import {
  ajustesReporteEquipo, etiquetaAvance, estadoReportesDelDia, horaDeEnvio, reporteDe, textoPlazoTarea,
} from '../../lib/reporte-equipo.js';
import { traerReportesAhora, useEstadoReporte } from '../../lib/reporte-equipo-sync.js';
import { pasarCompromisoAlPlan, propuestaParaCompromiso } from '../../lib/acordado.js';
import { ESTADO_COMPROMISO_LABEL } from '../../lib/compromisos.js';
import { productosDeTarea, proximasEntregas } from '../../lib/revision.js';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { Switch } from '@astryxdesign/core/Switch';
import * as mut from '../../lib/mutators.js';
import { Avatar, EmptyState, IconButton, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { IconActualizar, IconAgregar, IconCronograma, IconEntregable, IconAlerta, IconBitacora, IconCalendario, IconEnlace, IconHecha, IconRecordatorio } from '../../lib/icons.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import PanelNombrar from '../../components/PanelNombrar.jsx';
import { MenuDestino, ajusteDeDestino } from '../../components/DestinoDelPlan.jsx';
import SelectorAvanceDe from '../../components/SelectorAvanceDe.jsx';
import './cierre-dia.css';
import { colorPintado } from '../../lib/colorProyecto.js';
import SelectorHora from '../../components/SelectorHora.jsx';
import { usePulsoAlCambiar } from '../../components/Estado.jsx';

const TIPO_LABEL = { fija: 'Diaria', macro: 'Macro', micro: 'Micro', compromiso: 'Compromiso' };
const tipoDe = (tarea) => (tarea.evento ? ['Evento', tarea.horario].filter(Boolean).join(' ') : TIPO_LABEL[tarea.tipo]);


const fechaLarga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });

function NotaMotivo({ inicial, enfocar = false, onGuardar }) {
  const [texto, setTexto] = useState(inicial);
  useEffect(() => setTexto(inicial), [inicial]);
  const guardar = () => { if (texto.trim() !== inicial) onGuardar(texto); };
  return (
    <label className="cierre-motivo">
      <span>¿Qué pasa?</span>
      <textarea
        rows={2}
        // Recién marcado «No va bien», el porqué se escribe sin otro clic.
        autoFocus={enfocar}
        value={texto}
        placeholder="Escribe qué le falta o qué lo detiene"
        onChange={(event) => setTexto(event.target.value)}
        onBlur={guardar}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.blur(); }
          if (event.key === 'Escape') { setTexto(inicial); }
        }}
      />
    </label>
  );
}

// Un acuerdo que aún no pasó al plan: la propuesta de «Revisar lo acordado»
// se muestra antes de crearla, con su nombre limpio y editable, dónde va (una
// macro nueva o una micro dentro de una macro) y si nace con su entregable;
// crearla deja Deshacer.
function PasarAlPlan({ data, hoy, propuesta: inicial, describir, onPasar }) {
  const [abierto, setAbierto] = useState(false);
  const [ajustes, setAjustes] = useState({});
  const propuesta = { ...inicial, ...ajustes };
  const conEntregable = propuesta.conEntregable !== false;
  if (!abierto) {
    return (
      <button type="button" className="cierre-pasar-plan" onClick={() => setAbierto(true)}>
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
      onConfirmar={(nombre) => onPasar({ ...propuesta, nombre })}
      onCancelar={() => { setAbierto(false); setAjustes({}); }}
    >
      <span className="cierre-pasar-plan-opciones">
        <MenuDestino
          data={data}
          propuesta={propuesta}
          onCambiar={(valor) => setAjustes((previos) => ({ ...previos, ...ajusteDeDestino(data, propuesta, valor, hoy) }))}
        />
        <Switch
          label="Con entregable para tu revisión"
          value={conEntregable}
          onChange={(valor) => setAjustes((previos) => ({ ...previos, conEntregable: valor }))}
        />
        {conEntregable && (
          <SelectorAvanceDe
            proyecto={(data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)}
            valor={propuesta.avanceDe}
            onCambio={(avanceDe) => setAjustes((previos) => ({ ...previos, avanceDe }))}
          />
        )}
      </span>
    </PanelNombrar>
  );
}

// «2 de 4 revisadas» da un pulso al subir la cuenta y al quedar «Todo
// revisado»: el avance de la persona se ve moverse sin buscarlo.
function AvancePersona({ revisadas, total }) {
  const completa = revisadas === total;
  const pulso = usePulsoAlCambiar(revisadas);
  return (
    <span className="cierre-persona-avance tnum" title={`${revisadas} de ${total} ${total === 1 ? 'revisada' : 'revisadas'}`} data-completa={completa || undefined} data-estado-cambia={pulso ? '' : undefined}>
      {completa ? 'Todo revisado' : <>{revisadas} de {total}<span className="cierre-persona-avance-palabra"> {total === 1 ? 'revisada' : 'revisadas'}</span></>}
    </span>
  );
}

function TareaCierre({ tarea, persona, proyecto, fase, registro, historial, anterior, contado, productos = [], entregablesInformados = [], alPlan = null, hoy, onRegistrar, onAbrir, onLlego }) {
  const estado = registro?.estado ?? null;
  // La respuesta elegida da el mismo pulso corto que una marca de estado:
  // quien la tocó ve que tomó (solo al cambiar, no al dibujarse).
  const pulso = usePulsoAlCambiar(estado);
  const [recienMarcada, setRecienMarcada] = useState(false);
  const elegir = (valor) => {
    setRecienMarcada(valor === 'no' && estado !== 'no');
    onRegistrar({ estado: estado === valor ? null : valor, motivo: registro?.motivo ?? '' });
  };
  return (
    <li className="cierre-tarea" data-estado={estado ?? undefined} data-proyecto={proyecto ? '' : undefined}
      style={proyecto?.color ? { '--p-color': colorPintado(proyecto.color) } : undefined}>
      <div className="cierre-tarea-copia">
        {/* El proyecto primero y a la vista: su ícono, su color y su nombre. */}
        {/* Una tarea diaria sin proyecto ya lo dice su etiqueta «Diaria». */}
        {proyecto
          ? <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="cierre-tarea-proyecto" />
          : tarea.tipo !== 'fija' && <span className="cierre-tarea-sin-proyecto">Sin proyecto</span>}
        <button type="button" className="cierre-tarea-titulo" onClick={onAbrir} title={{ compromiso: 'Abrir la nota en la bitácora', fija: 'Editar las tareas diarias' }[tarea.tipo] ?? 'Abrir en el Plan'}>
          {tarea.titulo}
        </button>
        <span className="cierre-tarea-meta">
          <span className="cierre-tipo" data-tipo={tarea.tipo}>{tipoDe(tarea)}</span>
          {/* Un compromiso en curso o en espera lo dice como una micro. */}
          {tarea.tipo === 'compromiso' && ['en_curso', 'en_espera'].includes(tarea.estado) && <span>{ESTADO_COMPROMISO_LABEL[tarea.estado]}</span>}
          {tarea.espera && (
            <span className={tarea.espera.tarde ? 'is-vencida' : undefined} title={tarea.espera.que ?? undefined}>
              {tarea.espera.abierta ? `Sigue hasta ${tarea.espera.que}` : <>{tarea.espera.tarde ? 'Sin respuesta' : 'En espera'}{tarea.espera.de ? ` de ${tarea.espera.de}` : ''}</>}
            </span>
          )}
          {fase && <span>{tarea.tipo === 'fija' ? `Mientras dure "${fase}"` : `Macro: ${fase}`}</span>}
          <span className={`tnum ${tarea.vencida ? 'is-vencida' : ''}`}>{textoPlazoTarea(tarea, hoy)}</span>
        </span>
      </div>
      {/* El producto que sale de esta tarea y en qué va: la corrección y su */}
      {/* plazo, o el día en que se entrega. */}
      {productos.length > 0 && (
        <ul className="cierre-productos" aria-label="Productos de esta tarea">
          {productos.map((producto) => (
            <li key={producto.id} data-fase={producto.fase}>
              <IconEntregable aria-hidden="true" />
              <span>{producto.nombre}</span>
              <strong className="tnum">{producto.texto}</strong>
            </li>
          ))}
        </ul>
      )}
      {alPlan && <PasarAlPlan {...alPlan} />}
      {contado && (
        <p className="cierre-contado" data-avance={contado.avance}>
          <strong>{etiquetaAvance(tarea, contado.avance)}</strong>
          {contado.nota && <span>{contado.nota}</span>}
        </p>
      )}
      {entregablesInformados.length > 0 && (
        <ul className="cierre-entregables-informados" aria-label="Entregables según su reporte">
          {entregablesInformados.map((e) => (
            <li key={e.id}>
              <IconEntregable aria-hidden="true" />
              <span>{e.nombre}</span>
              <strong>{ESTADO_ENTREGABLE_LABEL[e.estado]}</strong>
            </li>
          ))}
        </ul>
      )}
      <div className="cierre-tarea-control" role="group" aria-label={`Estado de ${tarea.titulo}, de ${persona.nombre}`}>
        {/* En espera de alguien de fuera: se pregunta si llegó la respuesta. */}
        {tarea.espera && (
          <button type="button" className="cierre-opcion" data-valor="bien" onClick={() => { onLlego?.(); elegir('bien'); }}>
            <IconHecha aria-hidden="true" /> Llegó la respuesta
          </button>
        )}
        <button type="button" className="cierre-opcion" data-valor="bien" aria-pressed={estado === 'bien'} data-estado-cambia={pulso && estado === 'bien' ? '' : undefined} onClick={() => elegir('bien')}>
          <IconHecha aria-hidden="true" /> {tarea.espera ? 'Sigue en espera' : ESTADO_CIERRE_LABEL.bien}
        </button>
        <button type="button" className="cierre-opcion" data-valor="no" aria-pressed={estado === 'no'} data-estado-cambia={pulso && estado === 'no' ? '' : undefined} onClick={() => elegir('no')}>
          <IconAlerta aria-hidden="true" /> {ESTADO_CIERRE_LABEL.no}
        </button>
      </div>
      {estado === 'no' && (
        <NotaMotivo inicial={registro?.motivo ?? ''} enfocar={recienMarcada} onGuardar={(motivo) => onRegistrar({ estado: 'no', motivo })} />
      )}
      {historial.some((dia) => dia.registro) && (
      <div className="cierre-tarea-pie">
        <ol className="cierre-historial" aria-label="Días hábiles anteriores">
          {historial.map(({ fecha, registro: previo }) => (
            <li
              key={fecha}
              data-estado={previo?.estado ?? 'sin'}
              title={`${fmtCorto(fecha)}: ${previo ? ESTADO_CIERRE_LABEL[previo.estado] : 'Sin revisar'}${previo?.motivo ? `, ${previo.motivo}` : ''}`}
            />
          ))}
        </ol>
        {anterior && (
          <span className="cierre-anterior">
            {fmtCorto(anterior.fecha)}: {ESTADO_CIERRE_LABEL[anterior.estado]}{anterior.motivo ? `, ${anterior.motivo}` : ''}
          </span>
        )}
      </div>
      )}
    </li>
  );
}

const horaBonita = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
};

// Reporte de hoy: lo primero que se lee al abrir el aviso. Una ficha por
// persona con su envío (en plazo, fuera de plazo o pendiente) y sus
// tareas en espera; tocarla lleva a su tarjeta. Primero quien falta, luego
// quien tiene tareas en espera.
function ReportesDeHoy({ reportes, hora, pasoLaHora, conexion, conTarjeta }) {
  const trabadas = (reporte) => (reporte?.tareas ?? []).filter((tarea) => tarea.avance === 'trabada').length;
  const orden = (item) => (!item.reporte ? 0 : trabadas(item.reporte) ? 1 : 2);
  const fichas = [...reportes.personas].sort((a, b) => orden(a) - orden(b));
  const ir = (persona) => {
    const tarjeta = document.querySelector(`[aria-label="${CSS.escape(`Cierre de ${persona.nombre}`)}"]`);
    if (!tarjeta) return;
    tarjeta.scrollIntoView({ block: 'start', behavior: 'smooth' });
    tarjeta.setAttribute('data-llegada', '');
    setTimeout(() => tarjeta.removeAttribute('data-llegada'), 1800);
  };
  const faltan = reportes.faltan.length;
  return (
    <section className="cierre-reportes" aria-label="Reporte de hoy del equipo">
      <div className="cierre-reportes-cabeza">
        <span className="micro-label">Reporte de hoy</span>
        <strong className="tnum" data-tono={faltan ? (pasoLaHora ? 'danger' : 'warn') : 'ok'}>
          {faltan ? `${reportes.enviaron.length} de ${reportes.personas.length} reportes recibidos` : 'Todos los reportes recibidos'}
        </strong>
        <small>Plazo {horaBonita(hora)}</small>
        {conexion.configurado && (
          <IconButton
            label={conexion.leyendo ? 'Trayendo los reportes…' : `Traer los reportes ahora${conexion.ultimaLectura ? ` (último: ${horaDeEnvio(conexion.ultimaLectura)})` : ''}`}
            Icon={IconActualizar}
            disabled={conexion.leyendo}
            onClick={() => traerReportesAhora()}
          />
        )}
      </div>
      <ul className="cierre-reportes-fichas">
        {fichas.map(({ persona, reporte }) => {
          const estado = reporte ? (reporte.aTiempo ? 'a-tiempo' : 'tarde') : (pasoLaHora ? 'falta' : 'espera');
          const detenidas = trabadas(reporte);
          const texto = reporte
            ? `${reporte.aTiempo ? 'Enviado' : 'Fuera de plazo'} ${horaDeEnvio(reporte.enviadoEn)}`
            : (pasoLaHora ? 'Sin reporte' : 'Pendiente');
          const contenido = (
            <>
              <Avatar resp={persona} />
              <span className="cierre-ficha-copia">
                <strong>{persona.nombre}</strong>
                <span className="tnum">{texto}</span>
              </span>
              {detenidas > 0 && <span className="cierre-ficha-trabada">{detenidas === 1 ? '1 en espera' : `${detenidas} en espera`}</span>}
            </>
          );
          return (
            <li key={persona.id}>
              {conTarjeta.has(persona.id) ? (
                <button type="button" className="cierre-ficha" data-estado={estado} onClick={() => ir(persona)} title={`Ver la tarjeta de ${persona.nombre}`}>
                  {contenido}
                </button>
              ) : (
                <span className="cierre-ficha" data-estado={estado}>{contenido}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function CierreDia({ data, mutate, hoy, abrirProyecto, navegar }) {
  const personas = useMemo(() => tareasDelCierre(data, hoy), [data, hoy]);
  const resumen = useMemo(() => resumenDelCierre(data, hoy, personas), [data, hoy, personas]);
  const indice = useMemo(() => indiceDeCierres(data), [data]);
  const ajustes = ajustesCierreDia(data);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const proyectoDe = (id) => data.proyectos.find((proyecto) => proyecto.id === id);
  // La macro de una micro: la fase en la que se enmarca.
  const faseDe = (tarea) => {
    if (tarea.tipo === 'fija') return tarea.macroId ? data.macros.find((m) => m.id === tarea.macroId)?.nombre ?? null : null;
    if (tarea.tipo !== 'micro') return null;
    const micro = data.micros.find((m) => `micro:${m.id}` === tarea.clave);
    return micro?.macroId ? data.macros.find((m) => m.id === micro.macroId)?.nombre ?? null : null;
  };
  const diaHabil = esDiaDeCierre(data, hoy);
  const reporteActivo = ajustesReporteEquipo(data).activo;
  const reportes = useMemo(() => estadoReportesDelDia(data, hoy), [data, hoy]);
  const conexion = useEstadoReporte();
  const [dialogoReporte, setDialogoReporte] = useState(false);
  const pasoLaHora = Date.now() > Date.parse(`${hoy}T${ajustes.hora}:00-05:00`);
  // Primero quien tiene más tareas (orden fijo: marcar no mueve las tarjetas);
  // quien no tiene tareas hoy se nombra en la banda, sin tarjeta vacía.
  const reporteHoy = (responsableId) => (reporteActivo ? reporteDe(data, hoy, responsableId) : null);
  const conTareas = personas
    // Quien no tiene tareas pero envió su reporte también tiene tarjeta.
    .filter((persona) => persona.tareas.length || reporteHoy(persona.responsableId))
    .map((persona) => ({
      ...persona,
      revisadas: persona.tareas.filter((tarea) => registroDe(indice, hoy, persona.responsableId, tarea.clave)).length,
    }))
    .sort((a, b) => b.tareas.length - a.tareas.length);
  const sinTareas = personas
    .filter((persona) => !persona.tareas.length && !reporteHoy(persona.responsableId))
    .map((persona) => personaDe(persona.responsableId)).filter(Boolean);

  // Acuerdos que aún no pasaron al plan: su propuesta de macro o micro.
  const toast = useToast();
  const alPlanDe = (tarea) => {
    if (tarea.tipo !== 'compromiso') return null;
    const compromiso = { entradaId: tarea.entradaId, linea: tarea.linea };
    const propuesta = propuestaParaCompromiso(data, compromiso, hoy);
    if (!propuesta) return null;
    // Dónde va ya lo dice el selector; aquí, cuándo y quién.
    const describir = (actual) => {
      const quien = personaDe(actual.responsableId)?.nombre;
      const cuando = actual.tipo === 'micro'
        ? `Para el ${fmtCorto(actual.fin)}`
        : `Del ${fmtCorto(actual.inicio)} al ${fmtCorto(actual.fin)}`;
      return `${cuando}${quien ? `, a cargo de ${quien}` : ''}.`;
    };
    return {
      data,
      hoy,
      propuesta,
      describir,
      // Con el nombre, el destino y el entregable que dejó el dueño en el panel.
      onPasar: (final) => aplicarConDeshacer({
        toast, mutate, cambio: pasarCompromisoAlPlan(data, compromiso, final), colecciones: ['macros', 'micros', 'proyectos'],
        mensaje: `"${final.nombre}" pasó al plan como ${final.tipo}${final.conEntregable !== false ? ', con su entregable' : ''}`,
        uniqueID: 'acuerdo-al-plan',
      }),
    };
  };
  const registrar = (responsableId, tarea) => ({ estado, motivo }) => mutate(mut.registrarCierreDia({
    fecha: hoy, responsableId, clave: tarea.clave, estado, motivo, titulo: tarea.titulo, proyectoId: tarea.proyectoId,
  }));
  const [dialogoFijas, setDialogoFijas] = useState(null);
  const abrir = (tarea) => {
    if (tarea.tipo === 'fija') setDialogoFijas({ responsableId: tarea.responsableId });
    else if (tarea.tipo === 'compromiso') navegar?.(`/gestion-area/bitacora?modo=diario${tarea.proyectoId ? `&proyecto=${encodeURIComponent(tarea.proyectoId)}` : ''}&entrada=${encodeURIComponent(tarea.entradaId)}`);
    else abrirProyecto?.(tarea.proyectoId, `plan-trabajo?actividad=${encodeURIComponent(tarea.clave)}`);
  };

  if (!personas.length) {
    return (
      <ViewGrid className="cierre-vacio">
        <ViewRegion center flat label="Cierre del día sin equipo">
          <EmptyState
            variant="brand"
            title="Nadie a quien preguntar todavía"
            description="Cuando el equipo cuantitativo tenga integrantes, aquí revisarás cada día cómo va cada uno con sus tareas."
          />
        </ViewRegion>
      </ViewGrid>
    );
  }

  return (
    <ViewGrid template="rows-band-main" className="cierre-page">
      <div className="view-toolbar cierre-banda" aria-label="Resumen del cierre del día">
        <div className="cierre-banda-dia">
          <IconCalendario aria-hidden="true" />
          <span>
            <span className="micro-label">{diaHabil ? 'Cierre de hoy' : 'Hoy no es día hábil'}</span>
            <strong className="cierre-banda-fecha">{fechaLarga(hoy)}</strong>
          </span>
        </div>
        <dl className="cierre-metricas">
          {/* Sin ninguna tarea hoy las tres cifras eran «0/0 · 0 · 0» (18 dic):
              solo se muestran cuando hay algo que revisar. */}
          {resumen.total > 0 && (<>
          <div data-tono={resumen.faltan ? 'warn' : 'ok'}><dt>Por revisar</dt><dd className="tnum">{resumen.faltan}<small>/{resumen.total}</small></dd></div>
          {/* Sin problemas ni personas pendientes, «No van bien 0» y
              «Personas pendientes 0» eran ceros de relleno (18 dic). */}
          {resumen.conProblema > 0 && <div data-tono="danger"><dt>No van bien</dt><dd className="tnum">{resumen.conProblema}</dd></div>}
          {resumen.personasPendientes > 0 && <div><dt>Personas pendientes</dt><dd className="tnum">{resumen.personasPendientes}</dd></div>}
          </>)}
          {/* Si nadie tiene tareas, el vacío de abajo ya lo dice: no repetirlo. */}
          {sinTareas.length > 0 && conTareas.length > 0 && (
            // Con avatar (el nombre, en su globo) y no una lista de nombres que se partía.
            <div className="cierre-sin-tareas"><dt>Sin tareas en curso hoy</dt><dd aria-label={sinTareas.map((persona) => persona.nombre).join(', ')}>{sinTareas.map((persona) => <Avatar key={persona.id} resp={persona} title={persona.nombre} />)}</dd></div>
          )}
        </dl>
        <button type="button" className="btn-ghost cierre-fijas-boton" onClick={() => setDialogoReporte(true)}>
          <IconEnlace aria-hidden="true" /> Reporte del equipo
        </button>
        <button type="button" className="btn-ghost" onClick={() => setDialogoFijas({ responsableId: conTareas[0]?.responsableId ?? personas[0].responsableId })}>
          <IconAgregar aria-hidden="true" /> Tareas diarias
        </button>
        <div className="cierre-aviso">
          <IconRecordatorio aria-hidden="true" />
          <span className="cierre-aviso-activo">
            <Switch
              label="Avisarme a las"
              value={ajustes.aviso}
              onChange={(valor) => mutate(mut.actualizarAjustesCierreDia({ aviso: valor }))}
            />
          </span>
          <SelectorHora
            className="cierre-aviso-hora"
            etiqueta="Hora del aviso del cierre del día"
            valor={ajustes.hora}
            isDisabled={!ajustes.aviso}
            onCambio={(hora) => hora && mutate(mut.actualizarAjustesCierreDia({ hora }))}
          />
        </div>
        {reporteActivo && reportes.personas.length > 0 && (
          <ReportesDeHoy
            reportes={reportes}
            hora={ajustes.hora}
            pasoLaHora={pasoLaHora}
            conexion={conexion}
            conTarjeta={new Set(conTareas.map((persona) => persona.responsableId))}
          />
        )}
      </div>

      {conTareas.length === 0 ? (
        <ViewRegion center flat label="Nadie con tareas en curso">
          <EmptyState
            Icon={IconBitacora}
            title="Nadie tiene tareas en curso hoy"
            description="Aquí aparecerán las macros, micros y compromisos de cada persona cuando estén en curso."
          />
        </ViewRegion>
      ) : (
        <ViewGrid className="cierre-grid" style={{ '--cierre-columnas': Math.min(conTareas.length, 3) }}>
          {conTareas.map(({ responsableId, tareas, revisadas }) => {
            const persona = personaDe(responsableId);
            if (!persona) return null;
            const reporte = reporteHoy(responsableId);
            const contadoDe = new Map((reporte?.tareas ?? []).map((t) => [t.clave, t]));
            const informadosDe = (clave) => (reporte?.entregables ?? []).filter((e) => e.tareaClave === clave);
            // Lo que entrega en la semana y aún no está entre sus tareas de hoy.
            const proximas = proximasEntregas(data, responsableId, hoy, { excluir: new Set(tareas.map((t) => t.clave)) });
            return (
              <ViewRegion
                key={responsableId}
                className="cierre-persona"
                title={<span className="cierre-persona-titulo"><Avatar resp={persona} /><span className="cierre-persona-nombre" title={persona.nombre}>{persona.nombre}</span></span>}
                label={`Cierre de ${persona.nombre}`}
                meta={(
                  <span className="cierre-persona-meta">
                    {/* Que mandó su reporte se lee en la cabeza, antes de bajar por sus tareas. */}
                    {reporte && (
                      <span className="cierre-persona-reporto tnum" data-tarde={!reporte.aTiempo || undefined}
                        title={`${reporte.aTiempo ? 'Reportó' : 'Reportó tarde'} a las ${horaDeEnvio(reporte.enviadoEn)}`}>
                        <IconHecha aria-hidden="true" />
                        <span className="cierre-persona-reporto-palabra">{reporte.aTiempo ? 'Reportó' : 'Reportó tarde'} </span>
                        {horaDeEnvio(reporte.enviadoEn)}
                      </span>
                    )}
                    {tareas.length > 0 && (
                      <AvancePersona revisadas={revisadas} total={tareas.length} />
                    )}
                  </span>
                )}
                actions={(
                  <IconButton
                    label={`Agregar una tarea diaria a ${persona.nombre}`}
                    Icon={IconAgregar}
                    onClick={() => setDialogoFijas({ responsableId })}
                  />
                )}
                flush
                bodyClassName="cierre-persona-cuerpo"
              >
                <ul className="cierre-tareas">
                  {tareas.map((tarea) => (
                    <TareaCierre
                      key={tarea.clave}
                      tarea={tarea}
                      persona={persona}
                      proyecto={proyectoDe(tarea.proyectoId)}
                      registro={registroDe(indice, hoy, responsableId, tarea.clave)}
                      historial={historialDeTarea(data, responsableId, tarea.clave, hoy, 5, indice)}
                      anterior={ultimoRegistroPrevio(data, responsableId, tarea.clave, hoy)}
                      contado={contadoDe.get(tarea.clave)}
                      productos={productosDeTarea(data, tarea.clave, hoy)}
                      entregablesInformados={informadosDe(tarea.clave)}
                      fase={faseDe(tarea)}
                      hoy={hoy}
                      onRegistrar={registrar(responsableId, tarea)}
                      onLlego={tarea.espera ? () => mutate(mut.llegoLaRespuesta({ kind: tarea.tipo, id: tarea.clave.split(':')[1], fecha: hoy })) : undefined}
                      alPlan={alPlanDe(tarea)}
                      onAbrir={() => abrir(tarea)}
                    />
                  ))}
                </ul>
                {proximas.length > 0 && (
                  <section className="cierre-proximas" aria-label={`Próximas entregas de ${persona.nombre}`}>
                    <span className="micro-label">Próximas entregas</span>
                    <ul>
                      {proximas.map((entrega) => (
                        <li key={entrega.id} style={entrega.proyecto.color ? { '--p-color': colorPintado(entrega.proyecto.color) } : undefined}>
                          <ProyectoIdentidad proyecto={entrega.proyecto} size="micro" mostrarCodigo={false} className="cierre-tarea-proyecto" />
                          <span className="cierre-proximas-nombre">
                            <IconEntregable aria-hidden="true" />
                            {entrega.nombre}
                          </span>
                          <strong className="tnum">{entrega.texto}</strong>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {reporte && (reporte.extras.length > 0 || reporte.general) && (
                  <section className="cierre-reporte-extra" aria-label={`Otras actividades y observaciones de ${persona.nombre}`}>
                    <span className="micro-label">Otras actividades y observaciones</span>
                    <ul>
                      {reporte.extras.map((extra, i) => (
                        <li key={i}>
                          <strong>{proyectoDe(extra.proyectoId)?.nombre ?? 'Otros'}</strong>
                          <span>{extra.nota}</span>
                        </li>
                      ))}
                      {reporte.general && (
                        <li><strong>Observaciones</strong><span>{reporte.general}</span></li>
                      )}
                    </ul>
                  </section>
                )}
              </ViewRegion>
            );
          })}
        </ViewGrid>
      )}
      {dialogoReporte && <ReporteEquipoDialog data={data} mutate={mutate} onClose={() => setDialogoReporte(false)} />}
      {dialogoFijas && (
        <TareasFijasDialog
          data={data}
          mutate={mutate}
          hoy={hoy}
          personas={personas.map((persona) => personaDe(persona.responsableId)).filter(Boolean)}
          responsableInicial={dialogoFijas.responsableId}
          onClose={() => setDialogoFijas(null)}
        />
      )}
    </ViewGrid>
  );
}
