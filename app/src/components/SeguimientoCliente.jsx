// Lo que pasa después de enviar al cliente (lib/con-el-cliente.js): hasta cuándo
// comenta, "Conforme" o los cambios que pidió, que pasan al plan como dos
// actividades por confirmar.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import AppDateField from './AppDateField.jsx';
import EditorPasos from './EditorPasos.jsx';
import LoQueToca from './LoQueToca.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { MAX_CAMBIOS, MAX_TEXTO_CAMBIO, fechasDeCambios, plazoDelCliente, seguimientoDelCliente } from '../lib/con-el-cliente.js';
import { responsablesDeEntregable } from '../lib/domain.js';
import { aplicar } from '../lib/operaciones/index.js';
import { diaEnFrase } from '../lib/revision.js';
import './seguimiento-cliente.css';

const lista = (v) => (Array.isArray(v) ? v : []);

export default function SeguimientoCliente({ data, proyecto, entregable, hoy, mutate }) {
  const toast = useToast();
  const [abierto, setAbierto] = useState(null); // 'plazo' | 'cambios' | 'dia'
  const [error, setError] = useState('');
  const s = seguimientoDelCliente(entregable);
  if (!s) return null;

  const correr = (op, args, mensaje) => {
    const pedido = { op, args: { proyectoId: proyecto.id, entregableId: entregable.id, ...args } };
    const prueba = aplicar(data, pedido, { canal: 'interfaz' });
    if (!prueba.ok) { setError(prueba.errores?.join('; ') || prueba.mensaje || 'No se pudo guardar.'); return; }
    setError('');
    setAbierto(null);
    aplicarConDeshacer({
      toast, mutate, mensaje, colecciones: COLECCIONES_OPERACION, uniqueID: `cliente-${entregable.id}`,
      cambio: (d) => { const r = aplicar(d, pedido, { canal: 'interfaz' }); return r.ok ? r.datos : d; },
    });
  };
  const aviso = error && <p className="hoy-lote-error" role="alert">{error}</p>;

  if (s.clave === 'cambios') {
    const pasos = lista(data.micros).filter((mi) => s.pedido.macroId && mi.macroId === s.pedido.macroId && mi.estado !== 'hecha');
    const nombres = (mi) => lista(mi.responsableIds).map((id) => lista(data.responsables).find((r) => r.id === id)?.nombre).filter(Boolean).join(' y ');
    return (
      <LoQueToca clave="corregir" titulo="Corregir y volver a enviar" detalle={`El cliente pidió ${s.pedido.cambios.length === 1 ? '1 cambio' : `${s.pedido.cambios.length} cambios`}`}>
        <ol className="cambios-cliente">{s.pedido.cambios.map((c, i) => <li key={i}>{c}</li>)}</ol>
        {pasos.length > 0 && (
          <dl className="cambios-cliente-pasos">
            {pasos.map((mi) => <div key={mi.id}><dt>{mi.nombre}</dt><dd>{[nombres(mi), diaEnFrase(mi.fecha, hoy)].filter(Boolean).join(', ')}</dd></div>)}
          </dl>
        )}
        <div className="lo-que-toca-acciones">
          <Button label="Ya se volvió a enviar" variant="primary" size="sm" onClick={() => correr('entregable.reenviar_cliente', {}, `"${entregable.nombre}" volvió al cliente`)} />
        </div>
        {aviso}
      </LoQueToca>
    );
  }

  if (abierto === 'cambios') {
    return <PedidoDeCambios {...{ data, entregable, hoy, aviso }} onCancelar={() => setAbierto(null)}
      onGuardar={(args) => correr('entregable.anotar_cambios_cliente', args, `Cambios del cliente en "${entregable.nombre}" anotados`)} />;
  }

  const tarde = Boolean(s.hasta) && s.hasta < hoy;
  const preguntando = s.preguntar || abierto === 'plazo';
  return (
    <LoQueToca clave="esperar" titulo="Con el cliente" tarde={tarde}
      detalle={preguntando ? null : s.hasta ? `${tarde ? 'Podía comentar' : 'Comenta'} hasta ${diaEnFrase(s.hasta, hoy)}` : 'Sin plazo para comentar'}>
      {preguntando && (
        <Plazo {...{ data, proyecto, entregable, hoy }} actual={s.hasta}
          onGuardar={(hasta) => correr('entregable.fijar_plazo_cliente', hasta ? { hasta } : {}, hasta ? `El cliente comenta hasta ${diaEnFrase(hasta, hoy)}` : 'Sin plazo para el cliente')} />
      )}
      {abierto === 'dia' && <DiaDeConformidad hoy={hoy} onCancelar={() => setAbierto(null)}
        onGuardar={(fecha) => correr('entregable.registrar_conformidad', { fecha }, `Conformidad de "${entregable.nombre}" anotada`)} />}
      {!preguntando && abierto !== 'dia' && (
        <div className="lo-que-toca-acciones">
          <Button label="Conforme" variant="primary" size="sm" onClick={() => setAbierto('dia')} />
          <Button label="Pide cambios" variant="secondary" size="sm" onClick={() => setAbierto('cambios')} />
          <Button label="Cambiar el plazo" variant="ghost" size="sm" onClick={() => setAbierto('plazo')} />
        </div>
      )}
      {aviso}
    </LoQueToca>
  );
}

