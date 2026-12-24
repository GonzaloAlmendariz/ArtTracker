// Anotador flotante: el reporte del día y las reuniones particulares
// pueden salir de su lugar a un panel que flota sobre la app, para
// seguir escribiendo mientras se mira el cronograma o cualquier otra sección.
// El panel vive en el armazón (no en una ruta), así que sobrevive a la
// navegación; se arrastra por su encabezado, cambia de tamaño por la esquina
// y se achica a un globo. Lo escrito no se pierde al pasar al panel ni al
// volver: cada anotador guarda su borrador y lo recupera al montarse.
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IconAcoplarDerecha, IconAcoplarIzquierda, IconAgrandar, IconCerrar, IconFijar, IconFlotar, IconMinimizar, IconReducir, IconTirador, IconVentana,
} from '../lib/icons.js';
import { rutaRevisarReunion } from '../lib/modos-bitacora.js';
import { IconButton } from './ui.jsx';
import './anotador-flotante.css';

const ReunionParticular = lazy(() => import('../modules/gestion/ReunionParticular.jsx'));
const ReporteDelDia = lazy(() => import('../modules/gestion/ReporteDelDia.jsx'));

const Contexto = createContext(null);

// `flotar({ tipo, titulo, props })`: tipo 'reporte' | 'particular'.
export function useAnotadorFlotante() {
  return useContext(Contexto) ?? { flotante: null, flotar: () => {}, cerrar: () => {}, desplegar: () => {}, enVentana: new Set(), abrirEnVentana: () => {} };
}

// En la app instalada el anotador también puede tener su propia ventana.
export const hayVentanas = () => Boolean(window.arttracker?.abrirAnotador);

