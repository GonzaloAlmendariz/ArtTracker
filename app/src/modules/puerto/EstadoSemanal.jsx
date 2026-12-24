// Estado semanal (tanda 6 del plan del equipo): una línea por estudio con su
// salud, lo que se entrega, lo que cambió en la semana y lo trabado, para la reunión de estatus.
// El día y la hora de la reunión se configuran en Ajustes del espacio (lib/
// estado-semanal.js). Solo lee; cada fila abre su proyecto.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { Avatar, Cifras, EmptyState, ViewRegion, ViewSwitch } from '../../components/ui.jsx';
import AvisoDiaDeReunion from '../../components/AvisoDiaDeReunion.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import PasoDePeriodo from '../../components/PasoDePeriodo.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { estadoSemanal, estadoSemanalEnTexto } from '../../lib/estado-semanal.js';
import { RESPUESTA_SEMANA_LABEL } from '../../lib/pregunta-semanal.js';
import { IconCopiar, IconResponder, IconSecEsperas } from '../../lib/icons.js';
import { useIrA } from '../../app/ir-a.jsx';
import { useChat } from '../chat/chat-contexto.jsx';
import './estado-semanal.css';

const Mas = ({ n, uno, varios }) => (n > 0 ? <li className="semanal-mas">y {n} {n === 1 ? uno : varios}</li> : null);

function FilaEstudio({ fila, anterior, conTrabado, personaDe, onAbrir, onEntrega }) {
  return (
    <li className="semanal-fila">
      <button type="button" className="semanal-fila-cabeza" onClick={onAbrir} title={`Abrir ${fila.nombre}`}>
        <ProyectoIdentidad proyecto={fila} size="micro" mostrarCodigo={false} />
        {/* De una semana pasada no se guarda el estado: solo lo que cambió. */}
        {!anterior && <span className="semanal-salud" data-tono={fila.salud.tono}>{fila.salud.texto}</span>}
      </button>
      {!anterior && <div className="semanal-bloque" data-vacio={!fila.entregas.length || undefined}>
        <h4 className="micro-label">Se entrega</h4>
        {fila.entregas.length ? (
          <ul className="semanal-entregas">
            {fila.entregas.map((e) => (
              <li key={e.id}>
                <button type="button" className="fila-tinte" onClick={() => onEntrega(e.id)}>
                  <span className="semanal-dia tnum" data-vencida={e.vencida || undefined}>{e.dia}</span>
                  <span>{e.nombre}{e.enRevision && ' '}{e.enRevision && <MarcaEstado tono="revision" className="semanal-en-revision">En revisión</MarcaEstado>}</span>
                  <span className="semanal-quien">{e.responsableIds.map(personaDe).filter(Boolean).slice(0, 2).map((p) => <Avatar key={p.id} resp={p} title={p.nombre} />)}</span>
                </button>
              </li>
            ))}
            <Mas n={fila.entregasMas} uno="entrega más" varios="entregas más" />
          </ul>
        ) : <p className="semanal-nada">Sin entregas</p>}
      </div>}
      <div className="semanal-bloque" data-vacio={!fila.cambios.length || undefined}>
        <h4 className="micro-label">Cambió en la semana</h4>
        {fila.cambios.length ? (
          <ul>
            {fila.cambios.map((c) => <li key={c}>{c}</li>)}
            <Mas n={fila.cambiosMas} uno="cambio más" varios="cambios más" />
          </ul>
        ) : <p className="semanal-nada">Sin cambios</p>}
      </div>
      {/* La columna sale solo si algún estudio tiene algo trabado. */}
      {conTrabado && (
        <div className="semanal-bloque" data-vacio={!fila.trabado.length || undefined}>
          {fila.trabado.length > 0 && <>
            <h4 className="semanal-salud" data-tono="atento"><IconSecEsperas aria-hidden="true" />En espera</h4>
            <ul>
              {fila.trabado.map((t) => <li key={t}>{t}</li>)}
              <Mas n={fila.trabadoMas} uno="más" varios="más" />
            </ul>
          </>}
        </div>
      )}
      {fila.equipo?.respuestas.length > 0 && <RespuestasEquipo equipo={fila.equipo} />}
    </li>
  );
}

