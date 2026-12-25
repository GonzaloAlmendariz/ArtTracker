// Archivos que se entregan por la app (21 dic): al enviar una versión, quien
// tiene a cargo el producto arrastra o elige desde su computadora la base, el
// script o lo que entregue. Cada archivo se sube apenas se elige (así el
// botón «Enviar» no espera) y la versión lleva la lista (lib/adjuntos.js).
//
// AdjuntosVersion muestra esa lista en el detalle de una versión, con
// «Descargar» para coordinación y para quien la envió.
import { useId, useRef, useState } from 'react';
import { useStoreOpcional } from '../lib/store.jsx';
import { MAX_ADJUNTOS, MAX_BYTES_ADJUNTO, extensionDe, tamanoLegible, urlDeAdjunto, urlDeZip } from '../lib/adjuntos.js';
import { descargarZipDemo, urlDemo } from '../lib/adjuntos-demo.js';
import { nombreDeZip } from '../lib/zip.js';
import { IconArchivo, IconDescargar, IconEstadoVencido, IconQuitarArchivo, IconSubirArchivo } from '../lib/icons.js';
import PiezasDeEntrega, { PreguntaPorPiezas } from './PiezasDeEntrega.jsx';
import { enFrase } from '../lib/piezas-de-entrega.js';
import { compararAdjuntos } from '../lib/comparar-adjuntos.js';
import { leerExcelEnviado, tieneAvisos } from '../lib/leer-excel-enviado.js';
import './subir-archivos.css';

const lista = (v) => (Array.isArray(v) ? v : []);

