// Ajustes del espacio (tanda 3 del plan del equipo): solo coordinación. Lo que
// hace que la app hable de esta organización sin escribir su nombre en el
// código: nombre de la organización y de su metodología, tipos de cliente,
// plantilla de cierre de un servicio y si el equipo ya puede abrir su vista.
//
// Rediseño (dueño, 18 dic): «parece más un editor de texto que un configurador
// de espacio». Ahora es un configurador: secciones a la izquierda (arriba en el
// teléfono), una sección a la vista, filas con rótulo corto y su control, y las
// listas como filas editables en vez de un párrafo «uno por línea». Lo largo
// vive en un «?» o en un desplegable. Los datos guardados no cambian.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import AppDialogHeader from './AppDialogHeader.jsx';
import { COLUMNAS_OBSERVACIONES, actualizarEspacio, leerEspacio } from '../lib/espacio.js';
import { DIAS_INICIAL, ORDEN_DIAS, textoJornada } from '../lib/jornada.js';
import { DIAS_LARGOS } from '../lib/selector-fecha.js';
import { horaLegible } from '../lib/selector-hora.js';
import { EditorJornada } from './JornadaPersona.jsx';
import SelectorHora from './SelectorHora.jsx';
import { verComoEquipo } from '../lib/como-equipo.js';
import { PersonasEnPrueba, PuntosParaAbrir, useListaParaAbrir } from './ListaParaAbrir.jsx';
import { pasosTipoDe } from '../lib/pasos.js';
import { actualizarAjustesCierreDia, guardarPasoTipo, quitarPasoTipo } from '../lib/mutators.js';
import { ajustesCierreDia, personasDelCierre } from '../lib/cierre-dia.js';
import { ajustesReporteEquipo } from '../lib/reporte-equipo.js';
import { hoyISO } from '../lib/domain.js';
import { nombresAprendidos } from '../lib/notas-plan/nombres-aprendidos.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { proyectosOperativos } from '../lib/project-lifecycle.js';
import { guardarPauta, pautasDe } from '../lib/pautas-revision.js';
import { PLANTILLA_REPORTE_CLIENTE } from '../lib/reporte-cliente.js';
import {
  IconBitacora, IconCalendario, IconCatalogos, IconDescripcion, IconEditar, IconEquipo, IconSecFicha, IconSecReporte, IconSecRevisiones,
} from '../lib/icons.js';
import './ajustes-espacio.css';
import './jornada.css';

const ReporteEquipoDialog = lazy(() => import('../modules/gestion/ReporteEquipoDialog.jsx'));
const TareasFijasDialog = lazy(() => import('../modules/gestion/TareasFijasDialog.jsx'));

// «Ver como equipo» recarga la página con ?como=equipo: solo en la app web
// (la ventana de escritorio no navega, por seguridad).
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';

const NOMBRE_COLUMNA = new Map(COLUMNAS_OBSERVACIONES.map((c) => [c.id, c.nombre]));
const minuscula = (t) => t.replace(/^./, (c) => c.toLowerCase());

// Una fila del configurador: rótulo corto (y una línea de ayuda, si hace
// falta) a la izquierda; el control a la derecha, o debajo si no cabe.
function Fila({ titulo, ayuda, children, apilada = false, interruptor = false }) {
  return (
    <div className={`espacio-fila${apilada ? ' is-apilada' : ''}${interruptor ? ' is-interruptor' : ''}`}>
      <span className="espacio-fila-texto">
        <strong>{titulo}</strong>
        {ayuda && <span>{ayuda}</span>}
      </span>
      <span className="espacio-fila-control">{children}</span>
    </div>
  );
}

function Grupo({ titulo, children }) {
  return (
    <section className="espacio-grupo" aria-label={titulo}>
      <h4 className="espacio-grupo-titulo">{titulo}</h4>
      <div className="espacio-grupo-filas">{children}</div>
    </section>
  );
}

