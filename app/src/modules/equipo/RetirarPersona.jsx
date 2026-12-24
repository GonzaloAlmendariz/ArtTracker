// Retirar a alguien que todavía tiene trabajo: se pasa por proyecto y, cuando
// no queda nada a su nombre, se puede retirar.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Avatar } from '../../components/ui.jsx';
import { contar, hoyISO, RESPONSABILIDAD_LABEL } from '../../lib/domain.js';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { IconBitacora, IconCalendario, IconHecha } from '../../lib/icons.js';
import { nombreCorto, responsablesActivos } from '../../lib/team-management.js';
import { libresEstaSemana, pasarOtros, pasarProyecto, sugeridaParaRecibir, trabajoPorPasar } from '../../lib/relevo-persona.js';
import './retirar-persona.css';

const enLista = (partes) => partes.filter(Boolean).join(', ');

const cifra = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const conCarga = (nombre, n) => {
  if (n === undefined) return nombre;
  if (n === 0) return `${nombre}, completa`;
  return n > 0 ? `${nombre}, ${cifra.format(n)} ${n === 1 ? 'día libre' : 'días libres'}` : `${nombre}, ${cifra.format(-n)} de más`;
};

function Fila({ icono, nombre, detalle, candidatos, libres, corto, sugerida, recibio, onPasar, onDeshacer }) {
  const [elegida, setElegida] = useState(sugerida);
  return (
    <li data-hecha={recibio ? '' : undefined}>
      <span className="ret-icono">{icono}</span>
      <div className="ret-que"><strong>{nombre}</strong><small>{detalle}</small></div>
      {recibio
        ? <span className="ret-paso"><IconHecha aria-hidden="true" /><Avatar resp={recibio} title="" />{recibio.nombre}{onDeshacer && <Button label="Deshacer" aria-label={`Deshacer ${nombre}`} variant="ghost" size="sm" onClick={onDeshacer} />}</span>
        : (
          <span className="ret-elegir">
            <Selector label={`Quién recibe ${nombre}`} isLabelHidden size="sm" placeholder="Elige a una persona" options={candidatos.map((p) => ({ value: p.id, label: conCarga(corto(p), libres.get(p.id)) }))} value={elegida} onChange={setElegida} />
            <Button label="Pasar" aria-label={`Pasar ${nombre}`} variant="secondary" size="sm" isDisabled={!elegida} onClick={() => onPasar(elegida)} />
          </span>
        )}
    </li>
  );
}

export default function RetirarPersona({ data, persona, yoId, mutate, irA, onRetirar, onCerrar }) {
  // La lista de cuando se abrió: lo que ya pasó se queda a la vista, con quién lo recibió.
  const [alAbrir] = useState(() => trabajoPorPasar(data, persona.id));
  const [pasos, setPasos] = useState({}); // clave → { a, deshacer }
  const ahora = trabajoPorPasar(data, persona.id);
  const activas = responsablesActivos(data).filter((p) => p.id !== persona.id);
  const quien = (id) => data.responsables.find((p) => p.id === id) ?? null;
  const libres = libresEstaSemana(data);
  const quedan = new Set(ahora.proyectos.map((x) => x.proyecto.id));
  const hayOtros = (t) => t.otros.agenda + t.otros.oportunidades + t.otros.seguimientos > 0;
  // Coordinar puede pasar a quien está viendo; lo demás se sugiere al equipo.
  const sugerida = (candidatos, funciones) => {
    const sinMi = candidatos.filter((p) => funciones.includes('coordina') || p.id !== yoId);
    return sugeridaParaRecibir(sinMi.length ? sinMi : candidatos, libres)?.id ?? null;
  };
  // El aviso con "Deshacer" quedaría detrás del diálogo: va en la misma fila.
  const pasar = (clave, a, cambio) => {
    const { aplicar, deshacer } = cambioDeshacible(cambio);
    mutate(aplicar);
    setPasos((x) => ({ ...x, [clave]: { a, deshacer } }));
  };
  const deshacer = (clave) => pasos[clave] && (() => mutate(pasos[clave].deshacer));
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-medium)">
      <AppDialogHeader title={`Pasar el trabajo de ${persona.nombre}`} subtitle="Antes de retirar del equipo" onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo">
        <ul className="ret-lista">
          {alAbrir.proyectos.map(({ proyecto, funciones, actividades, entregas, candidatos }) => (
            <Fila
              key={proyecto.id}
              icono={<IconoProyecto proyecto={proyecto} />}
              nombre={proyecto.nombre}
              detalle={enLista([funciones.map((f) => RESPONSABILIDAD_LABEL[f] ?? f).join(', '), actividades && contar(actividades, 'actividad', 'actividades'), entregas && contar(entregas, 'entrega', 'entregas')])}
              libres={libres}
              corto={(p) => nombreCorto(p, data.responsables)}
              candidatos={candidatos}
              sugerida={sugerida(candidatos, funciones)}
              recibio={quedan.has(proyecto.id) ? null : quien(pasos[proyecto.id]?.a) ?? persona}
              onPasar={(a) => pasar(proyecto.id, a, pasarProyecto({ proyectoId: proyecto.id, de: persona.id, a, fecha: hoyISO() }))}
              onDeshacer={deshacer(proyecto.id)}
            />
          ))}
          {hayOtros(alAbrir) && (
            <Fila
              icono={<IconCalendario aria-hidden="true" />}
              nombre="Agenda y seguimientos"
              detalle={enLista([
                alAbrir.otros.agenda && contar(alAbrir.otros.agenda, 'evento', 'eventos'),
                alAbrir.otros.oportunidades && contar(alAbrir.otros.oportunidades, 'oportunidad', 'oportunidades'),
                alAbrir.otros.seguimientos && contar(alAbrir.otros.seguimientos, 'seguimiento', 'seguimientos'),
              ])}
              libres={libres}
              corto={(p) => nombreCorto(p, data.responsables)}
              candidatos={activas}
              sugerida={sugerida(activas, [])}
              recibio={hayOtros(ahora) ? null : quien(pasos.otros?.a) ?? persona}
              onPasar={(a) => pasar('otros', a, pasarOtros({ de: persona.id, a }))}
              onDeshacer={deshacer('otros')}
            />
          )}
          {ahora.notas.map((n) => (
            <li key={`${n.entradaId}:${n.etiqueta}`}>
              <span className="ret-icono"><IconBitacora aria-hidden="true" /></span>
              <div className="ret-que"><strong>{n.etiqueta}</strong><small>Pendiente de una nota</small></div>
              <span className="ret-elegir"><Button label="Abrir la nota" variant="secondary" size="sm" onClick={() => irA(`/gestion-area/bitacora?entrada=${encodeURIComponent(n.entradaId)}`)} /></span>
            </li>
          ))}
        </ul>
        <div className="dialog-actions">
          <Button label="Cerrar" variant="ghost" onClick={onCerrar} />
          <Button label="Retirar del equipo" variant="primary" isDisabled={ahora.total > 0} onClick={onRetirar} />
        </div>
      </div>
    </Dialog>
  );
}
