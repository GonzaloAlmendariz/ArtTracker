// Registrar o editar una lección aprendida.
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { useBorrador } from '../../components/useBorrador.js';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { soloLoCambiado } from '../../lib/borrador.js';
import AppDateField from '../../components/AppDateField.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import { marcaElegida, opcionProyecto, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { ViewSwitch } from '../../components/ui.jsx';
import { ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO, hoyISO } from '../../lib/domain.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import { addLeccion, APRENDIZAJE_LABEL, LIMITE_TEXTO, LIMITE_TITULO, TIPO_LECCION_LABEL, TIPOS_LECCION, updLeccion } from '../../lib/lecciones.js';
import './lecciones.css';

// La cuenta de letras sale recién cuando falta poco; si se pasa, basta el aviso.
const tope = (texto) => (texto.length > LIMITE_TEXTO * 0.8 ? LIMITE_TEXTO : undefined);
// Lo que no cabe se dice y no se guarda: al guardar se cortaría sin avisar.
const sobran = (texto, limite) => {
  const n = texto.trim().length - limite;
  return n > 0 ? { type: 'error', message: n === 1 ? 'Sobra 1 letra' : `Sobran ${n} letras` } : undefined;
};

const CAMPOS_LECCION = ['proyectoId', 'etapa', 'tipo', 'titulo', 'quepaso', 'aprendizaje', 'fecha'];

// `propuesta`: lo que ya se sabe de la lección, para no volver a escribirlo.
export default function FormularioLeccion({ data, mutate, leccion = null, propuesta = null, proyectoInicial, onCerrar: cerrar }) {
  const toast = useToast();
  const proyectos = data.proyectos;
  const proyectoBase = leccion?.proyectoId ?? propuesta?.proyectoId ?? proyectoInicial ?? proyectos[0]?.id ?? '';
  const clave = `arttracker:borrador-leccion:${leccion?.id ?? propuesta?.actividad ?? `nueva${proyectoInicial ? `:${proyectoInicial}` : ''}`}`;
  const { valor: form, setValor: setForm, borrador, olvidar, descartar } = useBorrador(clave, () => ({
    proyectoId: proyectoBase,
    etapa: leccion?.etapa ?? proyectos.find((p) => p.id === proyectoBase)?.etapaEstudio ?? 'inicio',
    tipo: leccion?.tipo ?? 'mejorar',
    titulo: leccion?.titulo ?? propuesta?.titulo ?? '',
    quepaso: leccion?.quepaso ?? propuesta?.quepaso ?? '',
    aprendizaje: leccion?.aprendizaje ?? '',
    fecha: leccion?.fecha ?? hoyISO(),
    ...(propuesta ? { actividad: propuesta.actividad } : {}),
    ...(leccion ? { antes: Object.fromEntries(CAMPOS_LECCION.map((campo) => [campo, leccion[campo]])) } : {}),
  }), { campos: ['titulo', 'quepaso', 'aprendizaje'], unir: soloLoCambiado, sirve: (b) => proyectos.some((p) => p.id === b.proyectoId) });
  const onCerrar = () => { olvidar(); cerrar(); };
  const cambiar = (patch) => setForm((actual) => ({ ...actual, ...patch }));
  const opcionesProyecto = proyectos.map(opcionProyecto);
  const opcionesEtapa = ETAPAS_ESTUDIO.map((etapa) => ({ value: etapa, label: ETAPA_ESTUDIO_LABEL[etapa] }));
  const faltantes = [!form.titulo.trim() && 'el título', !form.proyectoId && 'el proyecto'];
  const eliminada = Boolean(leccion) && !data.lecciones?.some((l) => l.id === leccion.id);
  const deMas = { titulo: sobran(form.titulo, LIMITE_TITULO), quepaso: sobran(form.quepaso, LIMITE_TEXTO), aprendizaje: sobran(form.aprendizaje, LIMITE_TEXTO) };
  const guardar = () => {
    mutate(leccion ? updLeccion(leccion.id, cambiosDelFormulario(form)) : addLeccion({ ...form, autorId: autorDeRegistro(data) }));
    toast({ body: leccion ? 'Lección actualizada' : 'Lección registrada', uniqueID: 'leccion' });
    onCerrar();
  };
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form"
      width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title={leccion ? 'Editar lección' : 'Registrar lección'}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo leccion-form">
        <AvisoBorrador borrador={borrador} onDescartar={descartar} />
        <ViewSwitch
          className="leccion-form-tipo"
          label="Tipo de lección"
          value={form.tipo}
          onChange={(tipo) => cambiar({ tipo })}
          options={TIPOS_LECCION.map((id) => ({ id, label: TIPO_LECCION_LABEL[id] }))}
        />
        <TextInput label="Título" value={form.titulo} hasAutoFocus={!propuesta} status={deMas.titulo}
          placeholder={form.tipo === 'repetir' ? 'Piloto en dos distritos' : 'La base del cliente llegó tarde'}
          onChange={(titulo) => cambiar({ titulo })} />
        <div className="form-inline is-arriba leccion-form-ubicacion">
          <div className="leccion-form-proyecto">
            <Selector label="Proyecto" placeholder="Elige un proyecto" options={opcionesProyecto} renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(opcionesProyecto, form.proyectoId)}
              value={form.proyectoId} onChange={(proyectoId) => cambiar({ proyectoId })} />
          </div>
          <div className="leccion-form-etapa">
            <Selector label="Etapa del estudio" options={opcionesEtapa} value={form.etapa}
              onChange={(etapa) => cambiar({ etapa })} />
          </div>
          <AppDateField label="Fecha" value={form.fecha} onChange={(fecha) => cambiar({ fecha: fecha ?? hoyISO() })} />
        </div>
        <TextArea label="Situación" rows={3} maxLength={deMas.quepaso ? undefined : tope(form.quepaso)} status={deMas.quepaso} value={form.quepaso}
          placeholder="El hecho, en una o dos frases"
          onChange={(quepaso) => cambiar({ quepaso })} />
        <TextArea label={APRENDIZAJE_LABEL[form.tipo]} rows={3} maxLength={deMas.aprendizaje ? undefined : tope(form.aprendizaje)} hasAutoFocus={Boolean(propuesta)} status={deMas.aprendizaje} value={form.aprendizaje}
          placeholder={form.tipo === 'repetir' ? 'Práctica para el próximo proyecto' : 'Cambio para el próximo proyecto'}
          onChange={(aprendizaje) => cambiar({ aprendizaje })} />
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-leccion" accion={leccion ? 'guardar' : 'registrarla'} faltantes={faltantes} yaNoEsta={eliminada && 'esta lección'} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={leccion ? 'Guardar cambios' : 'Registrar lección'} variant="primary"
            {...motivoFaltante('faltante-leccion', faltantes)}
            isDisabled={eliminada || faltantes.some(Boolean) || Object.values(deMas).some(Boolean)} onClick={guardar} />
        </div>
      </div>
    </Dialog>
  );
}
