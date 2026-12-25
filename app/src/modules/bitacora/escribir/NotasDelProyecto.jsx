// Las notas del proyecto, de la más nueva a la más antigua, con lo que cada una
// cambió en el plan. Con una actividad elegida, lo que hay detrás de su fecha:
// cada cambio con la frase que lo explica.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import BitacoraFormattedContent from '../../../components/BitacoraFormattedContent.jsx';
import { MarcaPorEnviar } from '../../../components/PorEnviar.jsx';
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconCerrar, IconDesplegar, IconSecReuniones } from '../../../lib/icons.js';
import { hoyISO } from '../../../lib/domain.js';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { detrasDeLaFecha } from '../../../lib/notas-plan/detras.js';
import { rangosDe } from '../../../lib/resaltar.js';
import { marcaRecien, useRecienAgregados } from '../../../lib/use-recien-agregados.js';
import { ListaDeCambios, rotuloDeCambio, rotulosDeNota } from './rotulos.jsx';

const POR_VEZ = 20;

// Cuándo se escribió, si fue en una reunión y quién.
function Cabeza({ iso, hoy, reunion, autor, notaId = null }) {
  return (
    <header className="np-nota-cabeza">
      <time className="tnum" dateTime={iso}>{iso === hoyISO() && deIso(iso) === hoy ? 'Hoy' : conDia(deIso(iso))}</time>
      {reunion && <span><IconSecReuniones aria-hidden="true" />Reunión</span>}
      <MarcaPorEnviar notaId={notaId} />
      {autor && <Avatar resp={autor} title={autor.nombre} />}
    </header>
  );
}

// Se mide hasta donde llega el texto y no la caja: en pantalla táctil una
// casilla mide más que su renglón y pasaba el límite sin cortar nada.
// Si no cabe, se corta después de un renglón entero y no por la mitad.
function textoCortado(el) {
  el.style.maxHeight = '';
  if (el.scrollHeight <= el.clientHeight + 4) return false;
  const texto = document.createRange();
  texto.selectNodeContents(el);
  const renglones = [...texto.getClientRects()].filter((r) => r.width > 0 && r.height > 0 && r.height < 40);
  const caja = el.getBoundingClientRect();
  const cortados = renglones.filter((r) => r.bottom > caja.bottom + 4);
  if (!cortados.length) return false;
  const enteros = renglones.filter((r) => r.bottom <= Math.min(...cortados.map((c) => c.top)) + 4).map((r) => r.bottom);
  if (enteros.length) el.style.maxHeight = `${Math.ceil(Math.max(...enteros) - caja.top)}px`;
  return true;
}

// `buscadas`: si lo buscado está en la parte que no se ve, la nota se abre; al
// borrar la búsqueda vuelve a como estaba.
export function TextoPlegable({ abierta: deInicio = false, buscadas = '', children }) {
  const caja = useRef(null);
  const porBuscar = useRef(false);
  const [larga, setLarga] = useState(false);
  const [abierta, setAbierta] = useState(Boolean(deInicio));
  useEffect(() => { if (deInicio) setAbierta(true); }, [deInicio]);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!buscadas) { if (porBuscar.current) { porBuscar.current = false; setAbierta(false); } return; }
    if (!el || !textoCortado(el)) return;
    const fin = el.getBoundingClientRect().bottom;
    if (rangosDe(el, buscadas.split('\n')).some((r) => r.getBoundingClientRect().top >= fin - 2)) { porBuscar.current = true; setAbierta(true); }
  }, [buscadas]);
  // Cortada o no depende del ancho: se mide otra vez cuando cambia.
  useLayoutEffect(() => {
    const el = caja.current;
    if (el && abierta) el.style.maxHeight = '';
    if (!el || abierta) return undefined;
    const medir = () => setLarga(textoCortado(el));
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const mira = new ResizeObserver(medir);
    mira.observe(el);
    return () => mira.disconnect();
  }, [children, abierta]);
  return (
    <>
      <div ref={caja} className="np-nota-texto" data-corta={abierta ? undefined : ''}>{children}</div>
      {(larga || (abierta && !deInicio)) && (
        <button type="button" className="btn-quiet np-nota-mas" aria-expanded={abierta} onClick={() => setAbierta((v) => !v)}>
          {abierta ? 'Menos' : 'Más'}<IconDesplegar aria-hidden="true" />
        </button>
      )}
    </>
  );
}

