import { useMemo, useState } from 'react';
import { Dialog } from './DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import AppDialogHeader from './AppDialogHeader.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { anotar, operacionesMarcadas } from '../lib/operaciones/anotador.js';
import { aplicarLote } from '../lib/operaciones/index.js';
import { proyectoOperativo } from '../lib/project-lifecycle.js';
import { fmtCorto } from '../lib/domain.js';
import './pegar-y-anotar.css';

// Notas › «Pegar correo o notas» (anotador inteligente, dic 2026). Se pega un
// correo, las notas de una reunión o el reporte del día; el anotador de
// operaciones (lib/operaciones/anotador.js, por reglas y sin IA) propone qué
// hacer y aquí se ve «esto voy a hacer» antes de aplicar. Nada se guarda
// hasta «Aplicar»; lo aplicado va en un solo paso y se puede deshacer.

const TIPOS = [
  { id: 'correo', label: 'Correo', ayuda: 'Pega el correo completo: se quitan cabeceras, saludo, firma y lo citado.' },
  { id: 'reunion', label: 'Reunión', ayuda: 'Pega las notas o el acta: cada acuerdo puede ir al plan.' },
  { id: 'reporte', label: 'Reporte del día', ayuda: 'Pega tu reporte con un encabezado por proyecto.' },
];

const CONFIANZA = { alta: 'Seguro', media: 'Revisar' };

