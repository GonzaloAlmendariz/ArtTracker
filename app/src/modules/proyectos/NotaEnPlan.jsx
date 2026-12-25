// La nota del proyecto, bajo su plan (dueño, 25 dic 2026). Es el editor de Notas:
// mientras se escribe, las barras de arriba muestran cómo quedaría; nada cambia
// hasta guardar y después se puede deshacer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { leerEnProyecto } from '../../lib/frase-de-persona.js';
import { IconEditar, IconRiesgo } from '../../lib/icons.js';
import { deIso } from '../../lib/notas-plan/dias.js';
import { crearTaller } from '../../lib/notas-plan/nota.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { registrarExtras } from '../../lib/registro-reporte.js';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import EstampasDeCapsulas from '../bitacora/escribir/EstampasDeCapsulas.jsx';
import MenuCapsula from '../bitacora/escribir/MenuCapsula.jsx';
import PorConfirmar from '../bitacora/escribir/PorConfirmar.jsx';
import { ListaDeCambios, rotulosDeNota } from '../bitacora/escribir/rotulos.jsx';
import { aceptarLoQueSigue, asentar, lecturaDe } from '../bitacora/escribir/lectura-en-editor.js';
import { useLoGris, useNotaViva } from '../bitacora/escribir/useNotaViva.js';
import '../bitacora/escribir/escribir.css';
import './nota-en-plan.css';

const CTX = { canal: 'interfaz' };
const LIMITE = 2000;
const SALIDA = 200;

