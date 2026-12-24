// Vista de árbol de un proyecto: el tronco sube con el tiempo y cada macro es
// una rama con sus micros. Los días sin actividades van en una franja.
import { useLayoutEffect, useRef } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { periodosEnRango } from '../../lib/periodos.js';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import { Avatar } from '../../components/ui.jsx';
import IconoPaso from '../proyectos/IconoPaso.jsx';
import './arbol-del-plan.css';

const rango = (a, b) => (!b || a === b ? fmtCorto(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8, 10))} al ${fmtCorto(b)}` : `${fmtCorto(a)} al ${fmtCorto(b)}`);
const primerNombre = (texto) => String(texto ?? '').trim().split(/\s+/)[0];
const estadoDe = (p) => (p.estado === 'hecha' ? 'hecha' : p.atrasada ? 'atrasada' : p.estado === 'en_curso' ? 'en-curso' : 'pendiente');
const ESTADO = { hecha: 'Hecha', atrasada: 'Atrasada', 'en-curso': 'En curso' };

function Quien({ ids, personas }) {
  const lista = (ids ?? []).map((id) => personas.get(id)).filter(Boolean);
  if (!lista.length) return null;
  return (
    <span className="arbol-quien" title={lista.map((r) => r.nombre).join(', ')}>
      <Avatar resp={lista[0]} title={lista[0].nombre} dibujo={false} />
      <span>{primerNombre(lista[0].nombre)}{lista.length > 1 && ` +${lista.length - 1}`}</span>
    </span>
  );
}

function Meta({ pieza, personas, esHoy }) {
  const estado = estadoDe(pieza);
  return (
    <span className="arbol-meta">
      {esHoy && <span className="arbol-hoy">Hoy</span>}
      <time dateTime={pieza.inicio}>{rango(pieza.inicio, pieza.fin)}</time>
      <Quien ids={pieza.quienesIds} personas={personas} />
      {ESTADO[estado] && <span className="arbol-estado" data-estado={estado}>{ESTADO[estado]}</span>}
    </span>
  );
}

function Rama({ pieza, hoy, personas, conMicros, elegidoId, onElegir }) {
  const estado = estadoDe(pieza);
  const esDeHoy = (x) => x.estado !== 'hecha' && x.inicio <= hoy && x.fin >= hoy;
  const hojas = conMicros && estado !== 'hecha' ? pieza.hojas ?? [] : [];
  return (
    <li className="arbol-rama" data-lado={pieza.lado} data-estado={estado} style={{ '--orden': pieza.orden }}>
      <div className={`arbol-tarjeta ${elegidoId === pieza.id ? 'is-elegida' : ''}`.trim()}>
        <button type="button" className="arbol-cabeza" aria-pressed={elegidoId === pieza.id} onClick={onElegir(pieza)}>
          <span className="arbol-titulo">{pieza.titulo ?? pieza.nombre}</span>
          <Meta pieza={pieza} personas={personas} esHoy={esDeHoy(pieza) && !hojas.some(esDeHoy)} />
        </button>
        {hojas.length > 0 && (
          <ol className="arbol-micros">
            {hojas.map((h) => {
              const paso = h.kind === 'micro' ? tipoDeMicro(h.titulo) : null;
              const entrega = h.kind === 'entregable' || h.entrega;
              return (
                <li key={`${h.kind}:${h.id}`}>
                  <button type="button" data-hoy={esDeHoy(h) || undefined} data-estado={estadoDe(h)} aria-pressed={elegidoId === h.id} onClick={onElegir(h, pieza)}>
                    <span className="arbol-marca" aria-hidden="true">{entrega ? <i className="es-entrega" /> : paso ? <IconoPaso tipo={paso} /> : <i />}</span>
                    <span className="arbol-micro-nombre">{h.titulo}</span>
                    <Meta pieza={h} personas={personas} esHoy={esDeHoy(h)} />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </li>
  );
}

export default function ArbolDelPlan({ arbol, data, hoy, personas, conMicros, elegidoId, onElegir, onCerrar }) {
  const lienzoRef = useRef(null);
  // Se abre en hoy, o en lo próximo si hoy no cae en ningún grupo.
  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    const marca = lienzo?.querySelector('.arbol-hoy');
    if (!lienzo) return;
    if (!marca) { lienzo.scrollTop = hoy > arbol.grupos[0].hasta ? 0 : lienzo.scrollHeight; return; }
    lienzo.scrollTop += marca.getBoundingClientRect().top - lienzo.getBoundingClientRect().top - lienzo.clientHeight * 0.6;
  }, [arbol.proyecto.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="arbol-lienzo" ref={lienzoRef} onClick={onCerrar}>
      <div className="arbol" key={arbol.proyecto.id}>
        {arbol.final && <p className="arbol-nudo es-final">Fecha final <time dateTime={arbol.final}>{fmtCorto(arbol.final)}</time></p>}
        {arbol.grupos.map((g) => (
          <section key={g.clave} className="arbol-grupo" aria-label={rango(g.desde, g.hasta)}>
            <ol className="arbol-columnas">
              {['izquierda', 'derecha'].map((lado) => (
                <li key={lado} className="arbol-columna">
                  <ol>
                    {g.piezas.map((p, i) => p.lado === lado && (
                      <Rama key={`${p.kind}:${p.id}`} pieza={{ ...p, orden: i }} hoy={hoy} personas={personas} conMicros={conMicros} elegidoId={elegidoId} onElegir={onElegir} />
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
            {g.fases.map((f) => <p key={f.id} className="arbol-nudo">{f.nombre}</p>).reverse()}
            {(g.vacio || g.hoyAntes) && (
              <p className={g.vacio ? 'arbol-franja' : 'arbol-nudo es-hoy'}>
                {g.vacio && <span className="arbol-franja-texto">{g.vacio.dias} días sin actividades{periodosEnRango(data, g.vacio.desde, g.vacio.hasta).map((p) => `, ${p.nombre}`).join('')}</span>}
                {g.hoyAntes && <span className="arbol-hoy">Hoy</span>}
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