// Las líneas del cambio vienen del diff («campo: antes → después»). Aquí se
// dejan legibles: fechas cortas, sin campos internos ni valores en JSON.
const CAMPOS_INTERNOS = /^(realizacion|origen|id|.*Id|.*Ids|creado.*|actualizado.*)$/;
const fechas = (t) => String(t).replace(/\b(\d{4}-\d{2}-\d{2})(?:T[\d:.]+Z)?\b/g, (_, f) => fmtCorto(f));
export function lineaLegible(linea) {
  const m = String(linea).match(/^(.*?)\s\((.*)\)$/);
  if (!m) return fechas(linea);
  const detalles = m[2].split('; ').filter((d) => {
    const campo = d.split(':')[0].trim();
    return !CAMPOS_INTERNOS.test(campo) && !/[{[]/.test(d);
  });
  return fechas(detalles.length ? `${m[1]} (${detalles.join('; ')})` : m[1]);
}
const resumenLegible = (t) => fechas(String(t).replace(/(\d+) nota\(s\)/, (_, n) => `${n} ${n === '1' ? 'nota' : 'notas'}`));

function textoDeSenal(s, proyectos) {
  const proyecto = proyectos.find((p) => p.id === s.proyectoId)?.nombre;
  const donde = proyecto ? `, ${proyecto}` : '';
  if (s.tipo === 'avance_campo') {
    const cuanto = s.meta ? `${s.hechas} de ${s.meta} (${s.porcentaje} %)` : `${s.porcentaje} %`;
    return `Avance de campo${s.segmento ? ` en ${s.segmento}` : ''}: ${s.cubierta ? 'cuota cubierta' : cuanto}${donde}`;
  }
  if (s.tipo === 'ronda') return `Ronda ${s.numero} ${s.cierre ? 'terminada' : 'en marcha'}, sin una actividad que la represente${donde}`;
  if (s.tipo === 'conformidad') return `Conformidad del cliente${donde}`;
  return `${s.texto ?? s.tipo}${donde}`;
}

export default function PegarYAnotar({ data, mutate, onCerrar, proyectoInicial = '', restoreFocusRef }) {
  const toast = useToast();
  const [tipo, setTipo] = useState('correo');
  const [texto, setTexto] = useState('');
  const [proyectoId, setProyectoId] = useState(proyectoInicial ?? '');
  const [resultado, setResultado] = useState(null);
  const [marcadas, setMarcadas] = useState(new Set());
  const [error, setError] = useState(null);

  const proyectos = useMemo(() => (data.proyectos ?? []).filter(proyectoOperativo), [data.proyectos]);
  const ayuda = TIPOS.find((t) => t.id === tipo)?.ayuda;
  const lineasPegadas = texto.split('\n').filter((linea) => linea.trim()).length;

  const revisar = () => {
    const r = anotar(data, { texto, tipo, proyectoId: proyectoId || null });
    setResultado(r);
    setMarcadas(new Set(r.propuestas.filter((p) => p.marcada).map((p) => p.id)));
    setError(null);
  };

  const alternar = (propuesta) => setMarcadas((actual) => {
    const nuevo = new Set(actual);
    if (nuevo.has(propuesta.id)) {
      nuevo.delete(propuesta.id);
      // Lo que acompaña a esta propuesta no tiene sentido sin ella.
      for (const p of resultado.propuestas) if (p.depende === propuesta.id) nuevo.delete(p.id);
    } else {
      nuevo.add(propuesta.id);
      if (propuesta.depende) nuevo.add(propuesta.depende);
    }
    return nuevo;
  });

  const pedidos = resultado ? operacionesMarcadas(resultado.propuestas, [...marcadas]) : [];

  const aplicarMarcadas = () => {
    const ctx = { canal: 'anotador' };
    const prueba = aplicarLote(data, pedidos, ctx);
    if (!prueba.ok) {
      setError(`No se pudo aplicar: ${prueba.errores?.join('; ') || 'los datos cambiaron mientras revisabas'}. Vuelve a revisar.`);
      return;
    }
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: (d) => {
        const r = aplicarLote(d, pedidos, ctx);
        return r.ok ? r.datos : d;
      },
      mensaje: pedidos.length === 1 ? 'Se aplicó 1 cambio' : `Se aplicaron ${pedidos.length} cambios`,
      uniqueID: 'pegar-y-anotar',
    });
    onCerrar();
  };

  const nombreProyecto = (id) => proyectos.find((p) => p.id === id)?.nombre ?? data.proyectos?.find((p) => p.id === id)?.nombre;

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title="Pegar correo o notas"
        subtitle={resultado ? 'Cambios propuestos: marca los que quieres aplicar' : 'Pega el texto y revisa lo que propone antes de guardar'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo pegar-anotar">
        {!resultado ? (
          <>
            <div className="registro-tipos" role="radiogroup" aria-label="Qué vas a pegar">
              {TIPOS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={tipo === t.id}
                  className={`registro-tipo ${tipo === t.id ? 'is-activo' : ''}`}
                  onClick={() => setTipo(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="field">
              <span>Texto</span>
              <textarea
                className="input pegar-anotar-texto"
                value={texto}
                rows={10}
                placeholder={ayuda}
                aria-describedby={lineasPegadas > 0 ? 'pegar-anotar-ayuda' : undefined}
                onChange={(event) => setTexto(event.target.value)}
              />
            </label>
            {/* La ayuda del tipo sigue a la vista después de pegar (el
                placeholder se va con la primera letra), con cuánto se pegó. */}
            {lineasPegadas > 0 && (
              <p className="pegar-anotar-pie" id="pegar-anotar-ayuda">
                <span>{ayuda}</span>
                <span className="pegar-anotar-cuenta tnum">{lineasPegadas} {lineasPegadas === 1 ? 'línea' : 'líneas'}</span>
              </p>
            )}
            <label className="field">
              {/* Mismo rótulo que Escribir nota (18 dic); «Deducirlo del texto» ya dice qué pasa si no se elige. */}
              <span>{tipo === 'reporte' ? 'Proyecto (el reporte puede traer varios)' : 'Proyecto, si el texto no lo dice'}</span>
              <select className="input" value={proyectoId} onChange={(event) => setProyectoId(event.target.value)}>
                <option value="">Deducirlo del texto</option>
                {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>
            <div className="dialog-actions">
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
              <Button label="Ver qué haría" variant="primary" isDisabled={!texto.trim()} title={texto.trim() ? undefined : 'Pega primero el correo'} onClick={revisar} />
            </div>
          </>
        ) : (
          <>
            {resultado.desdeEnvio && (
              <p className="pegar-anotar-pie">
                <span>"El lunes", "mañana" y otras fechas así se leyeron desde el {fmtCorto(resultado.fecha)}, el día en que se envió el correo.</span>
              </p>
            )}
            {resultado.propuestas.length === 0 ? (
              <p className="pegar-anotar-vacio">
                No encontré nada que llevar al plan o a las notas. Prueba con otro tipo o elige el proyecto.
              </p>
            ) : (
              <ul className="pegar-anotar-lista" aria-label="Cambios propuestos">
                {resultado.propuestas.map((p) => (
                  <li key={p.id} className={`pegar-anotar-fila ${p.depende ? 'es-acompana' : ''}`}>
                    <label className="pegar-anotar-marca">
                      <input type="checkbox" checked={marcadas.has(p.id)} onChange={() => alternar(p)} />
                      <span className="pegar-anotar-dato">
                        <strong>{resumenLegible(p.resumen)}</strong>
                        {p.lineas?.length > 0 && (
                          <span className="pegar-anotar-lineas">{p.lineas.map(lineaLegible).join(', ')}</span>
                        )}
                        <small>
                          {[CONFIANZA[p.confianza], nombreProyecto(p.proyectoId), p.depende ? 'Va junto con el cambio de arriba' : p.razon && fechas(p.razon)].filter(Boolean).join(', ')}
                        </small>
                        {p.linea && <q className="pegar-anotar-fuente">{p.linea}</q>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {resultado.senales.length > 0 && (
              <section className="pegar-anotar-aparte" aria-label="Lo que leí y no cambia el plan">
                <h3>También leí (no cambia nada)</h3>
                <ul>{resultado.senales.map((s, i) => <li key={i}>{textoDeSenal(s, data.proyectos ?? [])}</li>)}</ul>
              </section>
            )}
            {resultado.sinProyecto.length > 0 && (
              <section className="pegar-anotar-aparte" aria-label="Líneas sin proyecto">
                <h3>Sin proyecto reconocido</h3>
                <ul>{resultado.sinProyecto.map((l, i) => <li key={i}>{l}</li>)}</ul>
              </section>
            )}
            {error && <p className="pegar-anotar-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <Button label="Volver al texto" variant="ghost" onClick={() => setResultado(null)} />
              <span className="dialog-actions-espacio" />
              <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
              <Button
                label={pedidos.length ? `Aplicar ${pedidos.length} ${pedidos.length === 1 ? 'cambio' : 'cambios'}` : 'Aplicar'}
                variant="primary"
                isDisabled={!pedidos.length}
                onClick={aplicarMarcadas}
              />
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
