// Cambiar quién hace qué en un proyecto. Se abre con el lápiz, desde Equipo ›
// Funciones y desde el proyecto. Una función por fila: quién la tiene, quitar y
// agregar. Las personas para elegir salen debajo de su función, sin otro globo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { cargaAlRecibir } from '../lib/carga-al-recibir.js';
import { colorPintado } from '../lib/colorProyecto.js';
import { asignacionesDe, contar, fmtCorto, hoyISO, RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO } from '../lib/domain.js';
import {
  cambiarFunciones, candidatosDeFuncion, claveFuncion, DETALLE_FUNCION, FUNCIONES_CON_HERRAMIENTA, herramientaLimpia, vecesConFuncion,
} from '../lib/funciones-equipo.js';
import { agruparPendientes, devolverPendientes, pasarPendientes, pendientesDelRelevo } from '../lib/funciones-plan.js';
import { IconAgregar, IconCerrar, IconDesplegar, IconHerramienta, IconPasaA } from '../lib/icons.js';
import { useConSalida } from '../lib/use-con-salida.js';
import { useMontadoAlSalir } from '../lib/use-montado-al-salir.js';
import AppDialogHeader from './AppDialogHeader.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { Dialog } from './DialogoFormulario.jsx';
import MedidorCarga from './MedidorCarga.jsx';
import Reacomodo from './Reacomodo.jsx';
import { Avatar, IconButton } from './ui.jsx';
import './funciones.css';

// Guarda quién tiene cada función y pasa los pendientes elegidos, con Deshacer.
export function guardarFunciones({ toast, mutate, data, proyecto, antes, despues, pasan = [], cuantos = 0, mensaje = `Funciones de ${proyecto.nombre} guardadas` }) {
  const proyectoId = proyecto.id;
  const quien = (id) => data.responsables.find((p) => p.id === id)?.nombre;
  const funciones = cambiarFunciones({ proyectoId, antes, despues, fecha: hoyISO() });
  // Si el proyecto cambió después de guardar, deshacer revierte solo las
  // funciones y lo que se pasó, y conserva lo demás.
  const sinFunciones = cambiarFunciones({ proyectoId, antes: despues, despues: antes, fecha: hoyISO() });
  aplicarConDeshacer({
    toast,
    mutate,
    cambio: (d) => pasarPendientes({ proyectoId, relevos: pasan })(funciones(d)),
    siCambioDespues: (d) => sinFunciones(devolverPendientes({ proyectoId, relevos: pasan, previo: data })(d)),
    mensaje: cuantos ? `Funciones guardadas. ${cuantos === 1 ? '1 pendiente pasó' : `${cuantos} pendientes pasaron`} a ${[...new Set(pasan.map((r) => quien(r.a)))].join(' y ')}` : mensaje,
    uniqueID: 'funciones-proyecto',
  });
}

