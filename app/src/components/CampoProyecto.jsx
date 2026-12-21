import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import AppDateField from './AppDateField.jsx';
import { MarcaEstado } from './Estado.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { ritmoDeCampo } from '../lib/operaciones/campo.js';
import { ETAPAS_ESTUDIO, fmtCorto, hoyISO } from '../lib/domain.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { esVistaDelEquipo } from '../lib/como-equipo.js';
import { participaEn } from '../lib/operaciones/equipo.js';
import { usePersonaDelEquipo } from './AccionesDelEquipo.jsx';
import './campo-proyecto.css';

// Avance de campo en el Resumen del proyecto (dic 2026): cuántas efectivas
// van contra la meta, el ritmo de los últimos días y si llega al cierre. El
// estado se dice con tono, icono y palabra. «Registrar avance» es un número y
// un botón; acepta lo del día o el acumulado que reporta el equipo.
const ESTADO = {
  detenido: { tono: 'vencido', texto: 'Detenido' },
  atrasado: { tono: 'por-vencer', texto: 'No llega a tiempo' },
  a_tiempo: { tono: 'hecho', texto: 'A tiempo' },
  completo: { tono: 'hecho', texto: 'Meta cumplida' },
  sin_meta: { tono: 'espera', texto: 'Sin meta' },
  sin_registros: { tono: 'pendiente', texto: 'Sin avance registrado' },
};
const miles = (n) => (n == null ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));

export function textoEstadoCampo(r) {
  if (!r) return '';
  if (r.estado === 'detenido') return r.diasSinAvance != null ? `Sin avance hace ${r.diasSinAvance} ${r.diasSinAvance === 1 ? 'día' : 'días'}` : 'Sin avance registrado';
  if (r.estado === 'atrasado') return `Al ritmo actual no llega al ${fmtCorto(r.fin)}${r.necesarioPorDia ? `: hacen falta ${miles(r.necesarioPorDia)} por día` : ''}`;
  if (r.estado === 'a_tiempo' && r.proyeccion) return `Termina hacia el ${fmtCorto(r.proyeccion)}`;
  return ESTADO[r.estado]?.texto ?? '';
}