// Una fila de una lista: el texto se lee entero y el lápiz abre el campo, que
// se guarda al salir o con Intro; vacía, se quita. Con el campo siempre abierto,
// en el teléfono un paso largo se leía cortado.
function ElementoLista({ texto, etiqueta, onGuardar, onQuitar, onSubir, onBajar }) {
  const [valor, setValor] = useState(texto);
  const [editando, setEditando] = useState(false);
  const fila = useRef(null);
  // La fila conserva su clave al guardar (si cambiara, se desmontaría el botón
  // que se está pulsando); el texto guardado llega por props y se copia aquí.
  useEffect(() => { setValor(texto); }, [texto]);
  const confirmar = () => {
    setEditando(false);
    const limpio = valor.trim();
    if (!limpio) { onQuitar(); return; }
    if (limpio !== texto) onGuardar(limpio);
  };
  return (
    <li className="espacio-lista-fila" ref={fila}>
      {editando ? (
        <TextInput label={etiqueta} isLabelHidden size="sm" value={valor} onChange={setValor} onBlur={confirmar} hasAutoFocus
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            e.currentTarget.blur();
            requestAnimationFrame(() => fila.current?.querySelector('[data-editar]')?.focus());
          }} />
      ) : <span className="espacio-lista-nombre">{valor}</span>}
      <span className="espacio-lista-acciones">
        {onSubir && <Button label={`Subir "${texto}"`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">↑</span>} isDisabled={!onSubir.puede} onClick={onSubir.hacer} />}
        {onBajar && <Button label={`Bajar "${texto}"`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">↓</span>} isDisabled={!onBajar.puede} onClick={onBajar.hacer} />}
        {/* Al escribir guarda su sitio: así los otros botones no se corren bajo el puntero. */}
        <span style={editando ? { visibility: 'hidden' } : undefined}><Button label={`Editar "${texto}"`} variant="ghost" size="sm" isIconOnly icon={<IconEditar aria-hidden="true" />} data-editar="" onClick={() => setEditando(true)} /></span>
        <Button label={`Quitar "${texto}"`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">×</span>} onClick={onQuitar} />
      </span>
    </li>
  );
}

// Lista editable: una fila por elemento y un campo para agregar. Recibe y
// devuelve [{ id?, texto }]: renombrar conserva el id (los proyectos que ya
// usan un tipo no lo pierden).
function ListaEditable({ etiqueta, elementos, onCambio, ordenable = false, agregar = 'Agregar', vacia }) {
  const [nuevo, setNuevo] = useState('');
  // Claves estables por fila, que siguen a cada elemento al quitar, mover o
  // sumar; si la lista cambia desde fuera (otro largo), se rehacen.
  const contador = useRef(0);
  const nuevaClave = () => { contador.current += 1; return `f${contador.current}`; };
  const claves = useRef([]);
  if (claves.current.length !== elementos.length) claves.current = elementos.map(() => nuevaClave());
  const cambiar = (i, texto) => onCambio(elementos.map((e, j) => (j === i ? { ...e, texto } : e)));
  const quitar = (i) => {
    claves.current = claves.current.filter((_, j) => j !== i);
    onCambio(elementos.filter((_, j) => j !== i));
  };
  const mover = (i, salto) => {
    const mov = (arr) => { const l = [...arr]; const [e] = l.splice(i, 1); l.splice(i + salto, 0, e); return l; };
    claves.current = mov(claves.current);
    onCambio(mov(elementos));
  };
  const sumar = () => {
    const texto = nuevo.trim();
    if (!texto) return;
    claves.current = [...claves.current, nuevaClave()];
    onCambio([...elementos, { texto }]);
    setNuevo('');
  };
  return (
    <div className="espacio-lista">
      {elementos.length > 0 ? (
        <ol className={`espacio-lista-filas${ordenable ? ' is-ordenable' : ''}`} aria-label={etiqueta}>
          {elementos.map((e, i) => (
            <ElementoLista key={e.id ?? claves.current[i]} texto={e.texto} etiqueta={`${etiqueta} ${i + 1}`}
              onGuardar={(t) => cambiar(i, t)} onQuitar={() => quitar(i)}
              onSubir={ordenable ? { puede: i > 0, hacer: () => mover(i, -1) } : null}
              onBajar={ordenable ? { puede: i < elementos.length - 1, hacer: () => mover(i, 1) } : null} />
          ))}
        </ol>
      ) : vacia && <span className="espacio-vacio">{vacia}</span>}
      <span className="espacio-lista-agregar">
        <TextInput label={`${agregar} a ${minuscula(etiqueta)}`} isLabelHidden size="sm" placeholder={agregar}
          value={nuevo} onChange={setNuevo} onBlur={sumar}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sumar(); } }} />
        <Button label="Agregar" variant="secondary" size="sm" isDisabled={!nuevo.trim()} onClick={sumar} />
      </span>
    </div>
  );
}

