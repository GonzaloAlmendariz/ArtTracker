// Los datos del proyecto, uno por fila. Cada uno se corrige en su sitio con su
// lápiz y se guarda por separado, con "Deshacer". Lo que nunca se llenó no
// ocupa una fila: está en "Agregar dato" (dueño, 23 dic 2026).
import { useEffect, useRef, useState } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import { fmtCorto, TIPO_CRONOGRAMA_DETALLE, TIPO_CRONOGRAMA_LABEL } from '../../lib/domain.js';
import { validarIdentidadProyecto } from '../../lib/project-identity.js';
import * as mut from '../../lib/mutators.js';
import { IconButton, ViewRegion } from '../../components/ui.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { IconAgregar, IconEditar } from '../../lib/icons.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { AprobacionFinalProyecto, textoAprobacionProyecto } from '../../components/PasosYAprobacion.jsx';
import { normalizarConfigAprobacion } from '../../lib/aprobacion-final.js';
import { nombreTipoCliente, opcionesTipoCliente } from '../../lib/espacio.js';
import { esFrente, NATURALEZA_FRENTE } from '../../lib/frentes.js';

const esDocumentoDeGoogle = (url) => /docs\.google\.com\/(spreadsheets|document|presentation)\//.test(url);

const texto = (campo, atributos = {}) => ({ borrador, cambiar, id, error }) => (
  <input id={id} className="input" value={borrador[campo] ?? ''} aria-invalid={Boolean(error) || undefined} {...atributos}
    onChange={(e) => cambiar({ [campo]: e.target.value })} />
);
const fecha = (campo, etiqueta, permiteVaciar = false) => ({ borrador, cambiar, id }) => (
  <SelectorFecha id={id} etiqueta={etiqueta} permiteVaciar={permiteVaciar} valor={borrador[campo] || null} onCambio={(v) => cambiar({ [campo]: v ?? '' })} />
);

