// Franja del cronograma junto a un campo de fecha: muestra dónde cae lo que se
// fecha, con la misma jerarquía que el cronograma. Arriba, la fase (píldora);
// abajo, la macro (barra) con sus micros, o la macro nueva. La marca se
// arrastra por días y se detiene en el borde de su macro o su fase.
//
// Sin hover: lo que hay que saber está escrito en la escala (semanas, hoy,
// fecha final) y en la leyenda de la derecha.
import { useLayoutEffect, useRef, useState } from 'react';
import { addDays, diffDays, fmtCorto, lunesDe } from '../lib/domain.js';
import './franja-fecha.css';

const pct = (n) => `${n}%`;

export default function FranjaFecha({ contexto, valor = null, rango = null, hoy, feriados = new Set(), fechaFinal = null, onCambio, nombreNueva = 'Macro nueva' }) {
  const modoRango = Array.isArray(rango);
  const inicio = modoRango ? rango[0] : valor;
  const fin = modoRango ? rango[1] : valor;
  const franjaRef = useRef(null);
  const [movido, setMovido] = useState(0);
  const arrastre = useRef(null);

  // Mide si los nombres caben en sus barras: enteros o nada, nunca con «…».
  useLayoutEffect(() => {
    franjaRef.current?.querySelectorAll('[data-nombre]').forEach((el) => {
      el.removeAttribute('data-sin-espacio');
      if (el.scrollWidth > el.clientWidth + 1) el.setAttribute('data-sin-espacio', '');
    });
  });

  if (!inicio || !fin) return null;
  const fase = contexto?.tipo === 'fase' ? contexto : contexto?.fase ?? null;
  const macro = contexto?.tipo === 'macro' ? contexto : null;
  const limite = contexto ?? null;
  // Ventana: la macro o fase entera si es corta; si es larga, hasta tres
  // semanas antes y después de la fecha (la píldora o la barra se cortan en
  // el borde). Hoy entra si está cerca.
  const VENTANA = 21;
  const antes = [contexto?.inicio, inicio, hoy && diffDays(hoy, inicio) <= VENTANA ? hoy : null].filter(Boolean).sort()[0];
  const despues = [contexto?.fin, fin].filter(Boolean).sort().pop();
  const desde = lunesDe(antes < addDays(inicio, -VENTANA) ? addDays(inicio, -VENTANA) : antes);
  const hasta = addDays(lunesDe(despues > addDays(fin, VENTANA) ? addDays(fin, VENTANA) : despues), 6);
  const n = diffDays(desde, hasta) + 1;
  const izq = (d) => (diffDays(desde, d) / n) * 100;
  const centro = (d) => ((diffDays(desde, d) + 0.5) / n) * 100;
  const ancho = (a, b) => ((diffDays(a, b) + 1) / n) * 100;
  const enVentana = (d) => d && d >= desde && d <= hasta;
  const recorta = (a, b) => [a < desde ? desde : a, b > hasta ? hasta : b];

  // Cuánto se puede mover sin salir del límite.
  const minMov = limite ? diffDays(inicio, limite.inicio) : -Infinity;
  const maxMov = limite ? diffDays(fin, limite.fin) : Infinity;
  const mover = (dias) => Math.max(Math.min(minMov, 0), Math.min(Math.max(maxMov, 0), dias));

  const alBajar = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    arrastre.current = { x0: event.clientX, porDia: franjaRef.current.getBoundingClientRect().width / n };
    setMovido(0);
  };
  const alMover = (event) => {
    if (!arrastre.current) return;
    setMovido(mover(Math.round((event.clientX - arrastre.current.x0) / arrastre.current.porDia)));
  };
  const alSoltar = () => {
    if (!arrastre.current) return;
    arrastre.current = null;
    if (movido) onCambio?.(modoRango ? [addDays(inicio, movido), addDays(fin, movido)] : addDays(inicio, movido));
    setMovido(0);
  };
  // Si el sistema corta el gesto (otra ventana, un desplazamiento), nada se mueve.
  const alCancelar = () => { arrastre.current = null; setMovido(0); };
  // Con teclado: flechas mueven un día.
  const alTecla = (event) => {
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!paso) return;
    event.preventDefault();
    const dias = mover(paso);
    if (dias) onCambio?.(modoRango ? [addDays(inicio, dias), addDays(fin, dias)] : addDays(inicio, dias));
  };

  const a = addDays(inicio, movido);
  const b = addDays(fin, movido);
  const fuera = limite && (inicio < limite.inicio || fin > limite.fin);
  const semanas = Array.from({ length: n / 7 }, (_, i) => addDays(desde, i * 7));
  const cerca = (d, otro) => otro && enVentana(otro) && Math.abs(diffDays(d, otro)) <= 2;
  const faseVisible = fase && recorta(fase.inicio, fase.fin);

  return (
    <div className="franja" ref={franjaRef} data-fuera={fuera || undefined}>
      <div className="franja-zona">
        {limite && limite.inicio > desde && <i className="franja-fuera" style={{ '--x': pct(0), '--w': pct(izq(limite.inicio)) }} />}
        {limite && limite.fin < hasta && <i className="franja-fuera" style={{ '--x': pct(izq(limite.fin) + 100 / n), '--w': pct(100 - izq(limite.fin) - 100 / n) }} />}
        {semanas.map((l) => <i key={l} className="franja-semana" style={{ '--x': pct(izq(l)) }} />)}
        {[...feriados].filter(enVentana).map((d) => <i key={d} className="franja-feriado" style={{ '--x': pct(izq(d)), '--w': pct(100 / n) }} />)}
        {enVentana(hoy) && <i className="franja-hoy" style={{ '--x': pct(centro(hoy)) }} />}
        {enVentana(fechaFinal) && <i className="franja-final" style={{ '--x': pct(centro(fechaFinal)) }} />}

        {faseVisible && (
          <span
            className="franja-fase"
            data-corte-izq={fase.inicio < desde || undefined}
            data-corte-der={fase.fin > hasta || undefined}
            style={{ '--x': pct(izq(faseVisible[0])), '--w': pct(ancho(faseVisible[0], faseVisible[1])) }}
          >
            <em data-nombre>Fase {fase.nombre}</em>
          </span>
        )}
        {macro && (() => {
          const [mi, mf] = recorta(macro.inicio, macro.fin);
          return (
          <span className="franja-barra" data-corte-izq={macro.inicio < desde || undefined} data-corte-der={macro.fin > hasta || undefined} style={{ '--x': pct(izq(mi)), '--w': pct(ancho(mi, mf)) }}>
            <em data-nombre>{macro.nombre}</em>
          </span>
          );
        })()}
        {(contexto?.micros ?? []).filter((m) => enVentana(m.fecha)).map((m) => (
          <i key={`m${m.fecha}${m.nombre}`} className="franja-punto" style={{ '--x': pct(centro(m.fecha)) }} />
        ))}
        {(contexto?.otras ?? []).filter((m) => enVentana(m.fecha)).map((m) => (
          <i key={`o${m.fecha}${m.nombre}`} className="franja-punto" data-otra style={{ '--x': pct(centro(m.fecha)) }} />
        ))}
        {modoRango ? (
          <span
            className="franja-nueva"
            role="slider" tabIndex={0}
            aria-label={`${nombreNueva}: ${fmtCorto(a)} al ${fmtCorto(b)}. Flechas para mover un día`}
            aria-valuenow={diffDays(desde, a)} aria-valuemin={0} aria-valuemax={n - 1}
            data-arrastrando={movido !== 0 || undefined}
            style={{ '--x': pct(izq(a)), '--w': pct(ancho(a, b)) }}
            onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alCancelar}
            onKeyDown={alTecla} onClick={(event) => event.stopPropagation()}
          >
            <em data-nombre>{nombreNueva}</em>
          </span>
        ) : (
          <span
            className="franja-marca"
            role="slider" tabIndex={0}
            aria-label={`Día de la micro: ${fmtCorto(a)}. Flechas para mover un día`}
            aria-valuenow={diffDays(desde, a)} aria-valuemin={0} aria-valuemax={n - 1}
            data-arrastrando={movido !== 0 || undefined}
            style={{ '--x': pct(centro(a)) }}
            onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alCancelar}
            onKeyDown={alTecla} onClick={(event) => event.stopPropagation()}
          >
            {movido !== 0 && <b className="franja-marca-dia tnum">{fmtCorto(a)}</b>}
          </span>
        )}
      </div>
      <div className="franja-eje" aria-hidden="true">
        {semanas.filter((l) => l !== hoy && !cerca(l, hoy) && !cerca(l, fechaFinal)).map((l) => (
          <span key={l} style={{ '--x': pct(izq(l)) }}>{fmtCorto(l)}</span>
        ))}
        {enVentana(hoy) && <span className="eje-marca eje-hoy" style={{ '--x': pct(centro(hoy)) }}>hoy</span>}
        {enVentana(fechaFinal) && <span className="eje-marca eje-final" style={{ '--x': pct(centro(fechaFinal)) }}>fecha final</span>}
      </div>
    </div>
  );
}

// Si la fecha quedó fuera de su límite (por ejemplo, la que se dijo en la
// reunión cae después de que termina la macro).
export const fueraDelContexto = (contexto, inicio, fin = inicio) => Boolean(contexto && inicio && (inicio < contexto.inicio || fin > contexto.fin));
