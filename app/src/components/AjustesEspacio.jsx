// Ajustes del espacio (tanda 3 del plan del equipo): solo coordinación. Lo que
// hace que la app hable de esta organización sin escribir su nombre en el
// código: nombre de la organización y de su metodología, tipos de cliente,
// plantilla de cierre de un servicio y si el equipo ya puede abrir su vista.
// Cada tanda siguiente suma aquí sus ajustes. Los datos guardados no cambian.
import { useState } from 'react';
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
import { guardarPasoTipo, quitarPasoTipo } from '../lib/mutators.js';
import { guardarPauta, pautasDe } from '../lib/pautas-revision.js';
import { PLANTILLA_REPORTE_CLIENTE } from '../lib/reporte-cliente.js';
import './ajustes-espacio.css';
import './jornada.css';

// «Ver como equipo» recarga la página con ?como=equipo: solo en la app web
// (la ventana de escritorio no navega, por seguridad).
const EN_LA_NUBE = import.meta.env.VITE_BACKEND === 'nube';

const lineas = (texto) => String(texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

const NOMBRE_COLUMNA = new Map(COLUMNAS_OBSERVACIONES.map((c) => [c.id, c.nombre]));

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
    <div className="ajustes-espacio-columnas">
      <ol aria-label="Columnas, en orden">
        {columnas.map((id, i) => (
          <li key={id}>
            <span>{NOMBRE_COLUMNA.get(id)}</span>
            <span className="ajustes-espacio-columna-acciones">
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
        <span className="ajustes-espacio-ver">
          <span className="ajustes-espacio-detalle">Agregar:</span>
          {fuera.map((c) => <Button key={c.id} label={c.nombre} variant="secondary" size="sm" onClick={() => onCambio([...columnas, c.id])} />)}
        </span>
      )}
    </div>
  );
}

// Un paso tipo: nombre y pasos, uno por línea. Se guarda al salir del campo;
// quitarlo no toca las tareas que ya lo usaron (sus pasos se copiaron).
function PasoTipo({ tipo, mutate }) {
  const [nombre, setNombre] = useState(tipo.nombre);
  const [pasos, setPasos] = useState(tipo.pasos.join('\n'));
  const guardar = () => {
    const lista = lineas(pasos);
    if (!nombre.trim() || !lista.length) return;
    if (nombre.trim() === tipo.nombre && lista.join('\n') === tipo.pasos.join('\n')) return;
    mutate(guardarPasoTipo({ id: tipo.id, nombre, pasos: lista }));
  };
  return (
    <li className="ajustes-espacio-paso-tipo">
      <TextInput label="Nombre" value={nombre} onChange={setNombre} onBlur={guardar} />
      <TextArea label="Pasos" description="Uno por línea." value={pasos} rows={3} onChange={setPasos} onBlur={guardar} />
      <span className="ajustes-espacio-ver">
        <Button label={`Quitar «${tipo.nombre}»`} variant="ghost" size="sm" onClick={() => mutate(quitarPasoTipo(tipo.id))} />
      </span>
    </li>
  );
}

// La pauta de un tipo de entregable: una línea por punto; se guarda al salir.
function EditorPauta({ tipo, puntos, onGuardar }) {
  const [texto, setTexto] = useState(puntos.join('\n'));
  return (
    <TextArea
      label={tipo.nombre}
      value={texto}
      rows={Math.min(Math.max(puntos.length, 2), 5)}
      onChange={setTexto}
      onBlur={() => onGuardar(lineas(texto))}
    />
  );
}

