// Tanda 4 en la interfaz: pasos marcables de una tarea (con pasos tipo), el
// aviso de una tarea que espera una aprobación y la aprobación final de un
// entregable. Las reglas viven en lib/pasos.js y lib/aprobacion-final.js;
// aquí solo se leen y se piden los cambios por las mismas operaciones.
import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import * as mut from '../lib/mutators.js';
import { fmtLargo, hoyISO } from '../lib/domain.js';
import { MAX_PASOS, pasosDesdeTextos, pasosTipoDe, progresoPasos, textoProgresoPasos } from '../lib/pasos.js';
import {
  aprobacionFinalDada, configAprobacion, llevaAprobacionFinal, normalizarConfigAprobacion, quienAprueba, requisitoDeActividad,
} from '../lib/aprobacion-final.js';
import { esVistaDelEquipo } from '../lib/como-equipo.js';
import { usePersonaDelEquipo } from '../lib/use-persona-sesion.js';
import { responsablesDeActividad } from '../lib/domain.js';
import PasosDelEquipo from './PasosDelEquipo.jsx';
import SelectorFecha from './SelectorFecha.jsx';
import { leerInstrucciones } from '../lib/instrucciones.js';
import { IconEntregable, IconHecha, IconInsumos, IconLista, IconListaTareas, IconUbicacion, IconEstadoEspera, IconAgregar } from '../lib/icons.js';
import './pasos-aprobacion.css';

const nombreDe = (data, id) => (data?.responsables ?? []).find((persona) => persona.id === id)?.nombre ?? null;

// Instrucciones de una macro o micro: su nota (qué se entrega, insumos,
// cuándo está lista, dónde se deja). Una micro sin nota propia muestra la de
// su macro, para que el borrador, la revisión y la entrega lleven las mismas
// indicaciones. Cada parte va en su fila con rótulo e icono, como los datos
// del detalle; los insumos y los criterios, en lista (Gonzalo, 18 dic: «debe
// tener formato como en todas las ventanas, y elegante»). Si la actividad no
// tiene pasos, los criterios de «Listo cuando» se pueden volver pasos
// marcables con un botón.
function notaDe(data, actividad, kind) {
  const propia = typeof actividad?.nota === 'string' ? actividad.nota.trim() : '';
  if (propia) return propia;
  const macro = kind === 'micro' && actividad?.macroId ? (data?.macros ?? []).find((m) => m.id === actividad.macroId) : null;
  return typeof macro?.nota === 'string' ? macro.nota.trim() : '';
}
// Criterios de «Listo cuando» que pueden volverse pasos (o null).
function criteriosComoPasos(data, actividad, kind) {
  const lista = leerInstrucciones(notaDe(data, actividad, kind)).partes.find((parte) => parte.id === 'listo')?.lista ?? [];
  return lista.length > 1 && lista.length <= MAX_PASOS ? lista : null;
}

const ICONO_PARTE = { entrega: IconEntregable, insumos: IconInsumos, listo: IconHecha, donde: IconUbicacion };