export default function EditorFunciones({ data, proyecto, mutate, funcion = null, onCerrar }) {
  const toast = useToast();
  const listaRef = useRef(null);
  // Lo que había al abrir: contra eso se calcula qué se cambió.
  const [antes] = useState(() => asignacionesDe(data, proyecto.id));
  const [borrador, setBorrador] = useState(antes);
  const [abierta, setAbierta] = useState(funcion);
  const [herramienta, setHerramienta] = useState('');
  // Segundo paso, solo si una función cambia de persona y hay pendientes.
  const [relevos, setRelevos] = useState(null);
  // Hacia dónde se desliza el contenido: al pasar pendientes y al volver.
  const [sentido, setSentido] = useState(null);
  useEffect(() => {
    if (abierta) listaRef.current?.querySelector('[data-abierta]')?.scrollIntoView({ block: 'nearest' });
  }, [abierta]);
  const personas = new Map(data.responsables.map((p) => [p.id, p]));

  const cambiar = (siguiente) => {
    setBorrador(siguiente);
    // El diálogo sabe que hay algo sin guardar por el evento de escribir; aquí
    // se elige con botones, así que se le avisa.
    listaRef.current?.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const alternar = (id) => { setAbierta(abierta === id ? null : id); setHerramienta(''); };
  const agregar = (item) => {
    if (!borrador.some((x) => claveFuncion(x) === claveFuncion(item))) cambiar([...borrador, item]);
    setAbierta(null);
    setHerramienta('');
    // El botón tocado desaparece: el foco vuelve a "Agregar" de esa función.
    requestAnimationFrame(() => listaRef.current?.querySelector(`[data-agregar="${item.responsabilidad}"]`)?.focus({ preventScroll: true }));
  };
  const agregarHerramienta = (responsabilidad) => {
    const recurso = herramientaLimpia(herramienta);
    if (recurso) agregar({ responsabilidad, sujetoTipo: 'recurso', responsableId: null, recurso });
  };
  const aplicar = (pasan = [], cuantos = 0, despues = borrador) => {
    guardarFunciones({ toast, mutate, data, proyecto, antes, despues, pasan, cuantos });
    onCerrar();
  };
  const guardar = () => {
    // Una herramienta escrita sin tocar "Agregar" también cuenta.
    const recurso = abierta && FUNCIONES_CON_HERRAMIENTA.includes(abierta) ? herramientaLimpia(herramienta) : '';
    const escrita = recurso && { responsabilidad: abierta, sujetoTipo: 'recurso', responsableId: null, recurso };
    const final = escrita && !borrador.some((x) => claveFuncion(x) === claveFuncion(escrita)) ? [...borrador, escrita] : borrador;
    const eran = antes.map(claveFuncion).sort().join('|');
    if (final.map(claveFuncion).sort().join('|') === eran) { onCerrar(); return; }
    const conPendientes = pendientesDelRelevo(data, proyecto.id, antes, final);
    if (conPendientes.length) { setBorrador(final); setHerramienta(''); setSentido('sigue'); setRelevos(conPendientes); }
    else aplicar([], 0, final);
  };

  if (relevos) {
    return (
      <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-medium)">
        <div className="fun-paso" key="pasar" data-sentido={sentido}>
        <PasarPendientes data={data} proyecto={proyecto} personas={personas} relevos={relevos} candidatos={(r) => candidatosDeFuncion(data, proyecto.id, [r.de], r.funciones[0]).sort((x, y) => Number(tieneFuncion(borrador, r, y.id)) - Number(tieneFuncion(borrador, r, x.id)))} onVolver={() => { setSentido('vuelve'); setRelevos(null); }} onAplicar={aplicar} />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-medium)">
      <div className="fun-paso" key="editar" data-sentido={sentido ?? undefined}>
      <AppDialogHeader title="Editar funciones" subtitle={proyecto.nombre} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo" style={{ '--p-color': colorPintado(proyecto.color) }}>
        <ul className="fun-editor" ref={listaRef}>
          {RESPONSABILIDADES_PROYECTO.map((id) => {
            const nombre = RESPONSABILIDAD_LABEL[id];
            const suyas = borrador.filter((x) => x.responsabilidad === id);
            const elegibles = abierta === id ? candidatosDeFuncion(data, proyecto.id, suyas.map((x) => x.responsableId), id) : [];
            const veces = abierta === id ? vecesConFuncion(data, proyecto.id, id) : null;
            const conHerramienta = FUNCIONES_CON_HERRAMIENTA.includes(id);
            return (
              <li key={id} data-abierta={abierta === id ? '' : undefined}>
                <div className="fun-editor-nombre"><strong>{nombre}</strong><small>{DETALLE_FUNCION[id]}</small></div>
                <button type="button" className="btn-ghost fun-editor-agregar" data-agregar={id} aria-expanded={abierta === id}
                  aria-label={abierta === id ? `Ocultar la lista de ${nombre}` : `Agregar a ${nombre}`} onClick={() => alternar(id)}>
                  {abierta === id ? 'Ocultar' : <><IconAgregar aria-hidden="true" /> Agregar</>}
                </button>
                <Puestas nombre={nombre} suyas={suyas} personas={personas} onQuitar={(x) => {
                  cambiar(borrador.filter((y) => claveFuncion(y) !== claveFuncion(x)));
                  requestAnimationFrame(() => listaRef.current?.querySelector(`[data-agregar="${id}"]`)?.focus({ preventScroll: true }));
                }} />
                {abierta === id && (
                  <div className="fun-elegir">
                    <div className="fun-elegir-personas se-arma" role="group" aria-label={`Elegir a quién darle ${nombre}`}>
                      {elegibles.map((p, i) => (
                        <button key={p.id} type="button" className="fun-opcion" data-autofocus={i === 0 ? '' : undefined}
                          onClick={() => agregar({ responsabilidad: id, sujetoTipo: 'persona', responsableId: p.id, recurso: null })}>
                          <Avatar resp={p} title="" /><span>{p.nombre}{veces.has(p.id) && <small>{nombre} en {contar(veces.get(p.id), 'proyecto', 'proyectos')}</small>}</span><IconAgregar aria-hidden="true" />
                        </button>
                      ))}
                      {elegibles.length === 0 && <p>Ya está todo el equipo.</p>}
                    </div>
                    {conHerramienta && (
                      <div className="fun-elegir-herramienta">
                        <input value={herramienta} maxLength={120} placeholder="O una herramienta" aria-label={`Herramienta para ${nombre}`}
                          onChange={(e) => setHerramienta(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); agregarHerramienta(id); } }} />
                        <button type="button" className="btn-ghost" disabled={!herramientaLimpia(herramienta)} onClick={() => agregarHerramienta(id)}>Agregar</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label="Guardar funciones" variant="primary" onClick={guardar} />
        </div>
      </div>
      </div>
    </Dialog>
  );
}

// Quien tiene una función. Al quitar a alguien, sale y los demás se acomodan.
function Puestas({ nombre, suyas, personas, onQuitar }) {
  const raiz = useRef(null);
  const visibles = useConSalida(suyas, claveFuncion);
  if (!visibles.length) return null;
  return (
    <ul className="fun-editor-puestas" aria-label={`Tienen la función ${nombre}`} ref={raiz}>
      <Reacomodo clave={visibles.map(({ x }) => claveFuncion(x)).join('|')} raiz={raiz} piezas=".fun-puesta" />
      {visibles.map(({ x, sale }) => {
        const persona = personas.get(x.responsableId);
        const quien = persona?.nombre ?? (herramientaLimpia(x.recurso) || 'Persona no disponible');
        return (
          <li key={claveFuncion(x)} data-pieza={claveFuncion(x)} className="fun-puesta" data-sale={sale ? '' : undefined} inert={sale}>
            {persona ? <Avatar resp={persona} title="" /> : <IconHerramienta aria-hidden="true" />}
            <span>{quien}</span>
            <IconButton className="fun-quitar" label={`Quitar a ${quien} de ${nombre}`} tooltip="Quitar" Icon={IconCerrar} onClick={() => onQuitar(x)} />
          </li>
        );
      })}
    </ul>
  );
}

// Una actividad con sus pasos: la casilla los toma todos, y al abrirla se
// eligen uno por uno.
function Pendiente({ g, de, marcados, onMarcar }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto, 260);
  const claves = g.items.map((x) => `${de}:${x.clave}`);
  const van = claves.filter((c) => marcados.has(c)).length;
  const cuenta = g.pasos ? contar(g.pasos, 'paso', 'pasos') : g.entregas ? contar(g.entregas, 'entrega', 'entregas') : '';
  const varios = g.items.length > 1;
  return (
    <li>
      <div className="fun-pendiente">
        <label>
          <input type="checkbox" checked={van === claves.length} ref={(el) => { if (el) el.indeterminate = van > 0 && van < claves.length; }} onChange={() => onMarcar(claves, van < claves.length)} />
          <span>{g.nombre}{varios && <small>{cuenta}</small>}</span>
          {g.fecha && <small>{fmtCorto(g.fecha)}</small>}
        </label>
        {varios && <button type="button" className="btn-quiet fun-abrir" aria-expanded={abierto} aria-label={`${abierto ? 'Ocultar' : 'Ver'} ${cuenta} de ${g.nombre}`} onClick={() => setAbierto(!abierto)}><IconDesplegar aria-hidden="true" /></button>}
      </div>
      {varios && montado && (
        <div className="fun-pliegue" data-sale={abierto ? undefined : ''} inert={!abierto}>
          <ul>
            {[...g.items].sort((x, y) => (y.tipo === 'macro') - (x.tipo === 'macro')).map((x) => (
              <li key={x.clave}>
                <label>
                  <input type="checkbox" checked={marcados.has(`${de}:${x.clave}`)} onChange={() => onMarcar([`${de}:${x.clave}`], !marcados.has(`${de}:${x.clave}`))} />
                  <span>{x.tipo === 'macro' ? 'La actividad' : x.nombre}</span>
                  {x.fecha && <small>{fmtCorto(x.fecha)}</small>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

const dias = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
function CargaDe({ data, proyectoId, persona, pasan }) {
  const semanas = useMemo(() => cargaAlRecibir(data, { proyectoId, relevos: pasan, a: persona.id }), [data, proyectoId, pasan, persona.id]);
  if (!semanas) return null;
  return (
    <div className="fun-carga se-arma">
      <h3 className="fun-pasar-a">Carga de {persona.nombre.split(' ')[0]}</h3>
      <ul>
        {semanas.map((s) => (
          <li key={s.semana} data-de-mas={s.deMas > 0 ? '' : undefined}>
            <small>{fmtCorto(s.semana)}</small>
            <MedidorCarga partes={s.partes} dias={s.dias} capacidad={s.capacidad} />
            <span className="tnum"><strong>{dias.format(s.dias)}</strong> de {contar(s.capacidad, 'día', 'días')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const tieneFuncion = (asignaciones, relevo, id) => asignaciones.some((x) => x.responsableId === id && relevo.funciones.includes(x.responsabilidad));

// "Bruno ya no tiene Campo: ¿sus pendientes pasan a Carla?" Se marca lo que
// pasa; con cualquiera de las dos respuestas, las funciones quedan guardadas.
// Si nadie entró en su lugar, primero se elige a quién pasarlos. La X regresa al
// editor sin perder lo elegido.
export function PasarPendientes({ data, proyecto, personas, relevos: dados, candidatos, onVolver, onAplicar }) {
  const [elegidas, setElegidas] = useState({});
  const claveDe = (r) => `${r.de}:${r.funciones.join()}`;
  const relevos = dados.map((r) => ({ ...r, abierto: !r.a, a: r.a ?? elegidas[claveDe(r)] ?? null }));
  const [marcados, setMarcados] = useState(() => new Set(dados.flatMap((r) => r.items.filter((x) => x.marcado).map((x) => `${r.de}:${x.clave}`))));
  const marcar = (claves, si) => setMarcados((actual) => {
    const siguiente = new Set(actual);
    claves.forEach((c) => (si ? siguiente.add(c) : siguiente.delete(c)));
    return siguiente;
  });
  const grupos = new Map(dados.map((r) => [claveDe(r), agruparPendientes(data, r.items)]));
  const pasan = relevos.map((r) => ({ ...r, items: r.items.filter((x) => marcados.has(`${r.de}:${x.clave}`)) })).filter((r) => r.a && r.items.length);
  // Se cuenta lo que se ve: una actividad con sus pasos es una.
  const cuantos = pasan.reduce((n, r) => n + agruparPendientes(data, r.items).length, 0);
  const reciben = [...new Set(pasan.map((r) => r.a))];
  const siguen = [...new Set(relevos.map((r) => r.de))];
  const aQuien = reciben.length === 1 ? ` a ${personas.get(reciben[0])?.nombre.split(' ')[0]}` : '';
  return (
    <>
      <AppDialogHeader title="Pasar los pendientes" subtitle={proyecto.nombre} onClose={onVolver} />
      <div className="astryx-dialog-cuerpo" style={{ '--p-color': colorPintado(proyecto.color) }}>
        <div className="fun-relevos">
          {relevos.map((r) => {
            const [de, a] = [personas.get(r.de), personas.get(r.a)];
            return (
              <section key={claveDe(r)} aria-label={`Pendientes de ${de?.nombre}`}>
                <header className="fun-relevo">
                  <Avatar resp={de} title="" /><strong>{de?.nombre}</strong>
                  {!r.abierto && a && <><IconPasaA role="img" aria-label="pasa a" /><Avatar resp={a} title="" /><strong>{a.nombre}</strong></>}
                  <small>{r.abierto ? 'Deja ' : ''}{r.funciones.map((f) => RESPONSABILIDAD_LABEL[f]).join(', ')}</small>
                </header>
                {r.abierto && (<>
                  <h3 className="fun-pasar-a">Pasar a</h3>
                  <div className="fun-elegir-personas" role="group" aria-label={`A quién pasar los pendientes de ${de?.nombre}`}>
                    {candidatos(r).map((p) => (
                      <button key={p.id} type="button" className="fun-opcion" aria-pressed={r.a === p.id}
                        onClick={() => setElegidas((x) => ({ ...x, [claveDe(r)]: x[claveDe(r)] === p.id ? null : p.id }))}>
                        <Avatar resp={p} title="" /><span>{p.nombre}</span>
                      </button>
                    ))}
                  </div>
                </>)}
                <ul className="fun-pendientes">
                  {grupos.get(claveDe(r)).map((g) => <Pendiente key={g.clave} g={g} de={r.de} marcados={marcados} onMarcar={marcar} />)}
                </ul>
                {a && relevos.findLast((x) => x.a === r.a) === r && <CargaDe key={a.id} data={data} proyectoId={proyecto.id} persona={a} pasan={pasan} />}
              </section>
            );
          })}
        </div>
        <div className="dialog-actions">
          <Button label={siguen.length === 1 ? `Siguen con ${personas.get(siguen[0])?.nombre.split(' ')[0]}` : 'Dejar como están'} variant="ghost" onClick={() => onAplicar()} />
          <Button label={cuantos ? `Pasar ${cuantos}${aQuien}` : 'Pasar'} variant="primary" isDisabled={!cuantos} onClick={() => onAplicar(pasan, cuantos)} />
        </div>
      </div>
    </>
  );
}