export function AnotadorFlotanteProvider({ children }) {
  const [flotante, setFlotante] = useState(null);
  const [minimizado, setMinimizado] = useState(false);
  // Tipos con su propia ventana abierta: aquí no se abre otro sobre el mismo borrador.
  const [enVentana, setEnVentana] = useState(() => new Set());
  useEffect(() => {
    if (!hayVentanas()) return undefined;
    window.arttracker.anotadoresAbiertos?.().then((tipos) => setEnVentana(new Set(tipos ?? []))).catch(() => {});
    return window.arttracker.onAnotadorVentana(({ tipo, abierta }) => setEnVentana((actual) => {
      const nuevo = new Set(actual);
      if (abierta) nuevo.add(tipo); else nuevo.delete(tipo);
      return nuevo;
    }));
  }, []);
  const flotar = useCallback((anotador) => { setFlotante(anotador); setMinimizado(false); }, []);
  const cerrar = useCallback(() => { setFlotante(null); setMinimizado(false); }, []);
  const desplegar = useCallback(() => setMinimizado(false), []);
  // Abre (o trae al frente) la ventana del anotador.
  const abrirEnVentana = useCallback((anotador) => {
    if (!hayVentanas()) return;
    void window.arttracker.abrirAnotador(anotador.tipo, anotador.props?.agendada?.id ?? null);
  }, []);
  const valor = useMemo(() => ({ flotante, minimizado, setMinimizado, flotar, cerrar, desplegar, enVentana, abrirEnVentana }), [flotante, minimizado, flotar, cerrar, desplegar, enVentana, abrirEnVentana]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

// Botón que pone el anotador en el panel flotante.
export function BotonFlotar({ anotador, onAntes }) {
  const { flotar } = useAnotadorFlotante();
  return (
    <IconButton
      className="btn-ghost anotador-abrir"
      label="Abrir en panel aparte"
      Icon={IconFlotar}
      onClick={() => { onAntes?.(); flotar(anotador); }}
    />
  );
}

// Tamaños del panel libre, de menor a mayor; «Agrandar» y «Reducir» se
// mueven entre ellos. Acoplado, ocupa el alto completo a un costado.
const TAMANOS = ['compacto', 'mediano', 'grande'];
const NOMBRE_TAMANO = { compacto: 'Compacto', mediano: 'Mediano', grande: 'Grande' };
const CLAVE_VISTA = 'arttracker:anotador-panel';
const leerVista = () => {
  try { return { tamano: 'mediano', acople: null, ...JSON.parse(localStorage.getItem(CLAVE_VISTA) ?? '{}') }; } catch { return { tamano: 'mediano', acople: null }; }
};

export function PanelFlotante({ data, mutate }) {
  const navegar = useNavigate();
  const { flotante, minimizado, setMinimizado, cerrar, abrirEnVentana } = useAnotadorFlotante();
  const panelRef = useRef(null);
  const [pos, setPos] = useState(null);
  // Tamaño a mano (con el tirador) y vista (tamaño fijo o acople): se
  // recuerdan para la próxima vez.
  const [medida, setMedida] = useState(null);
  const [vista, setVista] = useState(leerVista);
  const arrastre = useRef(null);
  const estirado = useRef(null);

  useEffect(() => {
    try { localStorage.setItem(CLAVE_VISTA, JSON.stringify(vista)); } catch { /* almacenamiento no disponible */ }
  }, [vista]);
  // Al abrirse vuelve a su esquina.
  useEffect(() => { if (flotante) setPos(null); }, [flotante?.tipo]);
  // Al girar el iPad o achicar la ventana, el panel movido a mano quedaba fuera
  // de la pantalla, sin encabezado que tocar: vuelve a su esquina.
  useEffect(() => {
    const revisar = () => {
      const caja = panelRef.current?.getBoundingClientRect();
      if (!caja || (caja.right <= window.innerWidth && caja.bottom <= window.innerHeight)) return;
      setPos(null);
      setMedida(null);
    };
    window.addEventListener('resize', revisar);
    return () => window.removeEventListener('resize', revisar);
  }, []);

  if (!flotante || !data) return null;
  const { tipo, titulo, props = {} } = flotante;

  if (minimizado) {
    return (
      <button type="button" className="anotador-globo" onClick={() => setMinimizado(false)} aria-label={`Mostrar ${titulo}`}>
        <IconFlotar aria-hidden="true" />
        <span>{titulo}</span>
      </button>
    );
  }

  const indice = TAMANOS.indexOf(vista.tamano);
  const cambiarTamano = (paso) => {
    setMedida(null);
    setVista((actual) => ({ ...actual, acople: null, tamano: TAMANOS[Math.min(TAMANOS.length - 1, Math.max(0, TAMANOS.indexOf(actual.tamano) + paso))] }));
  };
  const acoplar = (lado) => { setPos(null); setMedida(null); setVista((actual) => ({ ...actual, acople: actual.acople === lado ? null : lado })); };

  const empezar = (evento) => {
    if (evento.button !== 0 || evento.target.closest('button') || vista.acople) return;
    const caja = panelRef.current.getBoundingClientRect();
    arrastre.current = { dx: evento.clientX - caja.left, dy: evento.clientY - caja.top };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };
  const mover = (evento) => {
    if (!arrastre.current) return;
    const caja = panelRef.current.getBoundingClientRect();
    const x = Math.min(Math.max(0, evento.clientX - arrastre.current.dx), window.innerWidth - caja.width);
    const y = Math.min(Math.max(0, evento.clientY - arrastre.current.dy), window.innerHeight - caja.height);
    setPos({ x, y });
  };
  const soltar = () => { arrastre.current = null; };

  // Tirador de la esquina: cambia ancho y alto a mano.
  const empezarEstirar = (evento) => {
    if (evento.button !== 0) return;
    const caja = panelRef.current.getBoundingClientRect();
    estirado.current = { x: evento.clientX, y: evento.clientY, ancho: caja.width, alto: caja.height, izq: caja.left, arriba: caja.top };
    setPos({ x: caja.left, y: caja.top });
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };
  const estirar = (evento) => {
    const e = estirado.current;
    if (!e) return;
    setMedida({
      ancho: Math.max(320, Math.min(window.innerWidth - e.izq - 8, e.ancho + evento.clientX - e.x)),
      alto: Math.max(240, Math.min(window.innerHeight - e.arriba - 8, e.alto + evento.clientY - e.y)),
    });
  };
  const soltarEstirar = () => { estirado.current = null; };

  const estilo = vista.acople ? undefined : {
    ...(pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : {}),
    ...(medida ? { width: medida.ancho, height: medida.alto } : {}),
  };
  const comun = { data, mutate, flotante: true, onCerrar: cerrar };
  return (
    <section
      ref={panelRef}
      className="anotador-flotante"
      data-tamano={vista.tamano}
      data-acople={vista.acople ?? undefined}
      aria-label={titulo}
      style={estilo}
    >
      <header className="anotador-flotante-head" onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar}
        onDoubleClick={(evento) => { if (!evento.target.closest('button')) cambiarTamano(indice < TAMANOS.length - 1 ? 1 : -2); }}>
        <IconFlotar aria-hidden="true" />
        <strong>{titulo}</strong>
        {!vista.acople && <span className="anotador-flotante-tamano">{medida ? 'Personalizado' : NOMBRE_TAMANO[vista.tamano]}</span>}
        <div className="anotador-flotante-controles" role="group" aria-label="Controles del panel">
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Reducir" Icon={IconReducir} onClick={() => cambiarTamano(-1)} disabled={!vista.acople && !medida && indice === 0} disabledReason="Ya está en el tamaño más pequeño" />
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Agrandar" Icon={IconAgrandar} onClick={() => cambiarTamano(1)} disabled={!vista.acople && !medida && indice === TAMANOS.length - 1} disabledReason="Ya está en el tamaño más grande" />
          <span className="anotador-flotante-separador" aria-hidden="true" />
          <IconButton tooltipPlacement="below" className="btn-ghost" label={vista.acople === 'izquierda' ? 'Soltar del costado' : 'Acoplar a la izquierda'} Icon={IconAcoplarIzquierda} aria-pressed={vista.acople === 'izquierda'} onClick={() => acoplar('izquierda')} />
          <IconButton tooltipPlacement="below" className="btn-ghost" label={vista.acople === 'derecha' ? 'Soltar del costado' : 'Acoplar a la derecha'} Icon={IconAcoplarDerecha} aria-pressed={vista.acople === 'derecha'} onClick={() => acoplar('derecha')} />
          <span className="anotador-flotante-separador" aria-hidden="true" />
          {hayVentanas() && (
            <IconButton tooltipPlacement="below" className="btn-ghost" label="Abrir en ventana aparte" Icon={IconVentana}
              onClick={() => { const anotador = flotante; cerrar(); abrirEnVentana(anotador); }} />
          )}
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Minimizar" Icon={IconMinimizar} onClick={() => setMinimizado(true)} />
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Cerrar panel" Icon={IconCerrar} onClick={cerrar} />
        </div>
      </header>
      <div className="anotador-flotante-cuerpo">
        <Suspense fallback={null}>
          {tipo === 'reporte' ? <ReporteDelDia {...comun} /> : <ReunionParticular {...props} {...comun} alRevisar={(id) => navegar(rutaRevisarReunion(id))} />}
        </Suspense>
      </div>
      {!vista.acople && (
        <span className="anotador-flotante-tirador" aria-hidden="true" title="Arrastra para cambiar el tamaño"
          onPointerDown={empezarEstirar} onPointerMove={estirar} onPointerUp={soltarEstirar}>
          <IconTirador />
        </span>
      )}
    </section>
  );
}

// La ventana propia del anotador (app instalada): solo el anotador, con una
// franja para mover la ventana y «Mantener encima» de las demás.
export function VentanaAnotador({ tipo, eventoId, data, mutate, guardarAhora }) {
  const [encima, setEncima] = useState(false);
  const titulo = tipo === 'reporte' ? 'Reporte del día' : 'Reunión particular';
  useEffect(() => { document.title = `${titulo} | ArtTracker`; }, [titulo]);
  if (!data) return null;
  const agendada = eventoId ? (data.eventos ?? []).find((evento) => evento.id === eventoId) ?? null : null;
  // Antes de cerrar se guarda lo recién registrado: cerrar en el acto perdía
  // el último cambio (el guardado espera un momento antes de escribir).
  const cerrarVentana = async () => {
    await new Promise((resolver) => { setTimeout(resolver, 50); });
    try { await guardarAhora?.(); } finally { window.close(); }
  };
  const comun = { data, mutate, flotante: true, onCerrar: cerrarVentana };
  return (
    <div className="anotador-ventana">
      <header className="anotador-ventana-head">
        <strong>{agendada?.titulo ?? titulo}</strong>
        <IconButton tooltipPlacement="below" className="btn-ghost" label={encima ? 'Dejar de mantener encima' : 'Mantener encima de las demás ventanas'}
          Icon={IconFijar} aria-pressed={encima}
          onClick={() => { window.arttracker?.anotadorEncima?.(!encima).then((valor) => setEncima(Boolean(valor))).catch(() => {}); }} />
      </header>
      <div className="anotador-flotante-cuerpo anotador-ventana-cuerpo">
        <Suspense fallback={null}>
          {tipo === 'reporte' ? <ReporteDelDia {...comun} /> : <ReunionParticular {...comun} agendada={agendada} />}
        </Suspense>
      </div>
    </div>
  );
}