export function InstruccionesActividad({ actividad, kind, readOnly = false }) {
  const { data, mutate, soloLectura } = useStore();
  const propia = typeof actividad?.nota === 'string' ? actividad.nota.trim() : '';
  const macro = kind === 'micro' && actividad?.macroId ? (data?.macros ?? []).find((m) => m.id === actividad.macroId) : null;
  const deMacro = !propia && typeof macro?.nota === 'string' ? macro.nota.trim() : '';
  const texto = propia || deMacro;
  if (!texto) return null;
  const { partes, libre } = leerInstrucciones(texto);
  const criterios = partes.find((parte) => parte.id === 'listo')?.lista ?? [];
  const sinPasos = !(Array.isArray(actividad.pasos) && actividad.pasos.length);
  const puedeVolverPasos = sinPasos && criterios.length > 1 && criterios.length <= MAX_PASOS
    && !readOnly && !soloLectura && actividad.estado !== 'hecha';
  const parrafos = (bloque) => bloque.split('\n').map((linea, j, todas) => (
    <span key={j}>{linea}{j < todas.length - 1 && <br />}</span>
  ));
  return (
    <section className="detalle-seccion instrucciones-actividad" aria-label="Instrucciones">
      <h3 className="detalle-rotulo"><IconLista aria-hidden="true" />{deMacro && !esVistaDelEquipo(data) ? <>Instrucciones de la macro <span className="detalle-rotulo-fuente">"{macro.nombre}"</span></> : 'Instrucciones'}</h3>
      {libre.map((bloque, i) => <p key={`l${i}`} className="instrucciones-libre">{parrafos(bloque)}</p>)}
      {partes.length > 0 && (
        <dl className="instrucciones-partes">
          {partes.map((parte) => {
            const Icono = ICONO_PARTE[parte.id];
            return (
              <div key={parte.id} data-parte={parte.id}>
                <dt><Icono aria-hidden="true" />{parte.titulo}</dt>
                <dd>
                  {parte.lista ? (
                    <ul className={parte.id === 'listo' ? 'instrucciones-criterios' : 'instrucciones-lista'}>
                      {parte.lista.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  ) : <p>{parrafos(parte.texto)}</p>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {puedeVolverPasos && (
        <button type="button" className="detalle-accion-quieta"
          onClick={() => mutate(mut.agregarPasos({ kind, id: actividad.id, textos: criterios }))}>
          <IconListaTareas aria-hidden="true" />Usar los criterios como pasos para marcar
        </button>
      )}
    </section>
  );
}

// Pasos de una macro o micro: se marcan aquí mismo; agregar, quitar y
// guardar como pasos tipo se piden con un botón (separar lectura y edición).
export function PasosActividad({ actividad, kind, readOnly = false }) {
  const { data, mutate, soloLectura } = useStore();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [nombreTipo, setNombreTipo] = useState('');
  const personaId = usePersonaDelEquipo(data);
  if (!actividad) return null;
  // En la vista del equipo, cada quien marca los pasos de sus actividades.
  if (esVistaDelEquipo(data) && responsablesDeActividad(actividad).includes(personaId)) return <PasosDelEquipo actividad={actividad} kind={kind} personaId={personaId} />;
  const pasos = Array.isArray(actividad.pasos) ? actividad.pasos : [];
  const tipos = pasosTipoDe(data);
  const lectura = readOnly || soloLectura || actividad.estado === 'hecha';
  if (!pasos.length && lectura) return null;
  const { completos } = progresoPasos(actividad);
  const base = { kind, id: actividad.id };
  const libres = MAX_PASOS - pasos.length;
  const porAgregar = pasosDesdeTextos(texto).length;
  const sobran = porAgregar > libres;
  const agregar = () => {
    if (!porAgregar || sobran) return;
    mutate(mut.agregarPasos({ ...base, textos: texto }));
    setTexto('');
  };
  const guardarTipo = () => {
    if (!nombreTipo.trim() || !pasos.length) return;
    mutate(mut.guardarPasoTipo({ nombre: nombreTipo, pasos: pasos.map((paso) => paso.texto) }));
    setNombreTipo('');
  };

  // Sin pasos no hay sección «Pasos: Sin pasos»: solo la acción, discreta.
  // Si las instrucciones ya ofrecen volver sus criterios pasos, basta esa.
  if (!pasos.length && !editando) {
    if (criteriosComoPasos(data, actividad, kind)) return null;
    return (
      <button type="button" className="detalle-accion-quieta" aria-expanded={false} onClick={() => setEditando(true)}>
        <IconAgregar aria-hidden="true" />Agregar pasos para marcar
      </button>
    );
  }

  return (
    <section className={`detalle-seccion pasos-actividad${completos ? ' is-completa' : ''}`} aria-label="Pasos de la tarea">
      <header>
        <h3 className="detalle-rotulo"><IconListaTareas aria-hidden="true" />Pasos{pasos.length > 0 && <span className="detalle-rotulo-dato tnum">{textoProgresoPasos(actividad)}</span>}</h3>
        {!lectura && (
          <button type="button" className="btn-ghost" aria-expanded={editando} onClick={() => setEditando((v) => !v)}>
            {editando ? 'Listo' : 'Editar pasos'}
          </button>
        )}
      </header>
      {pasos.length > 0 && (
        <ol>
          {pasos.map((paso, indice) => (
            <li key={paso.id} data-hecho={paso.hecho || undefined}>
              <label>
                <input
                  type="checkbox"
                  checked={paso.hecho}
                  disabled={lectura}
                  onChange={(event) => mutate(mut.marcarPaso({ ...base, pasoId: paso.id, hecho: event.target.checked }))}
                />
                <span>{paso.texto}</span>
              </label>
              {paso.hecho && (paso.hechoPor || paso.hechoEn) && (
                <small>{[nombreDe(data, paso.hechoPor), paso.hechoEn ? fmtLargo(paso.hechoEn.slice(0, 10)) : null].filter(Boolean).join(', ')}</small>
              )}
              {editando && !lectura && (
                <span className="pasos-actividad-acciones">
                  <button type="button" className="btn-ghost" disabled={indice === 0} aria-label={`Subir "${paso.texto}"`}
                    onClick={() => mutate(mut.moverPaso({ ...base, pasoId: paso.id, hacia: 'arriba' }))}>Subir</button>
                  <button type="button" className="btn-ghost" aria-label={`Quitar "${paso.texto}"`}
                    onClick={() => mutate(mut.quitarPaso({ ...base, pasoId: paso.id }))}>Quitar</button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {editando && !lectura && (
        <div className="pasos-actividad-editor">
          <label className="field">
            <span>Nuevos pasos, uno por línea</span>
            <textarea className="input" rows={3} value={texto} maxLength={4000}
              placeholder="Descargar la base del día&#10;Revisar duplicados"
              onChange={(event) => setTexto(event.target.value)} />
          </label>
          {sobran && <small className="panel-hint" role="alert">Una tarea lleva hasta {MAX_PASOS} pasos: caben {libres} más.</small>}
          <div className="pasos-actividad-fila">
            <button type="button" className="btn-cta" disabled={!porAgregar || sobran} onClick={agregar}>Agregar</button>
            {tipos.length > 0 && (
              <label className="field">
                <span className="sr-only">Usar pasos tipo</span>
                <select className="input" value="" onChange={(event) => event.target.value && mutate(mut.aplicarPasoTipo({ ...base, pasoTipoId: event.target.value }))}>
                  <option value="">Usar pasos tipo…</option>
                  {tipos.map((tipo) => <option key={tipo.id} value={tipo.id} disabled={tipo.pasos.length > libres}>{tipo.nombre} ({tipo.pasos.length})</option>)}
                </select>
              </label>
            )}
          </div>
          {pasos.length > 0 && (
            <div className="pasos-actividad-fila">
              <label className="field">
                <span className="sr-only">Nombre de los pasos tipo</span>
                <input className="input" value={nombreTipo} maxLength={80} placeholder="Guardar estos pasos como… (p. ej., Armar base)"
                  onChange={(event) => setNombreTipo(event.target.value)} />
              </label>
              <button type="button" className="btn-ghost" disabled={!nombreTipo.trim()} onClick={guardarTipo}>Guardar como pasos tipo</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// Una tarea que espera la aprobación de un entregable: el aviso, quién
// confirmó empezar igual y, para editar, qué entregable espera.
// `parte`: «aviso» muestra solo lo que espera (arriba del detalle); «accion»,
// solo el botón para fijarlo cuando no espera nada (abajo, con las demás).
export function EsperaAprobacionActividad({ actividad, kind, proyecto, readOnly = false, parte = null }) {
  const { data, mutate, soloLectura } = useStore();
  const [eligiendo, setEligiendo] = useState(false);
  if (!actividad || !proyecto) return null;
  const requisito = requisitoDeActividad(data, actividad);
  const lectura = readOnly || soloLectura;
  const entregables = (proyecto.entregables ?? []).filter((item) => !item.noAplica);
  if (!requisito && (lectura || !entregables.length)) return null;
  const base = { kind, id: actividad.id };

  // Sin requisito no hay caja ni frase: solo la acción, discreta.
  if (parte === 'aviso' && !requisito) return null;
  if (parte === 'accion' && requisito) return null;
  if (!requisito) {
    if (lectura) return null;
    return eligiendo ? (
      <div className="detalle-accion-campo">
        <label className="field">
          <span className="sr-only">Entregable que espera</span>
          <select className="input" autoFocus value=""
            onChange={(event) => { mutate(mut.fijarEsperaAprobacion({ ...base, entregableId: event.target.value || null })); setEligiendo(false); }}>
            <option value="">Elige el entregable que debe aprobarse antes</option>
            {entregables.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select>
        </label>
      </div>
    ) : (
      <button type="button" className="detalle-accion-quieta" onClick={() => setEligiendo(true)}>
        <IconEstadoEspera aria-hidden="true" />Esperar la aprobación de un entregable antes de empezar
      </button>
    );
  }

  return (
    <section className={`detalle-seccion espera-aprobacion${requisito.aviso ? ' is-pendiente' : ''}`} aria-label="Aprobación que espera">
      <h3 className="detalle-rotulo"><IconEstadoEspera aria-hidden="true" />Antes de empezar</h3>
      <p>
        <strong>{requisito.aviso ?? `"${requisito.entregable.nombre}" ya está aprobado`}</strong>
        {requisito.confirmacion && (
          <span>Se empezó igual{nombreDe(data, requisito.confirmacion.autorId) ? `: lo confirmó ${nombreDe(data, requisito.confirmacion.autorId)}` : ''}{requisito.confirmacion.cuando ? ` el ${fmtLargo(requisito.confirmacion.cuando.slice(0, 10))}` : ''}.</span>
        )}
        {!requisito.confirmacion && requisito.aviso && <span>Esta tarea espera esa aprobación para empezar.</span>}
      </p>
      {!lectura && (
        <div className="espera-aprobacion-acciones">
          {requisito.pendiente && actividad.estado === 'pendiente' && (
            <button type="button" className="btn-ghost" onClick={() => mutate(mut.empezarSinAprobacion(base))}>Empezar igual</button>
          )}
          {eligiendo ? (
            <label className="field">
              <span className="sr-only">Entregable que espera</span>
              <select className="input" autoFocus value={actividad.esperaAprobacion?.entregableId ?? ''}
                onChange={(event) => { mutate(mut.fijarEsperaAprobacion({ ...base, entregableId: event.target.value || null })); setEligiendo(false); }}>
                <option value="">No espera ninguna aprobación</option>
                {entregables.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
              </select>
            </label>
          ) : (
            <button type="button" className="btn-ghost" onClick={() => setEligiendo(true)}>Cambiar lo que espera</button>
          )}
        </div>
      )}
    </section>
  );
}

// Aprobación final de un entregable: si la lleva, quién la da y cuándo se dio.
export function AprobacionFinalEntregable({ proyecto, entregable, readOnly = false }) {
  const { data, mutate, soloLectura } = useStore();
  const [registrando, setRegistrando] = useState(false);
  const [fecha, setFecha] = useState(hoyISO());
  if (!proyecto || !entregable || !configAprobacion(proyecto)) return null;
  const lectura = readOnly || soloLectura;
  const lleva = llevaAprobacionFinal(proyecto, entregable);
  const quien = quienAprueba(data, proyecto);
  const dada = aprobacionFinalDada(entregable);
  const registro = entregable.aprobacionFinal;
  if (!lleva && lectura) return null;
  const registrar = () => {
    mutate(mut.registrarAprobacionFinal(proyecto.id, entregable.id, {
      en: fecha, porId: quien?.conCuenta ? quien.id : null, porNombre: quien?.conCuenta ? '' : quien?.nombre ?? '',
    }));
    setRegistrando(false);
  };

  return (
    <section className={`aprobacion-final${lleva && !dada ? ' is-pendiente' : ''}`} aria-label="Aprobación final">
      <p>
        <small>Aprobación final</small>
        <strong>{!lleva ? 'No la lleva' : dada ? `Aprobado el ${fmtLargo(registro.en)}` : 'Pendiente'}</strong>
        {lleva && <span>{dada
          ? `Por ${registro.porId ? nombreDe(data, registro.porId) ?? quien?.nombre : registro.porNombre || quien?.nombre}${registro.anotadaPor && registro.anotadaPor !== registro.porId ? `, lo anotó ${nombreDe(data, registro.anotadaPor) ?? 'otra persona'}` : ''}`
          : `La da ${quien?.nombre ?? 'quien elija el proyecto'}`}</span>}
      </p>
      {!lectura && (
        <div className="aprobacion-final-acciones">
          {lleva && !dada && !registrando && <button type="button" className="btn-cta" onClick={() => setRegistrando(true)}>Registrar aprobación</button>}
          {registrando && (
            <>
              <SelectorFecha etiqueta="Día de la aprobación" valor={fecha} max={hoyISO()} onCambio={(valor) => setFecha(valor ?? hoyISO())} />
              <button type="button" className="btn-cta" onClick={registrar}>Guardar</button>
              <button type="button" className="btn-ghost" onClick={() => setRegistrando(false)}>Cancelar</button>
            </>
          )}
          {dada && <button type="button" className="btn-ghost" onClick={() => mutate(mut.quitarAprobacionFinal(proyecto.id, entregable.id))}>Quitar aprobación</button>}
          {!dada && (
            <button type="button" className="btn-ghost" onClick={() => mutate(mut.marcarLlevaAprobacionFinal(proyecto.id, entregable.id, !lleva))}>
              {lleva ? 'Este no la lleva' : 'Este sí la lleva'}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// En la ficha del proyecto, dentro de «Editar datos»: si lleva aprobación
// final y quién la da. Controlado: se guarda con el resto de la ficha.
export function AprobacionFinalProyecto({ valor, onCambio, personas = [] }) {
  const config = normalizarConfigAprobacion(valor);
  const [sinCuenta, setSinCuenta] = useState(Boolean(valor?.aprobadorNombre) || false);
  const nombre = valor?.aprobadorNombre ?? '';
  const quien = config?.aprobadorId ?? (sinCuenta ? '__sin_cuenta' : '');
  const alcance = valor?.alcance ?? 'cliente';
  return (
    <fieldset className="aprobacion-final-proyecto">
      <legend>Aprobación final</legend>
      <label className="field">
        <span>Quién la da</span>
        <select className="select" value={quien} onChange={(event) => {
          const elegido = event.target.value;
          setSinCuenta(elegido === '__sin_cuenta');
          if (!elegido) onCambio(null);
          else if (elegido === '__sin_cuenta') onCambio({ aprobadorNombre: nombre, alcance });
          else onCambio({ aprobadorId: elegido, alcance });
        }}>
          <option value="">Este proyecto no la lleva</option>
          {personas.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
          <option value="__sin_cuenta">Alguien sin cuenta en la app</option>
        </select>
      </label>
      {quien === '__sin_cuenta' && (
        <label className="field">
          <span>Nombre o cargo de quien aprueba</span>
          <input className="input" value={nombre} maxLength={80} aria-invalid={!nombre.trim() || undefined}
            onChange={(event) => onCambio({ aprobadorNombre: event.target.value, alcance })} />
        </label>
      )}
      {quien && (
        <label className="field">
          <span>A qué entregables alcanza</span>
          <select className="select" value={alcance} onChange={(event) => onCambio({ ...(valor ?? {}), alcance: event.target.value })}>
            <option value="cliente">Solo los que van al cliente</option>
            <option value="todos">Todos</option>
          </select>
        </label>
      )}
      <small className="panel-hint">Cada entregable puede marcarse aparte en su detalle. Si aprueba alguien sin cuenta, tú anotas la fecha.</small>
    </fieldset>
  );
}

// Lo que se lee en la ficha.
export function textoAprobacionProyecto(data, proyecto) {
  const quien = quienAprueba(data, proyecto);
  if (!quien) return null;
  return `La da ${quien.nombre}, ${configAprobacion(proyecto).alcance === 'todos' ? 'en todos los entregables' : 'en lo que va al cliente'}`;
}
