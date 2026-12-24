// Editor de «/recordar» (21 dic, dueño: «sigue sin habilitarse un editor
// profesional cuando le doy a recordar»). Se abre sobre el cuadro del chat al
// elegir el comando: para cuándo, a quién y qué le toca a cada persona. El
// cuadro de abajo queda para el saludo. Al enviar, lib/chat-recordar.js lo
// vuelve el mismo texto con piezas que se escribe a mano.
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconActividades, IconCalendario, IconCerrar, IconEntregable, IconAgregar, IconRecordatorio } from '../../lib/icons.js';
import { addDays, fmtCorto } from '../../lib/domain.js';
import { claveDeCosa, itemsDelEditor, MAX_ITEMS_RECORDATORIO, opcionesParaPersona, sumarCosa, vencenEse } from '../../lib/chat-recordar.js';
import { claveDeAvatar } from '../../lib/avatar-pixeles.js';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import IconoPaso from '../proyectos/IconoPaso.jsx';
import Avatar from './Avatar.jsx';
import { Resaltado } from './MenuPiezas.jsx';

export const RECORDAR_VACIO = Object.freeze({ fecha: null, filas: [] });

const DIA = new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'UTC' });
const diaCorto = (iso) => {
  const d = DIA.format(new Date(`${iso}T12:00:00Z`)).replace('.', '');
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} ${Number(iso.slice(8))}`;
};
const esFinDeSemana = (iso) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

// Hoy y los siguientes días hábiles (sin fines de semana ni feriados) hasta
// juntar cinco; el de mañana se llama «Mañana».
function diasCercanos(hoy, feriados) {
  const dias = [{ valor: hoy, etiqueta: 'Hoy' }];
  const manana = addDays(hoy, 1);
  let d = manana;
  for (let i = 0; dias.length < 5 && i < 30; i += 1) {
    if (!esFinDeSemana(d) && !feriados?.has?.(d)) dias.push({ valor: d, etiqueta: d === manana ? 'Mañana' : diaCorto(d) });
    d = addDays(d, 1);
  }
  return dias;
}

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Un buscador en línea: el campo y debajo la lista; flechas, Enter y Esc.
function Buscador({ etiqueta, placeholder, opciones, onElegir, onCerrar, consulta, onConsulta, fila }) {
  const [elegida, setElegida] = useState(0);
  const campo = useRef(null);
  // Entero a la vista: con varias sugerencias arriba, la lista quedaba cortada.
  useEffect(() => { campo.current?.focus(); campo.current?.parentElement.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => { setElegida(0); }, [consulta]);
  return (
    <div className="chat-recordar-buscador">
      <input
        ref={campo}
        className="chat-recordar-buscar"
        type="text"
        aria-label={etiqueta}
        placeholder={placeholder}
        value={consulta}
        onChange={(e) => onConsulta(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (opciones.length) setElegida((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (opciones[elegida]) onElegir(opciones[elegida]);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCerrar();
          }
        }}
        onBlur={(e) => { if (!e.currentTarget.parentElement.contains(e.relatedTarget)) onCerrar(); }}
      />
      {opciones.length > 0
        ? (
          <div className="chat-menu-piezas chat-recordar-opciones" role="listbox" aria-label={etiqueta}>
            {opciones.map((o, i) => (
              <button
                key={o.clave}
                type="button"
                role="option"
                aria-selected={i === elegida}
                onMouseDown={(e) => { e.preventDefault(); onElegir(o); }}
                onMouseEnter={() => setElegida(i)}
              >
                {fila(o, consulta)}
              </button>
            ))}
          </div>
        )
        : <p className="chat-sug-vacio">{consulta ? 'Nada se llama así.' : 'Escribe para buscar.'}</p>}
    </div>
  );
}

export default function EditorRecordatorio({ valor, onCambio, onQuitar, personas = [], proyectos = [], micros = [], hoy, feriados = null }) {
  const { fecha, filas } = valor;
  const [agregando, setAgregando] = useState(null); // 'persona' | personaId
  const [consulta, setConsulta] = useState('');
  const fechaRef = useRef(null);
  const cambiar = (parte) => onCambio({ ...valor, ...parte });
  const abrir = (que) => { setAgregando(que); setConsulta(''); };
  const cerrar = () => { setAgregando(null); setConsulta(''); };

  const dias = useMemo(() => diasCercanos(hoy, feriados), [hoy, feriados]);
  // El servidor guarda hasta MAX_ITEMS_RECORDATORIO: al llegar, no se suma más.
  const lleno = itemsDelEditor(filas) >= MAX_ITEMS_RECORDATORIO;
  const otraFecha = fecha && !dias.some((d) => d.valor === fecha);
  const proyectoDe = (id) => proyectos.find((p) => p.id === id) ?? null;

  // Con fecha: lo que vence ese día y aún no está, para sumarlo de un toque.
  const pendientesDelDia = useMemo(() => {
    const ya = new Set(filas.flatMap((f) => f.cosas.map((c) => `${f.personaId}|${claveDeCosa(c)}`)));
    return vencenEse({ proyectos, micros, fecha, personas }).filter((v) => !ya.has(`${v.personaId}|${claveDeCosa(v)}`));
  }, [proyectos, micros, fecha, personas, filas]);

  const opcionesPersona = useMemo(() => {
    if (agregando !== 'persona') return [];
    const ya = new Set(filas.map((f) => f.personaId));
    return personas.filter((p) => !ya.has(p.id) && sinTildes(p.nombre).includes(sinTildes(consulta).trim()))
      .slice(0, 8).map((p) => ({ clave: p.id, ...p }));
  }, [agregando, filas, personas, consulta]);
  const filaAbierta = agregando && agregando !== 'persona' ? filas.find((f) => f.personaId === agregando) : null;
  const opcionesCosa = useMemo(() => (filaAbierta
    ? opcionesParaPersona({ proyectos, micros, personaId: filaAbierta.personaId, fecha, consulta, ya: filaAbierta.cosas })
      .map((o) => ({ clave: claveDeCosa(o), ...o }))
    : []), [filaAbierta, proyectos, micros, fecha, consulta]);

  const sumarPersona = (p) => {
    cambiar({ filas: [...filas, { personaId: p.id, nombre: p.nombre, cosas: [] }] });
    abrir(p.id); // y enseguida, qué le toca
  };
  const sumarCosaA = (fila, o) => {
    cambiar({ filas: sumarCosa(filas, { personaId: fila.personaId, persona: fila.nombre, ...o }) });
    setConsulta('');
  };
  const quitarCosa = (fila, c) => cambiar({
    filas: filas.map((f) => (f.personaId === fila.personaId ? { ...f, cosas: f.cosas.filter((x) => x !== c) } : f)),
  });
  const quitarPersona = (fila) => { cambiar({ filas: filas.filter((f) => f !== fila) }); if (agregando === fila.personaId) cerrar(); };

  return (
    <section className="chat-recordar" aria-label="Recordatorio">
      <header className="chat-recordar-cabeza">
        <span className="chat-recordatorio-etiqueta"><IconRecordatorio size={14} aria-hidden="true" />Recordatorio</span>
        <button type="button" className="chat-accion" aria-label="Quitar el recordatorio" title="Quitar el recordatorio" onClick={onQuitar}>
          <IconCerrar size={14} aria-hidden="true" />
        </button>
      </header>

      <div className="chat-recordar-fila" role="group" aria-label="Fecha del recordatorio">
        <span className="chat-recordar-rotulo">Para</span>
        <div className="chat-recordar-dias">
          {dias.map((d) => (
            <button key={d.valor} type="button" className="chat-recordar-dia" aria-pressed={fecha === d.valor} onClick={() => cambiar({ fecha: fecha === d.valor ? null : d.valor })}>
              {d.etiqueta}
            </button>
          ))}
          <label className="chat-recordar-dia chat-recordar-otra" data-elegida={otraFecha ? '' : undefined}>
            <IconCalendario size={14} aria-hidden="true" />
            {otraFecha ? fmtCorto(fecha) : 'Otra fecha'}
            <input
              ref={fechaRef}
              type="date"
              value={otraFecha ? fecha : ''}
              min={hoy}
              aria-label="Otra fecha"
              onChange={(e) => cambiar({ fecha: e.target.value || null })}
              onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* sin selector */ } }}
            />
          </label>
        </div>
      </div>

      {/* Con la lista de una persona abierta, lo que vence ya sale primero ahí. */}
      {pendientesDelDia.length > 0 && !lleno && !filaAbierta && (
        <div className="chat-recordar-fila chat-recordar-vencen" role="group" aria-label="Vencen ese día">
          <span className="chat-recordar-rotulo">Vencen</span>
          <div className="chat-recordar-dias">
            {pendientesDelDia.slice(0, 6).map((v) => (
              <button
                key={`${v.personaId}|${claveDeCosa(v)}`}
                type="button"
                className="chat-recordar-sugerida"
                onClick={() => cambiar({ filas: sumarCosa(filas, v) })}
                title={`Recordarle a ${v.persona}: ${v.nombre}`}
              >
                <IconAgregar size={13} aria-hidden="true" />
                <span>{v.nombre}</span>
                <small>{String(v.persona).split(/\s+/)[0]}</small>
              </button>
            ))}
            {pendientesDelDia.length > 1 && (
              <button type="button" className="chat-recordar-sugerida" data-todas="" onClick={() => cambiar({ filas: pendientesDelDia.reduce((acc, v) => sumarCosa(acc, v), filas) })}>
                Todos
              </button>
            )}
          </div>
        </div>
      )}

      {filas.length > 0 && (
        <ul className="chat-recordar-personas" aria-label="Personas">
          {filas.map((f) => (
            <li key={f.personaId}>
              <div className="chat-recordar-persona">
                <Avatar nombre={f.nombre} clave={claveDeAvatar({ autorId: f.personaId })} tamano="chica" />
                <strong>{f.nombre}</strong>
                <span className="chat-recordar-cosas">
                  {f.cosas.map((c) => (
                    <span key={claveDeCosa(c)} className="chat-recordar-cosa" data-clase={c.entregableId ? 'entregable' : c.microId ? 'actividad' : 'proyecto'}>
                      {c.nombre}
                      <button type="button" aria-label={`Quitar ${c.nombre}`} onClick={() => quitarCosa(f, c)}><IconCerrar size={11} aria-hidden="true" /></button>
                    </span>
                  ))}
                  {agregando !== f.personaId && !(lleno && f.cosas.length) && (
                    <button type="button" className="chat-recordar-agregar" onClick={() => abrir(f.personaId)}>
                      <IconAgregar size={13} aria-hidden="true" />{f.cosas.length ? 'Otro' : 'Entregable o actividad'}
                    </button>
                  )}
                </span>
                <button type="button" className="chat-accion chat-recordar-quitar" aria-label={`Quitar a ${f.nombre}`} title={`Quitar a ${f.nombre}`} onClick={() => quitarPersona(f)}>
                  <IconCerrar size={13} aria-hidden="true" />
                </button>
              </div>
              {agregando === f.personaId && (
                <Buscador
                  etiqueta={`Entregable, actividad o proyecto de ${f.nombre}`}
                  placeholder="Busca entregable, actividad o proyecto"
                  opciones={opcionesCosa}
                  consulta={consulta}
                  onConsulta={setConsulta}
                  onElegir={(o) => sumarCosaA(f, o)}
                  onCerrar={cerrar}
                  fila={(o, q) => (
                    <>
                      {o.esProyecto
                        ? <span className="chat-sug-proyecto" aria-hidden="true">{proyectoDe(o.proyectoId) && <IconoProyecto proyecto={proyectoDe(o.proyectoId)} size="grande" />}</span>
                        : o.microId
                          ? <span className="chat-sug-marca" data-clase="actividad" aria-hidden="true">{tipoDeMicro(o.nombre) ? <IconoPaso tipo={tipoDeMicro(o.nombre)} oculto /> : <IconActividades size={15} />}</span>
                          : <span className="chat-sug-marca" data-clase="entregable" aria-hidden="true"><IconEntregable size={15} /></span>}
                      <span className="chat-sug-texto">
                        <span className="chat-sug-nombre"><Resaltado texto={o.nombre} consulta={q} /></span>
                        <small>{o.esProyecto ? 'Proyecto entero' : [o.fecha ? `${o.fecha < hoy ? 'Venció' : 'Vence'} el ${fmtCorto(o.fecha)}` : null, o.proyecto].filter(Boolean).join(', ')}</small>
                      </span>
                    </>
                  )}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {lleno && agregando !== 'persona' ? null : agregando === 'persona'
        ? (
          <Buscador
            etiqueta="Personas"
            placeholder="Busca a una persona"
            opciones={opcionesPersona}
            consulta={consulta}
            onConsulta={setConsulta}
            onElegir={sumarPersona}
            onCerrar={cerrar}
            fila={(o, q) => (
              <>
                <Avatar nombre={o.nombre} clave={claveDeAvatar({ autorId: o.id })} tamano="chica" />
                <span className="chat-sug-texto"><span className="chat-sug-nombre"><Resaltado texto={o.nombre} consulta={q} /></span></span>
              </>
            )}
          />
        )
        : (
          <button type="button" className="chat-recordar-agregar chat-recordar-agregar-persona" onClick={() => abrir('persona')}>
            <IconAgregar size={14} aria-hidden="true" />{filas.length ? 'Otra persona' : 'Agregar persona'}
          </button>
        )}
    </section>
  );
}
