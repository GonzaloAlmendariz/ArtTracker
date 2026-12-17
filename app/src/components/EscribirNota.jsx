import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from './DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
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
import { partirPorProyecto } from '../lib/operaciones/nota-al-guardar.js';
import { responsablesActivos } from '../lib/team-management.js';
import { actividadesDeProyecto } from '../lib/reuniones.js';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../lib/borrador.js';
import { IconProyectos, IconSugerencia as IconChispa } from '../lib/icons.js';
import EditorRico from './EditorRico.jsx';
import AvisoBorrador from './AvisoBorrador.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import './pegar-y-anotar.css';

const CLAVE_BORRADOR = 'arttracker:borrador-nota';
// Una nota por proyecto admite 3000 caracteres; escrita de una vez para
// varios proyectos puede ser más larga antes de repartirse.
const LIMITE_TEXTO = 9000;

// Notas › «Escribir nota»: una sola manera de escribir, con el mismo editor
// que el reporte del día y las reuniones (17 dic, dueño: «escribir notas aún
// se ve súper rústico»). Lo que se ve es lo que se guarda: viñetas, negrita,
// títulos, compromisos con casilla; «@», «$», «#» y «/» abren su menú solo
// si se teclean. Nada exige sintaxis (regla del 12 dic): el anotador corre
// una vez, al guardar. La nota se guarda tal cual (partida por proyecto si
// sus encabezados nombran varios; abajo se ve a dónde irá cada parte) y,
// aparte, el anotador propone tareas o cambios de fecha que se pueden
// aceptar, todas o ninguna. Lo escrito se guarda como borrador mientras tanto.
const fechas = (t) => String(t).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (_, f) => fmtCorto(f));

