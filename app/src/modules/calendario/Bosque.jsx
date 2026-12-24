// Bosque: los proyectos en columnas sobre los mismos días, con sus fases y sus
// entregas (24 dic 2026: antes se veía menos del 3 % de un lienzo enorme).
// Tocar uno lo ensancha en su sitio, con sus macros y micros; las demás ceden.
import { fmtCorto } from '../../lib/domain.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { IconButton } from '../../components/ui.jsx';
import { IconCerrar } from '../../lib/icons.js';
import ArbolDelPlan from './ArbolDelPlan.jsx';
import './bosque.css';

const mes = (iso) => {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { month: 'short' }).replace('.', '');
  return iso.slice(5, 7) === '01' ? `${texto} ${iso.slice(0, 4)}` : texto;
};
const rango = (a, b) => (a === b ? fmtCorto(a) : `${fmtCorto(a)} al ${fmtCorto(b)}`);

export default function Bosque({ bosque, data, hoy, personas, abiertoId, onAbrir, elegidoId, onElegir, onCerrarDetalle }) {
  const { meses, columnas } = bosque;
  return (
    <div className="bosque" data-abierto={abiertoId ? '' : undefined} data-muchos={columnas.length > 16 ? 'siempre' : columnas.length > 9 ? '' : undefined} style={{ '--bosque-columnas': columnas.map((c) => (abiertoId ? (c.proyecto.id === abiertoId ? 'minmax(24rem, 6fr)' : 'minmax(0, 1fr)') : 'minmax(0, 1fr)')).join(' ') }}>
      <div className="bosque-regla" aria-hidden="true">
        <p className="ramas-leyenda"><span><i className="ramas-leyenda-tronco" />Fases</span><span><i className="ramas-leyenda-fruto" />Entregas</span></p>
        <span className="bosque-dias">
          {meses.map((m) => <i key={m.fecha} style={{ bottom: `${m.abajo}%` }}>{mes(m.fecha)}</i>)}
          {bosque.hoy != null && <b className="arbol-hoy" style={{ bottom: `${bosque.hoy}%` }}>Hoy</b>}
        </span>
      </div>
      <div className="bosque-arboles">
        {columnas.map(({ proyecto, arbol, inicio, fin, tronco, fases, entregas }) => {
          const abierto = proyecto.id === abiertoId;
          return (
            <section key={proyecto.id} className="bosque-arbol" data-abierto={abierto || undefined} aria-label={proyecto.nombre}
              style={{ '--ramas-color': colorPintado(proyecto.color ?? '#134E4A') }}>
              <header>
                <button type="button" className="bosque-nombre" aria-expanded={abierto} title={proyecto.nombre} onClick={() => onAbrir(abierto ? null : proyecto.id)}>
                  <strong>{proyecto.nombre}</strong>
                  {!abierto && proyecto.codigo && <em className="bosque-codigo">{proyecto.codigo}</em>}
                  <span className="tnum">{rango(inicio, fin)}</span>
                </button>
                {abierto && <IconButton label={`Cerrar ${proyecto.nombre}`} Icon={IconCerrar} onClick={() => onAbrir(null)} />}
              </header>
              {abierto ? (
                <div className="bosque-detallado">
                  <ArbolDelPlan arbol={arbol} data={data} hoy={hoy} personas={personas} conMicros elegidoId={elegidoId}
                    onElegir={(pieza, macro) => onElegir(pieza, macro, proyecto.id)} onCerrar={onCerrarDetalle} />
                </div>
              ) : (
                <button type="button" className="bosque-dias bosque-tronco" onClick={() => onAbrir(proyecto.id)}
                  aria-label={`Abrir ${proyecto.nombre}. ${[fases.length && `${fases.length} ${fases.length === 1 ? 'fase' : 'fases'}`, entregas.length && `${entregas.length} ${entregas.length === 1 ? 'entrega' : 'entregas'}`].filter(Boolean).join(', ')}`}>
                  {meses.map((m) => <i key={m.fecha} className="bosque-mes" style={{ bottom: `${m.abajo}%` }} />)}
                  {bosque.hoy != null && <i className="bosque-hoy" style={{ bottom: `${bosque.hoy}%` }} />}
                  <span className="bosque-madera" style={{ bottom: `${tronco.abajo}%`, height: `${tronco.alto}%` }} />
                  {fases.map((f, i) => (
                    <span key={f.id} className="bosque-fase" data-par={i % 2 ? undefined : ''} data-corta={f.nombre.length * 1.5 > f.alto || undefined} title={`${f.nombre}, ${rango(f.inicio, f.fin)}`} style={{ bottom: `${f.abajo}%`, height: `${f.alto}%` }}>
                      {f.nombre !== proyecto.nombre && <em>{f.nombre}</em>}
                    </span>
                  ))}
                  {entregas.map((e) => <span key={e.id} className="bosque-entrega" data-hecha={e.hecha || undefined} title={`${e.nombre}, ${fmtCorto(e.fecha)}`} style={{ bottom: `${e.abajo}%` }} />)}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
