// Las notas de todos los proyectos, un bloque por día. Lo que se escribió de
// una sola vez (una reunión, el reporte del día) va en una sola hoja, con una
// parte por proyecto; y con el filtro de decisiones, una línea por decisión.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../../app/ir-a.jsx';
import BitacoraFormattedContent from '../../../components/BitacoraFormattedContent.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import MenuMas from '../../../components/MenuMas.jsx';
import Plegable from '../../../components/Plegable.jsx';
import RecorridoDeFecha from '../../../components/RecorridoDeFecha.jsx';
import { aplicarConDeshacer } from '../../../components/avisoDeshacer.jsx';
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { alternarCompromiso } from '../../../lib/bitacora-format.js';
import { COLECCIONES_OPERACION } from '../../../lib/deshacer.js';
import { addDays, fmtLargo } from '../../../lib/domain.js';
import { IconBitacora, IconCerrar, IconCronograma, IconEditar, IconEliminar, IconProyectos, IconRehacer, IconRiesgo, IconSecCalendario, IconSecDecisiones, IconSecReporte, IconSecReuniones } from '../../../lib/icons.js';
import { recorridoDeFecha } from '../../../lib/notas-plan/detras.js';
import { comoFrase } from '../../../lib/decisiones.js';
import * as mut from '../../../lib/mutators.js';
import { conDia, corta, deIso } from '../../../lib/notas-plan/dias.js';
import { proyectoOperativo } from '../../../lib/project-lifecycle.js';
import { marcaRecien } from '../../../lib/use-recien-agregados.js';
import { conColor } from '../ProyectosEnBarra.jsx';
import { MarcaPorEnviar } from '../../../components/PorEnviar.jsx';
import { FormularioEntrada } from '../FormularioEntrada.jsx';
import { TextoPlegable } from '../escribir/NotasDelProyecto.jsx';
import { ListaDeCambios, rotulosDeNota } from '../escribir/rotulos.jsx';
import EliminarNota from './EliminarNota.jsx';
import ReemplazaDecision, { sePuedeReemplazar, useReemplazo } from './ReemplazaDecision.jsx';
import CambiaDecision, { sePuedeLigar } from './CambiaDecision.jsx';

// "Hoy", "Ayer" o su día; con el año, si es de otro.
function Fecha({ iso, hoy }) {
  const dicho = iso === hoy ? 'Hoy' : iso === addDays(hoy, -1) ? 'Ayer' : null;
  const dia = iso?.slice(0, 4) === hoy.slice(0, 4) ? conDia(deIso(iso)) : fmtLargo(iso);
  return <h2 className="nt-fecha"><time dateTime={iso}>{dicho && <b>{dicho}</b>}<span className={dicho ? '' : 'es-sola'}>{dia}</span></time></h2>;
}

export function Dia({ iso, hoy, children }) {
  return <section className="nt-dia" data-pieza={`dia:${iso}`}><Fecha iso={iso} hoy={hoy} /><div className="nt-hojas">{children}</div></section>;
}

const CABEZA = { reunion: IconSecReuniones, reporte: IconSecReporte };
const tituloDeHoja = (hoja) => (hoja.que === 'reporte' ? 'Reporte del día' : hoja.titulo ?? (hoja.notas[0].reunionId ? 'Reunión semanal' : 'Reunión'));
// Las notas de antes llevan su tipo elegido a mano. Solo estos dos dicen algo
// que el texto puede no decir.
const TIPO_QUE_SE_DICE = { dificultad: { Icono: IconRiesgo, dice: 'Dificultad' }, decision: { Icono: IconSecDecisiones, dice: 'Decisión' } };

// Lo que la nota cambió. Una fecha se abre y muestra todas por las que pasó.
function CambiosDeNota({ nota, data, alVerEnPlan }) {
  const rotulos = useMemo(() => rotulosDeNota(nota.plan ?? []), [nota.plan]);
  // La clave de cada rótulo es su lugar entre los cambios propios de la nota.
  const recorridos = useMemo(() => new Map((nota.plan ?? []).filter((c) => !c.arrastre)
    .flatMap((c, i) => { const r = c.que === 'fecha' && c.id ? recorridoDeFecha(data, { kind: c.kind, ref: c.id, nota }) : null; return r ? [[i, { ...r, cambio: c }]] : []; })), [nota, data]);
  const [clave, setClave] = useState(null);
  const [abierta, setAbierta] = useState(false);
  const visto = recorridos.get(clave);
  return (
    <>
      <ListaDeCambios rotulos={rotulos} botonDe={(c) => (recorridos.has(c) ? { title: 'Ver los cambios de esta fecha', 'aria-expanded': abierta && c === clave, onClick: () => { setAbierta(!abierta || c !== clave); setClave(c); } } : null)} />
      <Plegable abierto={abierta && Boolean(visto)}>{visto && <RecorridoDeFecha key={clave} recorrido={visto} alVerEnPlan={() => alVerEnPlan(nota.proyectoId, visto.cambio)} />}</Plegable>
    </>
  );
}

