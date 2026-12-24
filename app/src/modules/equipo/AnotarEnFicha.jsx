// Una frase en la ficha de una persona: "Hugo toma el diseño de instrumento".
// Se escribe con el editor de Notas y sus barras muestran cómo quedaría; al
// guardar queda como nota del proyecto, con el cambio hecho. El proyecto sale de
// la frase (lib/frase-de-persona.js) y solo se pregunta si puede ser de varios.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { leerEnProyecto, proyectosDeFrase, proyectosDePersona, vistaDeFrase } from '../../lib/frase-de-persona.js';
import { IconRiesgo } from '../../lib/icons.js';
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
import './anotar-en-ficha.css';

const CTX = { canal: 'interfaz' };
const LIMITE = 600;
const SALIDA = 200;
const NADA = { pids: [], leida: null };

function Hoja({ data, persona, hoy, mutate, alDibujar, alCerrar }) {
  const toast = useToast();
  const raiz = useRef(null);
  const hoja = useRef(null);
  const [texto, setTexto] = useState('');
  const [elegido, setElegido] = useState(null);
  const [error, setError] = useState(null);
  const [falta, setFalta] = useState(false);
  const dia = deIso(hoy);
  const taller = useMemo(() => crearTaller(data, { hoy: dia, yoId: data.ajustes?.miResponsableId ?? null }), [data, dia]);
  const suyos = useMemo(() => { const { suyos: a, otros } = proyectosDePersona(data, taller, persona.id); return [...a, ...otros]; }, [data, taller, persona.id]);
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const [pid, setPid] = useState(null);
  const base = pid ?? suyos[0];
  const proyecto = data.proyectos.find((p) => p.id === pid) ?? null;
  const porNombre = (n) => personas.find((r) => r.id === taller.de(base).base.personas.find((p) => p.n === n)?.id);

  const { puente, editor, setEditor, extensiones, leido, enfocar, marcada, setMarcada, contestar, menu, alCerrarMenu, verOtras, elegirEnMenu } = useNotaViva({
    taller, base,
    // Los nombres de todo lo suyo, no solo de un proyecto.
    sigue: (linea) => {
      for (const id of new Set([base, ...suyos])) {
        const obra = taller.de(id);
        const resto = obra.completar.sigue(obra.plan, linea);
        if (resto) return resto;
      }
      return '';
    },
    guardar: () => guardar(),
  });
  const { lugar, fantasma, sugerida } = useLoGris({ editor, leido, hoja });

  // Se lee en cada pausa; a media palabra se queda lo de antes.
  const estado = leido?.estado ?? null;
  const leer = (doc, anclas) => {
    const pids = proyectosDeFrase({ data, taller, doc, personaId: persona.id, hoy: dia });
    const uno = pids.length === 1 ? pids[0] : pids.includes(elegido) ? elegido : null;
    return { pids, leida: uno ? leerEnProyecto({ data, taller, doc, pid: uno, hoy: dia, anclas }) : null };
  };
  const previa = useRef(NADA);
  const lectura = useMemo(() => {
    if (!estado || !editor || editor.isDestroyed || !texto.trim()) return NADA;
    return estado.asentada ? leer(editor.getJSON(), estado.anclas) : previa.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, editor, data, taller, elegido, persona.id, !texto.trim()]);
  previa.current = lectura;
  const { pids, leida } = lectura;
  const suProyecto = leida?.pid ?? null;
  if (suProyecto !== pid) setPid(suProyecto);
  const vista = useMemo(() => vistaDeFrase(data, leida, persona.id), [data, leida, persona.id]);
  useEffect(() => { alDibujar(vista); }, [vista]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => alDibujar(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const tecleando = Boolean(estado && !estado.asentada);
  const dudas = leida?.dudas ?? [];
  const pregunta = tecleando ? null : dudas[0] ?? null;
  const elegidaAhora = pregunta && marcada.clave === pregunta.clave ? Math.min(marcada.n, pregunta.opciones.length - 1) : 0;
  const conTab = !sugerida && !tecleando;
  puente.confirmar = pregunta && conTab ? () => { contestar(pregunta, pregunta.opciones[elegidaAhora]); return true; } : null;
  puente.descartar = () => { if (pregunta) contestar(pregunta, null); else alCerrar(); return true; };
  useEffect(() => { editor?.commands.focus('end'); }, [editor]);

  const guardar = () => {
    if (!editor) return;
    const { anclas } = lecturaDe(editor);
    const r = leer(editor.getJSON(), anclas).leida;
    if (!r?.cambios.length || r.dudas.length) { asentar(editor.view); setFalta(true); enfocar(); return; }
    if (r.error || !aplicarLote(data, r.pedidos, CTX).ok) { setError(r.error ?? 'No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.'); return; }
    const notas = r.notas;
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'anotar-en-ficha',
      cambio: (d) => {
        const lote = aplicarLote(d, r.pedidos, CTX);
        return lote.ok ? registrarExtras(notas, { fecha: hoy, autorId: taller.yoId })(lote.datos) : d;
      },
      mensaje: `Nota guardada en ${data.proyectos.find((p) => p.id === r.pid)?.nombre}`,
    });
    alCerrar();
  };

  const avisos = error ? [error]
    : [...(leida?.fuera ?? []).map((f) => `${f.nombre}: ${f.motivo}`),
      ...(falta && !tecleando && texto.trim() && !leida?.cambios.length && !dudas.length && pids.length < 2 ? ['Falta el cambio: una actividad y quién la toma, o su fecha nueva'] : [])];
  const cambios = leida && !dudas.length ? rotulosDeNota(leida.cambios) : [];
  return (
    <div ref={raiz} className="anf-hoja" style={{ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') }}>
      <EstampasDeCapsulas destino={raiz} personas={data.responsables ?? []} proyectos={data.proyectos} />
      <div ref={hoja} className="np-lienzo" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor?.commands.focus('end'); } }}>
        <EditorRico
          value={texto}
          onChange={(valor) => { setTexto(valor); setError(null); setFalta(false); if (!valor.trim()) setElegido(null); }}
          limite={LIMITE}
          sinBarra
          alListo={setEditor}
          etiqueta="Cambio en el plan"
          placeholder={lugar ? '' : 'Actividad y quién la toma'}
          personas={personas}
          entregables={proyecto?.entregables ?? []}
          actividades={actividadesDeProyecto(data, base)}
          extensiones={extensiones}
        />
        {lugar && (
          <div ref={fantasma} className="np-lo-que-sigue" aria-hidden="true" style={{ top: lugar.top, textIndent: lugar.sangria }}
            onPointerDown={(e) => { e.preventDefault(); editor.view.focus(); aceptarLoQueSigue(editor.view, puente); }}>
            <span key={sugerida}>{sugerida}</span><kbd>Tab</kbd>
          </div>
        )}
      </div>
      {pids.length > 1 && !tecleando && (
        <div className="anf-cual" role="radiogroup" aria-label="Proyecto">
          <span>Proyecto</span>
          {pids.map((id) => {
            const p = data.proyectos.find((x) => x.id === id);
            return (
              <button key={id} type="button" role="radio" className="fila-tinte" aria-checked={id === elegido} style={{ '--p-color': colorPintado(p.color) }} onClick={() => { setElegido(id); enfocar(); }}>
                <IconoProyecto proyecto={p} size="micro" />{p.nombre}
              </button>
            );
          })}
        </div>
      )}
      {pregunta && (
        <PorConfirmar preguntas={[pregunta]} faltan={dudas.length} elegida={elegidaAhora} conTab={conTab} conFrase={dudas.length > 1}
          base={(id) => taller.de(id).base} mas={taller.mas} porNombre={porNombre} alMarcar={(x, n) => setMarcada({ clave: x.clave, n })} alElegir={contestar} alVerOtras={verOtras} />
      )}
      {cambios.length > 0 && (
        <div className="anf-queda">
          {pids.length === 1 && <span className="anf-proyecto"><IconoProyecto proyecto={proyecto} size="micro" />{proyecto?.nombre}</span>}
          <ListaDeCambios rotulos={cambios} />
        </div>
      )}
      {avisos.length > 0 && <div className="np-aviso" role="alert"><IconRiesgo aria-hidden="true" /><ul>{avisos.map((a) => <li key={a}>{a}</li>)}</ul></div>}
      <div className="anf-pie">
        <button type="button" className="btn-ghost" onClick={alCerrar}>Cancelar</button>
        <button type="button" className="btn-cta" aria-disabled={!cambios.length || undefined} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={guardar}>Guardar nota</button>
      </div>
      {menu && <MenuCapsula key={menu.id} menu={menu} alElegir={elegirEnMenu} alCerrar={alCerrarMenu} hoy={dia} esHabil={taller.esHabil} porNombre={porNombre} />}
    </div>
  );
}

// `alDibujar({ datos, previa } | null)`: cómo quedarían sus semanas.
export default function AnotarEnFicha({ abierta, alCerrar, alDibujar, ...resto }) {
  const montada = useMontadoAlSalir(abierta, SALIDA);
  if (!montada) return null;
  return <div className="anf" data-sale={abierta ? undefined : ''}><div><Hoja {...resto} alDibujar={alDibujar} alCerrar={() => { alDibujar(null); alCerrar(); }} /></div></div>;
}
