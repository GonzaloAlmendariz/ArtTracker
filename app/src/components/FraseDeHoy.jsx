// "Ya salió el primer entregable, el esqueleto pasa al miércoles", escrito en Hoy
// (dueño, 23 dic). Las filas responden mientras se escribe; lo dudoso se
// pregunta, y Guardar deja la nota y pone el plan al día (lib/hoy-frase.js).
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import AvisoBorrador from './AvisoBorrador.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import { IconButton } from './ui.jsx';
import { useBorrador } from './useBorrador.js';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { avisoDeCorte } from '../lib/avisos.js';
import { diaDelBorrador } from '../lib/borrador.js';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { IconCerrar, IconEditar } from '../lib/icons.js';
import { filasQueResponden, guardarFrase, idsALaVista, leerFrase, nombrarActividad, planConFrase, sinY } from '../lib/hoy-frase.js';
import { aIso, deIso } from '../lib/notas-plan/dias.js';
import { anclaDe, crearTaller } from '../lib/notas-plan/nota.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { registrarExtras } from '../lib/registro-reporte.js';
import { rotuloDeLectura, rotuloDeOpcion } from '../modules/bitacora/escribir/rotulos.jsx';
import './frase-de-hoy.css';

const CTX = { canal: 'interfaz' };
const VACIO = Object.freeze({ elegidos: {}, anclas: [] });
const LARGO = 600;
const SIN_ESCRIBIR = Object.freeze({ texto: '', dicho: VACIO });

