// Mi día › Ausencias: qué días no estará la persona. Coordinación lo confirma
// y recién entonces cambia su horario. Lo avisado se lee; avisar otra es un
// botón.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { useBorrador } from '../../components/useBorrador.js';
import AppDateField from '../../components/AppDateField.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { ausenciasALaVista, problemaDeAusencia, textoAusencia } from '../../lib/ausencias.js';
import { IconAusencia } from '../../lib/icons.js';
import './avisar-ausencia.css';

const ESTADO = {
  pendiente: { tono: 'espera', texto: 'Por confirmar' },
  aceptada: { tono: 'hecho', texto: 'Confirmada' },
  descartada: { tono: 'por-vencer', texto: 'No confirmada' },
};

const VACIO = Object.freeze({ desde: '', hasta: '', motivo: '' });

export default function AvisarAusencia({ data, personaId, accion, hoy }) {
  const { valor: { desde, hasta, motivo }, setValor, borrador, descartar } = useBorrador(`arttracker:borrador-ausencia:${personaId}`, VACIO, { campos: ['desde', 'hasta', 'motivo'] });
  const poner = (cambio) => setValor((v) => ({ ...v, ...cambio }));
  const [abierto, setAbierto] = useState(Boolean(borrador));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const suyas = ausenciasALaVista(data, personaId, hoy);
  const cerrar = () => { setAbierto(false); descartar(); setError(''); };
  const correr = async (op, args) => {
    setOcupado(true);
    setError('');
    const r = await accion([{ op, args }], { personaId });
    setOcupado(false);
    if (!r?.ok) setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.');
    return Boolean(r?.ok);
  };
  const rango = { desde, hasta: hasta || desde };
  const problema = desde ? problemaDeAusencia(data, personaId, rango, hoy) : null;
  const enviar = async (e) => {
    e.preventDefault();
    if (!desde || problema || ocupado) return;
    if (await correr('equipo.avisar_ausencia', { ...rango, ...(motivo.trim() ? { motivo: motivo.trim() } : {}) })) cerrar();
  };
  return (
    <section className="panel hoy-principal ausencias" aria-labelledby="ausencias-titulo">
      <div className="ausencias-cabeza">
        <h2 id="ausencias-titulo" className="hoy-grupo-titulo">Ausencias</h2>
        {!abierto && <Button label="Avisar una ausencia" variant="secondary" size="sm" icon={<IconAusencia aria-hidden="true" />} onClick={() => setAbierto(true)} />}
      </div>
      {suyas.length > 0 && (
        <ul>
          {suyas.map((a) => (
            <li key={a.pedidoId}>
              <span><strong className="tnum">{textoAusencia(a)}</strong>{a.respuesta && <small>{a.respuesta}</small>}</span>
              <MarcaEstado tono={ESTADO[a.estado]?.tono}>{ESTADO[a.estado]?.texto}</MarcaEstado>
              {a.estado === 'pendiente' && <Button label="Retirar" aria-label={`Retirar el aviso: ${textoAusencia(a)}`} variant="ghost" size="sm" isDisabled={ocupado} onClick={() => correr('equipo.retirar_pedido', { pedidoId: a.pedidoId })} />}
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <form className="ausencias-form se-arma" aria-label="Avisar una ausencia" onSubmit={enviar}>
          <AvisoBorrador borrador={borrador} />
          <div className="ausencias-fechas">
            <AppDateField label="Primer día" value={desde} min={hoy} onChange={(v) => poner({ desde: v ?? '', ...(hasta && v && hasta < v ? { hasta: '' } : {}) })} />
            <AppDateField label="Último día" value={hasta || desde} min={desde || hoy} onChange={(v) => poner({ hasta: v ?? '' })} />
          </div>
          <TextInput label="Motivo (opcional)" description="Solo lo lee coordinación" value={motivo} onChange={(v) => poner({ motivo: v })} maxLength={120} />
          {problema && <p className="acciones-equipo-aviso" role="alert">{problema}</p>}
          <div className="ausencias-botones">
            <Button label="Cancelar" type="button" variant="ghost" isDisabled={ocupado} onClick={cerrar} />
            <Button label="Enviar" type="submit" variant="primary" isLoading={ocupado} isDisabled={ocupado || !desde || Boolean(problema)} />
          </div>
        </form>
      )}
      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
    </section>
  );
}