// `sigue`: va bajo otra del mismo proyecto y su nombre ya está dicho.
function Nota({ nota, proyecto, autor, sola, sigue, senalada, unida, conDestino, acciones, recientes, data, buscadas }) {
  const editable = mut.entradaBitacoraEditable(nota) && proyecto && proyectoOperativo(proyecto);
  const tipo = sola && !rotulosDeNota(nota.plan ?? []).length && !/decisi[oó]n:/i.test(nota.texto) ? TIPO_QUE_SE_DICE[nota.tipo] : null;
  return (
    <section
      className="nt-nota"
      style={conColor(proyecto)}
      data-nota={nota.id}
      data-pieza={`nota:${nota.id}`}
      data-sigue={sigue || undefined}
      data-unida={unida || undefined}
      data-destacable={conDestino ? `entrada:${nota.id}` : undefined}
      aria-current={senalada ? 'true' : undefined}
      {...marcaRecien(recientes, nota.id)}
    >
      <header>
        {!sigue && proyecto && <IconoProyecto proyecto={proyecto} size="compacto" />}
        <h3 className={sigue ? 'sr-only' : undefined}>{proyecto?.nombre ?? 'Proyecto no disponible'}</h3>
        {tipo && <span className="nt-tipo" data-tipo={nota.tipo}><tipo.Icono aria-hidden="true" />{tipo.dice}</span>}
        <MarcaPorEnviar notaId={nota.id} />
        {autor && <Avatar resp={autor} title={autor.nombre} />}
        {editable && <IconButton label={`Editar la nota de ${proyecto.nombre}`} tooltip="Editar" Icon={IconEditar} onClick={() => acciones.editar(nota)} />}
        <MenuMas label={`Más acciones de la nota de ${proyecto?.nombre ?? 'este proyecto'}`} items={[
          ...(proyecto ? [{ label: 'Ver el proyecto', icon: <IconProyectos aria-hidden="true" />, onClick: () => acciones.abrirProyecto(proyecto.id) }] : []),
          // Lo escrito con el plan al lado ya lo cambió al guardar.
          ...(editable && !nota.plan?.length ? [{ label: 'Revisar lo acordado', icon: <IconCronograma aria-hidden="true" />, onClick: () => acciones.revisar(nota) }] : []),
          ...(editable ? [
            { label: 'Cambiar fecha o proyecto', icon: <IconSecCalendario aria-hidden="true" />, onClick: () => acciones.datos(nota) },
            { type: 'divider' },
            { label: 'Eliminar', icon: <IconEliminar aria-hidden="true" />, onClick: () => acciones.eliminar(nota) },
          ] : []),
        ]} />
      </header>
      <TextoPlegable abierta={senalada} buscadas={buscadas}><BitacoraFormattedContent texto={nota.texto} onToggleTarea={editable ? (indice) => acciones.alternar(nota, indice) : null} /></TextoPlegable>
      <CambiosDeNota nota={nota} data={data} alVerEnPlan={acciones.verEnPlan} />
    </section>
  );
}

export function Hoja({ hoja, proyectos, personas, senaladaId, unidaId, conDestino, acciones, recientes, data, buscadas }) {
  const Icono = CABEZA[hoja.que];
  const deUno = hoja.notas.every((n) => n.autorId === hoja.autorId);
  const autor = deUno ? personas.get(hoja.autorId) : null;
  return (
    <article className="nt-hoja" data-que={hoja.que}>
      {Icono && <header className="nt-hoja-titulo"><Icono aria-hidden="true" /><strong>{tituloDeHoja(hoja)}</strong>{autor && <Avatar resp={autor} title={autor.nombre} />}</header>}
      {hoja.notas.map((n, i) => (
        <Nota key={n.id} nota={n} proyecto={proyectos.get(n.proyectoId)} autor={Icono && deUno ? null : personas.get(n.autorId)} sola={!Icono} sigue={n.proyectoId === hoja.notas[i - 1]?.proyectoId}
          unida={n.id === unidaId} senalada={n.id === senaladaId} conDestino={conDestino} acciones={acciones} recientes={recientes} data={data} buscadas={buscadas} />
      ))}
    </article>
  );
}