const deTextos = (lista) => lista.map((texto) => ({ texto }));
const aTextos = (lista) => lista.map((e) => e.texto);

// Días como botones redondos: uno elegido (radio).
function UnDia({ etiqueta, valor, onCambio }) {
  return (
    <div className="jornada-dias" role="radiogroup" aria-label={etiqueta}>
      {ORDEN_DIAS.map((dia) => (
        <button key={dia} type="button" role="radio" className="jornada-dia" aria-checked={valor === dia}
          aria-pressed={valor === dia} aria-label={DIAS_LARGOS[dia]} title={DIAS_LARGOS[dia]} onClick={() => onCambio(dia)}>
          {DIAS_INICIAL[dia]}
        </button>
      ))}
    </div>
  );
}

// Un desplegable de la sección (una pauta, un paso tipo): cerrado muestra el
// nombre y cuántos puntos tiene.
function Desplegable({ titulo, resumen, children }) {
  return (
    <details className="espacio-desplegable">
      <summary><strong>{titulo}</strong><span>{resumen}</span></summary>
      <div className="espacio-desplegable-cuerpo">{children}</div>
    </details>
  );
}

const puntos = (n) => (n === 0 ? 'Sin puntos' : n === 1 ? '1 punto' : `${n} puntos`);

// Columnas de la exportación de observaciones: cuáles van y en qué orden.
function ColumnasObservaciones({ columnas, onCambio }) {
  const fuera = COLUMNAS_OBSERVACIONES.filter((c) => !columnas.includes(c.id));
  const mover = (i, salto) => {
    const lista = [...columnas];
    const [col] = lista.splice(i, 1);
    lista.splice(i + salto, 0, col);
    onCambio(lista);
  };
  return (
    <div className="espacio-lista">
      <ol className="espacio-lista-filas is-ordenable" aria-label="Columnas, en orden">
        {columnas.map((id, i) => (
          <li key={id} className="espacio-lista-fila is-fija">
            <span className="espacio-lista-nombre">{NOMBRE_COLUMNA.get(id)}</span>
            <span className="espacio-lista-acciones">
              <Button label={`Subir ${NOMBRE_COLUMNA.get(id)}`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">↑</span>}
                isDisabled={i === 0} onClick={() => mover(i, -1)} />
              <Button label={`Bajar ${NOMBRE_COLUMNA.get(id)}`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">↓</span>}
                isDisabled={i === columnas.length - 1} onClick={() => mover(i, 1)} />
              <Button label={`Quitar ${NOMBRE_COLUMNA.get(id)}`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">×</span>}
                isDisabled={id === 'observacion'} onClick={() => onCambio(columnas.filter((c) => c !== id))} />
            </span>
          </li>
        ))}
      </ol>
      {fuera.length > 0 && (
        <span className="espacio-lista-sumar">
          {fuera.map((c) => <Button key={c.id} label={`+ ${c.nombre}`} variant="secondary" size="sm" onClick={() => onCambio([...columnas, c.id])} />)}
        </span>
      )}
    </div>
  );
}

// Campo de texto que se guarda al salir.
function CampoTexto({ label, tooltip, valor, onGuardar }) {
  const [texto, setTexto] = useState(valor);
  // Si otra persona lo cambia, se ve lo suyo: salir del campo no lo pisa.
  useEffect(() => { setTexto(valor); }, [valor]);
  return (
    <TextInput label={label} isLabelHidden labelTooltip={tooltip} value={texto} onChange={setTexto}
      onBlur={() => texto.trim() !== valor && onGuardar(texto)} />
  );
}

function CampoLargo({ label, tooltip, valor, filas, onGuardar }) {
  const [texto, setTexto] = useState(valor);
  // Si otra persona lo cambia, se ve lo suyo: salir del campo no lo pisa.
  useEffect(() => { setTexto(valor); }, [valor]);
  return (
    <TextArea label={label} labelTooltip={tooltip} value={texto} rows={filas} onChange={setTexto}
      onBlur={() => texto !== valor && onGuardar(texto)} />
  );
}

// ── Secciones ────────────────────────────────────────────────────────────

function SeccionEquipo({ data, espacio, guardar, onCerrar }) {
  const paraAbrir = useListaParaAbrir(data);
  // Con algo que bloquea (p. ej. la web abierta), no se enciende; sí se apaga.
  const bloqueado = paraAbrir.faltaBloqueante && !espacio.equipoAbierto;
  const abierta = espacio.equipoAbierto;
  return (
    <>
      <div className="espacio-estado" data-abierta={abierta}>
        <IconEquipo className="espacio-estado-icono" aria-hidden="true" />
        <span className="espacio-estado-texto">
          <strong>{abierta ? 'El equipo ya puede entrar' : 'La app está cerrada al equipo'}</strong>
          <span>{abierta ? 'Ven proyectos, cronograma y entregables.' : 'Hoy solo ven la consulta del cronograma.'}</span>
        </span>
        <Switch label="Abrir la app al equipo" isLabelHidden value={abierta} isDisabled={bloqueado}
          disabledMessage="Falta algo de la lista de abajo" onChange={(valor) => guardar({ equipoAbierto: valor })} />
      </div>
      <Grupo titulo="Antes de abrir">
        <PuntosParaAbrir lista={paraAbrir} />
      </Grupo>
      <div className="espacio-grupo-filas">
        <PersonasEnPrueba data={data} onCambio={(ids) => guardar({ personasPrueba: ids })} />
      </div>
      <span className="espacio-acciones">
        {EN_LA_NUBE && <Button label="Ver como equipo" variant="secondary" size="sm" onClick={() => verComoEquipo(true)} />}
        {/* Vistas por rol (16 dic, A3): las medidas de la prueba se abren desde aquí. */}
        <Button label="Ver las medidas de la prueba" variant="secondary" size="sm"
          onClick={() => { onCerrar(); window.location.hash = '#/equipo/prueba'; }} />
      </span>
      <details className="espacio-nota">
        <summary>Información visible para el equipo</summary>
        <p>
          Quien entra con rol de equipo ve el trabajo de todos: proyectos, cronograma y entregables con sus
          observaciones. No ve la carga, el presupuesto, los riesgos, las oportunidades ni tus notas.
          Con la app cerrada, ve la consulta del cronograma.
        </p>
      </details>
    </>
  );
}

function SeccionOrganizacion({ espacio, guardar }) {
  return (
    <Grupo titulo="Nombres">
      <Fila titulo="Organización" ayuda='En "Realizado por" y en quien confirma.'>
        <CampoTexto label="Nombre de la organización" valor={espacio.organizacion} onGuardar={(organizacion) => guardar({ organizacion })} />
      </Fila>
      <Fila titulo="Metodología" ayuda="En los controles por etapa e indicadores.">
        <CampoTexto label="Nombre de la metodología" valor={espacio.metodologia} onGuardar={(metodologia) => guardar({ metodologia })} />
      </Fila>
    </Grupo>
  );
}

function SeccionTipos({ espacio, guardar }) {
  const tipos = (lista) => lista.map((t) => ({ id: t.id, texto: t.nombre }));
  const deVuelta = (lista) => lista.map((e) => ({ id: e.id, nombre: e.texto }));
  return (
    <>
      <Grupo titulo="Tipos de cliente">
        <ListaEditable etiqueta="Tipo de cliente" elementos={tipos(espacio.tiposCliente)}
          onCambio={(l) => guardar({ tiposCliente: deVuelta(l) })} />
      </Grupo>
      <Grupo titulo="Tipos de entregable">
        <ListaEditable etiqueta="Tipo de entregable" elementos={tipos(espacio.tiposEntregable)}
          onCambio={(l) => guardar({ tiposEntregable: deVuelta(l) })} />
      </Grupo>
      <Grupo titulo="Pasos para cerrar un servicio">
        <ListaEditable etiqueta="Paso de cierre" ordenable elementos={deTextos(espacio.plantillaCierre)}
          onCambio={(l) => guardar({ plantillaCierre: aTextos(l) })} agregar="Agregar un paso" />
      </Grupo>
    </>
  );
}

function SeccionRitmo({ espacio, guardar }) {
  const { estadoSemanal, preguntaSemanal, reporteCliente, reporteDia } = espacio;
  return (
    <>
      <Grupo titulo="Días y horario del equipo">
        <Fila titulo="Jornada" ayuda="Cada persona puede tener la suya en Equipo." apilada>
          <EditorJornada jornada={espacio.jornada} etiqueta="Días de trabajo del equipo" onCambio={(jornada) => guardar({ jornada })} />
        </Fila>
      </Grupo>
      <Grupo titulo="Cada día">
        <Fila titulo="Recordar el reporte del día"
          ayuda={reporteDia.aviso ? `A las ${horaLegible(reporteDia.hora)}, si todavía no está escrito. Solo dentro de la app.` : 'Apagado.'} interruptor>
          <Switch label="Recordar el reporte del día" isLabelHidden value={reporteDia.aviso}
            onChange={(aviso) => guardar({ reporteDia: { ...reporteDia, aviso } })} />
        </Fila>
        {reporteDia.aviso && (
          <Fila titulo="Hora del recordatorio" apilada>
            <span className="jornada-horas">
              <SelectorHora etiqueta="Hora del recordatorio" valor={reporteDia.hora}
                onCambio={(hora) => hora && guardar({ reporteDia: { ...reporteDia, hora } })} />
            </span>
          </Fila>
        )}
      </Grupo>
      <Grupo titulo="Cada semana">
        <Fila titulo="Reunión de estatus" ayuda="El Estado semanal se arma para ese momento." apilada>
          <span className="jornada-horas">
            <UnDia etiqueta="Día de la reunión" valor={estadoSemanal.dia} onCambio={(dia) => guardar({ estadoSemanal: { ...estadoSemanal, dia } })} />
            <SelectorHora etiqueta="Hora de la reunión" valor={estadoSemanal.hora}
              onCambio={(hora) => hora && guardar({ estadoSemanal: { ...estadoSemanal, hora } })} />
          </span>
        </Fila>
        <Fila titulo="Pregunta semanal"
          ayuda={preguntaSemanal.activa
            ? `Los ${DIAS_LARGOS[preguntaSemanal.dia]} a las ${horaLegible(preguntaSemanal.hora)}, a cada persona.`
            : 'Apagada.'} interruptor>
          <Switch label="Preguntar cada semana" isLabelHidden value={preguntaSemanal.activa}
            onChange={(activa) => guardar({ preguntaSemanal: { ...preguntaSemanal, activa } })} />
        </Fila>
        {preguntaSemanal.activa && (
          <Fila titulo="Día y hora de la pregunta" ayuda="Si ese día no se trabaja, el anterior." apilada>
            <span className="jornada-horas">
              <UnDia etiqueta="Día de la pregunta" valor={preguntaSemanal.dia} onCambio={(dia) => guardar({ preguntaSemanal: { ...preguntaSemanal, dia } })} />
              <SelectorHora etiqueta="Hora de la pregunta" valor={preguntaSemanal.hora}
                onCambio={(hora) => hora && guardar({ preguntaSemanal: { ...preguntaSemanal, hora } })} />
            </span>
          </Fila>
        )}
        <Fila titulo="Reporte al cliente" ayuda="Día del borrador de avance. La app no lo envía." apilada>
          <UnDia etiqueta="Día del reporte al cliente" valor={reporteCliente.dia}
            onCambio={(dia) => guardar({ reporteCliente: { ...reporteCliente, dia } })} />
        </Fila>
      </Grupo>
    </>
  );
}

function SeccionReporte({ data, mutate }) {
  const [abierto, setAbierto] = useState(null);
  const { hora, aviso, recordar } = ajustesCierreDia(data);
  const { activo } = ajustesReporteEquipo(data);
  const personas = personasDelCierre(data);
  return (
    <>
      <Grupo titulo="Hora y aviso">
        <Fila titulo="Hora del reporte" ayuda={activo ? 'El equipo envía el suyo antes de esta hora.' : null}>
          <SelectorHora etiqueta="Hora del reporte" valor={hora} onCambio={(v) => v && mutate(actualizarAjustesCierreDia({ hora: v }))} />
        </Fila>
        <Fila titulo="Aviso a esa hora" ayuda={activo ? 'Con los reportes recibidos y los que faltan.' : 'Si falta escribir el reporte.'} interruptor>
          <Switch label="Aviso a la hora del reporte" isLabelHidden value={aviso && (activo || recordar)}
            onChange={(v) => mutate(actualizarAjustesCierreDia({ aviso: v, recordar: v }))} />
        </Fila>
      </Grupo>
      <Grupo titulo="Equipo">
        <Fila titulo="Reporte del equipo" ayuda={activo ? 'Encendido.' : 'Apagado.'}>
          <Button label="Configurar" variant="secondary" size="sm" onClick={() => setAbierto('equipo')} />
        </Fila>
        {personas.length > 0 && (
          <Fila titulo="Tareas diarias" ayuda="Lo que cada persona repite todos los días.">
            <Button label="Ver tareas" variant="secondary" size="sm" onClick={() => setAbierto('tareas')} />
          </Fila>
        )}
      </Grupo>
      <Suspense fallback={null}>
        {abierto === 'equipo' && <ReporteEquipoDialog data={data} mutate={mutate} onClose={() => setAbierto(null)} />}
        {abierto === 'tareas' && <TareasFijasDialog data={data} mutate={mutate} hoy={hoyISO()} personas={personas} onClose={() => setAbierto(null)} />}
      </Suspense>
    </>
  );
}

function SeccionRevision({ data, espacio, guardar, mutate }) {
  const pautas = pautasDe(data);
  const { plantillaObservaciones } = espacio;
  return (
    <>
      <Grupo titulo="Pautas por tipo de entregable">
        {espacio.tiposEntregable.map((tipo) => {
          const lista = pautas[tipo.id] ?? [];
          return (
            <Desplegable key={tipo.id} titulo={tipo.nombre} resumen={puntos(lista.length)}>
              <ListaEditable etiqueta={`Punto de ${tipo.nombre}`} ordenable elementos={deTextos(lista)}
                onCambio={(l) => mutate(guardarPauta({ tipoId: tipo.id, puntos: aTextos(l) }))}
                agregar="Agregar un punto" vacia="Este tipo no lleva pauta." />
            </Desplegable>
          );
        })}
      </Grupo>
      <Grupo titulo="Exportar observaciones">
        <CampoLargo label="Encabezado" filas={2} valor={plantillaObservaciones.encabezado}
          tooltip="Puedes usar {proyecto}, {entregable}, {ronda}, {fecha} y {organizacion}."
          onGuardar={(encabezado) => guardar({ plantillaObservaciones: { ...plantillaObservaciones, encabezado } })} />
        <Fila titulo="Columnas" ayuda="En este orden, agrupadas por punto de la pauta." apilada>
          <ColumnasObservaciones columnas={plantillaObservaciones.columnas}
            onCambio={(columnas) => guardar({ plantillaObservaciones: { ...plantillaObservaciones, columnas } })} />
        </Fila>
      </Grupo>
    </>
  );
}

function PasoTipo({ tipo, mutate }) {
  return (
    <Desplegable titulo={tipo.nombre} resumen={tipo.pasos.length === 1 ? '1 paso' : `${tipo.pasos.length} pasos`}>
      <Fila titulo="Nombre">
        <CampoTexto label="Nombre del paso tipo" valor={tipo.nombre}
          onGuardar={(nombre) => nombre.trim() && mutate(guardarPasoTipo({ id: tipo.id, nombre, pasos: tipo.pasos }))} />
      </Fila>
      <ListaEditable etiqueta={`Paso de ${tipo.nombre}`} ordenable elementos={deTextos(tipo.pasos)}
        onCambio={(l) => l.length && mutate(guardarPasoTipo({ id: tipo.id, nombre: tipo.nombre, pasos: aTextos(l) }))}
        agregar="Agregar un paso" />
      <span className="espacio-acciones">
        <Button label="Quitar este paso tipo" variant="ghost" size="sm" onClick={() => mutate(quitarPasoTipo(tipo.id))} />
      </span>
    </Desplegable>
  );
}

function SeccionPlantillas({ data, espacio, guardar, mutate }) {
  const pasosTipo = pasosTipoDe(data);
  const { reporteCliente } = espacio;
  return (
    <>
      <Grupo titulo="Correo del reporte al cliente">
        <CampoLargo label="Plantilla" filas={7} valor={reporteCliente.plantilla || PLANTILLA_REPORTE_CLIENTE}
          tooltip="Puedes usar {proyecto}, {cliente}, {semana}, {fecha} y {organizacion}. La app completa {avance}."
          onGuardar={(texto) => {
            const plantilla = texto.trim() === PLANTILLA_REPORTE_CLIENTE ? '' : texto;
            if (plantilla !== reporteCliente.plantilla) guardar({ reporteCliente: { ...reporteCliente, plantilla } });
          }} />
      </Grupo>
      <Grupo titulo="Listas de pasos">
        {pasosTipo.length
          ? pasosTipo.map((tipo) => <PasoTipo key={tipo.id} tipo={tipo} mutate={mutate} />)
          : <span className="espacio-vacio">Se crean desde los pasos de una tarea, con "Guardar lista".</span>}
      </Grupo>
    </>
  );
}

// Lo que se contestó dos veces igual al escribir notas. Vale para todo el equipo
// y solo en ese proyecto.
function SeccionNotas({ data, mutate }) {
  const conNombres = proyectosOperativos(data.proyectos).map((p) => ({ p, nombres: nombresAprendidos(data, p.id) })).filter((x) => x.nombres.length);
  const olvidar = (proyectoId, dicho) => mutate((d) => { const r = aplicarLote(d, [{ op: 'nota.olvidar_nombre', args: { proyectoId, dicho } }], { canal: 'interfaz' }); return r.ok ? r.datos : d; });
  if (!conNombres.length) return <span className="espacio-vacio">Todavía no hay nombres. Se agregan al elegir dos veces la misma actividad en una nota.</span>;
  return conNombres.map(({ p, nombres }) => (
    <Grupo key={p.id} titulo={p.codigo || p.nombre}>
      <ul className="espacio-lista-filas" aria-label={`Nombres en ${p.nombre}`}>
        {nombres.map((x) => (
          <li key={x.dicho} className="espacio-lista-fila">
            <span className="espacio-nombre-aprendido"><strong>"{x.dicho}"</strong><span>{x.nombre}</span></span>
            <span className="espacio-lista-acciones">
              <Button label={`Quitar "${x.dicho}"`} variant="ghost" size="sm" isIconOnly icon={<span aria-hidden="true">×</span>} onClick={() => olvidar(p.id, x.dicho)} />
            </span>
          </li>
        ))}
      </ul>
    </Grupo>
  ));
}

const SECCIONES = [
  { id: 'equipo', titulo: 'Equipo y acceso', Icono: IconEquipo, Cuerpo: SeccionEquipo,
    resumen: (e) => (e.equipoAbierto ? 'Abierta al equipo' : 'Cerrada al equipo') },
  { id: 'organizacion', titulo: 'Organización', Icono: IconSecFicha, Cuerpo: SeccionOrganizacion,
    resumen: (e) => e.organizacion || 'Sin nombre' },
  { id: 'tipos', titulo: 'Tipos y cierre', Icono: IconCatalogos, Cuerpo: SeccionTipos,
    resumen: () => 'Clientes, entregables, cierre' },
  { id: 'ritmo', titulo: 'Horario y semana', Icono: IconCalendario, Cuerpo: SeccionRitmo,
    resumen: (e) => textoJornada(e.jornada) },
  { id: 'reporte', titulo: 'Reporte del día', Icono: IconSecReporte, Cuerpo: SeccionReporte,
    resumen: () => 'Hora, equipo y tareas diarias' },
  { id: 'notas', titulo: 'Notas', Icono: IconBitacora, Cuerpo: SeccionNotas,
    resumen: () => 'Nombres de las actividades' },
  { id: 'revision', titulo: 'Revisión', Icono: IconSecRevisiones, Cuerpo: SeccionRevision,
    resumen: () => 'Pautas y observaciones' },
  { id: 'plantillas', titulo: 'Plantillas', Icono: IconDescripcion, Cuerpo: SeccionPlantillas,
    resumen: () => 'Reporte y listas de pasos' },
];

export default function AjustesEspacio({ data, mutate, onCerrar, seccionInicial = 'equipo' }) {
  const espacio = leerEspacio(data);
  const [actual, setActual] = useState(seccionInicial);
  const seccion = SECCIONES.find((s) => s.id === actual) ?? SECCIONES[0];
  const guardar = (cambios) => mutate(actualizarEspacio(cambios));
  const Cuerpo = seccion.Cuerpo;
  // En el teléfono las secciones son una fila que se desliza: la elegida queda
  // a la vista, con parte de sus vecinas.
  const nav = useRef(null);
  useEffect(() => {
    const fila = nav.current;
    const elegida = fila?.querySelector('[aria-current="page"]');
    if (!elegida || fila.scrollWidth <= fila.clientWidth) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fila.scrollTo({ left: elegida.offsetLeft - fila.offsetLeft - (fila.clientWidth - elegida.offsetWidth) / 2, behavior: quieto ? 'auto' : 'smooth' });
  }, [seccion.id]);

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-wide)">
      <AppDialogHeader title="Ajustes del espacio" subtitle="Solo los ve coordinación" onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo espacio-config">
        <nav ref={nav} className="espacio-nav" aria-label="Secciones de los ajustes del espacio">
          {SECCIONES.map(({ id, titulo, Icono, resumen }) => (
            <button key={id} type="button" className="espacio-nav-item" aria-current={id === seccion.id ? 'page' : undefined}
              onClick={() => setActual(id)}>
              <Icono className="espacio-nav-icono" aria-hidden="true" />
              <span className="espacio-nav-texto">
                <strong>{titulo}</strong>
                <span>{resumen(espacio)}</span>
              </span>
            </button>
          ))}
        </nav>
        <section className="espacio-panel" aria-labelledby="espacio-panel-titulo" key={seccion.id}>
          <h3 id="espacio-panel-titulo" className="espacio-panel-titulo">{seccion.titulo}</h3>
          <Cuerpo data={data} espacio={espacio} guardar={guardar} mutate={mutate} onCerrar={onCerrar} />
        </section>
        <div className="dialog-actions espacio-pie">
          <span className="espacio-pie-nota">Los cambios se guardan solos.</span>
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
