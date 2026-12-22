// Estado semanal (tanda 6 del plan del equipo): una línea por estudio con su
// salud, lo que cambió en la semana y lo trabado, para la reunión de estatus.
// El día y la hora de la reunión se configuran en Ajustes del espacio (lib/
// estado-semanal.js). Solo lee; cada fila abre su proyecto.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { Cifras, EmptyState, ViewRegion, ViewSwitch } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { estadoSemanal, estadoSemanalEnTexto } from '../../lib/estado-semanal.js';
import { RESPUESTA_SEMANA_LABEL } from '../../lib/pregunta-semanal.js';
import { IconCopiar, IconResponder, IconSecEsperas } from '../../lib/icons.js';
import { useIrA } from '../../app/ir-a.jsx';
import { useChat } from '../chat/chat-contexto.jsx';
import './estado-semanal.css';

function FilaEstudio({ fila, onAbrir }) {
  return (
    <li className="semanal-fila">
      <button type="button" className="semanal-fila-cabeza" onClick={onAbrir} title={`Abrir ${fila.nombre}`}>
        <ProyectoIdentidad proyecto={fila} size="micro" mostrarCodigo={false} />
        <span className="semanal-salud" data-tono={fila.salud.tono}>{fila.salud.texto}</span>
      </button>
      <div className="semanal-bloque">
        <h4 className="micro-label">Cambió en la semana</h4>
        {fila.cambios.length ? (
          <ul>
            {fila.cambios.map((c) => <li key={c}>{c}</li>)}
            {fila.cambiosMas > 0 && <li className="semanal-mas">y {fila.cambiosMas} {fila.cambiosMas === 1 ? 'cambio más' : 'cambios más'}</li>}
          </ul>
        ) : <p className="semanal-nada">Sin cambios</p>}
      </div>
      {/* «Trabado: Nada trabado» y «Nadie respondió todavía» se repetían en
          cada estudio (18 dic): los bloques aparecen cuando tienen algo. */}
      {fila.trabado.length > 0 && (
      <div className="semanal-bloque" data-trabado>
        <h4 className="semanal-salud" data-tono="atento"><IconSecEsperas aria-hidden="true" />Trabado</h4>
        <ul>
          {fila.trabado.map((t) => <li key={t}>{t}</li>)}
          {fila.trabadoMas > 0 && <li className="semanal-mas">y {fila.trabadoMas} más</li>}
        </ul>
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
  const estado = useMemo(() => estadoSemanal(data, { tipoCliente: tipo === 'todos' ? null : tipo }), [data, tipo]);
  const sinRespuestas = estado.filas.some((f) => f.equipo) && estado.filas.every((f) => !f.equipo?.respuestas.length);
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
        estado.pregunta?.texto ? `${estado.periodo}. ${estado.pregunta.texto}.` : `${estado.periodo}.`,
        // Una vez para todos y no en cada estudio (18 dic).
        sinRespuestas ? 'Nadie del equipo respondió todavía.' : null,
      ].filter(Boolean).join(' ')}
      meta={<Cifras items={[
        estado.filas.length > 0 && { valor: estado.filas.length, etiqueta: estado.filas.length === 1 ? 'estudio' : 'estudios' },
        estado.trabados > 0 && { valor: estado.trabados, etiqueta: 'con algo trabado' },
      ].filter(Boolean)} />}
      actions={(
        <>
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
      {estado.filas.length ? (
        <ul className="semanal-lista">
          {estado.filas.map((fila) => <FilaEstudio key={fila.proyectoId} fila={fila} onAbrir={() => abrirProyecto?.(fila.proyectoId)} />)}
        </ul>
      ) : (
        <EmptyState Icon={IconSecEsperas} variant="compact" title="No hay estudios en curso" description="Cuando un estudio esté en curso, aparece aquí con lo de su semana." />
      )}
    </ViewRegion>
  );
}
