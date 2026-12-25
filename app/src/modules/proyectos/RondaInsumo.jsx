// Insumos que abren una ronda (C4 de docs/producto/plan-esperas-plazos-y-rondas.md):
// de quién llega y para cuándo se espera; al llegar, «Abrir la ronda» copia
// la ronda anterior con fechas desde el día de llegada (lib/rondas.js).
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AvisoFaltante from '../../components/AvisoFaltante.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { textoMomento } from '../../lib/momento-dia.js';
import { nombreDeRonda, planDeRonda, rondaBase, siguienteNumero } from '../../lib/rondas.js';

// Una línea bajo el nombre: de quién y para cuándo, o cuándo llegó y qué abrió.
export function textoDelInsumo(insumo, data) {
  if (insumo.estado === 'recibido') {
    const ronda = insumo.rondaMacroId ? data.macros.find((m) => m.id === insumo.rondaMacroId) : null;
    return [insumo.llegoEn ? `Llegó el ${fmtCorto(insumo.llegoEn)}` : 'Recibido', ronda ? `abrió "${ronda.nombre}"` : null].filter(Boolean).join(', ');
  }
  const texto = [insumo.de ? `De ${insumo.de}` : null, insumo.esperadoPara ? `esperado para el ${fmtCorto(insumo.esperadoPara)}` : 'sin fecha esperada']
    .filter(Boolean).join(', ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function DetallesInsumoDialog({ insumo, eliminado = false, actividades = [], onGuardar, onCerrar }) {
  const [de, setDe] = useState(insumo.de ?? '');
  const [esperadoPara, setEsperadoPara] = useState(insumo.esperadoPara ?? '');
  const [actividadClave, setActividadClave] = useState(insumo.actividadClave ?? null);
  // Ya recibido: cuándo llegó de verdad, que puede ser antes de registrarlo.
  const recibido = insumo.estado === 'recibido';
  const [llegoEn, setLlegoEn] = useState(insumo.llegoEn ?? hoyISO());
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={insumo.nombre} subtitle={recibido ? 'Remitente y fecha de llegada' : 'Remitente y fecha esperada'} onClose={onCerrar} />
      <form className="astryx-dialog-cuerpo form-stack"
        onSubmit={(event) => { event.preventDefault(); if (!eliminado) onGuardar(recibido ? { de, llegoEn } : { de, esperadoPara: esperadoPara || null, actividadClave, ...(actividadClave !== insumo.actividadClave ? { seMantiene: null } : {}) }); }}>
        <div className="form-inline is-arriba">
          <div style={{ flex: '1 1 var(--field-min-wide)', minWidth: 0 }}>
            <TextInput label="Remitente" value={de} placeholder="Nombre o institución" onChange={setDe} hasAutoFocus />
          </div>
          {recibido
            ? <AppDateField label="Fecha de llegada" value={llegoEn} permiteVaciar={false} max={hoyISO()} onChange={(v) => v && setLlegoEn(v)} />
            : <AppDateField label="Esperado para" value={esperadoPara} onChange={(v) => setEsperadoPara(v ?? '')}
              ayuda="Déjalo vacío si no hay fecha" />}
        </div>
        {!recibido && actividades.length > 0 && (
          <Selector label="Hace falta para" placeholder="Ninguna actividad" hasClear value={actividadClave}
            options={actividades.filter((a) => !a.hecha || a.clave === actividadClave).map((a) => ({ value: a.clave, label: `${a.nombre}, empieza el ${fmtCorto(a.inicio)}` }))}
            onChange={(v) => setActividadClave(v ?? null)} />
        )}
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-insumo" faltantes={[]} yaNoEsta={eliminado && 'este insumo'} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Guardar" variant="primary" type="submit" isDisabled={eliminado} />
        </div>
      </form>
    </Dialog>
  );
}

export function AbrirRondaDialog({ data, proyecto, insumo = null, onAbrir, onCerrar }) {
  const base = useMemo(() => rondaBase(data, proyecto.id), [data, proyecto.id]);
  const numero = siguienteNumero(data, proyecto.id);
  const [macroBaseId, setMacroBaseId] = useState(base?.id ?? null);
  const [llegada, setLlegada] = useState(insumo?.llegoEn ?? hoyISO());
  const [nombre, setNombre] = useState(() => nombreDeRonda(numero, insumo?.llegoEn ?? hoyISO()));
  const [nombreTocado, setNombreTocado] = useState(false);
  const plan = useMemo(() => (macroBaseId && llegada ? planDeRonda(data, macroBaseId, llegada) : null), [data, macroBaseId, llegada]);
  const opciones = data.macros
    .filter((m) => m.proyectoId === proyecto.id && data.micros.some((mi) => mi.macroId === m.id))
    .sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)))
    .map((m) => ({ value: m.id, label: m.nombre }));
  const listo = Boolean(plan && nombre.trim());
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Abrir la ronda"
        subtitle={insumo ? `Llegó "${insumo.nombre}"` : 'Elige la ronda que se copia'}
        onClose={onCerrar} />
      <form className="astryx-dialog-cuerpo form-stack"
        onSubmit={(event) => { event.preventDefault(); if (listo) onAbrir({ macroBaseId, nombre: nombre.trim(), llegada }); }}>
        <div className="form-inline is-arriba">
          <AppDateField label="Llegó el" value={llegada} permiteVaciar={false}
            onChange={(v) => { setLlegada(v ?? ''); if (!nombreTocado && v) setNombre(nombreDeRonda(numero, v)); }} />
          <div style={{ flex: '1 1 var(--field-min-wide)', minWidth: 0 }}>
            <TextInput label="Nombre de la ronda" value={nombre} onChange={(v) => { setNombre(v); setNombreTocado(true); }} />
          </div>
        </div>
        <Selector label="Copiar los pasos de" placeholder="Elige la ronda anterior"
          options={opciones} value={macroBaseId ?? undefined} onChange={(v) => setMacroBaseId(v)} />
        {plan && (
          <div className="form-contexto">
            <div className="form-contexto-grupo">
              <span className="form-contexto-rol">Del {fmtCorto(plan.inicio)} al {fmtCorto(plan.fin)}, {plan.micros.length === 1 ? '1 paso' : `${plan.micros.length} pasos`}</span>
              <ul className="form-contexto-lista es-ronda">
                {plan.micros.map((mi) => (
                  <li key={mi.baseId}>
                    <strong>{mi.nombre}</strong>
                    <span className="form-contexto-rango tnum">{fmtCorto(mi.fecha)}{mi.fin !== mi.fecha ? ` al ${fmtCorto(mi.fin)}` : ''}{mi.momento ? `, ${textoMomento(mi.momento)}` : ''}</span>
                    <span className="form-contexto-rango">{mi.responsableIds.map((id) => data.responsables.find((r) => r.id === id)?.nombre).filter(Boolean).join(', ') || 'Sin responsable'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {!opciones.length && <p className="panel-hint">Este proyecto aún no tiene una macro con micros que copiar. Arma la primera ronda en el plan de trabajo.</p>}
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Abrir la ronda" variant="primary" type="submit" isDisabled={!listo} />
        </div>
      </form>
    </Dialog>
  );
}
