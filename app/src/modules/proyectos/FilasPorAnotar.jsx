// Varios entregables a la vez, uno por fila (dueño, 25 dic 2026). Enter abre la
// siguiente y una lista pegada se reparte. Al salir de una fila, la fecha y para
// quién es pasan a sus botones, donde se corrigen; lo que no se entendió queda en
// el nombre. No se ordenan a mano: la lista del proyecto va por fecha.
import { useEffect, useRef } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { IconButton } from '../../components/ui.jsx';
import { IconQuitarArchivo } from '../../lib/icons.js';
import { filaDeTexto, filaVacia, filasDePegado, leerFila } from '../../lib/filas-por-anotar.js';
import './filas-por-anotar.css';

export default function FilasPorAnotar({ filas, onCambio, leer, tipos }) {
  const campos = useRef(new Map());
  const irA = useRef(null);
  useEffect(() => { if (irA.current) { campos.current.get(irA.current)?.focus(); irA.current = null; } }, [filas]);
  // El diálogo pone el foco en su primer control al abrirse: después pasa aquí.
  const primera = useRef(filas[0]?.id);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => campos.current.get(primera.current)?.focus());
    return () => cancelAnimationFrame(cuadro);
  }, []);
  const cambiar = (id, cambio) => onCambio((actuales) => actuales.map((f) => (f.id === id ? { ...f, ...cambio } : f)));
  const quitar = (i) => {
    irA.current = (filas[i + 1] ?? filas[i - 1])?.id ?? null;
    onCambio((actuales) => (actuales.length > 1 ? actuales.filter((f) => f.id !== filas[i].id) : [filaVacia()]));
  };
  const siguiente = (i) => {
    const nueva = filas[i + 1]?.texto === '' ? filas[i + 1] : filaVacia();
    irA.current = nueva.id;
    onCambio((actuales) => {
      const leidas = actuales.map((f, k) => (k === i ? filaDeTexto(f, leer) : f));
      return leidas.some((f) => f.id === nueva.id) ? leidas : leidas.toSpliced(i + 1, 0, nueva);
    });
  };
  const alPegar = (e, i) => {
    const pegado = e.clipboardData.getData('text');
    if (!/\n/.test(pegado.trim())) return;
    e.preventDefault();
    const nuevas = filasDePegado(pegado, leer);
    if (!nuevas.length) return;
    irA.current = nuevas.at(-1).id;
    onCambio((actuales) => actuales.toSpliced(i, actuales[i].texto.trim() ? 0 : 1, ...nuevas));
  };
  return (
    <ol className="filas-por-anotar" aria-label="Entregables por anotar">
      {filas.map((fila, i) => {
        const leida = leerFila(fila, leer);
        const nombre = leida?.nombre ?? `la fila ${i + 1}`;
        return (
          <li key={fila.id}>
            <input ref={(n) => { if (n) campos.current.set(fila.id, n); else campos.current.delete(fila.id); }}
              type="text" value={fila.texto} maxLength={400} aria-label={`Entregable ${i + 1}`}
              placeholder={i === 0 ? 'Informe final, 15 de marzo' : 'Otro entregable'} enterKeyHint="next"
              onChange={(e) => cambiar(fila.id, { texto: e.target.value })}
              onPaste={(e) => alPegar(e, i)}
              onBlur={() => onCambio((actuales) => actuales.map((f) => (f.id === fila.id ? filaDeTexto(f, leer) : f)))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (fila.texto.trim()) siguiente(i); }
                if (e.key === 'Backspace' && !fila.texto && filas.length > 1) { e.preventDefault(); irA.current = (filas[i - 1] ?? filas[i + 1]).id; onCambio((a) => a.filter((f) => f.id !== fila.id)); }
              }} />
            {(filas.length > 1 || fila.texto) && <IconButton label={`Quitar ${nombre}`} tooltip="Quitar" Icon={IconQuitarArchivo} onClick={() => quitar(i)} />}
            {leida && (
              <span className="filas-por-anotar-datos">
                {leida.referencia && <small>{leida.referencia}</small>}
                <span className="filas-por-anotar-fecha"><SelectorFecha etiqueta={`Fecha de ${nombre}`} valor={leida.fecha} permiteVaciar
                  onCambio={(fecha) => onCambio((a) => a.map((f) => (f.id === fila.id ? { ...filaDeTexto(f, leer), fecha: fecha ?? null } : f)))} /></span>
                <DropdownMenu className="app-dropdown-menu" menuWidth="var(--popover-menu-width)"
                  button={{ label: leida.paraQuien === 'interno' ? 'Interno' : 'Cliente', 'aria-label': `Para quién es ${nombre}`, variant: 'secondary', size: 'sm' }}
                  items={[['cliente', 'Cliente'], ['interno', 'Interno']].map(([paraQuien, label]) => ({ label, onClick: () => cambiar(fila.id, { ...filaDeTexto(fila, leer), paraQuien }) }))} />
                <DropdownMenu className="app-dropdown-menu" menuWidth="var(--popover-menu-width)"
                  button={{ label: tipos.find((t) => t.id === leida.tipo)?.nombre ?? 'Sin tipo', 'aria-label': `Tipo de ${nombre}`, variant: 'secondary', size: 'sm' }}
                  items={[...tipos.map((t) => ({ label: t.nombre, onClick: () => cambiar(fila.id, { tipo: t.id }) })), { label: 'Sin tipo', onClick: () => cambiar(fila.id, { tipo: null }) }]} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