// Cada dato: qué campos guarda, cómo se lee y con qué se edita. `leer` devuelve
// null si nunca se llenó.
function datosDe(data, proyecto) {
  const frente = esFrente(proyecto);
  const tipo = proyecto.tipoCronograma === 'flexible' ? 'flexible' : 'estricto';
  return [
    { id: 'nombre', etiqueta: 'Nombre', campos: ['nombre'], leer: proyecto.nombre, Campo: texto('nombre') },
    { id: 'codigo', etiqueta: 'Código', campos: ['codigo'], leer: proyecto.codigo, Campo: texto('codigo') },
    {
      id: 'clase', etiqueta: 'Clase', campos: ['naturaleza', 'deadline'], leer: frente ? 'Frente interno' : 'Proyecto con cliente',
      Campo: ({ borrador, cambiar, id }) => (
        <>
          {/* Un frente no tiene fecha final; un proyecto con cliente la necesita. */}
          <select id={id} className="select" value={borrador.naturaleza ?? ''} onChange={(e) => cambiar({ naturaleza: e.target.value || null, deadline: e.target.value ? '' : proyecto.deadline ?? '' })}>
            <option value="">Proyecto con cliente</option><option value={NATURALEZA_FRENTE}>Frente interno</option>
          </select>
          {!borrador.naturaleza && !proyecto.deadline && <SelectorFecha etiqueta="Fecha final" valor={borrador.deadline || null} onCambio={(v) => cambiar({ deadline: v ?? '' })} />}
        </>
      ),
    },
    !frente && { id: 'cliente', etiqueta: 'Cliente', campos: ['cliente'], leer: proyecto.cliente, Campo: texto('cliente') },
    !frente && {
      id: 'tipo', etiqueta: 'Tipo de cliente', campos: ['tipoProyecto'], inicial: { tipoProyecto: 'externo' },
      leer: proyecto.tipoProyecto && proyecto.tipoProyecto !== 'externo' ? nombreTipoCliente(data, proyecto.tipoProyecto) : null,
      Campo: ({ borrador, cambiar, id }) => (
        <select id={id} className="select" value={borrador.tipoProyecto} onChange={(e) => cambiar({ tipoProyecto: e.target.value })}>
          {opcionesTipoCliente(data, borrador.tipoProyecto).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </select>
      ),
    },
    {
      id: 'categoria', etiqueta: 'Categoría', campos: ['categoriaId'], leer: data.catalogos.categorias.find((c) => c.id === proyecto.categoriaId)?.nombre,
      Campo: ({ borrador, cambiar, id }) => (
        <select id={id} className="select" value={borrador.categoriaId ?? ''} onChange={(e) => cambiar({ categoriaId: e.target.value })}>
          <option value="">Sin categoría</option>{data.catalogos.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      ),
    },
    !frente && {
      id: 'deadline', etiqueta: 'Fecha final', campos: ['deadline', 'confianzaFin'], inicial: { confianzaFin: 'estimada' },
      leer: proyecto.deadline ? `${fmtCorto(proyecto.deadline)}, ${proyecto.confianzaFin === 'confirmada' ? 'confirmada' : 'estimada'}` : null,
      Campo: ({ borrador, cambiar, id }) => (
        <>
          <SelectorFecha id={id} etiqueta="Fecha final" valor={borrador.deadline || null} onCambio={(v) => cambiar({ deadline: v ?? '' })} />
          <select className="select" aria-label="Estado de la fecha final" value={borrador.confianzaFin} onChange={(e) => cambiar({ confianzaFin: e.target.value })}>
            <option value="estimada">Estimada</option><option value="confirmada">Confirmada</option>
          </select>
        </>
      ),
    },
    {
      id: 'tipo-cronograma', etiqueta: 'Cronograma', campos: ['tipoCronograma'], inicial: { tipoCronograma: 'estricto' }, leer: TIPO_CRONOGRAMA_LABEL[tipo],
      Campo: ({ borrador, cambiar, id }) => (
        <>
          <select id={id} className="select" value={borrador.tipoCronograma} aria-describedby={`${id}-ayuda`} onChange={(e) => cambiar({ tipoCronograma: e.target.value })}>
            <option value="estricto">{TIPO_CRONOGRAMA_LABEL.estricto}</option><option value="flexible">{TIPO_CRONOGRAMA_LABEL.flexible}</option>
          </select>
          <small id={`${id}-ayuda`} className="panel-hint">{TIPO_CRONOGRAMA_DETALLE[borrador.tipoCronograma]}</small>
        </>
      ),
    },
    !frente && {
      id: 'aprobacion', etiqueta: 'Aprobado el', campos: ['fechaAprobacion', 'aprobacionReferencia'],
      leer: [proyecto.fechaAprobacion && fmtCorto(proyecto.fechaAprobacion), proyecto.aprobacionReferencia].filter(Boolean).join(', ') || null,
      Campo: (props) => (
        <>
          {fecha('fechaAprobacion', 'Aprobado el', true)(props)}
          {texto('aprobacionReferencia', { maxLength: 80, placeholder: 'Documento, por ejemplo: OS 045-2026', 'aria-label': 'Documento de aprobación' })({ ...props, id: `${props.id}-documento` })}
        </>
      ),
    },
    {
      id: 'drive', etiqueta: 'Carpeta en Drive', campos: ['driveUrl', 'cronogramaUrl'], leer: proyecto.driveUrl,
      Campo: ({ borrador, cambiar, id }) => (
        <>
          <input id={id} className="input" type="url" placeholder="https://drive.google.com/…" value={borrador.driveUrl ?? ''} onChange={(e) => cambiar({ driveUrl: e.target.value })} />
          {esDocumentoDeGoogle(borrador.driveUrl ?? '') && !borrador.cronogramaUrl && (
            <span className="ficha-dato-sugerencia"><small>Es un documento, no una carpeta.</small>
              <button type="button" className="btn-ghost" onClick={() => cambiar({ cronogramaUrl: borrador.driveUrl, driveUrl: proyecto.driveUrl ?? '' })}>Usar como cronograma</button></span>
          )}
          {borrador.cronogramaUrl !== (proyecto.cronogramaUrl ?? '') && <small className="panel-hint">Se guarda como cronograma externo.</small>}
        </>
      ),
    },
    { id: 'crono', etiqueta: 'Cronograma externo', campos: ['cronogramaUrl'], leer: proyecto.cronogramaUrl, Campo: texto('cronogramaUrl', { type: 'url', placeholder: 'https://drive.google.com/…' }) },
    !frente && { id: 'gestion', etiqueta: 'Modalidad de contrato', campos: ['gestionProyecto'], leer: proyecto.gestionProyecto, Campo: texto('gestionProyecto', { placeholder: 'Por ejemplo: orden de servicio o convenio' }) },
    {
      id: 'aprobacion-final', etiqueta: 'Aprobación final', campos: ['aprobacionFinal'], leer: textoAprobacionProyecto(data, proyecto),
      Campo: ({ borrador, cambiar }) => (
        <AprobacionFinalProyecto valor={borrador.aprobacionFinal} personas={(data.responsables ?? []).filter((r) => r.estado !== 'retirado')} onCambio={(v) => cambiar({ aprobacionFinal: v })} />
      ),
    },
  ].filter(Boolean);
}

const borradorDe = (dato, proyecto) => Object.fromEntries(dato.campos.map((campo) => [campo,
  campo === 'aprobacionFinal' ? normalizarConfigAprobacion(proyecto.aprobacionFinal)
    : campo === 'naturaleza' ? (esFrente(proyecto) ? NATURALEZA_FRENTE : null)
      : proyecto[campo] ?? dato.inicial?.[campo] ?? '']));

function EditorDeDato({ data, proyecto, dato, mutate, onCerrar }) {
  const toast = useToast();
  const [original] = useState(() => borradorDe(dato, proyecto));
  const [borrador, setBorrador] = useState(original);
  const formRef = useRef(null);
  useEffect(() => {
    const campo = formRef.current?.querySelector('input, select, button');
    campo?.focus({ preventScroll: true });
    formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  const cambios = Object.fromEntries(Object.entries(borrador)
    .filter(([campo, valor]) => campo !== 'aprobacionFinal' && valor !== original[campo])
    .map(([campo, valor]) => [campo, campo === 'categoriaId' ? valor || null : valor]));
  const aprobacion = normalizarConfigAprobacion(borrador.aprobacionFinal);
  const cambiaAprobacion = dato.id === 'aprobacion-final' && JSON.stringify(aprobacion) !== JSON.stringify(original.aprobacionFinal);
  const errores = validarIdentidadProyecto(data, { ...proyecto, ...cambios }).errores;
  const error = errores[dato.id]
    ?? ('deadline' in borrador && !borrador.deadline && !(dato.id === 'clase' ? borrador.naturaleza : esFrente(proyecto)) ? 'El proyecto necesita una fecha final.' : null)
    // Quien aprueba sin cuenta necesita un nombre.
    ?? (borrador.aprobacionFinal && !aprobacion ? 'Falta el nombre de quien aprueba.' : null);
  const hayCambios = Object.keys(cambios).length > 0 || cambiaAprobacion;
  const guardar = () => {
    if (!hayCambios || error) return;
    aplicarConDeshacer({
      toast, mutate, colecciones: ['proyectos'], uniqueID: 'dato-del-proyecto', mensaje: `${dato.etiqueta}: guardado`,
      cambio: cambiaAprobacion ? mut.fijarAprobacionFinalProyecto(proyecto.id, aprobacion) : mut.actualizarFichaProyecto(proyecto.id, cambios),
    });
    onCerrar();
  };
  const id = `f-${dato.id}`;
  return (
    <form ref={formRef} className="ficha-dato-editor" aria-label={`Editar ${dato.etiqueta}`}
      onSubmit={(e) => { e.preventDefault(); guardar(); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && !hayCambios) { e.stopPropagation(); onCerrar(); } }}>
      <label htmlFor={id}>{dato.etiqueta}</label>
      <div className="ficha-dato-campo">
        {dato.Campo({ borrador, cambiar: (parte) => setBorrador((b) => ({ ...b, ...parte })), id, error })}
        {error && <small className="field-error" role="alert">{error}</small>}
      </div>
      <span className="ficha-dato-acciones">
        <button type="button" className="btn-ghost" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={!hayCambios || Boolean(error)}>Guardar</button>
      </span>
    </form>
  );
}

// `edicion` la controla la ficha: { foco } abre ese dato ("f-aprobacion").
export default function DatosProyectoFicha({ data, proyecto, esLectura, mutate, edicion, setEdicion }) {
  const [verDatos, setVerDatos] = useState(false);
  const datos = datosDe(data, proyecto);
  const abierto = esLectura ? null : datos.find((d) => `f-${d.id}` === edicion?.foco) ?? null;
  const visible = (d) => Boolean(d.leer) || d === abierto;
  const faltan = datos.filter((d) => !d.leer && d !== abierto);
  const abierta = verDatos || Boolean(abierto);
  const cerrar = () => { setVerDatos(true); setEdicion(null); };
  return (
    <ViewRegion
      title={esFrente(proyecto) ? 'Datos del frente' : 'Datos del proyecto'}
      className={`ficha-region-datos ${abierta ? '' : 'ficha-solo-titulo'}`.trim()}
      actions={(
        <>
          {!esLectura && abierta && faltan.length > 0 && (
            <DropdownMenu button={{ label: 'Agregar dato', icon: <IconAgregar aria-hidden="true" />, variant: 'ghost', size: 'sm' }}
              menuWidth="var(--popover-menu-width)" items={faltan.map((d) => ({ label: d.etiqueta, onClick: () => setEdicion({ foco: `f-${d.id}` }) }))} />
          )}
          <button type="button" className="btn-ghost" aria-expanded={abierta} onClick={() => { setVerDatos(!abierta); setEdicion(null); }}>
            {abierta ? 'Ocultar' : 'Ver datos'}
          </button>
        </>
      )}
    >
      {abierta && (
        <dl className="ficha-datos">
          {datos.filter(visible).map((d) => (d === abierto ? (
            <div key={d.id} className="es-edicion"><EditorDeDato key={d.id} data={data} proyecto={proyecto} dato={d} mutate={mutate} onCerrar={cerrar} /></div>
          ) : (
            <div key={d.id}>
              <dt>{d.etiqueta}</dt><dd>{d.leer}</dd>
              {!esLectura && <IconButton Icon={IconEditar} label={`Editar ${d.etiqueta.toLocaleLowerCase('es')}`} onClick={() => setEdicion({ foco: `f-${d.id}` })} />}
            </div>
          )))}
        </dl>
      )}
    </ViewRegion>
  );
}