// Lo que contó el equipo en la pregunta semanal (tanda 12): una línea por
// persona, con su respuesta como marca de tono y palabra. A quien tiene dudas
// o está trabado se le responde desde aquí, por su chat directo (17 dic).
function RespuestasEquipo({ equipo }) {
  const chat = useChat();
  const irA = useIrA();
  const canalDe = (personaId) => chat?.estado?.personas?.find((p) => p.id === personaId)?.canal ?? null;
  const responder = (canal) => {
    if (chat.caben > 0) chat.abrir(canal);
    else irA(`/equipo/chat?canal=${encodeURIComponent(canal)}`);
  };
  return (
    <div className="semanal-bloque semanal-equipo">
      <h4 className="micro-label">Estado según el equipo</h4>
      {equipo.respuestas.length ? (
        <ul>
          {equipo.respuestas.map((r) => {
            const canal = r.estado !== 'bien' ? canalDe(r.personaId) : null;
            return (
              <li key={r.personaId}>
                <span className="semanal-salud" data-tono={r.estado === 'bien' ? 'bien' : 'atento'}>{RESPUESTA_SEMANA_LABEL[r.estado]}</span>
                <span className="semanal-equipo-texto"><strong>{r.nombre}</strong>{r.nota ? `: ${r.nota}` : ''}</span>
                {canal && (
                  <Button
                    className="con-cuerpo semanal-responder"
                    label="Responder"
                    aria-label={`Responder a ${r.nombre} por el chat`}
                    variant="ghost"
                    size="sm"
                    icon={<IconResponder aria-hidden="true" />}
                    onClick={() => responder(canal)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="semanal-nada">Nadie respondió todavía</p>}
      {equipo.faltan.length > 0 && equipo.respuestas.length > 0 && <p className="semanal-nada">Sin responder: {equipo.faltan.join(', ')}</p>}
    </div>
  );
}

export default function EstadoSemanal({ data, abrirProyecto }) {
  const toast = useToast();
  const [tipo, setTipo] = useState('todos');
  const [anterior, setAnterior] = useState(false);
  const estado = useMemo(() => estadoSemanal(data, { tipoCliente: tipo === 'todos' ? null : tipo, anterior }), [data, tipo, anterior]);
  const sinRespuestas = estado.filas.some((f) => f.equipo) && estado.filas.every((f) => !f.equipo?.respuestas.length);
  const irA = useIrA();
  const conTrabado = !estado.anterior && estado.trabados > 0;
  const personaDe = (id) => data.responsables.find((p) => p.id === id);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(estadoSemanalEnTexto(estado));
      toast({ body: 'Estado semanal copiado', uniqueID: 'estado-semanal' });
    } catch {
      toast({ body: 'No se pudo copiar', uniqueID: 'estado-semanal' });
    }
  };
  return (
    <ViewRegion
      className="semanal"
      title={estado.titulo}
      description={[
        estado.pregunta?.texto ? `${estado.pregunta.texto}.` : null,
        // Una vez para todos y no en cada estudio (18 dic).
        sinRespuestas ? (estado.anterior ? 'Sin respuestas del equipo.' : 'Nadie del equipo respondió todavía.') : null,
      ].filter(Boolean).join(' ') || undefined}
      meta={<Cifras items={[
        estado.filas.length > 0 && { valor: estado.filas.length, etiqueta: estado.filas.length === 1 ? 'estudio' : 'estudios' },
        conTrabado && { valor: estado.trabados, etiqueta: 'en espera' },
      ].filter(Boolean)} />}
      actions={(
        <>
          {(estado.hayAnterior || anterior) && (
            <Button label={anterior ? 'Semana actual' : 'Semana anterior'} variant="secondary" size="sm" onClick={() => setAnterior((v) => !v)} />
          )}
          {estado.tipos.length > 1 && (
            <ViewSwitch
              label="Tipo de cliente"
              value={tipo}
              onChange={setTipo}
              options={[{ id: 'todos', label: 'Todos' }, ...estado.tipos.map((t) => ({ id: t.id, label: t.nombre }))]}
            />
          )}
          <Button label="Copiar para el acta" variant="secondary" size="sm" icon={<IconCopiar aria-hidden="true" />}
            isDisabled={!estado.filas.length} onClick={copiar} />
        </>
      )}
    >
      {!estado.anterior && <AvisoDiaDeReunion reunion={estado.reunion} />}
      <PasoDePeriodo raiz=".view-region.semanal" piezas=".semanal-tabla" titulo=".semanal h2" vista="semana" periodo={estado.reunion.fecha} />
      {estado.filas.length ? (
        <div className="semanal-tabla" data-trabado={conTrabado || undefined} data-anterior={estado.anterior || undefined}>
          <div className="semanal-fila semanal-titulos" aria-hidden="true">
            <span>Proyecto</span>{!estado.anterior && <span>Se entrega</span>}<span>{estado.anterior ? `Cambió del ${fmtCorto(estado.desde)} al ${fmtCorto(estado.reunion.fecha)}` : `Cambió desde el ${fmtCorto(estado.desde)}`}</span>{conTrabado && <span>En espera</span>}
          </div>
          <ul className="semanal-lista">
            {estado.filas.map((fila) => (
              <FilaEstudio key={fila.proyectoId} fila={fila} anterior={estado.anterior} conTrabado={conTrabado} personaDe={personaDe}
                onAbrir={() => abrirProyecto?.(fila.proyectoId)}
                onEntrega={(id) => irA(`/proyectos/${encodeURIComponent(fila.proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(id)}`)} />
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState Icon={IconSecEsperas} variant="compact" title="Sin estudios en curso" />
      )}
    </ViewRegion>
  );
}