function Hoja({ data, proyecto, hoy, mutate, alVer, alCerrar }) {
  const toast = useToast();
  const raiz = useRef(null);
  const hoja = useRef(null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState(null);
  const pid = proyecto.id;
  const dia = deIso(hoy);
  const taller = useMemo(() => crearTaller(data, { hoy: dia, yoId: data.ajustes?.miResponsableId ?? null }), [data, dia]);
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const porNombre = (n) => personas.find((r) => r.id === taller.de(pid).base.personas.find((p) => p.n === n)?.id);
  const { puente, editor, setEditor, extensiones, leido, enfocar, marcada, setMarcada, contestar, menu, alCerrarMenu, verOtras, elegirEnMenu } = useNotaViva({
    taller, base: pid,
    sigue: (linea) => { const obra = taller.de(pid); return obra.completar.sigue(obra.plan, linea); },
    guardar: () => guardar(),
  });
  const { lugar, fantasma, sugerida } = useLoGris({ editor, leido, hoja });

  // Se lee en cada pausa; a media palabra se queda lo de antes.
  const estado = leido?.estado ?? null;
  const previa = useRef(null);
  const leida = useMemo(() => {
    if (!estado || !editor || editor.isDestroyed || !texto.trim()) return null;
    return estado.asentada ? leerEnProyecto({ data, taller, doc: editor.getJSON(), pid, hoy: dia, anclas: estado.anclas }) : previa.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, editor, data, taller, !texto.trim()]);
  previa.current = leida;
  const datos = leida?.cambios.length && !leida.error ? leida.datos : null;
  useEffect(() => { alVer(datos); }, [alVer, datos]);
  useEffect(() => () => alVer(null), [alVer]);

  const tecleando = Boolean(estado && !estado.asentada);
  const dudas = leida?.dudas ?? [];
  const pregunta = tecleando ? null : dudas[0] ?? null;
  const elegida = pregunta && marcada.clave === pregunta.clave ? Math.min(marcada.n, pregunta.opciones.length - 1) : 0;
  const conTab = !sugerida && !tecleando;
  puente.confirmar = pregunta && conTab ? () => { contestar(pregunta, pregunta.opciones[elegida]); return true; } : null;
  puente.descartar = () => { if (pregunta) contestar(pregunta, null); else if (!texto.trim()) alCerrar(); else return false; return true; };
  useEffect(() => { editor?.commands.focus('end'); }, [editor]);

  const guardar = () => {
    if (!editor || !texto.trim()) return;
    const r = leerEnProyecto({ data, taller, doc: editor.getJSON(), pid, hoy: dia, anclas: lecturaDe(editor).anclas });
    if (r.dudas.length) { asentar(editor.view); enfocar(); return; }
    if (r.error || !aplicarLote(data, r.pedidos, CTX).ok) { setError(r.error ?? 'No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.'); return; }
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'nota-en-plan', mensaje: 'Nota guardada',
      cambio: (d) => {
        const lote = aplicarLote(d, r.pedidos, CTX);
        return lote.ok ? registrarExtras(r.notas, { fecha: hoy, autorId: taller.yoId })(lote.datos) : d;
      },
    });
    alCerrar();
  };
  const avisos = error ? [error] : (leida?.fuera ?? []).map((f) => `${f.nombre}: ${f.motivo}`);
  const cambios = leida && !dudas.length ? rotulosDeNota(leida.cambios) : [];
  return (
    <div ref={raiz} className="nota-plan-hoja" style={{ '--p-color': colorPintado(proyecto.color) }}>
      <EstampasDeCapsulas destino={raiz} personas={data.responsables ?? []} proyectos={data.proyectos} />
      <div ref={hoja} className="np-lienzo" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor?.commands.focus('end'); } }}>
        <EditorRico
          value={texto} onChange={(valor) => { setTexto(valor); setError(null); }} limite={LIMITE} sinBarra alListo={setEditor}
          etiqueta="Nota del proyecto" placeholder={lugar ? '' : 'Nota del proyecto'}
          personas={personas} entregables={proyecto.entregables ?? []} actividades={actividadesDeProyecto(data, pid)} extensiones={extensiones}
        />
        {lugar && (
          <div ref={fantasma} className="np-lo-que-sigue" aria-hidden="true" style={{ top: lugar.top, textIndent: lugar.sangria }}
            onPointerDown={(e) => { e.preventDefault(); editor.view.focus(); aceptarLoQueSigue(editor.view, puente); }}>
            <span key={sugerida}>{sugerida}</span><kbd>Tab</kbd>
          </div>
        )}
      </div>
      {pregunta && (
        <PorConfirmar preguntas={[pregunta]} faltan={dudas.length} elegida={elegida} conTab={conTab} conFrase={dudas.length > 1}
          base={(id) => taller.de(id).base} mas={taller.mas} porNombre={porNombre} alMarcar={(x, n) => setMarcada({ clave: x.clave, n })} alElegir={contestar} alVerOtras={verOtras} />
      )}
      {cambios.length > 0 && <ListaDeCambios rotulos={cambios} />}
      {avisos.length > 0 && <div className="np-aviso" role="alert"><IconRiesgo aria-hidden="true" /><ul>{avisos.map((a) => <li key={a}>{a}</li>)}</ul></div>}
      <div className="nota-plan-pie">
        <button type="button" className="btn-ghost" onClick={alCerrar}>Cancelar</button>
        <button type="button" className="btn-cta" disabled={!texto.trim() || dudas.length > 0} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={guardar}>Guardar nota</button>
      </div>
      {menu && <MenuCapsula key={menu.id} menu={menu} alElegir={elegirEnMenu} alCerrar={alCerrarMenu} hoy={dia} esHabil={taller.esHabil} porNombre={porNombre} />}
    </div>
  );
}

// `alVer(datos | null)`: el plan como quedaría con lo escrito.
export default function NotaEnPlan({ alVer, ...resto }) {
  const [abierta, setAbierta] = useState(false);
  const montada = useMontadoAlSalir(abierta, SALIDA);
  if (!montada) return <button type="button" className="nota-plan-abrir" onClick={() => setAbierta(true)}><IconEditar aria-hidden="true" />Escribir nota</button>;
  return (
    <div className="nota-plan" data-sale={abierta ? undefined : ''}>
      <div><Hoja {...resto} alVer={alVer} alCerrar={() => { alVer(null); setAbierta(false); }} /></div>
    </div>
  );
}