export default function AjustesEspacio({ data, mutate, onCerrar }) {
  const espacio = leerEspacio(data);
  const [organizacion, setOrganizacion] = useState(espacio.organizacion);
  const [metodologia, setMetodologia] = useState(espacio.metodologia);
  const [tipos, setTipos] = useState(espacio.tiposCliente.map((t) => t.nombre).join('\n'));
  const [tiposEntregable, setTiposEntregable] = useState(espacio.tiposEntregable.map((t) => t.nombre).join('\n'));
  const [cierre, setCierre] = useState(espacio.plantillaCierre.join('\n'));
  const [encabezado, setEncabezado] = useState(espacio.plantillaObservaciones.encabezado);
  const [plantillaReporte, setPlantillaReporte] = useState(espacio.reporteCliente.plantilla || PLANTILLA_REPORTE_CLIENTE);

  const pasosTipo = pasosTipoDe(data);
  const pautas = pautasDe(data);
  const guardar = (cambios) => mutate(actualizarEspacio(cambios));
  const paraAbrir = useListaParaAbrir(data);
  // Con algo que bloquea (p. ej. la web abierta), no se enciende; sí se apaga.
  const bloqueado = paraAbrir.faltaBloqueante && !espacio.equipoAbierto;
  const guardarTipos = () => {
    const previos = new Map(espacio.tiposCliente.map((t) => [t.nombre, t.id]));
    guardar({ tiposCliente: lineas(tipos).map((nombre) => ({ id: previos.get(nombre), nombre })) });
  };
  const guardarTiposEntregable = () => {
    const previos = new Map(espacio.tiposEntregable.map((t) => [t.nombre, t.id]));
    guardar({ tiposEntregable: lineas(tiposEntregable).map((nombre) => ({ id: previos.get(nombre), nombre })) });
  };

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-compact)">
      <AppDialogHeader
        title="Ajustes del espacio"
        subtitle="Cómo se llama tu organización y cómo trabaja. Solo lo ve coordinación."
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo form-stack ajustes-espacio">
        <section className="ajustes-espacio-bloque" aria-label="Nombres">
          <TextInput
            label="Nombre de la organización"
            description="Aparece en «Realizado por» y en el equipo que confirma una actividad."
            value={organizacion}
            onChange={setOrganizacion}
            onBlur={() => organizacion.trim() !== espacio.organizacion && guardar({ organizacion })}
          />
          <TextInput
            label="Nombre de la metodología"
            description="Aparece en los controles por etapa y en los indicadores."
            value={metodologia}
            onChange={setMetodologia}
            onBlur={() => metodologia.trim() !== espacio.metodologia && guardar({ metodologia })}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Proyectos">
          <TextArea
            label="Tipos de cliente"
            description="Uno por línea. Cada proyecto lleva uno en Datos del proyecto."
            value={tipos}
            rows={3}
            onChange={setTipos}
            onBlur={guardarTipos}
          />
          <TextArea
            label="Tipos de entregable"
            description="Uno por línea. Cada entregable de «Lo que entregamos» lleva uno."
            value={tiposEntregable}
            rows={4}
            onChange={setTiposEntregable}
            onBlur={guardarTiposEntregable}
          />
          <TextArea
            label="Pasos para dar por cerrado un servicio"
            description="Uno por línea, en orden. Se marcan al cerrar cada proyecto."
            value={cierre}
            rows={4}
            onChange={setCierre}
            onBlur={() => guardar({ plantillaCierre: lineas(cierre) })}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Pautas de revisión">
          <span className="ajustes-espacio-titulo">
            <strong>Pautas de revisión</strong>
            <span className="ajustes-espacio-detalle">
              Lo que se repasa al recibir una versión, según el tipo de entregable. Un punto por línea; vacía, el tipo no lleva pauta.
            </span>
          </span>
          {espacio.tiposEntregable.map((tipo) => (
            <EditorPauta key={tipo.id} tipo={tipo} puntos={pautas[tipo.id] ?? []} onGuardar={(puntos) => mutate(guardarPauta({ tipoId: tipo.id, puntos }))} />
          ))}
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Días y horario de trabajo">
          <span className="ajustes-espacio-titulo">
            <strong>Días y horario de trabajo</strong>
            <span className="ajustes-espacio-detalle">
              Los de todo el equipo; cada persona puede tener los suyos en Estructura del equipo. Un plazo que cae
              fuera de ellos se marca al crearlo. Hoy: {textoJornada(espacio.jornada).replace(/^./, (c) => c.toLowerCase())}.
            </span>
          </span>
          <EditorJornada jornada={espacio.jornada} etiqueta="Días de trabajo del equipo" onCambio={(jornada) => guardar({ jornada })} />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Estado semanal">
          <span className="ajustes-espacio-titulo">
            <strong>Estado semanal</strong>
            <span className="ajustes-espacio-detalle">
              El día y la hora de la reunión de estatus. El Estado semanal se arma para ese momento, con lo de la semana anterior.
              Hoy: los {DIAS_LARGOS[espacio.estadoSemanal.dia]} a las {horaLegible(espacio.estadoSemanal.hora)}.
            </span>
          </span>
          <div className="jornada-horas">
            <div className="jornada-dias" role="radiogroup" aria-label="Día de la reunión">
              {ORDEN_DIAS.map((dia) => (
                <button key={dia} type="button" role="radio" className="jornada-dia" aria-checked={espacio.estadoSemanal.dia === dia}
                  aria-pressed={espacio.estadoSemanal.dia === dia} aria-label={DIAS_LARGOS[dia]} title={DIAS_LARGOS[dia]}
                  onClick={() => guardar({ estadoSemanal: { ...espacio.estadoSemanal, dia } })}>
                  {DIAS_INICIAL[dia]}
                </button>
              ))}
            </div>
            <SelectorHora etiqueta="Hora de la reunión" valor={espacio.estadoSemanal.hora}
              onCambio={(hora) => hora && guardar({ estadoSemanal: { ...espacio.estadoSemanal, hora } })} />
          </div>
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Pregunta semanal">
          <span className="ajustes-espacio-titulo">
            <strong>Pregunta semanal</strong>
            <span className="ajustes-espacio-detalle">
              La app pregunta a cada persona cómo va su parte en cada proyecto, en su espacio y en Novedades. Las respuestas
              llegan al Estado semanal. Si ese día no se trabaja, sale el día de trabajo anterior.{espacio.preguntaSemanal.activa ? ` Hoy: los ${DIAS_LARGOS[espacio.preguntaSemanal.dia]} a las ${horaLegible(espacio.preguntaSemanal.hora)}.` : ' Hoy: apagada.'}
            </span>
          </span>
          <Switch label="Preguntar cada semana" value={espacio.preguntaSemanal.activa}
            onChange={(activa) => guardar({ preguntaSemanal: { ...espacio.preguntaSemanal, activa } })} />
          {espacio.preguntaSemanal.activa && (
            <div className="jornada-horas">
              <div className="jornada-dias" role="radiogroup" aria-label="Día de la pregunta">
                {ORDEN_DIAS.map((dia) => (
                  <button key={dia} type="button" role="radio" className="jornada-dia" aria-checked={espacio.preguntaSemanal.dia === dia}
                    aria-pressed={espacio.preguntaSemanal.dia === dia} aria-label={DIAS_LARGOS[dia]} title={DIAS_LARGOS[dia]}
                    onClick={() => guardar({ preguntaSemanal: { ...espacio.preguntaSemanal, dia } })}>
                    {DIAS_INICIAL[dia]}
                  </button>
                ))}
              </div>
              <SelectorHora etiqueta="Hora de la pregunta" valor={espacio.preguntaSemanal.hora}
                onCambio={(hora) => hora && guardar({ preguntaSemanal: { ...espacio.preguntaSemanal, hora } })} />
            </div>
          )}
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Reporte al cliente">
          <span className="ajustes-espacio-titulo">
            <strong>Reporte al cliente</strong>
            <span className="ajustes-espacio-detalle">
              El día para el que se arma el borrador del reporte de avance de cada proyecto, con la semana que termina ese día.
              La app no lo envía: lo copias a tu correo. Hoy: los {DIAS_LARGOS[espacio.reporteCliente.dia]}.
            </span>
          </span>
          <div className="jornada-dias" role="radiogroup" aria-label="Día del reporte al cliente">
            {ORDEN_DIAS.map((dia) => (
              <button key={dia} type="button" role="radio" className="jornada-dia" aria-checked={espacio.reporteCliente.dia === dia}
                aria-pressed={espacio.reporteCliente.dia === dia} aria-label={DIAS_LARGOS[dia]} title={DIAS_LARGOS[dia]}
                onClick={() => guardar({ reporteCliente: { ...espacio.reporteCliente, dia } })}>
                {DIAS_INICIAL[dia]}
              </button>
            ))}
          </div>
          <TextArea
            label="Plantilla"
            description="Saludo, redacción y cierre del correo. Puedes usar {proyecto}, {cliente}, {semana}, {fecha} y {organizacion}; {avance} es lo que arma la app."
            value={plantillaReporte}
            rows={6}
            onChange={setPlantillaReporte}
            onBlur={() => {
              const plantilla = plantillaReporte.trim() === PLANTILLA_REPORTE_CLIENTE ? '' : plantillaReporte;
              if (plantilla !== espacio.reporteCliente.plantilla) guardar({ reporteCliente: { ...espacio.reporteCliente, plantilla } });
            }}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Exportar observaciones">
          <span className="ajustes-espacio-titulo">
            <strong>Exportar observaciones</strong>
            <span className="ajustes-espacio-detalle">
              Cómo salen las observaciones de una ronda al copiarlas o descargarlas: el encabezado y las columnas, en orden.
              Van agrupadas por punto de la pauta.
            </span>
          </span>
          <TextArea
            label="Encabezado"
            description="Puedes usar {proyecto}, {entregable}, {ronda}, {fecha} y {organizacion}."
            value={encabezado}
            rows={2}
            onChange={setEncabezado}
            onBlur={() => encabezado !== espacio.plantillaObservaciones.encabezado
              && guardar({ plantillaObservaciones: { ...espacio.plantillaObservaciones, encabezado } })}
          />
          <ColumnasObservaciones
            columnas={espacio.plantillaObservaciones.columnas}
            onCambio={(columnas) => guardar({ plantillaObservaciones: { ...espacio.plantillaObservaciones, columnas } })}
          />
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Pasos tipo">
          <span className="ajustes-espacio-titulo">
            <strong>Pasos tipo</strong>
            <span className="ajustes-espacio-detalle">
              Listas de pasos para reusar en una tarea. Se crean desde los pasos de una tarea con «Guardar como pasos tipo».
            </span>
          </span>
          {pasosTipo.length ? (
            <ul className="ajustes-espacio-pasos-tipo">
              {pasosTipo.map((tipo) => <PasoTipo key={tipo.id} tipo={tipo} mutate={mutate} />)}
            </ul>
          ) : (
            <span className="ajustes-espacio-detalle">Todavía no hay pasos tipo.</span>
          )}
        </section>
        <section className="ajustes-espacio-bloque" aria-label="Equipo">
          <span className="ajustes-espacio-titulo">
            <strong>Antes de abrir la app al equipo</strong>
          </span>
          <PuntosParaAbrir lista={paraAbrir} />
          <PersonasEnPrueba data={data} onCambio={(ids) => guardar({ personasPrueba: ids })} />
          {/* Vistas por rol (16 dic, A3): las medidas de la prueba ya no son
              pestaña de Equipo; se abren desde aquí mientras dure la prueba. */}
          <Button label="Ver las medidas de la prueba" variant="secondary" size="sm"
            onClick={() => { onCerrar(); window.location.hash = '#/equipo/prueba'; }} />
          <Switch
            label="Abrir la app al equipo"
            value={espacio.equipoAbierto}
            isDisabled={bloqueado}
            disabledMessage="Falta algo de la lista de arriba"
            onChange={(valor) => guardar({ equipoAbierto: valor })}
          />
          {bloqueado && (
            <span className="ajustes-espacio-detalle">Se puede abrir cuando no falte nada de lo marcado como «Falta» arriba.</span>
          )}
          <span className="ajustes-espacio-detalle">
            Quien entra con rol de equipo ve el trabajo de todos: proyectos, cronograma y entregables con sus
            observaciones. No ve la carga, el presupuesto, los riesgos, las oportunidades ni tus notas.
            Apagado, ve la consulta del cronograma como hasta ahora.
          </span>
          {EN_LA_NUBE && (
            <span className="ajustes-espacio-ver">
              <Button label="Ver como equipo" variant="secondary" onClick={() => verComoEquipo(true)} />
              <span className="ajustes-espacio-detalle">Abre la app tal como la ve el equipo, en solo lectura.</span>
            </span>
          )}
        </section>
        <div className="dialog-actions">
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
