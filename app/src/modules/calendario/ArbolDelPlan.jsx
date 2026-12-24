// Vista de árbol de un proyecto: el tronco sube con el tiempo y cada macro es
// una rama con sus micros. Los días sin actividades van en una franja.
import { useLayoutEffect, useRef, useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { periodosEnRango } from '../../lib/periodos.js';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import { IconEntregable } from '../../lib/icons.js';
import { Avatar } from '../../components/ui.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import IconoPaso from '../proyectos/IconoPaso.jsx';
import './arbol-del-plan.css';

const rango = (a, b) => (!b || a === b ? fmtCorto(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8, 10))} al ${fmtCorto(b)}` : `${fmtCorto(a)} al ${fmtCorto(b)}`);
const primerNombre = (texto) => String(texto ?? '').trim().split(/\s+/)[0];
const estadoDe = (p) => (p.estado === 'hecha' ? 'hecha' : p.atrasada ? 'atrasada' : p.estado === 'en_curso' ? 'en-curso' : 'pendiente');
const ESTADO = { hecha: 'Hecha', atrasada: 'Atrasada', 'en-curso': 'En curso' };

const TONO = { hecha: 'hecho', atrasada: 'vencido', 'en-curso': 'curso' };

const esEntregable = (p) => p.kind === 'entregable' || Boolean(p.entrega);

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
      {ESTADO[estado] && <MarcaEstado tono={TONO[estado]}>{ESTADO[estado]}</MarcaEstado>}
    </span>
  );
}

function Rama({ pieza, hoy, personas, conMicros, elegidoId, onElegir }) {
  const estado = estadoDe(pieza);
  const esDeHoy = (x) => x.estado !== 'hecha' && x.inicio <= hoy && x.fin >= hoy;
  const hojas = conMicros && estado !== 'hecha' ? pieza.hojas ?? [] : [];
  return (
    <li className="arbol-rama" data-lado={pieza.lado} data-estado={estado} style={{ '--orden': pieza.orden }}>
      <div data-entrega={(esEntregable(pieza) && !hojas.length && estado !== 'hecha' && pieza.fin) || undefined} className={`arbol-tarjeta ${elegidoId === pieza.id ? 'is-elegida' : ''}`.trim()}>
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
                  <button type="button" data-entrega={(entrega && h.estado !== 'hecha' && h.fin) || undefined} data-hoy={esDeHoy(h) || undefined} data-estado={estadoDe(h)} aria-pressed={elegidoId === h.id} onClick={onElegir(h, pieza)}>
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
  // Las entregas por hacer, de la más próxima a la última.
  const entregas = () => [...(lienzoRef.current?.querySelectorAll('[data-entrega]') ?? [])]
    .filter((el) => el.dataset.entrega >= hoy).sort((a, b) => a.dataset.entrega.localeCompare(b.dataset.entrega));
  const alto = (el) => el.getBoundingClientRect().top - lienzoRef.current.getBoundingClientRect().top + lienzoRef.current.scrollTop;
  // Se abre con hoy en el tercio de abajo, porque lo que viene está arriba, y
  // con la próxima entrega a la vista. Si hoy no cae en ningún grupo, en lo próximo.
  const enHoy = () => {
    const lienzo = lienzoRef.current;
    const marca = lienzo.querySelector('.arbol-hoy');
    if (!marca) return hoy > arbol.grupos[0].hasta ? 0 : lienzo.scrollHeight;
    const y = alto(marca);
    const [proxima] = entregas();
    const deseado = y - lienzo.clientHeight * 0.64;
    // Hoy no sale de la pantalla por mostrar la entrega.
    return proxima ? Math.max(Math.min(deseado, alto(proxima) - 16), y - lienzo.clientHeight + 56) : deseado;
  };
  const [puesta, setPuesta] = useState(-1);
  const [hay, setHay] = useState({ entregas: 0, desborda: false });
  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo) return;
    lienzo.scrollTop = enHoy();
    setPuesta(-1);
    setHay({ entregas: entregas().length, desborda: lienzo.scrollHeight - lienzo.clientHeight > 40 });
  }, [arbol.proyecto.id, conMicros]); // eslint-disable-line react-hooks/exhaustive-deps
  const suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const irAEntrega = () => {
    const lista = entregas();
    const cual = (puesta + 1) % lista.length;
    const el = lista[cual];
    if (!el) return;
    setPuesta(cual);
    lienzoRef.current.scrollTo({ top: alto(el) - lienzoRef.current.clientHeight * 0.4, behavior: suave() });
    el.dataset.llegada = '';
    setTimeout(() => { delete el.dataset.llegada; }, 1400);
  };
  return (
    <>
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
    {hay.desborda && !elegidoId && (
      <div className="arbol-ir" role="group" aria-label="Ir a">
        {hay.entregas > 0 && <button type="button" className="btn-ghost" onClick={irAEntrega}><IconEntregable aria-hidden="true" />Entrega siguiente</button>}
        <button type="button" className="btn-ghost" onClick={() => { setPuesta(-1); lienzoRef.current.scrollTo({ top: enHoy(), behavior: suave() }); }}>Hoy</button>
      </div>
    )}
    </>
  );
}
