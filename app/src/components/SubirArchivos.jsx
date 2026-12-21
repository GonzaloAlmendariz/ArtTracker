// Archivos que se entregan por la app (21 dic): al enviar una versión, quien
// tiene a cargo el producto arrastra o elige desde su computadora la base, el
// script o lo que entregue. Cada archivo se sube apenas se elige (así el
// botón «Enviar» no espera) y la versión lleva la lista (lib/adjuntos.js).
//
// AdjuntosVersion muestra esa lista en el detalle de una versión, con
// «Descargar» para coordinación y para quien la envió.
import { useEffect, useId, useRef, useState } from 'react';
import { useStoreOpcional } from '../lib/store.jsx';
import { MAX_ADJUNTOS, MAX_BYTES_ADJUNTO, extensionDe, tamanoLegible, urlDeAdjunto } from '../lib/adjuntos.js';
import { urlDemo } from '../lib/adjuntos-demo.js';
import { IconArchivo, IconDescargar, IconQuitarArchivo, IconSubirArchivo } from '../lib/icons.js';
import './subir-archivos.css';

const lista = (v) => (Array.isArray(v) ? v : []);

export default function SubirArchivos({ proyecto, entregable, value, onChange, onOcupado }) {
  const store = useStoreOpcional();
  const subir = store?.subirArchivo ?? null;
  const entrada = useRef(null);
  const ayudaId = useId();
  const [enCurso, setEnCurso] = useState([]); // [{ clave, nombre, bytes }]
  const [errores, setErrores] = useState([]);
  const [encima, setEncima] = useState(false);
  const listos = lista(value);
  // Lo último elegido: cada subida suma al valor más reciente, no al que
  // había cuando empezó.
  const vigente = useRef(listos);
  const pendientes = useRef(0);
  // Si el formulario se cierra con subidas en curso, lo que llegue después ya
  // no toca el formulario que se vuelva a abrir.
  const vivo = useRef(true);
  const avisarOcupado = useRef(onOcupado);
  avisarOcupado.current = onOcupado;
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      if (pendientes.current > 0) avisarOcupado.current?.(false);
    };
  }, []);
  vigente.current = listos;

  if (!subir) return null;

  const recibir = async (archivos) => {
    const nuevos = [...archivos];
    if (!nuevos.length) return;
    const lugar = MAX_ADJUNTOS - vigente.current.length - enCurso.length;
    const tomados = nuevos.slice(0, Math.max(0, lugar));
    const avisos = nuevos.length > tomados.length ? [`Se pueden entregar hasta ${MAX_ADJUNTOS} archivos por versión.`] : [];
    const grandes = tomados.filter((f) => f.size > MAX_BYTES_ADJUNTO);
    for (const f of grandes) avisos.push(`«${f.name}» pesa más de ${tamanoLegible(MAX_BYTES_ADJUNTO)}. Súbelo a Drive y elígelo de la lista.`);
    const aSubir = tomados.filter((f) => f.size <= MAX_BYTES_ADJUNTO);
    setErrores(avisos);
    if (!aSubir.length) return;
    const marcas = aSubir.map((f, i) => ({ clave: `${Date.now()}-${i}-${f.name}`, nombre: f.name, bytes: f.size }));
    setEnCurso((c) => [...c, ...marcas]);
    pendientes.current += marcas.length;
    onOcupado?.(true);
    const resultados = await Promise.all(aSubir.map((f) => subir(f, { proyectoId: proyecto.id, entregableId: entregable.id })));
    if (!vivo.current) return;
    const claves = new Set(marcas.map((m) => m.clave));
    setEnCurso((c) => c.filter((m) => !claves.has(m.clave)));
    pendientes.current -= marcas.length;
    if (pendientes.current <= 0) onOcupado?.(false);
    const subidos = resultados.filter((r) => r?.ok).map((r) => r.archivo);
    const fallidos = resultados.filter((r) => !r?.ok).map((r) => r?.error || 'No se pudo subir un archivo.');
    if (fallidos.length) setErrores((e) => [...e, ...fallidos]);
    if (subidos.length) onChange([...vigente.current, ...subidos]);
  };

  const quitar = (id) => onChange(listos.filter((a) => a.id !== id));

  return (
    <div className="subir-archivos">
      <span className="subir-archivos-titulo">Archivos</span>
      <label
        className="subir-archivos-zona"
        data-encima={encima || undefined}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => { e.preventDefault(); setEncima(false); void recibir(e.dataTransfer?.files ?? []); }}
      >
        <input
          ref={entrada}
          type="file"
          multiple
          className="subir-archivos-entrada"
          aria-describedby={ayudaId}
          onChange={(e) => { void recibir(e.target.files ?? []); e.target.value = ''; }}
        />
        <IconSubirArchivo aria-hidden="true" />
        <span className="subir-archivos-accion">Elegir archivos</span>
        <span className="subir-archivos-nota" id={ayudaId}><span className="subir-archivos-arrastrar">o arrástralos aquí · </span>hasta {tamanoLegible(MAX_BYTES_ADJUNTO)} cada uno</span>
      </label>
      {(listos.length > 0 || enCurso.length > 0) && (
        <ul className="subir-archivos-lista" aria-label="Archivos de esta versión">
          {listos.map((a) => (
            <li key={a.id} className="subir-archivos-fila">
              <Etiqueta nombre={a.nombre} />
              <span className="subir-archivos-nombre">{a.nombre}</span>
              <span className="subir-archivos-peso tnum">{tamanoLegible(a.bytes)}</span>
              <button type="button" className="subir-archivos-quitar" onClick={() => quitar(a.id)} aria-label={`Quitar ${a.nombre}`}>
                <IconQuitarArchivo aria-hidden="true" />
              </button>
            </li>
          ))}
          {enCurso.map((m) => (
            <li key={m.clave} className="subir-archivos-fila" aria-busy="true">
              <Etiqueta nombre={m.nombre} />
              <span className="subir-archivos-nombre">{m.nombre}</span>
              <span className="subir-archivos-peso">Subiendo…</span>
              <span aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
      {errores.map((e) => <p key={e} className="acciones-equipo-aviso" role="alert">{e}</p>)}
    </div>
  );
}

function Etiqueta({ nombre }) {
  const ext = extensionDe(nombre);
  return ext
    ? <span className="subir-archivos-ext" aria-hidden="true">{ext}</span>
    : <IconArchivo className="subir-archivos-icono" aria-hidden="true" />;
}

// Lo que llegó con una versión: la nota de quien la envió y sus archivos, en
// una sola caja. Para coordinación al revisar (Por revisar y el panel de
// revisión del producto).
export function EntregaRecibida({ ronda, quien = null, plana = false }) {
  const nota = typeof ronda?.cambios === 'string' ? ronda.cambios.trim() : '';
  const archivos = lista(ronda?.adjuntos);
  if (!nota && !archivos.length) return null;
  return (
    <section className="entrega-recibida" data-plana={plana || undefined} aria-label={quien ? `Entrega de ${quien}` : 'Entrega'}>
      {!plana && <span className="subir-archivos-titulo">{quien ? `Entrega de ${quien}` : 'Entrega'}</span>}
      {nota && <p className="entrega-recibida-nota">{nota}</p>}
      <AdjuntosVersion adjuntos={archivos} compacta />
    </section>
  );
}

// Los archivos de una versión, para leerlos y descargarlos.
export function AdjuntosVersion({ adjuntos, titulo = null, compacta = false }) {
  const items = lista(adjuntos);
  if (!items.length) return null;
  // La app de escritorio no comparte origen con el servidor: guarda por el
  // proceso principal, que tiene la sesión (electron/servidor.cjs).
  const escritorio = typeof window !== 'undefined' && window.arttracker?.servidor?.descargarArchivo ? window.arttracker.servidor : null;
  return (
    <div className="adjuntos-version" data-compacta={compacta || undefined}>
      {titulo && <span className="subir-archivos-titulo">{titulo}</span>}
      <ul className="subir-archivos-lista" aria-label="Archivos entregados">
        {items.map((a) => (
          <li key={a.id} className="subir-archivos-fila">
            <Etiqueta nombre={a.nombre} />
            <span className="subir-archivos-nombre">{a.nombre}</span>
            {a.bytes ? <span className="subir-archivos-peso tnum">{tamanoLegible(a.bytes)}</span> : <span />}
            {escritorio ? (
              <button type="button" className="subir-archivos-descargar" aria-label={`Descargar ${a.nombre}`}
                onClick={() => { void escritorio.descargarArchivo(a.id, a.nombre); }}>
                <IconDescargar aria-hidden="true" />
              </button>
            ) : (
              <a className="subir-archivos-descargar" href={urlDemo(a.id) ?? urlDeAdjunto(a)} download={a.nombre} aria-label={`Descargar ${a.nombre}`}>
                <IconDescargar aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
