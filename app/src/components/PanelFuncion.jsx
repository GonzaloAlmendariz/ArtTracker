// La función de una persona en un proyecto, al tocar su casilla: lo que tiene
// pendiente y, en la misma ventana, cambiar de persona. Tres toques: la
// casilla, "Cambiar persona" y quién.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../app/ir-a.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { asignacionesDe, contar, fmtCorto, hoyISO, RESPONSABILIDAD_LABEL } from '../lib/domain.js';
import { pendientesDeFuncion, quienHaceLaFuncion } from '../lib/funciones-a-cargo.js';
import { candidatosDeFuncion, claveFuncion, vecesConFuncion } from '../lib/funciones-equipo.js';
import { agruparPendientes, devolverPendientes, pasarPendientes, pendientesDelRelevo } from '../lib/funciones-plan.js';
import { IconActividades, IconEntregable } from '../lib/icons.js';
import { rutaActividad, rutaProducto } from '../lib/que-te-toca.js';
import AppDialogHeader from './AppDialogHeader.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { Dialog } from './DialogoFormulario.jsx';
import { guardarFunciones, PasarPendientes } from './EditorFunciones.jsx';
import { Avatar } from './ui.jsx';
import './funciones.css';

export default function PanelFuncion({ data, proyecto, funcion, persona, mutate = null, onCerrar }) {
  const toast = useToast();
  const irA = useIrA();
  const hoy = hoyISO();
  const [paso, setPaso] = useState('ver');
  const [sentido, setSentido] = useState(null);
  const [cambio, setCambio] = useState(null);
  const [antes] = useState(() => asignacionesDe(data, proyecto.id));
  const ir = (siguiente, hacia = 'sigue') => { setSentido(hacia); setPaso(siguiente); };
  const personas = new Map(data.responsables.map((p) => [p.id, p]));
  const nombre = RESPONSABILIDAD_LABEL[funcion];
  const primero = (p) => p.nombre.split(' ')[0];
  const { grupos, porRevisar } = pendientesDeFuncion(data, proyecto, funcion, persona.id, hoy);
  const otra = mutate ? quienHaceLaFuncion(data, proyecto.id, funcion) : null;
  const quienHace = otra && personas.get(otra.personaId);

  const darA = (nueva) => {
    const suya = claveFuncion({ responsabilidad: funcion, responsableId: persona.id });
    const entra = { responsabilidad: funcion, sujetoTipo: 'persona', responsableId: nueva.id, recurso: null };
    const despues = [...antes.filter((x) => claveFuncion(x) !== suya), entra];
    const relevos = pendientesDelRelevo(data, proyecto.id, antes, despues);
    if (relevos.length) { setCambio({ despues, relevos, vuelve: paso }); ir('pasar'); return; }
    guardarFunciones({ toast, mutate, data, proyecto, antes, despues, mensaje: `${nombre} pasó a ${nueva.nombre}` });
    onCerrar();
  };
  const pasarLas = () => {
    const relevos = [{ de: otra.personaId, a: persona.id, funciones: [funcion], items: otra.items }];
    aplicarConDeshacer({
      toast, mutate, uniqueID: 'funciones-proyecto',
      cambio: pasarPendientes({ proyectoId: proyecto.id, relevos }),
      siCambioDespues: devolverPendientes({ proyectoId: proyecto.id, relevos, previo: data }),
      mensaje: `${otra.cuantas} pendientes pasaron a ${persona.nombre}`,
    });
    onCerrar();
  };
  const abrir = (ruta) => { onCerrar(); irA(ruta); };
  const rutaDe = (g) => {
    const [tipo, id] = g.clave.split(/:(.*)/s);
    return tipo === 'macro' || tipo === 'micro' ? rutaActividad(proyecto.id, tipo, id) : rutaProducto(proyecto.id, g.items[0].id);
  };

  let cuerpo;
  if (paso === 'pasar') {
    cuerpo = (
      <PasarPendientes data={data} proyecto={proyecto} personas={personas} relevos={cambio.relevos} candidatos={() => []}
        onVolver={() => ir(cambio.vuelve, 'vuelve')}
        onAplicar={(pasan = [], cuantos = 0) => { guardarFunciones({ toast, mutate, data, proyecto, antes, despues: cambio.despues, pasan, cuantos }); onCerrar(); }} />
    );
  } else if (paso === 'elegir') {
    const veces = vecesConFuncion(data, proyecto.id, funcion);
    const tienen = antes.filter((x) => x.responsabilidad === funcion && x.responsableId).map((x) => x.responsableId);
    const elegibles = candidatosDeFuncion(data, proyecto.id, tienen, funcion);
    cuerpo = (<>
      <AppDialogHeader title={`${nombre}, en lugar de ${primero(persona)}`} subtitle={proyecto.nombre} onClose={() => ir('ver', 'vuelve')} />
      <div className="astryx-dialog-cuerpo">
        <div className="fun-elegir-personas se-arma" role="group" aria-label={`Elegir a quién darle ${nombre}`}>
          {elegibles.map((p, i) => (
            <button key={p.id} type="button" className="fun-opcion" data-autofocus={i === 0 ? '' : undefined} onClick={() => darA(p)}>
              <Avatar resp={p} title="" /><span>{p.nombre}{veces.has(p.id) && <small>{nombre} en {contar(veces.get(p.id), 'proyecto', 'proyectos')}</small>}</span>
            </button>
          ))}
          {!elegibles.length && <p className="fun-nota">Ya está todo el equipo</p>}
        </div>
      </div>
    </>);
  } else {
    const filas = [
      ...porRevisar.map((e) => ({ clave: `revisar:${e.id}`, nombre: e.nombre, detalle: 'Por revisar', fecha: e.fecha, ruta: rutaProducto(proyecto.id, e.id), Icono: IconEntregable })),
      ...agruparPendientes(data, grupos.flatMap((g) => g.items)).map((g) => ({
        clave: g.clave, nombre: g.nombre, fecha: g.fecha, ruta: rutaDe(g), Icono: g.items[0].tipo === 'entregable' ? IconEntregable : IconActividades,
        detalle: g.pasos > 1 ? contar(g.pasos, 'paso', 'pasos') : g.entregas ? contar(g.entregas, 'entrega', 'entregas') : null,
      })),
    ];
    cuerpo = (<>
      <AppDialogHeader title={nombre} subtitle={proyecto.nombre} onClose={onCerrar} />
      <div className="astryx-dialog-cuerpo">
        <div className="fun-de-quien"><Avatar resp={persona} title="" /><strong>{persona.nombre}</strong></div>
        {quienHace && (
          <section className="fun-otra" aria-label={`Lo hace ${quienHace.nombre}`}>
            <p><Avatar resp={quienHace} title="" /><span><strong>{primero(quienHace)}</strong> hace {otra.cuantas} de {otra.de}</span></p>
            <div>
              <Button label={`Dar ${nombre} a ${primero(quienHace)}`} variant="secondary" onClick={() => darA(quienHace)} />
              <Button label={`Pasar las ${otra.cuantas} a ${primero(persona)}`} variant="secondary" onClick={pasarLas} />
            </div>
          </section>
        )}
        {filas.length ? (
          <ul className="fun-suyos">
            {filas.map((f) => (
              <li key={f.clave}>
                <button type="button" className="fila-tinte" onClick={() => abrir(f.ruta)}>
                  <f.Icono aria-hidden="true" /><span>{f.nombre}{f.detalle && <small>{f.detalle}</small>}</span>
                  {f.fecha && <small className="tnum" data-vencido={f.fecha < hoy ? '' : undefined}>{fmtCorto(f.fecha)}</small>}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="fun-nota">Nada pendiente</p>}
        {mutate && <div className="dialog-actions"><Button label="Cambiar persona" variant="primary" data-autofocus="" onClick={() => ir('elegir')} /></div>}
      </div>
    </>);
  }
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-medium)">
      <div className="fun-paso" key={paso} data-sentido={sentido ?? undefined} style={{ '--p-color': colorPintado(proyecto.color) }}>{cuerpo}</div>
    </Dialog>
  );
}