export default function CampoProyecto({ data, proyecto, mutate, soloLectura = false }) {
  const toast = useToast();
  const hoy = hoyISO();
  const r = useMemo(() => ritmoDeCampo(data, proyecto.id, { hoy }), [data, proyecto.id, hoy]);
  const [modo, setModo] = useState(null); // 'avance' | 'meta'
  const [cifra, setCifra] = useState('');
  const [comoAcumulado, setComoAcumulado] = useState(true);
  const [fecha, setFecha] = useState(hoy);
  const [segmento, setSegmento] = useState('');
  const [meta, setMeta] = useState('');
  const [unidad, setUnidad] = useState('');
  // Valores con que se abrió el editor de meta: Escape cierra si no cambiaron.
  const [metaAlAbrir, setMetaAlAbrir] = useState({ meta: '', unidad: '' });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // Vista del equipo (tanda 7): quien participa en el proyecto anota el
  // avance por el servidor (campo.registrar_avance); la meta es de coordinación.
  const accionDelEquipo = useStoreOpcional()?.accionDelEquipo ?? null;
  const personaEquipo = usePersonaDelEquipo(data, { proyecto });
  const delEquipo = Boolean(accionDelEquipo) && esVistaDelEquipo(data);
  const equipoAnota = delEquipo && Boolean(personaEquipo) && participaEn(data, proyecto, personaEquipo);
  if (!r) return null;
  const tieneCampo = Boolean(r.meta || r.total || r.ultimosRegistros?.length);

  const aplicarOp = (pedido, mensaje) => {
    const ctx = { canal: 'interfaz' };
    const prueba = aplicarLote(data, [pedido], ctx);
    if (!prueba.ok) { setError(`No se pudo: ${[].concat(prueba.errores ?? prueba.mensaje ?? 'revisa los datos').join('; ')}.`); return; }
    setError('');
    aplicarConDeshacer({ toast, mutate, mensaje, uniqueID: `campo-${proyecto.id}`, colecciones: COLECCIONES_OPERACION, cambio: (d) => { const x = aplicarLote(d, [pedido], ctx); return x.ok ? x.datos : d; } });
    setModo(null);
    setCifra('');
  };
  const registrar = async () => {
    const n = Number.parseInt(String(cifra).replace(/[.\s]/g, ''), 10);
    if (!Number.isFinite(n) || n < 0) { setError('Escribe una cifra.'); return; }
    if (equipoAnota) {
      setOcupado(true);
      const res = await accionDelEquipo([{
        op: 'campo.registrar_avance',
        args: { proyectoId: proyecto.id, fecha, ...(comoAcumulado ? { acumulado: n } : { efectivas: n }), ...(segmento.trim() ? { segmento: segmento.trim() } : {}) },
      }], { personaId: personaEquipo });
      setOcupado(false);
      if (!res?.ok) { setError(res?.error || 'No se pudo anotar. Vuelve a intentarlo.'); return; }
      setError('');
      setModo(null);
      setCifra('');
      toast?.({ body: `Avance de campo anotado (${miles(n)}${comoAcumulado ? ' en total' : ' del día'})` });
      return;
    }
    aplicarOp({
      op: 'campo.registrar_avance',
      args: { proyectoId: proyecto.id, fecha, ...(comoAcumulado ? { acumulado: n } : { efectivas: n }), ...(segmento.trim() ? { segmento: segmento.trim() } : {}) },
    }, `Avance de campo anotado (${miles(n)}${comoAcumulado ? ' en total' : ' del día'})`);
  };
  const definir = () => {
    const n = Number.parseInt(String(meta).replace(/[.\s]/g, ''), 10);
    if (!Number.isFinite(n) || n <= 0) { setError('Escribe la meta, por ejemplo 2500.'); return; }
    aplicarOp({ op: 'campo.definir_meta', args: { proyectoId: proyecto.id, meta: n, ...(unidad.trim() ? { unidad: unidad.trim() } : {}) } }, `Meta de campo: ${miles(n)}`);
  };

  if (!tieneCampo && modo !== 'meta') {
    // Sin meta, el campo lo abre coordinación (el equipo no define metas).
    // Con el campo ya terminado (de supervisión en adelante) no se pregunta.
    if (soloLectura || delEquipo || ETAPAS_ESTUDIO.indexOf(proyecto.etapaEstudio) > ETAPAS_ESTUDIO.indexOf('campo')) return null;
    return (
      <section className="panel campo-proyecto campo-proyecto--vacio" aria-label="Avance de campo">
        <p>¿Este proyecto tiene campo? Define la meta y anota el avance cuando llegue el reporte.</p>
        <button type="button" className="btn-ghost" onClick={() => { setModo('meta'); setMeta(''); setMetaAlAbrir({ meta: '', unidad }); }}>Definir meta de campo</button>
      </section>
    );
  }

  const estado = ESTADO[r.estado] ?? ESTADO.sin_registros;
  return (
    <section className="panel campo-proyecto" aria-labelledby={`campo-${proyecto.id}`}>
      <header className="campo-cabeza">
        <span className="micro-label" id={`campo-${proyecto.id}`}>Campo</span>
        <strong className="campo-cifra tnum">
          {r.meta ? `${miles(r.total)} de ${miles(r.meta)} ${r.unidad}` : `${miles(r.total)} ${r.unidad}`}
          {r.porcentaje != null && <span> · {r.porcentaje} %</span>}
        </strong>
        <MarcaEstado tono={estado.tono}>{estado.texto}</MarcaEstado>
      </header>
      {r.meta && (
        <div className="campo-barra" role="img" aria-label={`${r.porcentaje} % de la meta`}>
          <span style={{ inlineSize: `${r.porcentaje}%` }} />
        </div>
      )}
      {/* Sin registros la frase repetía la marca de al lado
          («Sin avance registrado» dos veces, 18 dic). */}
      {textoEstadoCampo(r) !== estado.texto && <p className="campo-lectura">{textoEstadoCampo(r)}</p>}
      <dl className="campo-datos tnum">
        <div><dt>Últimos 7 días</dt><dd>{r.porDiaReciente != null ? `${miles(r.porDiaReciente)} por día` : '—'}</dd></div>
        <div><dt>Último avance</dt><dd>{r.ultimoAvance ? fmtCorto(r.ultimoAvance) : '—'}</dd></div>
        <div><dt>Cierre del campo</dt><dd>{r.fin ? fmtCorto(r.fin) : 'Sin fecha'}</dd></div>
      </dl>
      {r.porSegmento?.length > 0 && (
        <p className="campo-segmentos">{r.porSegmento.map((s) => `${s.segmento}: ${miles(s.efectivas)}`).join(' · ')}</p>
      )}
      {equipoAnota && modo !== 'avance' && (
        <div className="campo-acciones">
          <button type="button" className="btn-cta" onClick={() => { setModo('avance'); setFecha(hoy); }}>Registrar avance</button>
        </div>
      )}
      {!soloLectura && !delEquipo && modo !== 'avance' && modo !== 'meta' && (
        <div className="campo-acciones">
          <button type="button" className="btn-ghost" onClick={() => {
            const inicial = { meta: r.meta ? String(r.meta) : '', unidad: r.unidad === 'efectivas' ? '' : r.unidad };
            setModo('meta'); setMeta(inicial.meta); setUnidad(inicial.unidad); setMetaAlAbrir(inicial);
          }}>
            {r.meta ? 'Cambiar meta' : 'Definir meta'}
          </button>
          <button type="button" className="btn-cta" onClick={() => { setModo('avance'); setFecha(hoy); }}>Registrar avance</button>
        </div>
      )}
      {modo === 'avance' && (
        <div
          className="campo-formulario"
          role="group"
          aria-label="Registrar avance de campo"
          // Escape cierra como Cancelar mientras no se haya escrito nada (18 dic).
          onKeyDown={(event) => { if (event.key === 'Escape' && !cifra.trim() && !segmento.trim()) { event.stopPropagation(); setModo(null); } }}
        >
          <label className="field">
            <span>{comoAcumulado ? 'Total a la fecha' : 'Hechas ese día'}</span>
            <input className="input" inputMode="numeric" value={cifra} autoFocus onChange={(e) => setCifra(e.target.value)} />
          </label>
          <AppDateField label="Día" value={fecha} max={hoy} onChange={(v) => setFecha(v ?? hoy)} />
          <label className="field">
            <span>Zona o cuota (opcional)</span>
            <input className="input" value={segmento} onChange={(e) => setSegmento(e.target.value)} />
          </label>
          <label className="campo-modo">
            <input type="checkbox" checked={comoAcumulado} onChange={(e) => setComoAcumulado(e.target.checked)} />
            <span>Es el total acumulado</span>
          </label>
          <span className="campo-formulario-botones">
            <button type="button" className="btn-ghost" onClick={() => setModo(null)}>Cancelar</button>
            <button type="button" className="btn-cta" onClick={registrar} disabled={ocupado} aria-busy={ocupado || undefined}>Anotar</button>
          </span>
        </div>
      )}
      {modo === 'meta' && (
        <div
          className="campo-formulario"
          role="group"
          aria-label="Meta de campo"
          onKeyDown={(event) => { if (event.key === 'Escape' && String(meta).trim() === String(metaAlAbrir.meta).trim() && String(unidad ?? '').trim() === String(metaAlAbrir.unidad ?? '').trim()) { event.stopPropagation(); setModo(null); } }}
        >
          <label className="field">
            <span>Meta</span>
            <input className="input" inputMode="numeric" value={meta} autoFocus onChange={(e) => setMeta(e.target.value)} placeholder="2500" />
          </label>
          <label className="field">
            <span>Unidad (opcional)</span>
            <input className="input" value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="encuestas" />
          </label>
          <span className="campo-formulario-botones">
            <button type="button" className="btn-ghost" onClick={() => setModo(null)}>Cancelar</button>
            <button type="button" className="btn-cta" onClick={definir}>Guardar meta</button>
          </span>
        </div>
      )}
      {error && <p className="hoy-lote-error" role="alert">{error}</p>}
    </section>
  );
}
