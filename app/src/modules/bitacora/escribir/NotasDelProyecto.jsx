// Las notas del proyecto, de la más nueva a la más antigua, con lo que cada una
// cambió en el plan. Con una actividad elegida, lo que hay detrás de su fecha:
// cada cambio con la frase que lo explica.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import BitacoraFormattedContent from '../../../components/BitacoraFormattedContent.jsx';
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconCerrar, IconDesplegar, IconSecReuniones } from '../../../lib/icons.js';
import { conDia, corta, deIso } from '../../../lib/notas-plan/dias.js';
import { detrasDeLaFecha } from '../../../lib/notas-plan/detras.js';
import { marcaRecien, useRecienAgregados } from '../../../lib/use-recien-agregados.js';
import { ListaDeCambios, rotuloDeCambio } from './rotulos.jsx';

const POR_VEZ = 20;
const CAMBIOS_A_LA_VISTA = 4;

// Cuándo se escribió, si fue en una reunión y quién.
function Cabeza({ iso, hoy, reunion, autor }) {
  return (
    <header className="np-nota-cabeza">
      <time className="tnum" dateTime={iso}>{deIso(iso) === hoy ? 'Hoy' : conDia(deIso(iso))}</time>
      {reunion && <span><IconSecReuniones aria-hidden="true" />Reunión</span>}
      {autor && <Avatar resp={autor} title={autor.nombre} />}
    </header>
  );
}

// Muchos cambios del mismo tipo se cuentan: "3 pendientes".
function rotulosDeNota(plan) {
  const propios = plan.filter((c) => !c.arrastre).map((c, i) => ({ c, r: rotuloDeCambio(c), clave: i })).filter(({ r }) => r);
  if (propios.length <= CAMBIOS_A_LA_VISTA) return propios.map(({ r, clave }) => ({ ...r, clave }));
  const juntan = { pendiente: 'pendientes', espera: 'en espera', decision: 'decisiones' };
  const salida = [];
  for (const { c, r, clave } of propios) {
    const iguales = juntan[c.que] ? propios.filter((x) => x.c.que === c.que) : [];
    if (iguales.length < 2) salida.push({ ...r, clave });
    else if (iguales[0].c === c) salida.push({ Icono: r.Icono, que: '', dato: <><b>{iguales.length}</b> {juntan[c.que]}</>, clave });
  }
  return salida;
}

function Texto({ children }) {
  const caja = useRef(null);
  const [larga, setLarga] = useState(false);
  const [abierta, setAbierta] = useState(false);
  useLayoutEffect(() => {
    const el = caja.current;
    if (el) setLarga(el.scrollHeight > el.clientHeight + 4);
  }, [children]);
  return (
    <>
      <div ref={caja} className="np-nota-texto" data-corta={abierta ? undefined : ''}>{children}</div>
      {(larga || abierta) && (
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

// `desde`: la fecha de la reunión anterior; primero se ve lo escrito desde ahí
// (con lo que se dijo en ella) y lo demás, al pedirlo.
export default function NotasDelProyecto({ notas, hoy, porId, desde = null, soloUna = null, alCerrar }) {
  const nuevas = desde ? notas.filter((n) => n.fecha >= desde).length : POR_VEZ;
  const [masDe, setMas] = useState(0);
  const cuantas = nuevas + masDe;
  const setCuantas = () => setMas((v) => v + POR_VEZ);
  const recientes = useRecienAgregados(notas.map((n) => n.id), { desplazar: false });
  const visibles = soloUna ? notas.filter((n) => n.id === soloUna) : notas.slice(0, cuantas);
  return (
    <section className="np-notas" aria-label="Notas anteriores">
      {soloUna && (
        <header className="np-notas-titulo">
          <i className="np-punto" aria-hidden="true" /><h2>Decisión</h2>
          <IconButton label="Ver todas las notas" tooltip="Ver todas" Icon={IconCerrar} onClick={alCerrar} />
        </header>
      )}
      {desde && !soloUna && (
        <header className="np-notas-titulo"><IconSecReuniones aria-hidden="true" /><h2>Desde la reunión del {corta(deIso(desde))}</h2></header>
      )}
      {notas.length === 0 ? <p className="np-notas-vacio">Todavía no hay notas de este proyecto</p>
        : cuantas === 0 && !soloUna && <p className="np-notas-vacio">Sin notas</p>}
      <ol className="np-notas-lista">
        {visibles.map((n) => (
          <li key={n.id} className="np-nota" data-nota={n.id} {...marcaRecien(recientes, n.id)}>
            <Cabeza iso={n.fecha} hoy={hoy} reunion={n.tipo === 'reunion'} autor={n.autorId ? porId(n.autorId) : null} />
            <Texto><BitacoraFormattedContent texto={n.texto} /></Texto>
            <ListaDeCambios rotulos={rotulosDeNota(n.plan ?? [])} />
          </li>
        ))}
      </ol>
      {!soloUna && notas.length > cuantas && (
        <button type="button" className="btn-quiet np-mas-notas" onClick={setCuantas}>{desde && !masDe ? 'Ver notas anteriores' : 'Ver más notas'}</button>
      )}
    </section>
  );
}
