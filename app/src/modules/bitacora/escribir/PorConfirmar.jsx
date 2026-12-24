// Lo que la nota dice y no es obvio: se propone lo más probable y no cambia el
// plan hasta que se confirma, con Tab o con un toque (dueño, 22 dic).
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconCerrar, IconDesplegar } from '../../../lib/icons.js';
import { rotuloDeOpcion } from './rotulos.jsx';

const limpia = (frase) => frase.trim().replace(/^y\s+/i, '').replace(/[\s,;.]+$/, '');

// Lo que no se pregunta de una actividad: no hay otra que elegir.
const SIN_OTRA = new Set(['leccion', 'vencidas']);

// `conFrase`: con varias, cada una dice de qué frase sale.
export default function PorConfirmar({ preguntas, faltan, elegida, conTab, conFrase, base, mas, porNombre, alMarcar, alElegir, alVerOtras }) {
  return (
    <div className="np-preguntas">
      {preguntas.map((x, n) => {
        const primera = n === 0;
        const frase = limpia(x.frase);
        const salidas = (
          <span className="np-pregunta-mas">
            {!x.leidaComo && !SIN_OTRA.has(x.op.c.o) && <button type="button" className="np-pregunta-otra" onClick={(e) => alVerOtras(x, e.currentTarget)}>Otra<IconDesplegar aria-hidden="true" /></button>}
            {x.leidaComo && !conFrase
              ? <button type="button" className="np-pregunta-otra" onClick={() => alElegir(x, null)}>Ninguna</button>
              : <IconButton label="Dejar solo como texto" Icon={IconCerrar} onClick={() => alElegir(x, null)} />}
          </span>
        );
        return (
          <div key={x.clave} className="np-pregunta" role="group" aria-label={`Por confirmar: ${frase}`}>
            {conFrase && (
              <div className="np-pregunta-de">
                <p>{frase}{primera && faltan > preguntas.length && <span className="tnum">1 de {faltan}</span>}</p>
                {salidas}
              </div>
            )}
            {x.opciones.map((op, i) => {
              const r = rotuloDeOpcion(op, base(x.pid), mas);
              if (!r) return null;
              const marcada = primera && i === elegida;
              return (
                <button key={`${op.ya ?? ''}${op.t}${op.v ?? op.k ?? op.tipo ?? ''}`} type="button" data-marcada={marcada || undefined}
                  onPointerEnter={(e) => { if (primera && e.pointerType === 'mouse') alMarcar(x, i); }} onClick={() => alElegir(x, op)}>
                  <r.Icono aria-hidden="true" />
                  <span className="np-pregunta-que">{r.que}</span>
                  <span className="np-pregunta-dato">{r.dato}</span>
                  {r.quien.slice(0, 1).map((q) => porNombre(q) && <Avatar key={q} resp={porNombre(q)} />)}
                  {marcada && <kbd data-ausente={!conTab || undefined} aria-hidden={!conTab || undefined}>Tab</kbd>}
                </button>
              );
            })}
            {!conFrase && salidas}
          </div>
        );
      })}
    </div>
  );
}
