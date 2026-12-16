// «Datos del proyecto» en la ficha: se leen como ficha y se editan solo tras
// «Editar datos». La edición trabaja sobre un borrador y guarda todo junto;
// «Cancelar» lo descarta. Antes cada campo guardaba al teclear.
import { useEffect, useState } from 'react';
import { ETAPA_ESTUDIO_LABEL, fmtCorto, TIPO_CRONOGRAMA_DETALLE, TIPO_CRONOGRAMA_LABEL } from '../../lib/domain.js';
import { validarIdentidadProyecto } from '../../lib/project-identity.js';
import * as mut from '../../lib/mutators.js';
import { ViewRegion } from '../../components/ui.jsx';
import { IconEditar } from '../../lib/icons.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { AprobacionFinalProyecto, textoAprobacionProyecto } from '../../components/PasosYAprobacion.jsx';
import { normalizarConfigAprobacion } from '../../lib/aprobacion-final.js';
import { nombreTipoCliente, opcionesTipoCliente } from '../../lib/espacio.js';
import { esFrente, NATURALEZA_FRENTE } from '../../lib/frentes.js';

const CAMPOS = [
  'nombre', 'codigo', 'cliente', 'tipoProyecto', 'categoriaId', 'deadline', 'confianzaFin', 'tipoCronograma',
  'fechaAprobacion', 'aprobacionReferencia', 'driveUrl', 'cronogramaUrl', 'gestionProyecto', 'naturaleza',
];

const borradorDe = (proyecto) => ({
  nombre: proyecto.nombre ?? '',
  codigo: proyecto.codigo ?? '',
  cliente: proyecto.cliente ?? '',
  tipoProyecto: proyecto.tipoProyecto ?? 'externo',
  categoriaId: proyecto.categoriaId ?? '',
  deadline: proyecto.deadline ?? '',
  confianzaFin: proyecto.confianzaFin ?? 'estimada',
  tipoCronograma: proyecto.tipoCronograma === 'flexible' ? 'flexible' : 'estricto',
  fechaAprobacion: proyecto.fechaAprobacion ?? '',
  aprobacionReferencia: proyecto.aprobacionReferencia ?? '',
  driveUrl: proyecto.driveUrl ?? '',
  cronogramaUrl: proyecto.cronogramaUrl ?? '',
  gestionProyecto: proyecto.gestionProyecto ?? '',
  naturaleza: esFrente(proyecto) ? NATURALEZA_FRENTE : null,
  // Aprobación final (tanda 4): quién la da; se guarda aparte, con su regla.
  aprobacionFinal: normalizarConfigAprobacion(proyecto.aprobacionFinal),
});

function Dato({ etiqueta, children, ancho = false, doble = false }) {
  const vacio = children == null || children === '';
  return (
    <div className={`ficha-dato ${ancho ? 'ficha-grid-ancho' : ''} ${doble ? 'ficha-grid-doble' : ''}`.trim()}>
      <dt>{etiqueta}</dt>
      <dd data-vacio={vacio || undefined}>{vacio ? 'Sin registrar' : children}</dd>
    </div>
  );
}

