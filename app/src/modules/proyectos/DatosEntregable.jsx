// Los datos de un entregable, en su detalle: se leen y cada uno se cambia con
// su lápiz, sin abrir un formulario entero. Lo que se usa poco va en "Más
// datos" y sale solo cuando dice algo.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import AppDateField from '../../components/AppDateField.jsx';
import AusenciaDe from '../../components/AusenciaDe.jsx';
import CampoMotivoCambio from '../../components/CampoMotivoCambio.jsx';
import { opcionesAvanceDe } from '../../components/SelectorAvanceDe.jsx';
import { Avatar, IconButton, PeopleGroup } from '../../components/ui.jsx';
import { avancePropuesto } from '../../lib/avance-por-nombre.js';
import { fechaDeEntrega, fmtSegunAnio } from '../../lib/domain.js';
import { mapaConfigurado } from '../../lib/drive-mapa.js';
import { leerEspacio } from '../../lib/espacio.js';
import { fechaAcordada, motivoDelCambio } from '../../lib/fecha-acordada.js';
import { IconAgregar, IconCerrar, IconEditar, IconEstadoVencido } from '../../lib/icons.js';
import { tipoSugerido } from '../../lib/lo-que-entregamos.js';
import { motivoValido } from '../../lib/motivo-cambio.js';
import { ANTICIPACION_POR_CLASE, CLASES_ENTREGABLE, anticipacionDe, claseDe } from '../../lib/revision.js';
import './datos-entregable.css';

const OPCIONES_ANTICIPACION = [0, 1, 2, 3, 5, 7, 10];
const textoAnticipacion = (n) => (n === 0 ? 'El mismo día de la entrega' : n === 1 ? '1 día hábil antes' : `${n} días hábiles antes`);
const PARA = { interno: 'Interno', cliente: 'Cliente' };

// Carpetas del mapa de Drive; sin mapa configurado, las nueve primeras.
function opcionesCarpeta(data, actual) {
  const mapa = mapaConfigurado(data?.ajustes);
  const lista = mapa.length ? mapa : Array.from({ length: 9 }, (_, i) => ({ numero: i + 1, nombre: null }));
  const conActual = actual != null && !lista.some((m) => m.numero === actual) ? [...lista, { numero: actual, nombre: null }] : lista;
  return conActual.map((m) => ({ value: String(m.numero), label: m.nombre ? `${m.numero}. ${m.nombre}` : `Carpeta ${m.numero}` }));
}

function Dato({ rotulo, ancho = false, vencido = false, editando, onEditar, campo, children }) {
  return (
    <div className="dato-entregable" data-ancho={ancho || editando || undefined} data-vencido={vencido || undefined} data-editando={editando || undefined}
      onKeyDown={(e) => {
        if (!editando || e.key !== 'Escape' || e.defaultPrevented || !e.currentTarget.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        onEditar(false);
      }}>
      <dt>{rotulo}</dt>
      <dd>
        {editando ? campo : <span className="dato-entregable-valor">{children}</span>}
        {onEditar && (
          <IconButton label={editando ? `Dejar ${rotulo.toLocaleLowerCase('es')} como estaba` : `Cambiar ${rotulo.toLocaleLowerCase('es')}`}
            tooltip={editando ? 'Cancelar' : 'Cambiar'} Icon={editando ? IconCerrar : IconEditar} onClick={() => onEditar(!editando)} />
        )}
      </dd>
    </div>
  );
}

// Al mover por primera vez algo del cliente se pregunta qué pasa con lo acordado.
function CampoFecha({ entregable, vinculado, pideMotivo, hoy, onGuardar }) {
  const actual = fechaDeEntrega(entregable) ?? '';
  const [acordada, setAcordada] = useState('sigue');
  const [fecha, setFecha] = useState(actual);
  const [motivo, setMotivo] = useState('');
  const conMotivo = Boolean(fecha) && fecha !== actual && pideMotivo(entregable, { fecha });
  const pregunta = claseDe(entregable) === 'cliente' && entregable.clase === 'cliente' && !entregable.fechaComprometida && Boolean(actual) && Boolean(fecha) && fecha !== actual;
  return (
    <form className="dato-entregable-campo" onSubmit={(e) => { e.preventDefault(); onGuardar({ fecha, ...(pregunta ? { fechaComprometida: acordada === 'sigue' ? actual : fecha } : {}), ...(conMotivo ? { motivo } : {}) }); }}>
      <AppDateField label="Fecha de entrega" value={fecha} onChange={(v) => setFecha(v ?? '')} ayuda={vinculado ? 'También mueve el fin de su actividad' : undefined} />
      {pregunta && (
        <div className="dato-entregable-acordada" role="radiogroup" aria-label="Fecha acordada con el cliente">
          <span>Fecha acordada con el cliente</span>
          {[['sigue', `Sigue siendo el ${fmtSegunAnio(actual, hoy)}`], ['cambia', `Cambió al ${fmtSegunAnio(fecha, hoy)}`]].map(([id, texto]) => (
            <button key={id} type="button" role="radio" aria-checked={acordada === id} onClick={() => setAcordada(id)}>{texto}</button>
          ))}
        </div>
      )}
      <AusenciaDe ids={entregable.responsableIds ?? [entregable.responsableId].filter(Boolean)} desde={fecha} />
      {conMotivo && <CampoMotivoCambio valor={motivo} onCambio={setMotivo} />}
      <Button label="Guardar" type="submit" variant="secondary" size="sm" isDisabled={!fecha || fecha === actual || (conMotivo && !motivoValido(motivo))} />
    </form>
  );
}

function CampoAcordada({ entregable, onGuardar }) {
  const actual = entregable.fechaComprometida ?? '';
  const [fecha, setFecha] = useState(actual || fechaDeEntrega(entregable) || '');
  return (
    <form className="dato-entregable-campo" onSubmit={(e) => { e.preventDefault(); onGuardar({ fechaComprometida: fecha }); }}>
      <AppDateField label="Fecha acordada con el cliente" value={fecha} onChange={(v) => setFecha(v ?? '')} />
      <Button label="Guardar" type="submit" variant="secondary" size="sm" isDisabled={!fecha || fecha === actual} />
    </form>
  );
}

function CampoPersonas({ fecha, personas, elegidas, onGuardar }) {
  const [ids, setIds] = useState(elegidas);
  const cambio = ids.length !== elegidas.length || ids.some((id) => !elegidas.includes(id));
  return (
    <form className="dato-entregable-campo" onSubmit={(e) => { e.preventDefault(); onGuardar({ responsableIds: ids }); }}>
      <div className="dato-entregable-personas" role="group" aria-label="A cargo">
        {personas.map((p) => (
          <button key={p.id} type="button" aria-pressed={ids.includes(p.id)} onClick={() => setIds(ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id])}>
            <Avatar resp={p} />{p.nombre}
          </button>
        ))}
      </div>
      <AusenciaDe ids={ids} desde={fecha} />
      <Button label="Guardar" type="submit" variant="secondary" size="sm" isDisabled={!cambio} />
    </form>
  );
}