function Plazo({ data, proyecto, entregable, hoy, actual, onGuardar }) {
  const propuesto = plazoDelCliente(data, proyecto.id, entregable, hoy);
  const [fecha, setFecha] = useState(actual ?? propuesto.fecha);
  return (
    <form className="seguimiento-formulario" aria-label="Plazo del cliente" onSubmit={(e) => { e.preventDefault(); if (fecha) onGuardar(fecha); }}>
      <AppDateField label="¿Hasta cuándo comenta el cliente?" value={fecha} min={hoy} onChange={(v) => setFecha(v ?? '')} />
      {propuesto.delPlan && fecha === propuesto.fecha && <p>Es el día de los comentarios en el plan</p>}
      <div className="lo-que-toca-acciones">
        <Button label="Guardar" variant="primary" size="sm" type="submit" isDisabled={!fecha} />
        <Button label="Sin plazo" variant="ghost" size="sm" onClick={() => onGuardar(null)} />
      </div>
    </form>
  );
}

function DiaDeConformidad({ hoy, onGuardar, onCancelar }) {
  const [fecha, setFecha] = useState(hoy);
  return (
    <form className="seguimiento-formulario" aria-label="Conformidad del cliente" onSubmit={(e) => { e.preventDefault(); if (fecha) onGuardar(fecha); }}>
      <AppDateField label="Dio su conformidad el" value={fecha} max={hoy} onChange={(v) => setFecha(v ?? '')} />
      <div className="lo-que-toca-acciones">
        <Button label="Anotar conformidad" variant="primary" size="sm" type="submit" isDisabled={!fecha} />
        <Button label="Cancelar" variant="ghost" size="sm" onClick={onCancelar} />
      </div>
    </form>
  );
}

function PedidoDeCambios({ data, entregable, hoy, aviso, onGuardar, onCancelar }) {
  const [filas, setFilas] = useState([]);
  const [nuevo, setNuevo] = useState('');
  const [fechas, setFechas] = useState(() => fechasDeCambios(data, hoy));
  const [corrige, setCorrige] = useState(() => responsablesDeEntregable(entregable)[0] ?? null);
  const [envia, setEnvia] = useState(() => entregable.encargadoEntregaId ?? data.ajustes?.miResponsableId ?? null);
  const personas = lista(data.responsables).filter((r) => r.estado !== 'retirado').map((r) => ({ value: r.id, label: r.nombre }));
  const cambios = [...filas.map((f) => f.texto.trim()), nuevo.trim()].filter(Boolean);
  const enOrden = fechas.corregir && fechas.reenviar && fechas.corregir <= fechas.reenviar;
  const paso = (nombre, clave, quien, setQuien) => (
    <div className="seguimiento-paso" role="group" aria-label={nombre}>
      <strong>{nombre}</strong>
      <AppDateField label="Día" value={fechas[clave]} min={hoy} onChange={(v) => setFechas({ ...fechas, [clave]: v ?? '' })} />
      <Selector label="Responsable" placeholder="Sin responsable" hasClear options={personas} value={quien} onChange={(v) => setQuien(v ?? null)} />
    </div>
  );
  return (
    <LoQueToca clave="corregir" titulo="Cambios que pidió el cliente">
      <form className="seguimiento-formulario" aria-label="Cambios que pidió el cliente" onSubmit={(e) => {
        e.preventDefault();
        onGuardar({ cambios, corregirEl: fechas.corregir, corrigen: corrige ? [corrige] : [], reenviarEl: fechas.reenviar, reenvian: envia ? [envia] : [] });
      }}>
        <EditorPasos enVivo nombre="cambio" maximo={MAX_CAMBIOS} largo={MAX_TEXTO_CAMBIO} pasos={filas} nuevo={nuevo} onNuevo={setNuevo}
          onAgregar={(textos) => setFilas((f) => [...f, ...textos.map((texto, i) => ({ id: `c-${Date.now()}-${i}`, texto }))])}
          onEditar={(id, texto) => setFilas((f) => f.map((x) => (x.id === id ? { ...x, texto } : x)))}
          onQuitar={(id) => setFilas((f) => f.filter((x) => x.id !== id))}
          onOrdenar={(orden) => setFilas((f) => orden.map((id) => f.find((x) => x.id === id)))} />
        {paso('Corregir', 'corregir', corrige, setCorrige)}
        {paso('Volver a enviar', 'reenviar', envia, setEnvia)}
        {!enOrden && fechas.corregir && fechas.reenviar && <p role="alert">Se vuelve a enviar después de corregir</p>}
        <div className="lo-que-toca-acciones">
          <Button label="Agregar al plan" variant="primary" size="sm" type="submit" isDisabled={!cambios.length || !enOrden} />
          <Button label="Cancelar" variant="ghost" size="sm" onClick={onCancelar} />
        </div>
        {aviso}
      </form>
    </LoQueToca>
  );
}