export function DetrasDeLaFecha({ data, fila, hoy, alCerrar, porId }) {
  const items = useMemo(() => detrasDeLaFecha(data, { kind: fila.clase === 'insumo' ? 'insumo' : fila.kind, ref: fila.ref }), [data, fila.clase, fila.kind, fila.ref]);
  return (
    <section className="np-notas" aria-label={`Cambios de ${fila.n}`}>
      <header className="np-notas-titulo">
        <i className="np-punto" aria-hidden="true" /><h2>{fila.n}</h2>
        <IconButton label="Ver todas las notas" tooltip="Ver todas" Icon={IconCerrar} onClick={alCerrar} />
      </header>
      {items.length === 0 && <p className="np-notas-vacio">Sin cambios anotados</p>}
      <ol className="np-notas-lista">
        {items.map((x) => (
          <li key={x.clave} className="np-nota" data-nota={x.notaId ?? undefined}>
            <Cabeza iso={x.fecha} hoy={hoy} reunion={x.reunion} autor={x.autorId ? porId(x.autorId) : null} />
            {x.frase ? <p className="np-frase">{x.frase}</p> : <p className="np-frase es-tenue">Sin motivo anotado</p>}
            <ListaDeCambios rotulos={x.cambios.map((c) => rotuloDeCambio(c, { sinNombre: true })).filter(Boolean)} />
          </li>
        ))}
      </ol>
    </section>
  );
}

// `reunionId`: la reunión que se está llevando. Queda a la vista lo escrito en
// ella; lo de antes ya está resumido al lado y se abre al pedirlo.
export default function NotasDelProyecto({ notas, hoy, porId, reunionId = null, soloUna = null, alCerrar }) {
  const nuevas = reunionId ? notas.filter((n) => n.reunionId === reunionId).length : POR_VEZ;
  const [masDe, setMas] = useState(0);
  const cuantas = nuevas + masDe;
  const setCuantas = () => setMas((v) => v + POR_VEZ);
  const recientes = useRecienAgregados(notas.map((n) => n.id), { desplazar: false });
  const visibles = soloUna ? notas.filter((n) => n.id === soloUna) : notas.slice(0, cuantas);
  return (
    <section className={`np-notas ${notas.length && !visibles.length ? 'es-plegada' : ''}`.trim()} aria-label="Notas anteriores">
      {soloUna && (
        <header className="np-notas-titulo">
          <i className="np-punto" aria-hidden="true" /><h2>Decisión</h2>
          <IconButton label="Ver todas las notas" tooltip="Ver todas" Icon={IconCerrar} onClick={alCerrar} />
        </header>
      )}
      {notas.length === 0 && <p className="np-notas-vacio">Todavía no hay notas de este proyecto</p>}
      <ol className="np-notas-lista">
        {visibles.map((n) => (
          <li key={n.id} className="np-nota" data-nota={n.id} {...marcaRecien(recientes, n.id)}>
            <Cabeza iso={n.fecha} hoy={hoy} notaId={n.id} reunion={n.tipo === 'reunion'} autor={n.autorId ? porId(n.autorId) : null} />
            <TextoPlegable><BitacoraFormattedContent texto={n.texto} /></TextoPlegable>
            <ListaDeCambios rotulos={rotulosDeNota(n.plan ?? [])} />
          </li>
        ))}
      </ol>
      {!soloUna && notas.length > cuantas && (
        <button type="button" className="btn-quiet np-mas-notas" onClick={setCuantas}>{reunionId && !masDe ? 'Ver notas anteriores' : 'Ver más notas'}</button>
      )}
    </section>
  );
}
