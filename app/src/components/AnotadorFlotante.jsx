// Anotador flotante: el reporte del día y las reuniones (semanal y
// particular) pueden salir de su lugar a un panel que flota sobre la app, para
// seguir escribiendo mientras se mira el cronograma o cualquier otra sección.
// El panel vive en el armazón (no en una ruta), así que sobrevive a la
// navegación; se arrastra por su encabezado, cambia de tamaño por la esquina
// y se achica a un globo. Lo escrito no se pierde al pasar al panel ni al
// volver: cada anotador guarda su borrador y lo recupera al montarse.
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAcoplarDerecha, IconAcoplarIzquierda, IconAgrandar, IconCerrar, IconFlotar, IconMinimizar, IconReducir, IconTirador,
} from '../lib/icons.js';
import { IconButton } from './ui.jsx';
import './anotador-flotante.css';

const ReunionParticular = lazy(() => import('../modules/gestion/ReunionParticular.jsx'));
const ReunionSemanal = lazy(() => import('../modules/gestion/ReunionSemanal.jsx'));

const Contexto = createContext(null);

// `flotar({ tipo, titulo, props })`: tipo 'reporte' | 'particular' | 'semanal'.
export function useAnotadorFlotante() {
  return useContext(Contexto) ?? { flotante: null, flotar: () => {}, cerrar: () => {}, desplegar: () => {} };
}

export function AnotadorFlotanteProvider({ children }) {
  const [flotante, setFlotante] = useState(null);
  const [minimizado, setMinimizado] = useState(false);
  const flotar = useCallback((anotador) => { setFlotante(anotador); setMinimizado(false); }, []);
  const cerrar = useCallback(() => { setFlotante(null); setMinimizado(false); }, []);
  const desplegar = useCallback(() => setMinimizado(false), []);
  const valor = useMemo(() => ({ flotante, minimizado, setMinimizado, flotar, cerrar, desplegar }), [flotante, minimizado, flotar, cerrar, desplegar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

// Botón que pone el anotador en el panel flotante.
export function BotonFlotar({ anotador, onAntes }) {
  const { flotar } = useAnotadorFlotante();
  return (
    <IconButton
      className="btn-ghost"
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
  const { flotante, minimizado, setMinimizado, cerrar } = useAnotadorFlotante();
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
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Minimizar" Icon={IconMinimizar} onClick={() => setMinimizado(true)} />
          <IconButton tooltipPlacement="below" className="btn-ghost" label="Cerrar panel" Icon={IconCerrar} onClick={cerrar} />
        </div>
      </header>
      <div className="anotador-flotante-cuerpo">
        <Suspense fallback={null}>
          {tipo === 'semanal'
            ? <ReunionSemanal {...props} {...comun} />
            : <ReunionParticular {...props} {...comun} reporte={tipo === 'reporte'} />}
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