export default function FraseDeHoy({ data, hoy, grupos, mutate, onResponden }) {
  const toast = useToast();
  const { valor: { texto, dicho }, setValor, borrador, descartar } = useBorrador('arttracker:borrador-hoy', SIN_ESCRIBIR, { campos: ['texto'] });
  const setTexto = (nuevo) => setValor((v) => ({ ...v, texto: nuevo }));
  const setDicho = (cambio) => setValor((v) => ({ ...v, dicho: typeof cambio === 'function' ? cambio(v.dicho) : cambio }));
  const [error, setError] = useState('');
  const [preguntado, setPreguntado] = useState(false);
  const campoRef = useRef(null);
  const leido = useDeferredValue(texto);
  const taller = useMemo(() => crearTaller(data, { hoy: deIso(hoy), yoId: data.ajustes?.miResponsableId ?? null }), [data, hoy]);
  const aLaVista = useMemo(() => idsALaVista(grupos), [grupos]);
  const lectura = useMemo(() => (leido.trim() ? leerFrase(taller, leido, { aLaVista, ...dicho }) : null), [taller, leido, aLaVista, dicho]);

  const responden = useMemo(() => (lectura ? filasQueResponden(lectura, taller) : null), [lectura, taller]);
  useEffect(() => { onResponden(responden); }, [responden, onResponden]);

  // El campo crece con lo escrito.
  useLayoutEffect(() => {
    const campo = campoRef.current;
    if (!campo) return;
    campo.style.height = 'auto';
    campo.style.height = `${campo.scrollHeight}px`;
  }, [texto]);

  const cambiar = (v) => { setTexto(v); setError(''); setPreguntado(false); };
  // El campo corta solo lo pegado que no cabe.
  const avisarCorte = (e) => {
    const { value, selectionStart, selectionEnd } = e.currentTarget;
    const pegado = e.clipboardData.getData('text').replace(/\r\n?/g, '\n');
    const fuera = value.length - (selectionEnd - selectionStart) + pegado.length - LARGO;
    if (fuera > 0) toast(avisoDeCorte(fuera, LARGO));
  };
  const limpiar = () => { descartar(); setError(''); setPreguntado(false); };
  const proyectoDe = (id) => data.proyectos.find((p) => p.id === id);
  const obraDe = (pid) => taller.de(pid);

  const guardar = (e) => {
    e.preventDefault();
    if (!texto.trim()) return;
    const actual = leerFrase(taller, texto, { aLaVista, ...dicho });
    if (actual.porElegir.length) { setError('Falta elegir el proyecto.'); return; }
    // Lo dudoso se pregunta una vez; sin respuesta, queda como texto.
    if ((actual.dudas.length || actual.sinActividad.length) && !preguntado) { setPreguntado(true); return; }
    const r = guardarFrase({ data, taller, lectura: actual, hoy: deIso(hoy) });
    if (r.error || !aplicarLote(data, r.pedidos, CTX).ok) { setError(r.error ?? 'No se pudo guardar. Inténtalo otra vez.'); return; }
    const antes = { texto, dicho };
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'frase-de-hoy',
      mensaje: r.fuera.length ? `Nota guardada. No se cambió: ${r.fuera.map((f) => f.nombre).join(', ')}` : r.notas.length > 1 ? `Guardado en ${r.notas.length} proyectos` : 'Nota guardada',
      cambio: (d) => { const res = aplicarLote(d, r.pedidos, CTX); return res.ok ? registrarExtras(r.notas, { fecha: aIso(deIso(hoy)), autorId: taller.yoId })(res.datos) : d; },
      alDeshacer: () => { setTexto(antes.texto); setDicho(antes.dicho); },
    });
    limpiar();
    campoRef.current?.focus();
  };

  const cambios = (lectura?.nota.lecturas ?? []).filter((x) => x.op.o !== 'duda')
    .map((x) => ({ x, r: rotuloDeLectura(x.op, planConFrase(taller, lectura.nota, x.pid), obraDe(x.pid).base) })).filter((c) => c.r);
  const elegir = (x, op) => setDicho((d) => ({ ...d, anclas: [...d.anclas, anclaDe(x, op)] }));
  const proyectosPara = (p) => (p.opciones.length ? p.opciones : taller.proyectos.map((x) => x.id));

  return (
    <form className="frase-de-hoy" onSubmit={guardar} onKeyDown={(e) => { if (e.key === 'Escape' && texto) { e.stopPropagation(); limpiar(); } }}>
      <div className="frase-de-hoy-linea">
        <IconEditar aria-hidden="true" />
        <textarea ref={campoRef} aria-label="Avances del día" rows={1} value={texto} maxLength={LARGO} onPaste={avisarCorte} placeholder="El informe pasa al jueves" onChange={(e) => cambiar(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) guardar(e); }} />
        {texto && <IconButton label="Borrar lo escrito" Icon={IconCerrar} onClick={limpiar} />}
        {texto.trim() && <Button label="Guardar" type="submit" variant="primary" size="sm" />}
      </div>
      {/* "El jueves" escrito ayer puede ser otro jueves. */}
      {borrador && texto && diaDelBorrador(borrador) !== hoy && <AvisoBorrador borrador={borrador} />}
      {lectura && (cambios.length > 0 || lectura.dudas.length > 0 || lectura.porElegir.length > 0 || lectura.sinActividad.length > 0 || error) && (
        <div className="frase-de-hoy-leido" aria-live="polite">
          {cambios.length > 0 && (
            <ul aria-label="Cambios en el plan">
              {cambios.map(({ x, r }) => (
                <li key={x.clave}><r.Icono aria-hidden="true" /><span>{r.que}</span><span className="frase-de-hoy-dato tnum">{r.dato}</span></li>
              ))}
            </ul>
          )}
          {lectura.porElegir.map((p) => (
            <div key={p.texto} className="frase-de-hoy-pregunta" role="group" aria-label={`Proyecto de "${p.texto}"`}>
              <p>Falta el proyecto: "{sinY(p.texto)}"</p>
              <span>
                {proyectosPara(p).map((id) => (
                  <button key={id} type="button" className="btn-ghost" onClick={() => { setError(''); setDicho((d) => ({ ...d, elegidos: { ...d.elegidos, [p.texto]: id } })); }}>
                    <IconoProyecto proyecto={proyectoDe(id)} /> {proyectoDe(id).nombre}
                  </button>
                ))}
              </span>
            </div>
          ))}
          {lectura.sinActividad.map((p) => (
            <div key={p.texto} className="frase-de-hoy-pregunta" data-insiste={preguntado || undefined} role="group" aria-label={`Actividad de "${p.texto}"`}>
              <p>Falta la actividad: "{sinY(p.texto)}"</p>
              <span>
                {p.actividades.map((t) => <button key={t.id} type="button" className="btn-ghost" onClick={() => cambiar(nombrarActividad(texto, p, t))}>{t.n}</button>)}
              </span>
            </div>
          ))}
          {lectura.dudas.map((x) => (
            <div key={x.clave} className="frase-de-hoy-pregunta" data-insiste={preguntado || undefined} role="group" aria-label={`Por confirmar: ${x.frase.trim()}`}>
              <p>Por confirmar: "{x.frase.trim().replace(/[\s,;.]+$/, '')}"</p>
              <span>
                {x.opciones.map((op) => {
                  const r = rotuloDeOpcion(op, obraDe(x.pid).base, taller.mas);
                  return r && <button key={`${op.t}${op.v ?? op.k ?? ''}${op.ya ?? ''}`} type="button" className="btn-ghost" onClick={() => elegir(x, op)}><r.Icono aria-hidden="true" /> {r.que} {r.dato}</button>;
                })}
                <button type="button" className="btn-quiet" onClick={() => elegir(x, null)}>Solo texto</button>
              </span>
            </div>
          ))}
          {error && <p className="hoy-lote-error" role="alert">{error}</p>}
        </div>
      )}
    </form>
  );
}