export default function EscribirNota({ data, mutate, onCerrar, proyectoInicial = '', restoreFocusRef }) {
  const toast = useToast();
  const [recuperado, setRecuperado] = useState(() => leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] }));
  const [texto, setTexto] = useState(() => recuperado?.texto ?? '');
  const [fecha, setFecha] = useState(() => recuperado?.fecha ?? hoyISO());
  const [proyectoId, setProyectoId] = useState(() => recuperado?.proyectoId ?? proyectoInicial ?? '');
  const editorRef = useRef(null);
  const alListo = useCallback((instancia) => { editorRef.current = instancia; }, []);
  const [faltaProyecto, setFaltaProyecto] = useState(false);
  const [guardada, setGuardada] = useState(null);
  const [marcadas, setMarcadas] = useState(new Set());
  const [error, setError] = useState(null);
  // Id real de cada nota guardada (lo fija el cambio que de verdad se aplica).
  const guardadasRef = useRef(new Map());

  const proyectos = useMemo(() => (data.proyectos ?? []).filter(proyectoOperativo), [data.proyectos]);
  const nombreProyecto = (id) => data.proyectos?.find((p) => p.id === id)?.nombre ?? '';
  const proyectoDe = (id) => data.proyectos?.find((p) => p.id === id) ?? null;
  const personas = useMemo(() => responsablesActivos(data), [data]);
  // «#» busca en el plan del proyecto elegido; sin uno, en toda la cartera viva.
  const delPlan = useMemo(() => {
    const ids = proyectoId ? [proyectoId] : proyectos.map((p) => p.id);
    return {
      entregables: ids.flatMap((id) => proyectoDe(id)?.entregables ?? []),
      actividades: ids.flatMap((id) => actividadesDeProyecto(data, id)),
    };
  }, [data, proyectoId, proyectos]);

  // A dónde irá cada parte, mientras se escribe (no toca el texto).
  const textoDiferido = useDeferredValue(texto);
  const destinos = useMemo(() => {
    if (!textoDiferido.trim()) return [];
    return partirPorProyecto(data, textoDiferido, { proyectoId: proyectoId || null }).notas
      .map((n) => n.proyectoId ?? null);
  }, [data, textoDiferido, proyectoId]);
  // Palabras de lo escrito, sin las marcas del formato guardado.
  const palabras = useMemo(() => textoDiferido
    .replace(/^\s*(#{1,6}|>|-\s\[[ x]\]|-|\d+\.)\s+/gm, '')
    .replace(/\*\*|==|^---$/gm, ' ')
    .split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length, [textoDiferido]);

  useEffect(() => {
    if (guardada) return;
    guardarBorrador(CLAVE_BORRADOR, { texto, fecha, proyectoId }, { campos: ['texto'] });
  }, [texto, fecha, proyectoId, guardada]);

  const descartarBorrador = () => {
    const copia = { texto, fecha, proyectoId };
    borrarBorrador(CLAVE_BORRADOR);
    setTexto('');
    setRecuperado(null);
    let cerrarAviso = null;
    cerrarAviso = toast({
      body: 'Se descartó el borrador.', uniqueID: 'nota-borrador',
      endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { setTexto(copia.texto); setFecha(copia.fecha); setProyectoId(copia.proyectoId); cerrarAviso?.(); }} />,
    });
  };

  // Pone un encabezado con el nombre del proyecto después del bloque donde
  // está el cursor (nunca dentro de una lista o una cita) y deja una línea
  // vacía debajo para seguir escribiendo. Si ese bloque es una línea vacía,
  // el encabezado la ocupa.
  const ponerEncabezado = (proyecto) => {
    const editor = editorRef.current;
    if (!editor) return;
    const contenido = [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: proyecto.nombre }] },
      { type: 'paragraph' },
    ];
    const { $from } = editor.state.selection;
    const bloque = $from.depth >= 1 ? $from.node(1) : null;
    const vacio = bloque && bloque.type.name === 'paragraph' && bloque.content.size === 0;
    const desde = $from.depth >= 1 ? $from.before(1) : 0;
    const hasta = $from.depth >= 1 ? $from.after(1) : editor.state.doc.content.size;
    const rango = vacio ? { from: desde, to: hasta } : hasta;
    // Cursor en la línea vacía que queda bajo el encabezado.
    const cursor = (vacio ? desde : hasta) + proyecto.nombre.length + 3;
    editor.chain().focus().insertContentAt(rango, contenido).setTextSelection(cursor).scrollIntoView().run();
    setFaltaProyecto(false);
  };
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
    borrarBorrador(CLAVE_BORRADOR);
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
          : 'Escribe como quieras. Con un encabezado por proyecto, la nota se reparte sola.'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo pegar-anotar">
        {!guardada ? (
          <>
            <AvisoBorrador borrador={recuperado} onDescartar={descartarBorrador} />
            <div className="escribir-nota-editor">
              <EditorRico
                value={texto}
                onChange={(valor) => { setTexto(valor); setFaltaProyecto(false); }}
                limite={LIMITE_TEXTO}
                autoFocus
                alListo={alListo}
                herramientas
                etiqueta="Nota"
                placeholder="Escribe lo que pasó, lo acordado o lo que falta…"
                personas={personas}
                entregables={delPlan.entregables}
                actividades={delPlan.actividades}
                acciones={proyectos.length > 0 ? (
                  <DropdownMenu
                    placement="below"
                    className="app-dropdown-menu is-below"
                    button={{ label: 'Proyecto', icon: <IconProyectos aria-hidden="true" />, variant: 'ghost', size: 'sm', className: 'escribir-nota-proyecto' }}
                    menuWidth="var(--popover-menu-width)"
                    items={proyectos.map((p) => ({
                      label: p.nombre,
                      icon: <IconoProyecto proyecto={p} size="compacto" />,
                      onClick: () => ponerEncabezado(p),
                    }))}
                  />
                ) : null}
              />
              <div className="escribir-nota-pie" aria-live="polite">
                <span className="escribir-nota-destinos">
                  {destinos.length === 0 ? (
                    <span className="escribir-nota-ayuda-pie">«Proyecto» pone un encabezado; lo que va debajo se guarda en ese proyecto.</span>
                  ) : (
                    <>
                      <span>{destinos.length === 1 ? 'Se guardará en' : `Se repartirá en ${destinos.length} notas:`}</span>
                      {destinos.map((id) => {
                        const p = id ? proyectoDe(id) : null;
                        return p ? (
                          <span key={id} className="escribir-nota-destino">
                            <IconoProyecto proyecto={p} size="micro" />
                            {p.nombre}
                          </span>
                        ) : (
                          <span key="sin" className="escribir-nota-destino is-falta">Falta elegir proyecto</span>
                        );
                      })}
                    </>
                  )}
                </span>
                <span className="tnum escribir-nota-cuenta">{palabras === 1 ? '1 palabra' : `${palabras} palabras`}</span>
              </div>
            </div>
            <p id="escribir-nota-ayuda" className="escribir-nota-ayuda">
              <IconChispa aria-hidden="true" />
              <span>
                Se guarda tal cual. Al guardar, ArtTracker lee personas, fechas y tareas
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