// `edicion` la controla la ficha: «Fechas clave» puede abrirla con el foco en
// un campo (por ejemplo, «Aprobado el»).
export default function DatosProyectoFicha({ data, proyecto, esLectura, mutate, onNavegar, edicion, setEdicion }) {
  const [borrador, setBorrador] = useState(() => borradorDe(proyecto));
  const [verTodo, setVerTodo] = useState(false);
  const abierta = Boolean(edicion) && !esLectura;

  useEffect(() => {
    if (!abierta) return;
    setBorrador(borradorDe(proyecto));
    const campo = edicion?.foco ?? 'f-nombre';
    requestAnimationFrame(() => {
      const nodo = document.getElementById(campo);
      nodo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      nodo?.focus({ preventScroll: true });
    });
    // Se reinicia al abrir, no con cada cambio del proyecto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta, edicion?.foco, proyecto.id]);

  const validacion = validarIdentidadProyecto(data, { ...proyecto, nombre: borrador.nombre, codigo: borrador.codigo });
  const original = borradorDe(proyecto);
  const cambios = Object.fromEntries(CAMPOS
    .filter((campo) => borrador[campo] !== original[campo])
    .map((campo) => [campo, campo === 'categoriaId' ? (borrador[campo] || null) : borrador[campo]]));
  const aprobacionNueva = borrador.aprobacionFinal ? normalizarConfigAprobacion(borrador.aprobacionFinal) : null;
  const cambiaAprobacion = JSON.stringify(aprobacionNueva) !== JSON.stringify(original.aprobacionFinal);
  const hayCambios = Object.keys(cambios).length > 0 || cambiaAprobacion;
  // Quien aprueba sin cuenta necesita un nombre.
  const aprobacionValida = !borrador.aprobacionFinal || Boolean(aprobacionNueva);
  // Un frente interno no tiene fecha final; un proyecto con cliente sí.
  const frenteBorrador = borrador.naturaleza === NATURALEZA_FRENTE;
  const frente = esFrente(proyecto);
  const valido = validacion.valido && (frenteBorrador || Boolean(borrador.deadline)) && aprobacionValida;
  const cerrar = () => setEdicion(null);
  const guardar = () => {
    if (!hayCambios || !valido) return;
    const ficha = Object.keys(cambios).length ? mut.actualizarFichaProyecto(proyecto.id, cambios) : (d) => d;
    const aprobacion = cambiaAprobacion ? mut.fijarAprobacionFinalProyecto(proyecto.id, aprobacionNueva) : (d) => d;
    const todo = (d) => aprobacion(ficha(d));
    if (todo(data) === data) return;
    mutate(todo);
    cerrar();
  };
  const set = (campo) => (event) => setBorrador((actual) => ({ ...actual, [campo]: event.target.value }));
  const categoria = data.catalogos.categorias.find((item) => item.id === proyecto.categoriaId);
  // Plegada por defecto: tres datos a la vista y el resto a un clic (frente B).
  const plegada = !abierta && !verTodo;

  return (
    <ViewRegion
      eyebrow="Ficha"
      title={frente ? 'Datos del frente' : 'Datos del proyecto'}
      className="ficha-region-datos"
      actions={!abierta && (
        <>
          <button type="button" className="btn-quiet" aria-expanded={!plegada} onClick={() => setVerTodo((valor) => !valor)}>
            {plegada ? 'Ver todos los datos' : 'Ver menos'}
          </button>
          {!esLectura && (
            <button type="button" className="btn-ghost" onClick={() => setEdicion({ foco: null })}>
              <IconEditar aria-hidden="true" />Editar datos
            </button>
          )}
        </>
      )}
    >
      {plegada ? (
        <dl className="ficha-grid ficha-datos-lectura">
          <Dato etiqueta="Código">{proyecto.codigo}</Dato>
          {frente ? <Dato etiqueta="Clase">Frente interno</Dato> : <>
            <Dato etiqueta="Cliente">{proyecto.cliente}</Dato>
            <Dato etiqueta="Fecha final">
              {proyecto.deadline ? `${fmtCorto(proyecto.deadline)} (${proyecto.confianzaFin === 'confirmada' ? 'confirmada' : 'estimada'})` : null}
            </Dato>
          </>}
        </dl>
      ) : !abierta ? (
        <dl className="ficha-grid ficha-datos-lectura">
          <Dato etiqueta="Nombre" doble>{proyecto.nombre}</Dato>
          <Dato etiqueta="Código">{proyecto.codigo}</Dato>
          {frente ? <Dato etiqueta="Clase">Frente interno</Dato> : <>
            <Dato etiqueta="Cliente">{proyecto.cliente}</Dato>
            <Dato etiqueta="Tipo de cliente">{nombreTipoCliente(data, proyecto.tipoProyecto ?? 'externo')}</Dato>
          </>}
          <Dato etiqueta="Categoría">{categoria?.nombre ?? null}</Dato>
          {!frente && (
            <Dato etiqueta="Fecha final">
              {proyecto.deadline ? `${fmtCorto(proyecto.deadline)} (${proyecto.confianzaFin === 'confirmada' ? 'confirmada' : 'estimada'})` : null}
            </Dato>
          )}
          <Dato etiqueta="Cronograma">
            {TIPO_CRONOGRAMA_LABEL[proyecto.tipoCronograma === 'flexible' ? 'flexible' : 'estricto']}
          </Dato>
          {!frente && <>
            <Dato etiqueta="Aprobado el">
              {proyecto.fechaAprobacion ? `${fmtCorto(proyecto.fechaAprobacion)}${proyecto.aprobacionReferencia ? `, ${proyecto.aprobacionReferencia}` : ''}` : null}
            </Dato>
            <Dato etiqueta="Modalidad de contrato">{proyecto.gestionProyecto}</Dato>
          </>}
          <Dato etiqueta="Aprobación final">{textoAprobacionProyecto(data, proyecto) ?? 'No la lleva'}</Dato>
          {/* Drive y el cronograma externo ya están arriba, en la franja del
              proyecto, como botones que los abren: aquí solo se editan. */}
        </dl>
      ) : (
        <form className="ficha-grid" onSubmit={(event) => { event.preventDefault(); guardar(); }}>
          <div className="field ficha-grid-doble"><label htmlFor="f-nombre">Nombre</label><input id="f-nombre" className="input" value={borrador.nombre} aria-invalid={!!validacion.errores.nombre} onChange={set('nombre')} />{validacion.errores.nombre && <small className="field-error" role="alert">{validacion.errores.nombre}</small>}</div>
          <div className="field"><label htmlFor="f-codigo">Código</label><input id="f-codigo" className="input" value={borrador.codigo} aria-invalid={!!validacion.errores.codigo} onChange={set('codigo')} />{validacion.errores.codigo && <small className="field-error" role="alert">{validacion.errores.codigo}</small>}</div>
          <div className="field"><label htmlFor="f-clase">Clase</label><select id="f-clase" className="select" value={borrador.naturaleza ?? ''} aria-describedby="f-clase-ayuda" onChange={(event) => {
            // Pasar a frente quita la fecha final (un frente no la tiene);
            // volver antes de guardar la recupera.
            const naturaleza = event.target.value || null;
            setBorrador((actual) => ({ ...actual, naturaleza, deadline: naturaleza ? '' : (actual.deadline || original.deadline) }));
          }}>
            <option value="">Proyecto con cliente</option><option value={NATURALEZA_FRENTE}>Frente interno</option>
          </select><small id="f-clase-ayuda" className="panel-hint">{frenteBorrador ? 'Trabajo del área sin cliente ni fecha final.' : 'Con cliente, fases y fecha final.'}</small></div>
          {!frenteBorrador && <div className="field"><label htmlFor="f-cliente">Cliente</label><input id="f-cliente" className="input" value={borrador.cliente} onChange={set('cliente')} /></div>}
          {!frenteBorrador && <div className="field"><label htmlFor="f-tipo">Tipo de cliente</label><select id="f-tipo" className="select" value={borrador.tipoProyecto} onChange={set('tipoProyecto')}>{opcionesTipoCliente(data, borrador.tipoProyecto).map((tipo) => <option key={tipo.id} value={tipo.id}>{tipo.nombre}</option>)}</select></div>}
          <div className="field"><label htmlFor="f-categoria">Categoría</label><select id="f-categoria" className="select" value={borrador.categoriaId} onChange={set('categoriaId')}>
            <option value="">Sin categoría</option>{data.catalogos.categorias.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select></div>
          {!frenteBorrador && <div className="field"><label>Etapa del estudio</label><span>{ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio] ?? 'Sin etapa'}</span><small className="panel-hint">Se cambia desde «Cambiar etapa», arriba en la ficha.</small></div>}
          {!frenteBorrador && <>
          <div className="field"><label htmlFor="f-deadline">Fecha final</label><SelectorFecha id="f-deadline" etiqueta="Fecha final" valor={borrador.deadline || null} invalido={!borrador.deadline} onCambio={(v) => setBorrador((actual) => ({ ...actual, deadline: v ?? '' }))} />{!borrador.deadline && <small className="field-error" role="alert">El proyecto necesita una fecha final.</small>}</div>
          <div className="field"><label htmlFor="f-confianza">Estado de la fecha final</label><select id="f-confianza" className="select" value={borrador.confianzaFin} onChange={set('confianzaFin')}>
            <option value="estimada">Estimada</option><option value="confirmada">Confirmada</option>
          </select></div>
          </>}
          <div className="field ficha-grid-doble"><label htmlFor="f-tipo-cronograma">Cronograma</label><select id="f-tipo-cronograma" className="select" value={borrador.tipoCronograma} aria-describedby="f-tipo-cronograma-ayuda" onChange={set('tipoCronograma')}>
            <option value="estricto">{TIPO_CRONOGRAMA_LABEL.estricto}</option><option value="flexible">{TIPO_CRONOGRAMA_LABEL.flexible}</option>
          </select><small id="f-tipo-cronograma-ayuda" className="panel-hint">{TIPO_CRONOGRAMA_DETALLE[borrador.tipoCronograma]}</small></div>
          {/* Aprobación: la fecha marca desde cuándo el proyecto entra en el
              foco de seguimiento; el documento es opcional (OS, contrato). */}
          {!frenteBorrador && <div className="field"><label htmlFor="f-aprobacion">Aprobado el</label><SelectorFecha id="f-aprobacion" etiqueta="Aprobado el" permiteVaciar valor={borrador.fechaAprobacion || null} onCambio={(v) => setBorrador((actual) => ({ ...actual, fechaAprobacion: v ?? '' }))} /></div>}
          {!frenteBorrador && <div className="field"><label htmlFor="f-aprobacion-ref">Documento de aprobación</label><input id="f-aprobacion-ref" className="input" maxLength={80} placeholder="Ej.: OS 045-2026, contrato…" value={borrador.aprobacionReferencia} onChange={set('aprobacionReferencia')} /></div>}
          <div className="field"><label htmlFor="f-drive">Carpeta en Drive</label><input id="f-drive" className="input" placeholder="https://drive.google.com/…" value={borrador.driveUrl} onChange={set('driveUrl')} /></div>
          <div className="field ficha-grid-ancho"><label htmlFor="f-crono">Cronograma (enlace externo)</label><input id="f-crono" className="input" placeholder="https://drive.google.com/…" value={borrador.cronogramaUrl} onChange={set('cronogramaUrl')} /></div>
          {!frenteBorrador && <div className="field ficha-grid-ancho"><label htmlFor="f-gestion">Modalidad de contrato</label><input id="f-gestion" className="input" placeholder="Ej.: orden de servicio, convenio…" value={borrador.gestionProyecto} onChange={set('gestionProyecto')} /></div>}
          <div className="field ficha-grid-ancho">
            <AprobacionFinalProyecto
              valor={borrador.aprobacionFinal}
              personas={(data.responsables ?? []).filter((persona) => persona.estado !== 'retirado')}
              onCambio={(valor) => setBorrador((actual) => ({ ...actual, aprobacionFinal: valor }))}
            />
          </div>
          <div className="ficha-identidad-actions ficha-grid-ancho">
            <button type="button" className="btn-ghost" onClick={cerrar}>Cancelar</button>
            <button type="submit" className="btn-cta" disabled={!hayCambios || !valido}>Guardar cambios</button>
          </div>
        </form>
      )}
    </ViewRegion>
  );
}
