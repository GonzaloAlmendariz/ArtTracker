// Nuevo proyecto a partir de una frase. Lo que la frase dice se lee debajo y se
// corrige con un toque; el código, que nadie escribió, sale en gris y se
// confirma con Tab. No propone fechas intermedias (dueño, 23 dic).
import { useId, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import SelectorIconoColor from '../../components/SelectorIconoColor.jsx';
import { fmtLargo, hoyISO } from '../../lib/domain.js';
import { codigoSugerido, leerFraseDeProyecto } from '../../lib/frase-proyecto.js';
import { NATURALEZA_FRENTE } from '../../lib/frentes.js';
import { iconoDeProyecto } from '../../lib/icono-sugerido.js';
import { IconEditar } from '../../lib/icons.js';
import { colorSugeridoProyecto } from '../../lib/mutators.js';
import { validarIdentidadProyecto } from '../../lib/project-identity.js';
import './nuevo-proyecto.css';

const TIPOS = [
  { id: null, titulo: 'Proyecto con cliente', detalle: 'Fases, entregables y fecha final' },
  { id: NATURALEZA_FRENTE, titulo: 'Frente interno', detalle: 'Capacitaciones, herramientas, procesos' },
];
// Se abre debajo de lo que cabe en la ventana: se desliza hasta verlo.
const mostrar = (el) => el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
const ROTULO = { nombre: 'Nombre', cliente: 'Cliente', deadline: 'Fecha final', codigo: 'Código' };

export default function NuevoProyecto({ data, onCrear, onCerrar }) {
  const hoy = hoyISO();
  const idFrase = useId();
  const [naturaleza, setNaturaleza] = useState(null);
  const [frase, setFrase] = useState('');
  // Lo corregido a mano manda sobre lo que dice la frase.
  const [aMano, setAMano] = useState({});
  const [editando, setEditando] = useState(null);
  const [apariencia, setApariencia] = useState(() => ({ icono: 'FolderKanban', color: colorSugeridoProyecto(data) }));
  const [eligeApariencia, setEligeApariencia] = useState(false);

  const frente = naturaleza === NATURALEZA_FRENTE;
  const leido = frente ? { nombre: frase.trim(), cliente: '', deadline: null } : leerFraseDeProyecto(frase, hoy);
  const datos = { ...leido, codigo: '', ...aMano };
  const propuesto = !datos.codigo && editando !== 'codigo' && datos.nombre.length > 3
    ? codigoSugerido(data, datos.nombre, (datos.deadline ?? hoy).slice(0, 4)) : null;
  const validacion = validarIdentidadProyecto(data, datos, { exceptoId: null });
  const faltantes = [
    !validacion.valor.nombre && 'nombre',
    !validacion.valor.codigo && 'código',
    !frente && !datos.deadline && 'fecha final',
  ].filter(Boolean);
  const icono = iconoDeProyecto({ nombre: datos.nombre, ...apariencia });
  const campos = frente ? ['nombre', 'codigo'] : ['nombre', 'cliente', 'deadline', 'codigo'];
  const poner = (campo, valor) => setAMano((antes) => ({ ...antes, [campo]: valor }));
  const usarCodigo = () => poner('codigo', propuesto);
  const crear = () => onCrear({
    ...datos, naturaleza, color: apariencia.color, icono,
    ...(frente ? { cliente: '', deadline: null } : {}), ...validacion.valor,
  });

  const campoAbierto = (campo) => (campo === 'deadline' ? (
    <AppDateField label={ROTULO.deadline} isLabelHidden value={datos.deadline ?? ''} plazoDe={null}
      onChange={(v) => { poner('deadline', v || null); if (v) setEditando(null); }} />
  ) : (
    <TextInput label={ROTULO[campo]} isLabelHidden hasAutoFocus value={datos[campo] ?? ''}
      status={campo === 'codigo' && datos.codigo && validacion.errores.codigo ? { type: 'error', message: validacion.errores.codigo } : undefined}
      onChange={(v) => poner(campo, v)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setEditando(null); } }} />
  ));

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={frente ? 'Nuevo frente interno' : 'Nuevo proyecto'} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo form-stack">
        <div className="nuevo-tipo" role="radiogroup" aria-label="Tipo de elemento">
          {TIPOS.map((tipo) => (
            <button key={tipo.titulo} type="button" role="radio" aria-checked={naturaleza === tipo.id}
              className={`nuevo-tipo-opcion ${naturaleza === tipo.id ? 'is-activo' : ''}`.trim()}
              onClick={() => { setNaturaleza(tipo.id); setEditando(null); }}>
              <strong>{tipo.titulo}</strong>
              <small>{tipo.detalle}</small>
            </button>
          ))}
        </div>
        <div className="nuevo-frase">
          <label htmlFor={idFrase}>{frente ? 'Nombre' : 'Nombre, cliente y fecha final'}</label>
          <textarea id={idFrase} autoFocus rows={2} value={frase}
            placeholder={frente ? 'Herramientas del equipo' : 'Encuesta de satisfacción para la Municipalidad, entrega el 26 de marzo'}
            onChange={(e) => {
              setFrase(e.target.value.replace(/\n/g, ' '));
              // Reescribir la frase vuelve a leer el nombre.
              setAMano(({ nombre: _, ...resto }) => resto);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && !e.shiftKey && propuesto) { e.preventDefault(); usarCodigo(); }
              if (e.key === 'Enter') { e.preventDefault(); if (!faltantes.length && validacion.valido) crear(); }
            }} />
        </div>
        <dl className="nuevo-datos">
          {campos.map((campo) => {
            const valor = campo === 'deadline' ? datos.deadline && fmtLargo(datos.deadline) : datos[campo];
            const enGris = campo === 'codigo' && propuesto;
            return (
              <div key={campo}>
                <dt>{ROTULO[campo]}</dt>
                <dd>
                  {editando === campo ? campoAbierto(campo) : (
                    <>
                      <span key={valor || enGris || 'vacio'} className="nuevo-valor" data-vacio={!valor || undefined}>{valor || enGris || 'Sin escribir'}</span>
                      {enGris && <button type="button" className="btn-ghost" onClick={usarCodigo}>Usar<kbd>Tab</kbd></button>}
                      <button type="button" className="btn-quiet nuevo-editar" aria-label={`Editar ${ROTULO[campo].toLowerCase()}`} title="Editar"
                        onClick={() => setEditando(campo)}><IconEditar aria-hidden="true" /></button>
                    </>
                  )}
                  {editando !== campo && campo === 'codigo' && datos.codigo && validacion.errores.codigo && <p role="alert">{validacion.errores.codigo}</p>}
                </dd>
              </div>
            );
          })}
          <div>
            <dt>Icono y color</dt>
            <dd>
              <span className="nuevo-valor"><IconoProyecto proyecto={{ nombre: datos.nombre || 'Proyecto', color: apariencia.color, icono }} size="large" /></span>
              <button type="button" className="btn-quiet nuevo-editar" aria-label="Editar icono y color" title="Editar" aria-expanded={eligeApariencia}
                onClick={() => setEligeApariencia((v) => !v)}><IconEditar aria-hidden="true" /></button>
            </dd>
          </div>
        </dl>
        {eligeApariencia && (
          <div className="nuevo-apariencia" ref={mostrar}>
            <SelectorIconoColor icono={icono} color={apariencia.color} onCambiar={(cambio) => setApariencia((antes) => ({ ...antes, ...cambio }))} />
          </div>
        )}
        <div className="dialog-actions">
          {/* Un botón apagado sin motivo confunde: se dice qué falta. */}
          <AvisoFaltante id="faltante-proyecto" accion={frente ? 'crear el frente' : 'crear el proyecto'} faltantes={faltantes} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={frente ? 'Crear frente' : 'Crear proyecto'} variant="primary" {...motivoFaltante('faltante-proyecto', faltantes)}
            isDisabled={!validacion.valido || faltantes.length > 0} onClick={crear} />
        </div>
      </div>
    </Dialog>
  );
}