// `envio` y `cambiar`: lo que se prepara de este producto (lib/envios-en-curso.js).
// Si se cierra el formulario o se mira otro producto, la subida termina igual.
// `reparto` (lib/piezas-de-entrega.js): con partes esperadas, cada archivo va en la suya.
export default function SubirArchivos({ proyecto, entregable, envio, cambiar, reparto = null, preguntar = [] }) {
  const store = useStoreOpcional();
  const subir = store?.subirArchivo ?? null;
  const entrada = useRef(null);
  const ayudaId = useId();
  const [encima, setEncima] = useState(false);
  const { adjuntos: listos, subiendo: enCurso, fallidos, errores } = envio;

  if (!subir) return null;

  const recibir = async (archivos, pieza = null) => {
    // El mismo archivo (nombre y peso) entra una vez.
    const vistos = new Set([...listos, ...enCurso].map((a) => `${a.nombre}|${a.bytes}`));
    const nuevos = [...archivos].filter((f) => {
      const clave = `${f.name}|${f.size}`;
      return !vistos.has(clave) && vistos.add(clave);
    });
    if (!nuevos.length) { cambiar({ errores: [...archivos].length ? ['Ese archivo ya está en la lista.'] : [] }); return; }
    const lugar = MAX_ADJUNTOS - listos.length - enCurso.length;
    const tomados = nuevos.slice(0, Math.max(0, lugar));
    const avisos = nuevos.length > tomados.length ? [`Se pueden entregar hasta ${MAX_ADJUNTOS} archivos por versión.`] : [];
    const grandes = tomados.filter((f) => f.size > MAX_BYTES_ADJUNTO);
    for (const f of grandes) avisos.push(`"${f.name}" pesa más de ${tamanoLegible(MAX_BYTES_ADJUNTO)}. Súbelo a Drive y elígelo de la lista.`);
    const aSubir = tomados.filter((f) => f.size <= MAX_BYTES_ADJUNTO);
    if (!aSubir.length) { cambiar({ errores: avisos }); return; }
    const marcas = aSubir.map((f, i) => ({ clave: `${Date.now()}-${i}-${f.name}`, nombre: f.name, bytes: f.size, avance: 0, archivo: f, pieza }));
    const otraVez = new Set(marcas.map((m) => `${m.nombre}|${m.bytes}`));
    cambiar((e) => ({ errores: avisos, subiendo: [...e.subiendo, ...marcas], fallidos: e.fallidos.filter((m) => !otraVez.has(`${m.nombre}|${m.bytes}`)) }));
    await Promise.all(marcas.map(subirUno));
  };
  // Cada archivo termina por su cuenta: el que falla no detiene a los demás.
  const subirUno = async (marca) => {
    const [r, excel] = await Promise.all([
      subir(marca.archivo, { proyectoId: proyecto.id, entregableId: entregable.id }, {
        alAvanzar: (avance) => cambiar((e) => ({ subiendo: e.subiendo.map((m) => (m.clave === marca.clave ? { ...m, avance } : m)) })),
      }),
      leerExcelEnviado(marca.archivo),
    ]);
    cambiar((e) => ({
      subiendo: e.subiendo.filter((m) => m.clave !== marca.clave),
      ...(r?.ok
        ? { adjuntos: [...e.adjuntos, { ...r.archivo, ...(marca.pieza ? { pieza: marca.pieza } : {}), ...(excel ? { excel } : {}) }] }
        : { fallidos: [...e.fallidos, { ...marca, error: r?.error || 'No se pudo subir.' }] }),
    }));
  };
  const reintentar = (marca) => {
    const otra = { ...marca, avance: 0 };
    cambiar((e) => ({ fallidos: e.fallidos.filter((m) => m.clave !== marca.clave), subiendo: [...e.subiendo, otra] }));
    void subirUno(otra);
  };

  const ubicar = (id, pieza) => cambiar((e) => ({ adjuntos: e.adjuntos.map((a) => (a.id === id ? { ...a, pieza } : a)) }));
  const quitar = (id) => cambiar((e) => ({ adjuntos: e.adjuntos.filter((a) => a.id !== id) }));

  // Un Excel con datos personales o códigos repetidos, todavía sin respuesta.
  const porResolver = (a) => tieneAvisos(a.excel) && !envio.vaAsi.includes(a.id);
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
        <span className="subir-archivos-nota" id={ayudaId}><span className="subir-archivos-arrastrar">o arrástralos aquí, </span>hasta {tamanoLegible(MAX_BYTES_ADJUNTO)} cada uno</span>
      </label>
      {reparto && (
        <PiezasDeEntrega reparto={reparto} noVa={envio.noVa} porResolver={porResolver} onElegir={(archivos, pieza) => { void recibir(archivos, pieza); }} onUbicar={ubicar} onQuitar={quitar} />
      )}
      {((!reparto && listos.length > 0) || enCurso.length > 0 || fallidos.length > 0) && (
        <ul className="subir-archivos-lista" aria-label="Archivos de esta versión">
          {!reparto && listos.map((a) => (
            <li key={a.id} className="subir-archivos-fila">
              <EtiquetaArchivo nombre={a.nombre} />
              <span className="subir-archivos-nombre">{a.nombre}<CifrasDeExcel excel={a.excel} /></span>
              <span className="subir-archivos-peso tnum">{tamanoLegible(a.bytes)}</span>
              <button type="button" className="subir-archivos-quitar" onClick={() => quitar(a.id)} aria-label={`Quitar ${a.nombre}`}>
                <IconQuitarArchivo aria-hidden="true" />
              </button>
            </li>
          ))}
          {enCurso.map((m) => (
            <li key={m.clave} className="subir-archivos-fila" aria-busy="true">
              <EtiquetaArchivo nombre={m.nombre} />
              <span className="subir-archivos-nombre">{m.nombre}
                <span className="subir-archivos-avance" role="progressbar" aria-label={`Subiendo ${m.nombre}`} aria-valuenow={Math.round((m.avance ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ transform: `scaleX(${m.avance ?? 0})` }} />
                </span>
              </span>
              <span className="subir-archivos-peso tnum">{Math.round((m.avance ?? 0) * 100)} %</span>
              <span aria-hidden="true" />
            </li>
          ))}
          {fallidos.map((m) => (
            <li key={m.clave} className="subir-archivos-fila" data-fallo="">
              <EtiquetaArchivo nombre={m.nombre} />
              <span className="subir-archivos-nombre">{m.nombre}<small className="subir-archivos-fallo" role="alert"><IconEstadoVencido aria-hidden="true" />No se subió. {m.error}</small></span>
              <button type="button" className="btn-ghost" onClick={() => reintentar(m)} aria-label={`Volver a subir ${m.nombre}`}>Reintentar</button>
              <button type="button" className="subir-archivos-quitar" aria-label={`Quitar ${m.nombre}`} onClick={() => cambiar((e) => ({ fallidos: e.fallidos.filter((x) => x.clave !== m.clave) }))}>
                <IconQuitarArchivo aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {listos.filter(porResolver).map((a) => (
        <PreguntaPorExcel key={a.id} archivo={a} onVaAsi={() => cambiar((e) => ({ vaAsi: [...e.vaAsi, a.id] }))} onQuitar={() => quitar(a.id)} />
      ))}
      {preguntar.length > 0 && (
        <PreguntaPorPiezas faltan={preguntar} onElegir={(archivos, pieza) => { void recibir(archivos, pieza); }}
          onNoVa={(pieza) => cambiar((e) => ({ noVa: [...e.noVa, pieza] }))} />
      )}
      {errores.map((e) => <p key={e} className="acciones-equipo-aviso" role="alert">{e}</p>)}
    </div>
  );
}

const cifra = (n) => n.toLocaleString('es-PE');
const deHojas = (excel) => (excel.hojas > 1 ? [['Hojas', excel.hojas]] : []);

// Qué trae un Excel, bajo su nombre: así se nota si es el archivo que es.
export function CifrasDeExcel({ excel, avisos = false }) {
  if (!excel) return null;
  return (
    <>
      <small className="subir-archivos-cifras tnum">
        {[['Casos', excel.casos], ['Columnas', excel.columnas], ...deHojas(excel)].map(([rotulo, valor]) => <span key={rotulo}>{rotulo} <b>{cifra(valor)}</b></span>)}
      </small>
      {avisos && tieneAvisos(excel) && <small className="subir-archivos-fallo"><IconEstadoVencido aria-hidden="true" />{avisosDeExcel(excel).join('. ')}</small>}
    </>
  );
}
const avisosDeExcel = (excel) => [
  excel.personales?.length && `Datos personales: ${excel.personales.join(', ')}`,
  excel.repetidos && `Códigos repetidos: ${cifra(excel.repetidos)}`,
].filter(Boolean);

// Pregunta antes de enviar y nunca lo impide.
function PreguntaPorExcel({ archivo, onVaAsi, onQuitar }) {
  return (
    <div className="piezas-pregunta" role="group" aria-label={`Revisar ${archivo.nombre}`}>
      <div>
        <p><strong>{archivo.nombre}</strong>{avisosDeExcel(archivo.excel).map((texto) => <span key={texto}>{texto}</span>)}</p>
        <span>
          <button type="button" className="btn-ghost" aria-label={`Enviar ${archivo.nombre} así`} onClick={onVaAsi}>Enviar así</button>
          <button type="button" className="btn-ghost" aria-label={`Quitar ${archivo.nombre}`} onClick={onQuitar}>Quitar el archivo</button>
        </span>
      </div>
    </div>
  );
}

export function EtiquetaArchivo({ nombre }) {
  const ext = extensionDe(nombre);
  return ext
    ? <span className="subir-archivos-ext" aria-hidden="true">{ext}</span>
    : <IconArchivo className="subir-archivos-icono" aria-hidden="true" />;
}

// Lo que el entregable incluye y no vino en la versión.
export function FaltaEnVersion({ noVa }) {
  if (!noVa?.length) return null;
  return <p className="entrega-recibida-falta"><IconEstadoVencido aria-hidden="true" />Sin {enFrase(noVa)}</p>;
}

// Lo que llegó con una versión: la nota de quien la envió y sus archivos, en
// una sola caja. Para coordinación al revisar (Por revisar y el panel de
// revisión del producto).
// `anterior`: la versión con que se compara, para decir qué es nuevo.
export function EntregaRecibida({ ronda, anterior = null, producto = '', quien = null, plana = false }) {
  const nota = typeof ronda?.cambios === 'string' ? ronda.cambios.trim() : '';
  const archivos = lista(ronda?.adjuntos);
  const noVa = lista(ronda?.noVa);
  if (!nota && !archivos.length && !noVa.length) return null;
  return (
    <section className="entrega-recibida" data-plana={plana || undefined} aria-label={quien ? `Entrega de ${quien}` : 'Entrega'}>
      {!plana && <span className="subir-archivos-titulo">{quien ? `Entrega de ${quien}` : 'Entrega'}</span>}
      {nota && <p className="entrega-recibida-nota">{nota}</p>}
      <AdjuntosVersion adjuntos={archivos} anteriores={anterior?.adjuntos} zip={nombreDeEntrega(producto, ronda?.n)} compacta />
      <FaltaEnVersion noVa={noVa} />
    </section>
  );
}

// Cómo se llama el zip de una versión: el producto y, desde la segunda, su número.
export const nombreDeEntrega = (producto, n) => [producto || 'Entrega', n > 1 ? `versión ${n}` : null].filter(Boolean).join(', ');

// Un nombre largo se parte en sus guiones bajos, no a mitad de palabra.
const NOMBRE_LARGO = 28;
const ESTADO_DE_ARCHIVO = { nuevo: 'Nuevo', cambio: 'Cambió', 'mismo-peso': 'Mismo peso' };
const NombreDeArchivo = ({ nombre, estado = null, children = null }) => (
  <span className="subir-archivos-nombre" data-largo={String(nombre).length > NOMBRE_LARGO || undefined}>
    {String(nombre).split('_').flatMap((parte, i) => (i ? ['_', <wbr key={i} />, parte] : [parte]))}
    {estado && <span className="subir-archivos-estado" data-estado={estado}>{ESTADO_DE_ARCHIVO[estado]}</span>}
    {children}
  </span>
);

// Los archivos de una versión, para leerlos y descargarlos uno a uno o, si
// son varios, todos en un zip llamado `zip`.
export function AdjuntosVersion({ adjuntos, anteriores = null, zip = 'Entrega', titulo = null, compacta = false }) {
  const items = lista(adjuntos);
  if (!items.length) return null;
  const comparado = compararAdjuntos(items, anteriores);
  // La app de escritorio no comparte origen con el servidor: guarda por el
  // proceso principal, que tiene la sesión (electron/servidor.cjs).
  const escritorio = typeof window !== 'undefined' && window.arttracker?.servidor?.descargarArchivo ? window.arttracker.servidor : null;
  return (
    <div className="adjuntos-version" data-compacta={compacta || undefined}>
      {titulo && <span className="subir-archivos-titulo">{titulo}</span>}
      <ul className="subir-archivos-lista" aria-label="Archivos entregados">
        {items.map((a) => (
          <li key={a.id} className="subir-archivos-fila">
            <EtiquetaArchivo nombre={a.nombre} />
            <NombreDeArchivo nombre={a.nombre} estado={comparado?.de.get(a.id)}><CifrasDeExcel excel={a.excel} avisos /></NombreDeArchivo>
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
        {items.length > 1 && <DescargarTodo adjuntos={items} nombre={nombreDeZip(zip)} escritorio={escritorio} />}
      </ul>
      {comparado?.faltan.length > 0 && <p className="subir-archivos-no-vino">No vino esta vez: {comparado.faltan.join(', ')}</p>}
    </div>
  );
}

// El último renglón de la lista: todos los archivos en un zip.
function DescargarTodo({ adjuntos, nombre, escritorio }) {
  // Una app de escritorio anterior no sabe pedir el zip.
  if (escritorio && !escritorio.descargarZip) return null;
  const total = adjuntos.every((a) => a.bytes) ? adjuntos.reduce((n, a) => n + a.bytes, 0) : null;
  const contenido = (
    <>
      <span className="subir-archivos-ext" aria-hidden="true">ZIP</span>
      <span className="subir-archivos-nombre">Descargar todo</span>
      {total ? <span className="subir-archivos-peso tnum">{tamanoLegible(total)}</span> : <span />}
      <span className="subir-archivos-descargar" aria-hidden="true"><IconDescargar /></span>
    </>
  );
  const enDemo = adjuntos.every((a) => urlDemo(a.id));
  return (
    <li>
      {escritorio || enDemo ? (
        <button type="button" className="subir-archivos-fila subir-archivos-todo"
          onClick={() => { void (escritorio ? escritorio.descargarZip(adjuntos.map((a) => a.id), nombre) : descargarZipDemo(adjuntos, nombre)); }}>
          {contenido}
        </button>
      ) : (
        <a className="subir-archivos-fila subir-archivos-todo" href={urlDeZip(adjuntos, nombre)} download={nombre}>{contenido}</a>
      )}
    </li>
  );
}