export default function DatosEntregable({
  data, proyecto, entregable, hoy, personas, personaDe, soloLectura = false, lecturaFecha, detalleFecha = null, vencido = false,
  opcionesPadre, padre, patchPadre, actividad, pideMotivo, abrirEn = null, onGuardar, onTipo,
}) {
  const [editando, setEditando] = useState(abrirEn);
  const [mas, setMas] = useState(false);
  const de = (clave) => (soloLectura ? {} : { editando: editando === clave, onEditar: (abrir) => setEditando(abrir ? clave : null) });
  const guardar = (cambios) => { if (onGuardar(cambios) !== false) setEditando(null); };
  const lista = (label, opciones, valor, alElegir, extra = {}) => (
    <Selector label={label} isLabelHidden options={opciones} value={valor ?? null} hasClear={Boolean(extra.vacio)} placeholder={extra.vacio}
      onChange={(v) => alElegir(v ?? null)} />
  );

  const tipos = leerEspacio(data).tiposEntregable;
  const tipo = tipos.find((t) => t.id === entregable.tipo) ?? null;
  const sugerido = !entregable.tipo && !soloLectura ? tipos.find((t) => t.id === tipoSugerido(data, entregable.nombre)) : null;
  const equipo = (Array.isArray(entregable.responsableIds) ? entregable.responsableIds : [entregable.responsableId]).filter(Boolean);
  const aCargo = equipo.map(personaDe).filter(Boolean);
  const activas = personas.filter((p) => p.estado !== 'retirado' || equipo.includes(p.id));
  const avanceDe = entregable.avanceDe ? proyecto.entregables.find((e) => e.id === entregable.avanceDe) : null;
  const avance = avanceDe || soloLectura ? null : avancePropuesto(proyecto, entregable.nombre, entregable.id);
  const opcionesAvance = opcionesAvanceDe(proyecto, entregable.id);
  const carpetas = opcionesCarpeta(data, entregable.carpeta);
  const lleva = entregable.encargadoEntregaId ? personaDe(entregable.encargadoEntregaId)?.nombre ?? 'Alguien que ya no está en el equipo' : null;
  const anticipacion = anticipacionDe(entregable);
  // Si coincide con la de trabajo, basta con una.
  const acordada = soloLectura ? null : fechaAcordada(entregable);
  const motivo = acordada?.dias > 0 ? motivoDelCambio(data, entregable) : null;

  return (
    <div className="datos-entregable">
      <dl>
        <Dato rotulo="Fecha" vencido={vencido} {...de('fecha')}
          campo={<CampoFecha entregable={entregable} vinculado={Boolean(entregable.macroId || entregable.microId)} pideMotivo={pideMotivo} hoy={hoy} onGuardar={guardar} />}>
          <strong className="tnum">{lecturaFecha}</strong>
          {detalleFecha}
        </Dato>
        {!soloLectura && entregable.clase === 'cliente' && (acordada?.dias || mas || editando === 'acordada') && (
          <Dato rotulo="Acordada" {...de('acordada')} campo={<CampoAcordada entregable={entregable} onGuardar={guardar} />}>
            <strong className="tnum" data-falta={!acordada || undefined}>{acordada ? fmtSegunAnio(acordada.fecha, hoy) : 'Sin anotar'}</strong>
            {acordada?.dias > 0 && <small className="dato-entregable-tarde"><IconEstadoVencido aria-hidden="true" />{acordada.dias === 1 ? '1 día después' : `${acordada.dias} días después`}</small>}
            {motivo && <small>Motivo: {motivo}</small>}
          </Dato>
        )}
        <Dato rotulo="Para" {...de('clase')}
          campo={lista('Para', CLASES_ENTREGABLE.map((c) => ({ value: c, label: PARA[c] })), claseDe(entregable), (clase) => clase && guardar({ clase, anticipacionDias: ANTICIPACION_POR_CLASE[clase] }))}>
          {/* Con el visto bueno y sin marcar, se pregunta más abajo. */}
          <strong>{!entregable.clase && entregable.estado === 'aprobado' ? 'Por definir' : PARA[claseDe(entregable)]}</strong>
        </Dato>
        <Dato rotulo="A cargo" {...de('equipo')} campo={<CampoPersonas fecha={fechaDeEntrega(entregable)} personas={activas} elegidas={equipo} onGuardar={guardar} />}>
          {aCargo.length > 0 && <PeopleGroup people={aCargo} limit={2} />}
          <strong data-falta={!aCargo.length || undefined}>{aCargo.map((p) => p.nombre).join(', ') || 'Sin responsable'}</strong>
        </Dato>
        {(!soloLectura || tipo) && (
          <Dato rotulo="Tipo" {...de('tipo')}
            campo={lista('Tipo', tipos.map((t) => ({ value: t.id, label: t.nombre })), tipo?.id, (id) => { onTipo([entregable.id], id); setEditando(null); }, { vacio: 'Sin tipo' })}>
            {sugerido
              ? <button type="button" className="hueco" aria-label={`Asignar el tipo ${sugerido.nombre}`} onClick={() => onTipo([entregable.id], sugerido.id)}><IconAgregar aria-hidden="true" />{sugerido.nombre}</button>
              : <strong data-falta={!tipo || undefined}>{tipo?.nombre ?? 'Sin tipo'}</strong>}
          </Dato>
        )}
        {(!soloLectura || actividad) && (
          <Dato rotulo="Actividad" ancho {...de('actividad')}
            campo={lista('Actividad', opcionesPadre, padre, (v) => guardar(patchPadre(v)), { vacio: 'Sin actividad' })}>
            <strong data-falta={!actividad || undefined}>{actividad?.nombre ?? 'Sin actividad'}</strong>
            {actividad?.detalle && <small>{actividad.detalle}</small>}
          </Dato>
        )}
        {(avanceDe || avance || (mas && opcionesAvance.length > 0)) && (
          <Dato rotulo="Avance de" ancho {...de('avance')}
            campo={lista('Avance de', opcionesAvance, avanceDe?.id, (id) => guardar({ avanceDe: id }), { vacio: 'No es avance de otro' })}>
            {avance
              ? <button type="button" className="hueco" aria-label={`Vincular como avance de ${avance.nombre}`} onClick={() => guardar({ avanceDe: avance.id })}><IconAgregar aria-hidden="true" />{avance.nombre}</button>
              : <strong data-falta={!avanceDe || undefined}>{avanceDe?.nombre ?? 'No es avance de otro'}</strong>}
          </Dato>
        )}
        {(lleva || mas) && (
          <Dato rotulo="Lo entrega" {...de('lleva')}
            campo={lista('Lo entrega', activas.map((p) => ({ value: p.id, label: p.nombre })), entregable.encargadoEntregaId, (id) => guardar({ encargadoEntregaId: id }), { vacio: 'Quien está a cargo' })}>
            <strong data-falta={!lleva || undefined}>{lleva ?? 'Quien está a cargo'}</strong>
          </Dato>
        )}
        {mas && (
          <Dato rotulo="Revisión" {...de('revision')}
            campo={lista('Revisión', [...new Set([...OPCIONES_ANTICIPACION, anticipacion])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: textoAnticipacion(n) })),
              String(anticipacion), (n) => n != null && guardar({ anticipacionDias: Number(n) }))}>
            <strong>{textoAnticipacion(anticipacion)}</strong>
          </Dato>
        )}
        {(entregable.carpeta != null || mas) && !(soloLectura && entregable.carpeta == null) && (
          <Dato rotulo="Carpeta en Drive" ancho {...de('carpeta')}
            campo={lista('Carpeta en Drive', carpetas, entregable.carpeta != null ? String(entregable.carpeta) : null, (n) => guardar({ carpeta: n == null ? null : Number(n) }), { vacio: 'La de su actividad' })}>
            <strong data-falta={entregable.carpeta == null || undefined}>{carpetas.find((c) => c.value === String(entregable.carpeta))?.label ?? 'La de su actividad'}</strong>
          </Dato>
        )}
      </dl>
      {!soloLectura && <Button label={mas ? 'Menos datos' : 'Más datos'} aria-expanded={mas} variant="ghost" size="sm" onClick={() => { setMas(!mas); setEditando(null); }} />}
    </div>
  );
}
