import { useMemo, useRef, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import AppDialogHeader from './AppDialogHeader.jsx';
import AppDateField from './AppDateField.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { lineaLegible } from './PegarYAnotar.jsx';
import { anotarAlGuardar } from '../lib/operaciones/nota-al-guardar.js';
import { operacionesMarcadas } from '../lib/operaciones/anotador.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { conNotasGuardadas, idsDeNotasGuardadas } from '../lib/nota-guardada.js';
import { proyectoOperativo } from '../lib/project-lifecycle.js';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import { IconSugerencia as IconChispa } from '../lib/icons.js';
import './pegar-y-anotar.css';

// Notas › «Escribir nota» (dic 2026): una sola manera de escribir. Texto
// libre, sin elegir tipo ni sintaxis; mientras se escribe no se colorea, no
// se autocompleta ni se convierte nada (regla de Gonzalo, 12 dic). Al guardar,
// la nota se guarda tal cual (partida por proyecto si sus encabezados nombran
// varios) y, aparte, el anotador propone tareas o cambios de fecha que se
// pueden aceptar, todas o ninguna. Ignorarlas no cuesta nada.
const fechas = (t) => String(t).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, f) => fmtCorto(f));

export default function EscribirNota({ data, mutate, onCerrar, proyectoInicial = '', restoreFocusRef }) {
  const toast = useToast();
  const [texto, setTexto] = useState('');
  const [fecha, setFecha] = useState(() => hoyISO());
  const [proyectoId, setProyectoId] = useState(proyectoInicial ?? '');
  const [faltaProyecto, setFaltaProyecto] = useState(false);
  const [guardada, setGuardada] = useState(null);
  const [marcadas, setMarcadas] = useState(new Set());
  const [error, setError] = useState(null);
  // Id real de cada nota guardada (lo fija el cambio que de verdad se aplica).
  const guardadasRef = useRef(new Map());

  const proyectos = useMemo(() => (data.proyectos ?? []).filter(proyectoOperativo), [data.proyectos]);
  const nombreProyecto = (id) => data.proyectos?.find((p) => p.id === id)?.nombre ?? '';
  const ctx = { canal: 'interfaz' };

  const guardar = () => {
    const r = anotarAlGuardar(data, { texto, fecha, proyectoId: proyectoId || null }, {});
    if (r.sinProyecto.length) {
      setFaltaProyecto(true);
      return;
    }
    const notas = r.propuestas.filter((p) => p.op === 'nota.registrar');
    if (!notas.length) {
      setError('No se pudo guardar la nota. Revisa el texto y el proyecto.');
      return;
    }
    const pedidos = operacionesMarcadas(r.propuestas, notas.map((p) => p.id));
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setError(`No se pudo guardar: ${prueba.errores?.join('; ') || 'los datos cambiaron'}.`);
      return;
    }
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: (d) => {
        const res = aplicarLote(d, pedidos, ctx);
        if (res.ok) guardadasRef.current = idsDeNotasGuardadas(notas, res.resultados);
        return res.ok ? res.datos : d;
      },
      mensaje: notas.length === 1 ? `Nota guardada en ${nombreProyecto(notas[0].args.proyectoId)}` : `Nota guardada en ${notas.length} proyectos`,
      uniqueID: 'escribir-nota',
    });
    const sugerencias = r.propuestas.filter((p) => p.op !== 'nota.registrar' && !p.depende);
    if (!sugerencias.length && !r.senales.length) {
      onCerrar();
      return;
    }
    setGuardada({ notas, sugerencias, senales: r.senales, propuestas: r.propuestas });
    setMarcadas(new Set());
    setError(null);
  };

  const alternar = (id) => setMarcadas((actual) => {
    const nuevo = new Set(actual);
    if (nuevo.has(id)) nuevo.delete(id); else nuevo.add(id);
    return nuevo;
  });

  // Las sugerencias van sin la nota (ya guardada): su origen apunta al id
  // real de la nota y lo que acompaña a cada una entra con ella.
  const pedidosSugeridos = () => (guardada
    ? operacionesMarcadas(conNotasGuardadas(guardada.propuestas, guardadasRef.current), [...marcadas, ...guardada.propuestas.filter((p) => p.depende && marcadas.has(p.depende)).map((p) => p.id)])
    : []);

  const aplicarSugerencias = () => {
    const pedidos = pedidosSugeridos();
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setError(`No se pudo aplicar: ${prueba.errores?.join('; ') || 'los datos cambiaron'}.`);
      return;
    }
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: (d) => {
        const res = aplicarLote(d, pedidos, ctx);
        return res.ok ? res.datos : d;
      },
      mensaje: marcadas.size === 1 ? 'Se aplicó 1 sugerencia' : `Se aplicaron ${marcadas.size} sugerencias`,
      uniqueID: 'escribir-nota-sugerencias',
    });
    onCerrar();
  };

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title={guardada ? 'Nota guardada' : 'Escribir nota'}
        subtitle={guardada
          ? 'Esto podría ir también al plan. Es opcional: si no eliges nada, la nota queda igual.'
          : 'Escribe como quieras. Si nombras proyectos en los encabezados, la nota se reparte sola.'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo pegar-anotar">
        {!guardada ? (
          <>
            <label className="field">
              <span>Nota</span>
              <textarea
                className="input pegar-anotar-texto"
                value={texto}
                rows={12}
                spellCheck
                autoFocus
                aria-describedby="escribir-nota-ayuda"
                placeholder={'Encuesta de satisfacción:\n- Kamila envía la base limpia el viernes.\n- Se movió la entrega del informe al 18 dic.\n\nO una sola línea, sin encabezados.'}
                onChange={(event) => { setTexto(event.target.value); setFaltaProyecto(false); }}
              />
            </label>
            <p id="escribir-nota-ayuda" className="escribir-nota-ayuda">
              <IconChispa aria-hidden="true" />
              <span>
                Se guarda tal cual. Al guardar, ArtTracker lee proyectos, personas, fechas y tareas
                y te propone pasarlas al plan; nada cambia sin tu visto bueno.
              </span>
            </p>
            <div className="escribir-nota-datos">
              <AppDateField label="Fecha" value={fecha} onChange={(v) => setFecha(v ?? hoyISO())} />
              <label className={`field ${faltaProyecto ? 'is-invalid' : ''}`.trim()}>
                <span>{faltaProyecto ? '¿A qué proyecto va lo que no nombra uno?' : 'Proyecto, si el texto no lo dice'}</span>
                <select className="input" value={proyectoId} onChange={(event) => { setProyectoId(event.target.value); setFaltaProyecto(false); }}>
                  <option value="">Deducirlo de los encabezados</option>
                  {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
            </div>
            {faltaProyecto && (
              <p className="pegar-anotar-error" role="alert">Parte de la nota no nombra un proyecto. Elige a cuál va y vuelve a guardar.</p>
            )}
            {error && <p className="pegar-anotar-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
              <Button label="Guardar" variant="primary" isDisabled={!texto.trim()} tooltip={texto.trim() ? undefined : 'Escribe la nota para guardarla'} onClick={guardar} />
            </div>
          </>
        ) : (
          <>
            <p className="pegar-anotar-vacio">
              Guardada tal cual en {guardada.notas.map((n) => nombreProyecto(n.args.proyectoId)).join(', ')}.
            </p>
            {guardada.sugerencias.length > 0 && (
              <ul className="pegar-anotar-lista" aria-label="Sugerencias opcionales">
                {guardada.sugerencias.map((p) => (
                  <li key={p.id} className="pegar-anotar-fila">
                    <label className="pegar-anotar-marca">
                      <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => alternar(p.id)} />
                      <span className="pegar-anotar-dato">
                        <strong>{fechas(p.resumen)}</strong>
                        {p.lineas?.length > 0 && <span className="pegar-anotar-lineas">{p.lineas.map(lineaLegible).join(' · ')}</span>}
                        {p.razon && <small>{fechas(p.razon)}</small>}
                        {p.linea && <q className="pegar-anotar-fuente">{p.linea}</q>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {guardada.senales.length > 0 && (
              <section className="pegar-anotar-aparte" aria-label="Lo que leí y no cambia el plan">
                <h3>También leí (no cambia nada)</h3>
                <ul>{guardada.senales.map((s, i) => (
                  <li key={i}>{s.tipo === 'tarea_sin_fecha' ? `Tarea sin fecha: ${s.texto}` : s.tipo === 'tarea_sin_macro' ? `Tarea sin una macro donde ponerla: ${s.texto}` : (s.texto ?? s.tipo)}</li>
                ))}</ul>
              </section>
            )}
            {error && <p className="pegar-anotar-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              {guardada.sugerencias.length > 1 && (
                <Button label={marcadas.size === guardada.sugerencias.length ? 'Ninguna' : 'Elegir todas'} variant="ghost"
                  onClick={() => setMarcadas(marcadas.size === guardada.sugerencias.length ? new Set() : new Set(guardada.sugerencias.map((p) => p.id)))} />
              )}
              <span className="dialog-actions-espacio" />
              <Button label="Listo, sin sugerencias" variant="ghost" onClick={onCerrar} />
              {guardada.sugerencias.length > 0 && (
                <Button
                  label={marcadas.size ? `Aplicar ${marcadas.size} ${marcadas.size === 1 ? 'sugerencia' : 'sugerencias'}` : 'Aplicar'}
                  variant="primary"
                  isDisabled={!marcadas.size}
                  tooltip={marcadas.size ? undefined : 'Marca al menos una sugerencia'}
                  onClick={aplicarSugerencias}
                />
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