export function Decision({ item, pieza, data, mutate, proyecto, personas, nota, alVerNota }) {
  const [editando, setEditando] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);
  const reemplazo = useReemplazo({ data, mutate, item });
  const quienes = item.responsableIds.map((id) => personas.get(id)).filter(Boolean);
  const caras = quienes.length ? quienes : [personas.get(item.autorId)].filter(Boolean);
  const reunion = item.origen === 'acta' || item.reunion ? item.reunion?.titulo ?? 'Reunión semanal' : null;
  return (
    <article className="nt-nota nt-decision" data-reemplazada={item.despues ? '' : undefined} data-pieza={pieza} style={conColor(proyecto)}>
      <header>
        {proyecto && <IconoProyecto proyecto={proyecto} size="compacto" />}
        <h3>{proyecto?.nombre ?? 'Todos los proyectos'}</h3>
        {reunion && <span className="nt-de-donde"><IconSecReuniones aria-hidden="true" />{reunion}</span>}
        {item.despues && <span className="nt-tipo"><IconRehacer aria-hidden="true" />Reemplazada el {corta(deIso(item.despues.fecha))}</span>}
        {caras.slice(0, 3).map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}
        <MenuMas label={`Más acciones de la decisión: ${item.texto}`} items={[
          ...(nota ? [{ label: 'Ver la nota', icon: <IconBitacora aria-hidden="true" />, onClick: () => alVerNota(nota) }] : []),
          ...(sePuedeLigar(item, nota) ? [{ label: 'Elegir qué cambia', icon: <IconCronograma aria-hidden="true" />, onClick: () => setEditando(true) }] : []),
          ...(!item.antes && sePuedeReemplazar(data, item, nota) ? [{ label: 'Elegir la decisión anterior', icon: <IconRehacer aria-hidden="true" />, onClick: () => setEligiendo(true) }] : []),
          ...(item.antes && nota ? [{ label: 'Separar de la anterior', icon: <IconCerrar aria-hidden="true" />, onClick: reemplazo.separar }] : []),
        ]} />
      </header>
      <p>{comoFrase(item.texto)}</p>
      {item.puntos?.length > 0 && <ul>{item.puntos.map((punto, i) => <li key={i}>{comoFrase(punto)}</li>)}</ul>}
      <ReemplazaDecision data={data} item={item} eligiendo={eligiendo} alElegir={reemplazo.reemplazar} alListo={() => setEligiendo(false)} />
      <CambiaDecision data={data} mutate={mutate} item={item} nota={nota} editando={editando} alListo={() => setEditando(false)} />
    </article>
  );
}

// Lo que se puede hacer con una nota ya guardada, con sus diálogos.
export function useAccionesDeNota({ data, mutate, abrirProyecto, alAbrirNota }) {
  const toast = useToast();
  const irA = useIrA();
  const [abierto, setAbierto] = useState(null);
  const cerrar = () => setAbierto(null);
  const acciones = {
    abrirProyecto,
    // El texto se corrige junto al plan; el proyecto, la fecha y el tipo, en su diálogo.
    editar: (nota) => alAbrirNota(nota),
    datos: (nota) => setAbierto({ que: 'datos', nota }),
    revisar: (nota) => alAbrirNota(nota, { revisar: true }),
    eliminar: (nota) => setAbierto({ que: 'eliminar', nota }),
    verEnPlan: (proyectoId, { kind, id, nombre }) => irA(`/proyectos/${encodeURIComponent(proyectoId)}/plan-trabajo?actividad=${encodeURIComponent(`${kind}:${id}`)}`, { nombre }),
    alternar: (nota, indice) => {
      const texto = alternarCompromiso(nota.texto, indice);
      if (texto !== nota.texto) mutate(mut.updEntrada(nota.id, { texto }));
    },
  };
  const { que, nota } = abierto ?? {};
  const dialogo = !abierto ? null
    : que === 'datos' ? <FormularioEntrada data={data} mutate={mutate} entrada={nota} onCerrar={cerrar} />
      : (
          <EliminarNota
            data={data}
            nota={nota}
            proyecto={data.proyectos.find((p) => p.id === nota.proyectoId)}
            alCerrar={cerrar}
            alEliminar={(deshacerPlan) => {
              aplicarConDeshacer({
                toast,
                mutate,
                cambio: (d) => mut.delEntrada(nota.id)(deshacerPlan ? deshacerPlan(d) : d),
                colecciones: deshacerPlan ? COLECCIONES_OPERACION : ['bitacora'],
                mensaje: deshacerPlan ? 'Nota eliminada, con sus cambios en el plan' : 'Nota eliminada',
                uniqueID: 'nota-eliminada',
              });
              cerrar();
            }}
          />
        );
  return { acciones, dialogo };
}
